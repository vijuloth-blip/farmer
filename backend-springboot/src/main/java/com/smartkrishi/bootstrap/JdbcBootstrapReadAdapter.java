package com.smartkrishi.bootstrap;

import com.smartkrishi.common.RoleHierarchy;
import com.smartkrishi.model.User;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

/** Neon/PostgreSQL adapter for the small set of counters needed on initial paint. */
@Component
public class JdbcBootstrapReadAdapter implements BootstrapReadPort {
    private final JdbcTemplate db;

    public JdbcBootstrapReadAdapter(JdbcTemplate db) {
        this.db = db;
    }

    @Override
    public Map<String, Object> load(User user) {
        String role = user.getRole();
        Map<String, Object> summary;
        List<String> menuKeys;
        List<String> permissions;
        if (RoleHierarchy.isFarmer(role)) {
            summary = db.queryForMap("""
                    with f as (select id,total_acreage from farmer_profiles where user_id=? limit 1)
                    select coalesce((select total_acreage from f),0) as acreage,
                           coalesce((select count(*) from crop_cycles c where c.farmer_id=(select id from f) and not c.is_locked),0) as active_crops,
                           coalesce((select sum(t.amount_inr) from transactions t where t.farmer_id=(select id from f) and t.tx_type='INCOME'),0) as revenue,
                           coalesce((select sum(t.amount_inr) from transactions t where t.farmer_id=(select id from f) and t.tx_type='EXPENSE'),0) as expenses,
                           coalesce((select count(*) from present_requirements r where r.farmer_id=(select id from f)
                             and upper(r.status) not in ('APPROVED','REJECTED','RESOLVED','CLOSED','CANCELLED','FULFILLED')),0) as open_requests
                    """, user.getId());
            menuKeys = List.of("overview", "crops", "history", "requirements", "future", "ledger", "market", "guidance", "profile");
            permissions = List.of("farmer:read", "farmer:write");
        } else if (RoleHierarchy.isStaff(role) && !RoleHierarchy.isAdmin(role)) {
            summary = db.queryForMap("""
                    select (select count(*) from farmer_profiles f where lower(f.district)=lower(e.assigned_district)
                              and (e.assigned_block is null or e.assigned_block='' or lower(coalesce(f.taluk,''))=lower(e.assigned_block))) as assigned_farmers,
                           (select count(*) from field_inspections i where i.employee_id=e.id and i.visit_timestamp::date=current_date) as inspections_today,
                           (select count(*) from present_requirements r where r.assigned_officer_id=u.id
                              and upper(r.status) not in ('APPROVED','REJECTED','RESOLVED','CLOSED','CANCELLED','FULFILLED')) as open_requests,
                           (select count(*) from support_tickets t where t.assigned_employee_id=e.id and t.status<>'RESOLVED') as open_tickets
                    from users u left join employee_profiles e on e.user_id=u.id where u.id=?
                    """, user.getId());
            menuKeys = List.of("overview", "farmers", "inspections", "queue", "tickets", "mandi-entry", "soil-labs", "reports", "profile");
            permissions = List.of("employee:territory:read", "employee:assigned:write");
        } else if (RoleHierarchy.isAdmin(role)) {
            summary = db.queryForMap("""
                    select (select count(*) from users u where u.active and upper(u.status)='ACTIVE') as registered_accounts,
                           (select count(*) from users u where u.active and upper(u.status)='ACTIVE' and upper(u.role)='FARMER') as farmers,
                           (select count(*) from users u where u.active and upper(u.status)='ACTIVE'
                              and upper(u.role) in ('FIELD_OFFICER','AGRONOMIST','MANDI_OPERATOR','SOIL_LAB_TECH','BLOCK_OFFICER')) as employees,
                           (select count(*) from present_requirements r where upper(r.status) not in ('APPROVED','REJECTED','RESOLVED','CLOSED','CANCELLED','FULFILLED')) as open_requests,
                           (select count(*) from record_update_requests r where upper(r.status) not in ('APPROVED','REJECTED','RESOLVED','CLOSED')) as open_audits,
                           (select count(*) from advisories a where a.status='BROADCAST') as active_advisories
                    """);
            menuKeys = List.of("overview", "farmers", "past-audits", "requirements", "future-plan", "market", "reports", "roles-logs", "security", "settings");
            permissions = List.of("admin:governance", "admin:security", "admin:reports");
        } else {
            throw new SecurityException("Unsupported portal role");
        }
        return Map.of(
                "user", Map.of("id", user.getId(), "role", role,
                        "name", user.getFullName() == null ? "" : user.getFullName(),
                        "email", user.getEmail() == null ? "" : user.getEmail(),
                        "usernameCode", user.getUsernameCode() == null ? "" : user.getUsernameCode()),
                "role", role,
                "permissions", permissions,
                "menuKeys", menuKeys,
                "summary", summary);
    }
}
