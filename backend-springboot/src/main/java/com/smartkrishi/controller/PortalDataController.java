package com.smartkrishi.controller;

import com.smartkrishi.common.ApiResponse;
import com.smartkrishi.model.User;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.sql.PreparedStatement;
import java.util.*;

/** Read/write adapters for the existing PostgreSQL portal tables. */
@RestController
@RequestMapping("/api/v1")
public class PortalDataController {
    private final JdbcTemplate db;

    public PortalDataController(JdbcTemplate db) { this.db = db; }

    @GetMapping("/farmer/overview")
    public ApiResponse<Map<String, Object>> farmerOverview(Authentication auth) {
        User user = principal(auth);
        long id = profileId(user.getId());
        Map<String, Object> profile = farmerProfileRow(user.getId());
        List<Map<String, Object>> farms = rows("""
                select p.id,p.plot_name as name,f.village as location,f.district,f.state,p.acreage as acres,
                       p.soil_type,p.irrigation_type,p.survey_number,p.soil_ph
                from plots p join farmer_profiles f on f.id=p.farmer_id where p.farmer_id=? order by p.id desc
                """, id);
        List<Map<String, Object>> crops = rows("""
                select c.id,c.plot_id as farm_id,c.crop_name,c.variety,c.season,p.acreage as acres,
                       c.sowing_date,c.est_harvest_date as expected_harvest_date,c.stage as status,
                       c.stage as growth_stage,c.is_locked as historical_entry
                from crop_cycles c join plots p on p.id=c.plot_id where c.farmer_id=? order by c.sowing_date desc,c.id desc
                """, id);
        List<Map<String, Object>> expenses = rows("""
                select t.id,t.description as title,t.amount_inr as amount,t.tx_date as expense_date,
                       t.category,c.crop_name
                from transactions t left join crop_cycles c on c.id=t.crop_cycle_id
                where t.farmer_id=? and t.tx_type='EXPENSE' order by t.tx_date desc,t.id desc limit 200
                """, id);
        List<Map<String, Object>> sales = rows("""
                select t.id,t.crop_cycle_id as crop_record_id,t.amount_inr as total_amount,t.tx_date as sale_date,
                       t.description as buyer_or_mandi,t.settlement_status as payment_status
                from transactions t where t.farmer_id=? and t.tx_type='INCOME' order by t.tx_date desc,t.id desc limit 200
                """, id);
        List<Map<String, Object>> requests = farmerRequests(id);
        List<Map<String, Object>> goals = rows("""
                select id,recommended_crop as crop_name,target_season,target_year,status,seed_budget as seed_budget_inr,
                       fertilizer_budget as fertilizer_budget_inr,irrigation_budget as irrigation_budget_inr,
                       labor_budget as labor_budget_inr,est_net_profit_inr as estimated_net_profit_inr,projected_yield_qtl
                from future_goals where farmer_id=? order by target_year desc,id desc
                """, id);
        List<Map<String, Object>> storage = rows("""
                select b.id,h.hub_name as facility_name,b.quantity_qtl,b.start_date as storage_start,b.end_date as storage_end,b.status
                from cold_storage_bookings b join cold_storage_hubs h on h.id=b.hub_id
                where b.farmer_id=? order by b.start_date desc,b.id desc
                """, id);
        List<Map<String, Object>> advisories = rows("""
                select a.id,a.category as title,a.category,a.target_crop as crop,a.target_block as district,a.message_en as message,a.created_at
                from advisories a where a.status='BROADCAST' and (a.target_block='ALL' or a.target_block=?)
                  and (a.target_crop='ALL' or exists(select 1 from crop_cycles c where c.farmer_id=? and lower(c.crop_name)=lower(a.target_crop)))
                  and (a.scheduled_at is null or a.scheduled_at<=current_timestamp)
                order by a.created_at desc limit 30
                """, Objects.toString(profile.get("district"), ""),id);
        BigDecimal totalExpenses = total("select coalesce(sum(amount_inr),0) from transactions where farmer_id=? and tx_type='EXPENSE'", id);
        BigDecimal totalRevenue = total("select coalesce(sum(amount_inr),0) from transactions where farmer_id=? and tx_type='INCOME'", id);
        return ApiResponse.ok(Map.ofEntries(
                Map.entry("profile", profile), Map.entry("farms", farms), Map.entry("crops", crops),
                Map.entry("expenses", expenses), Map.entry("sales", sales), Map.entry("requests", requests),
                Map.entry("futureGoals", goals), Map.entry("storage", storage), Map.entry("advisories", advisories),
                Map.entry("totalExpenses", totalExpenses), Map.entry("totalRevenue", totalRevenue),
                Map.entry("netProfit", totalRevenue.subtract(totalExpenses))));
    }

