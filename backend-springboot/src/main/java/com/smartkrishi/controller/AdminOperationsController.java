package com.smartkrishi.controller;

import com.smartkrishi.audit.AuditLogService;
import com.smartkrishi.common.ApiResponse;
import com.smartkrishi.common.RoleHierarchy;
import com.smartkrishi.model.User;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.*;

/** District command data, using the same farmer profiles and ledgers as the farmer portal. */
@RestController
@RequestMapping("/api/v1/admin")
public class AdminOperationsController {
    private final JdbcTemplate db;
    private final AuditLogService audit;

    public AdminOperationsController(JdbcTemplate db, AuditLogService audit) {
        this.db = db;
        this.audit = audit;
    }

    @GetMapping("/overview")
    public ApiResponse<Map<String, Object>> overview(Authentication auth,
            @RequestParam(defaultValue = "") String district) {
        User actor = admin(auth);
        String scope = district.strip();
        Map<String, Object> profile = rows("select id, full_name as name, email, phone, role from users where id=?", actor.getId()).getFirst();
        List<Map<String, Object>> counts = rows("""
                select role, count(*) as total from users where active=true and upper(status)='ACTIVE'
                group by role order by role
                """);
        List<Map<String, Object>> requests = rows("""
                select r.id, f.village, r.assigned_officer_id, r.req_code, r.title, r.category, r.priority, r.status, r.created_at,
                       r.est_cost_inr, f.full_name as farmer_name, f.district as farmer_district
                from present_requirements r join farmer_profiles f on f.id=r.farmer_id
                where (?='' or f.district=?) order by r.created_at desc limit 100
                """, scope, scope);
        List<Map<String, Object>> activity = rows("""
                select id, actor_name as user_name, actor_role as user_role, action as action_type,
                       concat(entity_type, ' ', entity_id) as description, created_at
                from audit_logs order by created_at desc limit 50
                """);
        Map<String, Object> stats = rows("""
                select count(*) as farmers,
                       count(*) filter (where upper(coalesce(f.kyc_status,'')) in ('VERIFIED','APPROVED','MASTER_VERIFIED')) as verified,
                       count(*) filter (where upper(coalesce(f.kyc_status,'')) not in ('VERIFIED','APPROVED','MASTER_VERIFIED')) as pending_kyc,
                       count(*) filter (where u.status in ('SUSPENDED','FLAGGED') or not u.active) as suspended
                from farmer_profiles f join users u on u.id=f.user_id where (?='' or f.district=?)
                """, scope, scope).getFirst();
        long open = count("""
                select count(*) from present_requirements r join farmer_profiles f on f.id=r.farmer_id
                where (?='' or f.district=?) and upper(r.status) not in ('APPROVED','REJECTED','RESOLVED','CLOSED','CANCELLED','FULFILLED')
                """, scope, scope);
        long audits = count("""
                select count(*) from record_update_requests r join farmer_profiles f on f.id=r.farmer_id
                where (?='' or f.district=?) and upper(r.status) not in ('APPROVED','REJECTED','RESOLVED','CLOSED')
                """, scope, scope);
        long advisories = count("select count(*) from advisories where status='BROADCAST' and (?='' or target_block=? or target_block='ALL')", scope, scope);
        List<Map<String, Object>> issues = rows("""
                select r.category, count(*) as total from present_requirements r
                join farmer_profiles f on f.id=r.farmer_id where (?='' or f.district=?)
                group by r.category order by total desc
                """, scope, scope);
        List<Map<String, Object>> districts = rows("""
                select f.district, count(*) as farmers, coalesce(sum(f.total_acreage),0) as acreage,
                       count(*) filter (where upper(coalesce(f.kyc_status,'')) in ('VERIFIED','APPROVED','MASTER_VERIFIED')) as verified
                from farmer_profiles f where (?='' or f.district=?) group by f.district order by f.district
                """, scope, scope);
        return ApiResponse.ok(Map.ofEntries(Map.entry("profile", profile), Map.entry("roleCounts", counts),
                Map.entry("activity", activity), Map.entry("requests", requests), Map.entry("pendingRequests", open),
                Map.entry("openAudits", audits), Map.entry("activeAdvisories", advisories), Map.entry("farmerStats", stats),
                Map.entry("issues", issues), Map.entry("districtPerformance", districts), Map.entry("districts", districts())));
    }

