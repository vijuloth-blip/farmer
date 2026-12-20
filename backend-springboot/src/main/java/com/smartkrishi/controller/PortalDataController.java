package com.smartkrishi.controller;

import com.smartkrishi.common.ApiResponse;
import com.smartkrishi.model.User;
import jakarta.validation.Valid;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.sql.PreparedStatement;
import java.sql.Statement;
import java.time.LocalDate;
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
        long id = user.getId();
        Map<String, Object> profile = oneOrEmpty("""
                select id, full_name as name, email, phone, farmer_id as farmer_code,
                       kyc_status, state, district, village, taluk, total_acreage
                from users where id = ? and role = 'FARMER'
                """, id);
        List<Map<String, Object>> farms = rows("""
                select id, farm_name as name, location, district, state, total_area_acres as acres,
                       soil_type, irrigation_type, survey_number, soil_nitrogen, soil_phosphorus,
                       soil_potassium, soil_ph
                from farms where farmer_id = ? order by id desc
                """, id);
        List<Map<String, Object>> crops = rows("""
                select id, farm_id, crop_name, variety, season, cultivated_area_acres as acres,
                       sowing_date, expected_harvest_date, status, growth_stage, historical_entry
                from crop_records where farmer_id = ? order by sowing_date desc, id desc
                """, id);
        List<Map<String, Object>> expenses = rows("""
                select e.id, e.title, e.amount, e.expense_date, e.payment_mode, e.notes,
                       c.name as category, cr.crop_name
                from expenses e left join expense_categories c on c.id=e.category_id
                left join crop_records cr on cr.id=e.crop_record_id
                where e.farmer_id = ? order by e.expense_date desc, e.id desc limit 200
                """, id);
        List<Map<String, Object>> sales = rows("""
                select id, crop_record_id, quantity, unit, price_per_unit, total_amount,
                       sale_date, buyer_or_mandi, payment_status
                from crop_sales where farmer_id = ? order by sale_date desc, id desc limit 200
                """, id);
        List<Map<String, Object>> requests = farmerRequests(id);
        List<Map<String, Object>> goals = rows("""
                select id, crop_name, crop_category, target_season, target_year, status,
                       seed_budget_inr, fertilizer_budget_inr, irrigation_budget_inr,
                       labor_budget_inr, estimated_net_profit_inr, projected_yield_qtl, farm_id
                from future_goals where farmer_id = ? order by target_year desc, id desc
                """, id);
        List<Map<String, Object>> storage = rows("""
                select id, facility_name, quantity_qtl, storage_start, storage_end, status, response
                from cold_storage_bookings where farmer_id = ? order by storage_start desc, id desc
                """, id);
        List<Map<String, Object>> advisories = rows("""
                select id, title, category, crop, district, state, message, created_at, expires_at
                from advisories where active = true and (district is null or lower(district)=lower(?))
                  and (state is null or lower(state)=lower(?))
                order by created_at desc limit 30
                """, Objects.toString(profile.get("district"), ""), Objects.toString(profile.get("state"), ""));
        BigDecimal totalExpenses = total("select coalesce(sum(amount),0) from expenses where farmer_id=?", id);
        BigDecimal totalRevenue = total("select coalesce(sum(total_amount),0) from crop_sales where farmer_id=?", id);
        return ApiResponse.ok(Map.ofEntries(
                Map.entry("profile", profile), Map.entry("farms", farms), Map.entry("crops", crops),
                Map.entry("expenses", expenses), Map.entry("sales", sales), Map.entry("requests", requests),
                Map.entry("futureGoals", goals), Map.entry("storage", storage), Map.entry("advisories", advisories),
                Map.entry("totalExpenses", totalExpenses), Map.entry("totalRevenue", totalRevenue),
                Map.entry("netProfit", totalRevenue.subtract(totalExpenses))));
    }

    @GetMapping("/farmer/requirements")
    public ApiResponse<Map<String, Object>> farmerRequirements(Authentication auth) {
        List<Map<String, Object>> items = farmerRequests(principal(auth).getId());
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
        Long cropId = null;
        try { if (body.get("cropRecordId") != null && !body.get("cropRecordId").isBlank()) cropId = Long.valueOf(body.get("cropRecordId")); }
        catch (NumberFormatException ex) { throw new IllegalArgumentException("Invalid crop selection"); }
        if (cropId != null && db.queryForObject("select count(*) from crop_records where id=? and farmer_id=?", Integer.class, cropId, user.getId()) == 0)
            throw new IllegalArgumentException("Selected crop was not found in your account");
        String requestTitle = title;
        String requestCategory = category;
        String requestDetails = details;
        String requestPriority = priority;
        Long requestCropId = cropId;
        KeyHolder key = new GeneratedKeyHolder();
        db.update(connection -> {
            PreparedStatement ps = connection.prepareStatement("""
                    insert into farmer_requests(farmer_id, request_type, category, title, details,
                        priority, status, crop_record_id, created_at)
                    values (?, 'REQUIREMENT', ?, ?, ?, ?, 'REQUESTED', ?, current_timestamp)
                    """, Statement.RETURN_GENERATED_KEYS);
            ps.setLong(1, user.getId()); ps.setString(2, requestCategory); ps.setString(3, requestTitle);
            ps.setString(4, requestDetails); ps.setString(5, requestPriority);
            if (requestCropId == null) ps.setNull(6, java.sql.Types.BIGINT); else ps.setLong(6, requestCropId);
            return ps;
        }, key);
        long requestId = Objects.requireNonNull(key.getKey()).longValue();
        return ApiResponse.ok("Requirement submitted", Map.of("id", requestId, "title", title, "category", category,
                "details", details, "priority", priority, "status", "REQUESTED"));
    }

    @GetMapping("/farmer/past-problems")
    public ApiResponse<Map<String, Object>> farmerHistory(Authentication auth) {
        long id = principal(auth).getId();
        return ApiResponse.ok(Map.of(
                "crops", rows("""
                        select id, crop_name, season, extract(year from sowing_date)::int as year,
                               growth_stage, status, historical_entry, locked_at, notes
                        from crop_records where farmer_id=? and historical_entry=true
                        order by sowing_date desc, id desc
                        """, id),
                "requests", rows("select id, request_type, title, status, response, reviewed_at, created_at from farmer_requests where farmer_id=? and request_type in ('PAST_RECORD','RECORD_UPDATE') order by created_at desc", id)));
    }

    @GetMapping("/farmer/crop-catalogue")
    public ApiResponse<List<Map<String, Object>>> cropCatalogue() {
        return ApiResponse.ok(rows("select id, crop_name, crop_type, ideal_season, recommended_soil, duration_days, description from crop_master where active=true order by crop_type,crop_name"));
    }

    @GetMapping("/farmer/profile")
    public ApiResponse<Map<String, Object>> farmerProfile(Authentication auth) {
        return ApiResponse.ok(oneOrEmpty("select id, full_name as name, email, phone, farmer_id as farmer_code, kyc_status, state, district, village, taluk, total_acreage, profile_photo_data from users where id=? and role='FARMER'", principal(auth).getId()));
    }

    @GetMapping("/employee/overview")
    public ApiResponse<Map<String, Object>> employeeOverview(Authentication auth) {
        User u = principal(auth);
        Map<String, Object> profile = oneOrEmpty("select id, full_name as name, email, phone, role, active, null::text as district from users where id=?", u.getId());
        List<Map<String, Object>> tasks = rows("""
                select r.id, r.title, r.category, r.notes as details, r.priority, r.status,
                       r.created_at, f.full_name as farmer_name, '' as farmer_district
                from present_requirements r join users f on f.id=r.farmer_id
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
                select id, state, district, market, commodity, variety, min_price, max_price,
                       modal_price, unit, price_date, source_name, source_url
                from verified_mandi_prices where active=true
                  and (?='' or commodity ilike ('%' || ? || '%'))
                  and (?='' or district ilike ('%' || ? || '%'))
                order by price_date desc, district, market limit 200
                """, term, term, place, place));
    }

    @GetMapping("/admin/overview")
    public ApiResponse<Map<String, Object>> adminOverview(Authentication auth) {
        User currentAdmin = principal(auth);
        Map<String, Object> profile = oneOrEmpty("select full_name as name, email, phone, role, null::text as district from users where id=?", currentAdmin.getId());
        List<Map<String, Object>> counts = rows("select role, count(*) as total from users where active=true and upper(status)='ACTIVE' group by role order by role");
        List<Map<String, Object>> activity = rows("""
                select id, actor_name as user_name, actor_role as user_role, action as action_type,
                       concat(entity_type, case when entity_id is null or entity_id='' then '' else concat(' · ', entity_id) end) as description,
                       created_at
                from audit_logs order by created_at desc limit 30
                """);
        List<Map<String, Object>> requests = rows("""
                select r.id, r.title, r.category, r.priority, r.status, r.created_at,
                       u.full_name as farmer_name, u.district as farmer_district
                from present_requirements r join users u on u.id=r.farmer_id
                order by r.created_at desc limit 100
                """);
        return ApiResponse.ok(Map.of("profile", profile, "roleCounts", counts, "activity", activity, "requests", requests,
                "pendingRequests", requests.stream().filter(r -> "REQUESTED".equalsIgnoreCase(Objects.toString(r.get("status"), ""))).count()));
    }

    @GetMapping("/admin/accounts")
    public ApiResponse<List<Map<String, Object>>> adminAccounts(@RequestParam(defaultValue = "all") String role) {
        if (role.equalsIgnoreCase("all")) return ApiResponse.ok(rows("""
                select id, full_name as name, email, phone, role, username_code as farmer_code,
                       null::text as employee_id, null::text as district, null::text as state,
                       null::text as kyc_status, active, status, created_at
                from users where active=true and upper(status)='ACTIVE' order by id desc limit 200
                """));
        return ApiResponse.ok(rows("""
                select id, full_name as name, email, phone, role, username_code as farmer_code,
                       null::text as employee_id, null::text as district, null::text as state,
                       null::text as kyc_status, active, status, created_at
                from users where active=true and upper(status)='ACTIVE' and upper(role)=upper(?) order by id desc limit 200
                """, role));
    }

    @GetMapping("/admin/future-plan")
    public ApiResponse<Map<String, Object>> adminFuturePlan() {
        List<Map<String, Object>> goals = rows("""
                select target_season, target_year, crop_name, crop_category,
                       count(distinct farmer_id) as farmer_count, coalesce(sum(projected_yield_qtl),0) as projected_yield_qtl,
                       coalesce(sum(seed_budget_inr + fertilizer_budget_inr + irrigation_budget_inr + labor_budget_inr),0) as planned_input_cost_inr
                from future_goals group by target_season, target_year, crop_name, crop_category
                order by target_year desc, target_season, crop_name
                """);
        List<Map<String, Object>> storage = rows("""
                select facility_name, status, count(*) as booking_count, coalesce(sum(quantity_qtl),0) as booked_qtl
                from cold_storage_bookings group by facility_name, status order by facility_name, status
                """);
        List<Map<String, Object>> advisories = rows("""
                select id, title, category, crop, district, state, active, created_at, expires_at
                from advisories order by created_at desc limit 100
                """);
        return ApiResponse.ok(Map.of("goals", goals, "storage", storage, "advisories", advisories));
    }

    @GetMapping("/admin/reports")
    public ApiResponse<Map<String, Object>> adminReports() {
        List<Map<String, Object>> revenue = rows("""
                select extract(year from sale_date)::int as year, coalesce(sum(total_amount),0) as revenue_inr,
                       coalesce(sum(quantity),0) as sold_quantity
                from crop_sales group by extract(year from sale_date) order by year
                """);
        List<Map<String, Object>> expenses = rows("""
                select extract(year from expense_date)::int as year, coalesce(sum(amount),0) as cost_inr
                from expenses group by extract(year from expense_date) order by year
                """);
        List<Map<String, Object>> requests = rows("""
                select category, status, count(*) as total
                from farmer_requests group by category, status order by category, status
                """);
        return ApiResponse.ok(Map.of("revenue", revenue, "expenses", expenses, "requests", requests));
    }

    private List<Map<String, Object>> farmerRequests(long id) {
        return rows("""
                select id, request_type, category, title, details, priority, status, response,
                       created_at, reviewed_at, crop_record_id
                from farmer_requests where farmer_id=? order by created_at desc, id desc limit 200
                """, id);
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