    @GetMapping("/farmer/requirements")
    public ApiResponse<Map<String, Object>> farmerRequirements(Authentication auth) {
        List<Map<String, Object>> items = farmerRequests(profileId(principal(auth).getId()));
        Map<String, Long> counts = new LinkedHashMap<>();
        items.forEach(item -> counts.merge(Objects.toString(item.get("status"), "UNKNOWN"), 1L, Long::sum));
        return ApiResponse.ok(Map.of("countsByStatus", counts, "items", items));
    }

    @PostMapping("/farmer/requirements")
    public ApiResponse<Map<String, Object>> createRequirement(Authentication auth,
                                                              @RequestBody Map<String, String> body) {
        User user = principal(auth);
        String title = clean(body.get("title"), 120, "Title");
        String category = clean(body.get("category"), 60, "Category");
        String details = clean(body.get("details"), 1000, "Details");
        String priority = body.getOrDefault("priority", "MEDIUM").toUpperCase(Locale.ROOT);
        if (!Set.of("LOW", "MEDIUM", "HIGH").contains(priority)) priority = "MEDIUM";
        long farmerId = profileId(user.getId());
        String code = "REQ-" + UUID.randomUUID().toString().replace("-", "").substring(0,24);
        KeyHolder key = new GeneratedKeyHolder();
        String requestPriority = priority;
        db.update(connection -> {
            PreparedStatement ps = connection.prepareStatement("""
                    insert into present_requirements(req_code,farmer_id,category,title,notes,priority,status,est_cost_inr,created_at)
                    values (?, ?, ?, ?, ?, ?, 'REQUESTED', 0, current_timestamp)
                    """, new String[]{"id"});
            ps.setString(1,code); ps.setLong(2,farmerId); ps.setString(3,category); ps.setString(4,title);
            ps.setString(5,details); ps.setString(6,requestPriority);
            return ps;
        }, key);
        long requestId = Objects.requireNonNull(key.getKey()).longValue();
        return ApiResponse.ok("Requirement submitted", Map.of("id", requestId, "title", title, "category", category,
                "details", details, "priority", priority, "status", "REQUESTED"));
    }

    @GetMapping("/farmer/past-problems")
    public ApiResponse<Map<String, Object>> farmerHistory(Authentication auth) {
        long id = profileId(principal(auth).getId());
        return ApiResponse.ok(Map.of(
                "crops", rows("""
                        select id,crop_name,season,year,stage as growth_stage,stage as status,is_locked as historical_entry
                        from crop_cycles where farmer_id=? and is_locked=true order by year desc,id desc
                        """, id),
                "requests", rows("""
                        select id,'PAST_RECORD' as request_type,reason as title,status,review_comment as response,created_at
                        from record_update_requests where farmer_id=? order by created_at desc
                        """,id)));
    }

    @GetMapping("/farmer/crop-catalogue")
    public ApiResponse<List<Map<String, Object>>> cropCatalogue() {
        return ApiResponse.ok(rows("""
                select id,crop_name,region as crop_type,season as ideal_season,soil_type as recommended_soil,duration_days
                from crop_guidance_guides order by crop_name,region,season
                """));
    }