    @GetMapping("/accounts")
    public ApiResponse<List<Map<String, Object>>> accounts(Authentication auth,
            @RequestParam(defaultValue = "all") String role) {
        admin(auth);
        return ApiResponse.ok(rows("""
                select u.id, coalesce(f.full_name,u.full_name) as name, u.email, coalesce(u.phone,u.mobile_number) as phone,
                       u.role, f.farmer_code, e.emp_code as employee_id, coalesce(f.district,e.assigned_district) as district,
                       f.kyc_status, u.active, u.status, u.created_at
                from users u left join farmer_profiles f on f.user_id=u.id
                left join employee_profiles e on e.user_id=u.id
                where (?='all' or upper(u.role)=upper(?)) order by u.id desc limit 200
                """, role, role));
    }

    @GetMapping("/farmer-directory")
    public ApiResponse<Map<String, Object>> directory(Authentication auth,
            @RequestParam(defaultValue = "") String district, @RequestParam(defaultValue = "") String search,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        admin(auth);
        int limit = Math.max(1, Math.min(200, size));
        long offset = (long)Math.max(0, page) * limit;
        String term = search.strip().toLowerCase(Locale.ROOT);
        String scope = district.strip();
        String where = """
                from farmer_profiles f join users u on u.id=f.user_id
                where (?='' or f.district=?) and (?='' or strpos(lower(concat_ws(' ', f.full_name, f.farmer_code, f.village)),?)>0)
                """;
        Map<String, Object> stats = rows("""
                select count(*) as total,
                       count(*) filter (where upper(coalesce(f.kyc_status,'')) in ('VERIFIED','APPROVED','MASTER_VERIFIED')) as verified,
                       count(*) filter (where upper(coalesce(f.kyc_status,'')) not in ('VERIFIED','APPROVED','MASTER_VERIFIED')) as pending,
                       count(*) filter (where not u.active or u.status in ('SUSPENDED','FLAGGED')) as suspended
                """ + where, scope, scope, term, term).getFirst();
        List<Map<String, Object>> farmers = rows("""
                select f.id, f.user_id, f.full_name as name, f.farmer_code, f.district, f.village, f.taluk,
                       f.total_acreage, f.kyc_status, f.rtc_survey_no, f.bank_name, f.bank_last4, f.dbt_enabled,
                       (f.agristack_id is not null) as agristack_linked, u.active, u.status, u.created_at,
                       (select string_agg(distinct c.crop_name, ', ') from crop_cycles c where c.farmer_id=f.id) as crops,
                       (select coalesce(sum(case when t.tx_type='INCOME' then t.amount_inr when t.tx_type='EXPENSE' then -t.amount_inr else 0 end),0)
                        from transactions t where t.farmer_id=f.id) as net_ledger
                """ + where + " order by f.id desc limit ? offset ?", scope, scope, term, term, limit, offset);
        return ApiResponse.ok(Map.of("items", farmers, "stats", stats, "districts", districts(), "page", Math.max(0, page), "size", limit));
    }

    @PostMapping("/farmer-directory/{id}/decision")
    @Transactional
    public ApiResponse<?> farmerDecision(Authentication auth, HttpServletRequest http, @PathVariable long id,
            @RequestBody Map<String, String> body) {
        User actor = admin(auth);
        String reason = reason(body);
        String decision = Objects.toString(body.get("decision"), "");
        Map<String, Object> target = rows("""
                select f.user_id, f.kyc_status, u.status from farmer_profiles f join users u on u.id=f.user_id
                where f.id=? and u.role='FARMER' for update of f,u
                """, id).stream().findFirst().orElseThrow(() -> new IllegalArgumentException("Farmer not found"));
        long userId = ((Number) target.get("user_id")).longValue();
        String old;
        String next;
        if ("APPROVE_KYC".equals(decision)) {
            old = Objects.toString(target.get("kyc_status"), "");
            next = "VERIFIED";
            db.update("update farmer_profiles set kyc_status=? where id=?", next, id);
        } else if ("SUSPEND".equals(decision) || "REACTIVATE".equals(decision)) {
            old = Objects.toString(target.get("status"), "");
            next = "SUSPEND".equals(decision) ? "SUSPENDED" : "ACTIVE";
            db.update("update users set status=?, active=?, token_version=token_version+1, updated_at=current_timestamp where id=?",
                    next, "ACTIVE".equals(next), userId);
        } else throw new IllegalArgumentException("Unknown decision");
        audit.append(actor.getId(), actor.getRole(), actor.getFullName(), userId, decision,
                "FARMER_PROFILE", Long.toString(id), old, next, reason, http.getRemoteAddr());
        return ApiResponse.ok(Map.of("status", next));
    }

    @GetMapping("/future-plan")
    public ApiResponse<Map<String, Object>> futurePlan(Authentication auth) {
        admin(auth);
        List<Map<String, Object>> goals = rows("""
                select target_season, target_year, recommended_crop as crop_name,
                       count(distinct farmer_id) as farmer_count, coalesce(sum(acreage),0) as acreage,
                       coalesce(sum(projected_yield_qtl),0) as projected_yield_qtl,
                       coalesce(sum(seed_budget+fertilizer_budget+irrigation_budget+labor_budget),0) as planned_input_cost_inr
                from future_goals group by target_season,target_year,recommended_crop order by target_year desc,target_season,recommended_crop
                """);
        List<Map<String, Object>> storage = rows("""
                select h.id,h.block,h.hub_name as facility_name,h.total_capacity_qtl,coalesce((select sum(b.quantity_qtl) from cold_storage_bookings b where b.hub_id=h.id and b.status='BOOKED' and b.end_date>=current_date),0) as booked_qtl from cold_storage_hubs h order by h.hub_name
                """);
        List<Map<String, Object>> advisories = rows("""
                select id, category as title, category, target_crop as crop, target_block as district,
                       status, created_at, scheduled_at from advisories order by created_at desc limit 100
                """);
        return ApiResponse.ok(Map.of("goals", goals, "storage", storage, "advisories", advisories));
    }

    @PostMapping("/advisories")
    public ApiResponse<?> publishAdvisory(Authentication auth, HttpServletRequest http, @RequestBody Map<String,String> body) {
        User actor = admin(auth);
        String district = clean(body.get("district"),140);
        String crop = clean(body.get("crop"),140);
        String category = clean(body.get("category"),80);
        String message = clean(body.get("message"),250);
        String code = "ADV-" + UUID.randomUUID().toString().replace("-", "").substring(0,24);
        long recipients = count("select count(*) from farmer_profiles f join users u on u.id=f.user_id where u.active=true and (?='ALL' or f.district=?) and (?='ALL' or exists(select 1 from crop_cycles c where c.farmer_id=f.id and lower(c.crop_name)=lower(?)))", district, district, crop, crop);
        db.update("""
                insert into advisories(advisory_code,created_by,target_block,target_crop,category,message_en,channels_json,est_recipients,status)
                values (?,?,?,?,?,?,cast('["APP"]' as jsonb),?,'BROADCAST')
                """, code, actor.getId(), district, crop, category, message, recipients);
        audit.append(actor.getId(),actor.getRole(),actor.getFullName(),null,"BROADCAST","ADVISORY",code,null,"BROADCAST","App notice published",http.getRemoteAddr());
        return ApiResponse.ok(Map.of("code",code,"recipients",recipients));
    }