    @GetMapping("/farmer/profile")
    public ApiResponse<Map<String, Object>> farmerProfile(Authentication auth) {
        return ApiResponse.ok(farmerProfileRow(principal(auth).getId()));
    }

    @GetMapping("/employee/overview")
    public ApiResponse<Map<String, Object>> employeeOverview(Authentication auth) {
        User u = principal(auth);
        Map<String, Object> profile = oneOrEmpty("select id, full_name as name, email, phone, role, active, null::text as district from users where id=?", u.getId());
        List<Map<String, Object>> tasks = rows("""
                select r.id, r.title, r.category, r.notes as details, r.priority, r.status,
                       r.created_at, f.full_name as farmer_name, f.district as farmer_district
                from present_requirements r join farmer_profiles f on f.id=r.farmer_id
                where r.assigned_officer_id=? order by r.created_at desc limit 100
                """, u.getId());
        return ApiResponse.ok(Map.of("profile", profile, "tasks", tasks));
    }

    @GetMapping("/market/rates")
    public ApiResponse<List<Map<String, Object>>> marketRates(@RequestParam(required = false) String commodity,
                                                              @RequestParam(required = false) String district) {
        String term = commodity == null ? "" : commodity.trim();
        String place = district == null ? "" : district.trim();
        return ApiResponse.ok(rows("""
                select id,state,district,mandi_name as market,commodity,variety,min_price,max_price,
                       arrivals_qtl,msp_price,modal_price,'qtl' as unit,price_date,data_source as source_name
                from mandi_prices where upper(coalesce(data_source,'')) not in ('','UNVERIFIED','DEMO','SAMPLE','PENDING_AUDIT')
                  and (?='' or commodity ilike ('%' || ? || '%'))
                  and (?='' or district ilike ('%' || ? || '%'))
                order by price_date desc, district, mandi_name limit 200
                """, term, term, place, place));
    }

    private List<Map<String, Object>> farmerRequests(long id) {
        return rows("""
                select id,'REQUIREMENT' as request_type,category,title,notes as details,priority,status,office_response as response,created_at
                from present_requirements where farmer_id=? order by created_at desc,id desc limit 200
                """, id);
    }

    private long profileId(long userId) {
        List<Map<String,Object>> profiles = rows("select id from farmer_profiles where user_id=?",userId);
        if (profiles.isEmpty()) throw new IllegalArgumentException("Farmer profile is not available");
        return ((Number)profiles.getFirst().get("id")).longValue();
    }

    private Map<String,Object> farmerProfileRow(long userId) {
        return oneOrEmpty("""
                select f.id,f.full_name as name,u.email,coalesce(u.phone,u.mobile_number) as phone,f.farmer_code,
                       f.kyc_status,f.state,f.district,f.village,f.taluk,f.total_acreage
                from farmer_profiles f join users u on u.id=f.user_id where u.id=? and u.role='FARMER'
                """,userId);
    }

    private List<Map<String, Object>> rows(String sql, Object... args) { return db.queryForList(sql, args); }
    private Map<String, Object> oneOrEmpty(String sql, Object... args) {
        List<Map<String, Object>> result = rows(sql, args);
        return result.isEmpty() ? Map.of() : result.getFirst();
    }
    private BigDecimal total(String sql, Object... args) {
        BigDecimal value = db.queryForObject(sql, BigDecimal.class, args);
        return value == null ? BigDecimal.ZERO : value;
    }
    private User principal(Authentication auth) {
        if (auth == null || !(auth.getPrincipal() instanceof User u)) throw new org.springframework.security.access.AccessDeniedException("Sign in required");
        return u;
    }
    private String clean(String value, int max, String label) {
        String out = value == null ? "" : value.trim();
        if (out.isEmpty() || out.length() > max) throw new IllegalArgumentException(label + " is required and must be at most " + max + " characters");
        return out;
    }
}