    @GetMapping("/reports")
    public ApiResponse<Map<String, Object>> reports(Authentication auth, @RequestParam(defaultValue = "") String district,
            @RequestParam(defaultValue = "0") int year) {
        admin(auth);
        String scope = district.strip();
        List<Map<String, Object>> financials = rows("""
                select extract(year from t.tx_date)::int as year,
                       coalesce(sum(t.amount_inr) filter(where t.tx_type='INCOME'),0) as revenue_inr,
                       coalesce(sum(t.amount_inr) filter(where t.tx_type='EXPENSE'),0) as cost_inr
                from transactions t join farmer_profiles f on f.id=t.farmer_id
                where (?='' or f.district=?) and (?=0 or extract(year from t.tx_date)=?)
                group by extract(year from t.tx_date) order by year
                """, scope,scope,year,year);
        List<Map<String, Object>> mix = rows("""
                select r.category,r.status,count(*) as total from present_requirements r
                join farmer_profiles f on f.id=r.farmer_id
                where (?='' or f.district=?) and (?=0 or extract(year from r.created_at)=?)
                group by r.category,r.status order by r.category,r.status
                """,scope,scope,year,year);
        Map<String, Object> metrics = new LinkedHashMap<>(rows("""
                select coalesce(sum(c.actual_yield_qtl),0) as yield_qtl,
                       count(*) filter(where c.actual_yield_qtl is not null) as recorded_crops
                from crop_cycles c join farmer_profiles f on f.id=c.farmer_id
                where (?='' or f.district=?) and (?=0 or c.year=?)
                """,scope,scope,year,year).getFirst());
        Map<String,Object> auditMetrics = rows("""
                select avg(extract(epoch from (a.created_at-r.created_at))/86400.0) as avg_audit_days,
                       count(*) as approved_audits
                from record_update_requests r join farmer_profiles f on f.id=r.farmer_id
                join lateral (select min(created_at) as created_at from audit_logs
                              where action='UNLOCK_RECORD' and entity_id=r.audit_code and created_at>=r.created_at) a
                              on a.created_at is not null
                where (?='' or f.district=?) and (?=0 or extract(year from a.created_at)=?)
                """,scope,scope,year,year).getFirst();
        metrics.putAll(auditMetrics);
        metrics.put("recovered_claims", rows("""
                select coalesce(sum(p.recovered_inr),0) as total from past_problems p
                join farmer_profiles f on f.id=p.farmer_id where (?='' or f.district=?) and (?=0 or p.year=?)
                """,scope,scope,year,year).getFirst().get("total"));
        metrics.put("export_count",count("select count(*) from audit_logs where action='EXPORT_REPORT'"));
        List<Map<String, Object>> history = rows("""
                select actor_name as generated_by, entity_id as format, reason as scope, created_at
                from audit_logs where action='EXPORT_REPORT' order by created_at desc limit 100
                """);
        return ApiResponse.ok(Map.of("financials",financials,"requests",mix,"metrics",metrics,"history",history,"districts",districts()));
    }

    @PostMapping("/exports")
    public ApiResponse<?> recordExport(Authentication auth, HttpServletRequest http, @RequestBody Map<String,String> body) {
        User actor = admin(auth);
        String format = clean(body.get("format"),12);
        if (!Set.of("CSV","PDF").contains(format)) throw new IllegalArgumentException("Unsupported export format");
        String kind = clean(body.get("kind"),30);
        if (!Set.of("REPORT","REGISTRY","AUDIT").contains(kind)) throw new IllegalArgumentException("Unsupported export");
        String scope = clean(body.get("scope"),300);
        audit.append(actor.getId(),actor.getRole(),actor.getFullName(),null,"EXPORT_"+kind,"ADMIN_EXPORT",format,null,null,scope,http.getRemoteAddr());
        return ApiResponse.ok("Export recorded", Map.of("format",format));
    }


    @PostMapping("/requests/{id}/decision")
    @Transactional
    public ApiResponse<?> decide(Authentication auth, HttpServletRequest http, @PathVariable long id,
                                  @RequestBody Map<String,String> body) {
        User actor = admin(auth);
        String note = reason(body);
        String action = clean(body.get("action"),20);
        Long officer = null;
        if ("ASSIGN".equals(action)) {
            officer = Long.valueOf(body.get("officer"));
            if (count("select count(*) from users where id=? and active and status='ACTIVE' and role in ('FIELD_OFFICER','AGRONOMIST')",officer)!=1)
                throw new IllegalArgumentException("Select an active field officer or agronomist");
        } else if (!"APPROVE".equals(action)) throw new IllegalArgumentException("Unknown decision");
        String next = officer == null ? "APPROVED" : "ASSIGNED";
        int changed = db.update("update present_requirements set status=?,assigned_officer_id=coalesce(?,assigned_officer_id),office_response=? where id=? and status=? and status in ('REQUESTED','PRE_VERIFIED','HOLD_INFO','ASSIGNED','PENDING','IN_REVIEW')",
                next,officer,note,id,body.get("status"));
        if (changed!=1) throw new IllegalArgumentException("Request changed or closed");
        audit.append(actor.getId(),actor.getRole(),actor.getFullName(),officer,action,"PRESENT_REQUIREMENT",
                Long.toString(id),body.get("status"),next,note,http.getRemoteAddr());
        return ApiResponse.ok(Map.of("status",next));
    }

    @PostMapping("/hubs/{id}/capacity")
    @Transactional
    public ApiResponse<?> capacity(Authentication auth,HttpServletRequest http,@PathVariable long id,
                                   @RequestBody Map<String,String> body) {
        User actor=admin(auth);
        var capacity=new java.math.BigDecimal(body.get("capacity"));
        if (db.update("update cold_storage_hubs set total_capacity_qtl=?,updated_at=current_timestamp where id=? and total_capacity_qtl<? and booked_qtl<=?",capacity,id,capacity,capacity)!=1)
            throw new IllegalArgumentException("Increase the existing capacity");
        audit.append(actor.getId(),actor.getRole(),actor.getFullName(),null,"EXPAND_CAPACITY","HUB",
                Long.toString(id),null,capacity.toPlainString(),reason(body),http.getRemoteAddr());
        return ApiResponse.ok(Map.of("capacity",capacity));
    }

    @GetMapping("/benchmarks")
    public ApiResponse<?> benchmarks(Authentication auth) {
        admin(auth);
        return ApiResponse.ok(rows("select commodity,season,price from portal_msp order by updated_at desc,commodity"));
    }

    @PostMapping("/benchmarks")
    @Transactional
    public ApiResponse<?> benchmark(Authentication auth,HttpServletRequest http,@RequestBody Map<String,String> body) {
        User actor=admin(auth);
        String commodity=clean(body.get("commodity"),100).toUpperCase(Locale.ROOT);
        String season=clean(body.get("season"),40).toUpperCase(Locale.ROOT);
        var price=new java.math.BigDecimal(body.get("price"));
        db.update("insert into portal_msp(commodity,season,price) values(?,?,?) on conflict(commodity,season) do update set price=excluded.price,updated_at=current_timestamp",commodity,season,price);
        audit.append(actor.getId(),actor.getRole(),actor.getFullName(),null,"SAVE_MSP","MARKET",season,null,
                commodity+" "+price,reason(body),http.getRemoteAddr());
        return ApiResponse.ok(Map.of("price",price));
    }

    private List<Map<String,Object>> districts() {
        return rows("select distinct district from farmer_profiles where district is not null and district<>'' order by district");
    }
    private List<Map<String,Object>> rows(String sql, Object... args) { return db.queryForList(sql,args); }
    private long count(String sql, Object... args) { return Objects.requireNonNull(db.queryForObject(sql,Long.class,args)); }

    private User admin(Authentication auth) {
        if (auth == null || !(auth.getPrincipal() instanceof User actor) || !RoleHierarchy.isAdmin(actor.getRole()))
            throw new org.springframework.security.access.AccessDeniedException("Administrator role required");
        return actor;
    }

    private String reason(Map<String,String> body) { return clean(body.get("reason"),500); }
    private String clean(String value, int max) {
        if(value==null || value.isBlank() || value.strip().length()>max)
            throw new IllegalArgumentException("Required field is missing or too long");
        return value.strip();
    }
}
