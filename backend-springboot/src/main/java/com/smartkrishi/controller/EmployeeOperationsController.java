package com.smartkrishi.controller;

import com.smartkrishi.audit.AuditLogService;
import com.smartkrishi.common.ApiResponse;
import com.smartkrishi.common.RoleHierarchy;
import com.smartkrishi.model.User;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/v1")
public class EmployeeOperationsController {
    private final JdbcTemplate db;
    private final AuditLogService audit;
    private static final String SCOPE = """
        exists (select 1 from employee_profiles ep join employee_territory_villages ev
          on ev.employee_id=ep.id and ev.active=true
          where ep.id=? and ep.active=true and lower(ep.assigned_district)=lower(f.district)
          and lower(ev.village_name)=lower(f.village))
        """;

    public EmployeeOperationsController(JdbcTemplate db, AuditLogService audit) {this.db=db;this.audit=audit;}
    private record Staff(User user,long id,String district){}
    private Staff staff(User u,String... roles) {
        if(u==null||!RoleHierarchy.STAFF_ROLES.contains(u.getRole())||(roles.length>0&&!Arrays.asList(roles).contains(u.getRole())))
            throw new AccessDeniedException("Employee role is not authorized");
        var p=one("select id,assigned_district from employee_profiles where user_id=? and active=true",u.getId());
        return new Staff(u,((Number)p.get("id")).longValue(),Objects.toString(p.get("assigned_district"),""));
    }
    private List<Map<String,Object>> rows(String sql,Object... args){return db.queryForList(sql,args);}
    private Map<String,Object> one(String sql,Object...args){return rows(sql,args).stream().findFirst().orElseThrow(()->new AccessDeniedException("Record unavailable in your territory"));}
    private long integer(Map<String,String> b,String k){try{return Long.parseLong(b.get(k));}catch(Exception e){throw new IllegalArgumentException("Valid "+k+" required");}}
    private String field(Map<String,String>b,String k,int max){
        String v=Objects.toString(b.get(k),"").strip();
        if(v.isEmpty()||v.length()>max)throw new IllegalArgumentException("Check "+k+" (maximum "+max+" characters)");
        return v;
    }
    private BigDecimal number(Map<String,String>b,String k,String min,String max){
        try {var v=new BigDecimal(b.get(k));if(v.compareTo(new BigDecimal(min))<0||v.compareTo(new BigDecimal(max))>0)throw new NumberFormatException();return v;}
        catch(Exception e){throw new IllegalArgumentException("Invalid "+k);}
    }
    private String code(String prefix){return prefix+UUID.randomUUID().toString().replace("-","").substring(0,24);}
    private void log(Staff s,HttpServletRequest http,String action,String entity,String id,String note){
        audit.append(s.user.getId(),s.user.getRole(),s.user.getUsernameCode(),null,action,entity,id,null,null,note,http.getRemoteAddr());
    }
    private void farmer(Staff s,long id){one("select f.id from farmer_profiles f where f.id=? and "+SCOPE,id,s.id);}
    private Long plot(long farmer,Map<String,String> b){
        if(b.get("plot")==null||b.get("plot").isBlank())return null;
        long id=integer(b,"plot");one("select id from plots where id=? and farmer_id=?",id,farmer);return id;
    }
    private Map<String,Object> profile(Staff s){
        return one("""
            select e.id,e.emp_code,e.full_name as name,e.assigned_district as district,e.assigned_block as block,
                   u.role,u.email,u.preferred_lang,
                   coalesce(p.gps_cache,false) as gps_cache,coalesce(p.photo_compression,true) as photo_compression
            from employee_profiles e join users u on u.id=e.user_id left join employee_preferences p on p.user_id=u.id
            where e.id=?
            """,s.id);
    }
    private Map<String,Object> farmerCounts(Staff s){
        if(s.user.getRole().equals("MANDI_OPERATOR"))return Map.of("assigned",0,"verified",0,"pending",0,"acres",0);
        return one("""
            select count(*) as assigned,count(*) filter(where f.kyc_status='VERIFIED') as verified,
              count(*) filter(where coalesce(f.kyc_status,'PENDING_SCAN')<>'VERIFIED') as pending,
              coalesce(sum(f.total_acreage),0) as acres from farmer_profiles f where """+SCOPE,s.id);
    }
    @GetMapping("/employee/field-dashboard")
    public ApiResponse<?> dashboard(@AuthenticationPrincipal User u){
        Staff s=staff(u);
        var visits=rows("select i.visit_code,i.audit_type,i.status,i.visit_timestamp,f.full_name as farmer_name from field_inspections i join farmer_profiles f on f.id=i.farmer_id where i.employee_id=? and "+SCOPE+" and i.visit_timestamp::date=current_date order by i.visit_timestamp",s.id,s.id);
        var workload=rows("select i.visit_timestamp::date as day,count(*) as visits,count(*) filter(where i.status='AUDIT_FILED') as completed from field_inspections i join farmer_profiles f on f.id=i.farmer_id where i.employee_id=? and "+SCOPE+" and i.visit_timestamp>=current_date-6 group by day order by day",s.id,s.id);
        return ApiResponse.ok(Map.of("profile",profile(s),"counts",farmerCounts(s),"visits",visits,"requests",present(s),"tickets",ticketsFor(s),"workload",workload));
    }
    @GetMapping("/employee/farmers")
    public ApiResponse<?> farmers(@AuthenticationPrincipal User u){
        Staff s=staff(u,"FIELD_OFFICER","BLOCK_OFFICER","AGRONOMIST","SOIL_LAB_TECH");
        var farmers=rows("select f.id,f.full_name as name,f.farmer_code,f.village,f.district,f.total_acreage,f.kyc_status,f.aadhaar_last4,f.bank_last4,f.rtc_survey_no,(select string_agg(distinct c.crop_name,', ') from crop_cycles c where c.farmer_id=f.id) as crops from farmer_profiles f where "+SCOPE+" order by f.full_name limit 250",s.id);
        var plots=rows("select p.id,p.farmer_id,p.plot_name,p.acreage,p.soil_type,p.soil_ph from plots p join farmer_profiles f on f.id=p.farmer_id where "+SCOPE+" order by p.plot_name limit 500",s.id);
        return ApiResponse.ok(Map.of("farmers",farmers,"plots",plots,"counts",farmerCounts(s)));
    }
    @PostMapping("/employee/farmers/{id}/kyc-review")
    @Transactional
    public ApiResponse<?> kyc(@AuthenticationPrincipal User u,@PathVariable long id,@RequestBody Map<String,String>b,HttpServletRequest http){
        Staff s=staff(u,"FIELD_OFFICER","BLOCK_OFFICER");farmer(s,id);
        String decision=field(b,"decision",20),note=field(b,"remarks",500);
        boolean a="true".equals(b.get("aadhaar")),r="true".equals(b.get("rtc")),d="true".equals(b.get("dbt"));
        if(!Set.of("VERIFIED","REUPLOAD_REQUIRED").contains(decision)||("VERIFIED".equals(decision)&&!(a&&r&&d)))throw new IllegalArgumentException("Confirm all three checks before verification");
        db.update("update farmer_profiles set kyc_status=? where id=?",decision,id);
        db.update("insert into kyc_reviews(farmer_id,reviewed_by,aadhaar_match,rtc_match,dbt_passbook_match,decision,remarks) values(?,?,?,?,?,?,?)",id,u.getId(),a,r,d,decision.equals("VERIFIED")?"APPROVED":"REUPLOAD",note);
        log(s,http,"VERIFY_KYC","FARMER_PROFILE",Long.toString(id),decision+" "+note);
        return ApiResponse.ok(Map.of("status",decision));
    }
    @GetMapping("/employee/inspections")
    public ApiResponse<?> inspections(@AuthenticationPrincipal User u){
        Staff s=staff(u,"FIELD_OFFICER","BLOCK_OFFICER","AGRONOMIST","SOIL_LAB_TECH");
        return ApiResponse.ok(rows("select i.*,f.full_name as farmer_name,p.plot_name from field_inspections i join farmer_profiles f on f.id=i.farmer_id left join plots p on p.id=i.plot_id where i.employee_id=? and "+SCOPE+" order by i.visit_timestamp desc limit 250",s.id,s.id));
    }
    @PostMapping("/employee/inspections")
    @Transactional
    public ApiResponse<?> inspection(@AuthenticationPrincipal User u,@RequestBody Map<String,String>b,HttpServletRequest http){
        Staff s=staff(u,"FIELD_OFFICER","BLOCK_OFFICER","AGRONOMIST","SOIL_LAB_TECH");
        String offline=field(b,"clientId",80);
        var existing=rows("select id from field_inspections where client_offline_id=? and employee_id=?",offline,s.id);
        if(!existing.isEmpty())return ApiResponse.ok(existing.getFirst());
        long f=integer(b,"farmer");farmer(s,f);Long p=plot(f,b);
        String type=field(b,"type",100),note=field(b,"notes",1000);
        if(u.getRole().equals("SOIL_LAB_TECH")&&!type.equals("SOIL_SAMPLE"))throw new AccessDeniedException("Soil sample pickup only");
        String latText=b.getOrDefault("lat","").strip(),lngText=b.getOrDefault("lng","").strip();
        if(latText.isBlank()!=lngText.isBlank())throw new IllegalArgumentException("Provide both GPS coordinates or leave both empty");
        BigDecimal lat=latText.isBlank()?null:number(b,"lat","-90","90"),lng=lngText.isBlank()?null:number(b,"lng","-180","180");
        String photo=b.getOrDefault("photo","");
        if(!photo.isBlank()&&(!photo.matches("data:image/(jpeg|webp);base64,[A-Za-z0-9+/=]+")||photo.length()>478000||Base64.getDecoder().decode(photo.substring(photo.indexOf(',')+1)).length>350*1024))throw new IllegalArgumentException("Compressed JPEG/WebP photo must be under 350 KB");
        String code=code("INS-");
        var result=rows("insert into field_inspections(visit_code,employee_id,farmer_id,plot_id,audit_type,gps_lat,gps_lng,severity_score,est_loss_pct,est_loss_inr,notes,status,client_offline_id) values(?,?,?,?,?,?,?,?,?,?,?,'AUDIT_FILED',?) on conflict(client_offline_id) do nothing returning id",code,s.id,f,p,type,lat,lng,number(b,"severity","0","10").intValueExact(),number(b,"loss","0","100"),number(b,"cost","0","9999999999"),note,offline);
        if(result.isEmpty())return ApiResponse.ok(one("select id from field_inspections where client_offline_id=? and employee_id=?",offline,s.id));
        Object id=result.getFirst().get("id");
        if(!photo.isBlank())db.update("insert into inspection_photos(inspection_id,file_url,size_kb,gps_lat,gps_lng) values(?,?,?,?,?)",id,photo,photo.length()*3/4/1024,lat,lng);
        log(s,http,"SUBMIT_INSPECTION","FIELD_INSPECTION",code,type);return ApiResponse.ok(Map.of("id",id,"code",code));
    }
    @GetMapping("/employee/inspections/{id}/photos")
    public ApiResponse<?> photos(@AuthenticationPrincipal User u,@PathVariable long id){
        Staff s=staff(u,"FIELD_OFFICER","BLOCK_OFFICER","AGRONOMIST","SOIL_LAB_TECH");
        one("select i.id from field_inspections i join farmer_profiles f on f.id=i.farmer_id where i.id=? and i.employee_id=? and "+SCOPE,id,s.id,s.id);
        return ApiResponse.ok(rows("select file_url,size_kb,captured_at from inspection_photos where inspection_id=?",id));
    }
    private List<Map<String,Object>> present(Staff s){
        if(!Set.of("FIELD_OFFICER","BLOCK_OFFICER","AGRONOMIST").contains(s.user.getRole()))return List.of();
        return rows("select r.id,r.req_code,r.title,r.category,r.priority,r.status,r.est_cost_inr,r.notes,r.quantity,r.created_at,f.full_name as farmer_name,f.village,p.plot_name,r.depot_name from present_requirements r join farmer_profiles f on f.id=r.farmer_id left join plots p on p.id=r.plot_id where (r.assigned_officer_id is null or r.assigned_officer_id=?) and "+SCOPE+" order by case r.priority when 'URGENT' then 0 when 'HIGH' then 1 else 2 end,r.created_at desc limit 250",s.user.getId(),s.id);
    }
    @GetMapping("/employee/requests")
    public ApiResponse<?> requests(@AuthenticationPrincipal User u){
        Staff s=staff(u,"FIELD_OFFICER","BLOCK_OFFICER","AGRONOMIST");
        var past=u.getRole().equals("AGRONOMIST")?List.of():rows("select r.id,r.audit_code,r.field_name,r.old_value,r.requested_value,r.reason,r.status,r.created_at,f.full_name as farmer_name,f.village from record_update_requests r join farmer_profiles f on f.id=r.farmer_id where "+SCOPE+" order by r.created_at desc limit 250",s.id);
        return ApiResponse.ok(Map.of("present",present(s),"past",past));
    }
    @PostMapping("/employee/requests/{type}/{id}/verify")
    @Transactional
    public ApiResponse<?> verify(@AuthenticationPrincipal User u,@PathVariable String type,@PathVariable long id,@RequestBody Map<String,String>b,HttpServletRequest http){
        Staff s=staff(u,"FIELD_OFFICER","BLOCK_OFFICER","AGRONOMIST");String decision=field(b,"decision",10),note=field(b,"notes",500),expected=field(b,"status",30);
        if(!Set.of("FORWARD","HOLD").contains(decision))throw new IllegalArgumentException("Choose forward or hold");
        int changed;
        if(type.equals("present")){
            one("select r.id from present_requirements r join farmer_profiles f on f.id=r.farmer_id where r.id=? and (r.assigned_officer_id is null or r.assigned_officer_id=?) and "+SCOPE,id,u.getId(),s.id);
            if(!Set.of("REQUESTED","ASSIGNED","HOLD_INFO","IN_REVIEW").contains(expected))throw new IllegalArgumentException("Request already reviewed");
            changed=db.update("update present_requirements set status=?,office_response=?,assigned_officer_id=? where id=? and status=? and (assigned_officer_id is null or assigned_officer_id=?)",decision.equals("FORWARD")?"PRE_VERIFIED":"HOLD_INFO",note,u.getId(),id,expected,u.getId());
        }else if(type.equals("past")&&!u.getRole().equals("AGRONOMIST")){
            one("select r.id from record_update_requests r join farmer_profiles f on f.id=r.farmer_id where r.id=? and "+SCOPE,id,s.id);
            if(!Set.of("PENDING_REVIEW","HOLD_INFO","FIELD_CHECK").contains(expected))throw new IllegalArgumentException("Audit already reviewed");
            changed=db.update("update record_update_requests set status=?,pre_verified_by=?,review_comment=?,version=version+1 where id=? and status=?",decision.equals("FORWARD")?"PRE_VERIFIED":"HOLD_INFO",u.getId(),note,id,expected);
        }else throw new AccessDeniedException("Unsupported request type");
        if(changed!=1)throw new IllegalArgumentException("Refresh the request; it changed");
        db.update("insert into request_verifications(target_type,target_id,employee_id,decision,notes) values(?,?,?,?,?)",type,id,s.id,decision,note);
        log(s,http,"PRE_VERIFY_REQUEST",type,Long.toString(id),decision+" "+note);return ApiResponse.ok(Map.of("decision",decision));
    }
    @GetMapping("/employee/requests/{type}/{id}/proof")
    public ApiResponse<?> requestProof(@AuthenticationPrincipal User u,@PathVariable String type,@PathVariable long id){
        Staff s=staff(u,"FIELD_OFFICER","BLOCK_OFFICER","AGRONOMIST");
        if("present".equals(type))return ApiResponse.ok(one("select coalesce(r.attachment_url,'') as attachment from present_requirements r join farmer_profiles f on f.id=r.farmer_id where r.id=? and (r.assigned_officer_id is null or r.assigned_officer_id=?) and "+SCOPE,id,u.getId(),s.id));
        if("past".equals(type)&&!u.getRole().equals("AGRONOMIST"))return ApiResponse.ok(one("select coalesce(r.proof_url,'') as attachment from record_update_requests r join farmer_profiles f on f.id=r.farmer_id where r.id=? and "+SCOPE,id,s.id));
        throw new AccessDeniedException("Unavailable proof");
    }
    private List<Map<String,Object>> ticketsFor(Staff s){
        if(s.user.getRole().equals("MANDI_OPERATOR"))return List.of();
        String soil=s.user.getRole().equals("SOIL_LAB_TECH")?" and t.category='SOIL'":"";
        return rows("select t.*,f.full_name as farmer_name,f.village,f.farmer_code,p.plot_name,p.acreage,p.soil_ph from support_tickets t join farmer_profiles f on f.id=t.farmer_id left join plots p on p.id=t.plot_id where (t.assigned_employee_id is null or t.assigned_employee_id=?) and "+SCOPE+soil+" order by case t.priority when 'URGENT' then 0 when 'HIGH' then 1 else 2 end,t.created_at desc limit 250",s.id,s.id);
    }
    @GetMapping("/employee/tickets")
    public ApiResponse<?> tickets(@AuthenticationPrincipal User u){return ApiResponse.ok(ticketsFor(staff(u,"FIELD_OFFICER","BLOCK_OFFICER","AGRONOMIST","SOIL_LAB_TECH")));}
    private void ticket(Staff s,long id){
        one("select t.id from support_tickets t join farmer_profiles f on f.id=t.farmer_id where t.id=? and (t.assigned_employee_id is null or t.assigned_employee_id=?) and "+SCOPE+(s.user.getRole().equals("SOIL_LAB_TECH")?" and t.category='SOIL'":""),id,s.id,s.id);
    }
    private List<Map<String,Object>> thread(long id){return rows("select m.id,m.original_text,m.translated_text,m.source_lang,m.created_at,u.role as sender_role from ticket_messages m join users u on u.id=m.sender_user_id where m.ticket_id=? order by m.created_at,m.id limit 200",id);}
    @GetMapping("/employee/tickets/{id}/messages")
    public ApiResponse<?> messages(@AuthenticationPrincipal User u,@PathVariable long id){
        Staff s=staff(u,"FIELD_OFFICER","BLOCK_OFFICER","AGRONOMIST","SOIL_LAB_TECH");ticket(s,id);return ApiResponse.ok(thread(id));
    }
    @PostMapping("/employee/tickets/{id}/action")
    @Transactional
    public ApiResponse<?> ticketAction(@AuthenticationPrincipal User u,@PathVariable long id,@RequestBody Map<String,String>b,HttpServletRequest http){
        Staff s=staff(u,"FIELD_OFFICER","BLOCK_OFFICER","AGRONOMIST","SOIL_LAB_TECH");ticket(s,id);
        String action=field(b,"action",20),note=field(b,"message",1200);
        String next=switch(action){case "REPLY"->"AWAITING_FARMER";case "ESCALATE"->"ESCALATED";case "RESOLVE"->"RESOLVED";default->throw new IllegalArgumentException("Unknown ticket action");};
        if(db.update("update support_tickets set status=?,assigned_employee_id=?,resolved_at=case when ?='RESOLVED' then current_timestamp else null end where id=? and status<>'RESOLVED' and (assigned_employee_id is null or assigned_employee_id=?)",next,action.equals("ESCALATE")?null:s.id,next,id,s.id)!=1)throw new IllegalArgumentException("Ticket closed or reassigned");
        db.update("insert into ticket_messages(ticket_id,sender_user_id,original_text,source_lang,media_type) values(?,?,?,?,'TEXT')",id,u.getId(),note,lang(b));
        log(s,http,action+"_TICKET","SUPPORT_TICKET",Long.toString(id),"Ticket action");return ApiResponse.ok(Map.of("status",next));
    }
    private String lang(Map<String,String>b){String l=b.getOrDefault("language","en");if(!Set.of("en","kn","hi").contains(l))throw new IllegalArgumentException("Unsupported language");return l;}
    private long farmerSelf(User u){
        if(u==null||!RoleHierarchy.isFarmer(u.getRole()))throw new AccessDeniedException("Farmer account required");
        return ((Number)one("select id from farmer_profiles where user_id=?",u.getId()).get("id")).longValue();
    }
    @GetMapping("/farmer/support-tickets")
    public ApiResponse<?> ownTickets(@AuthenticationPrincipal User u){return ApiResponse.ok(rows("select * from support_tickets where farmer_id=? order by created_at desc limit 100",farmerSelf(u)));}
    @PostMapping("/farmer/support-tickets")
    @Transactional
    public ApiResponse<?> openTicket(@AuthenticationPrincipal User u,@RequestBody Map<String,String>b){
        long f=farmerSelf(u);String code=code("TKT-");
        Object id=one("insert into support_tickets(ticket_code,farmer_id,category,subject,source_lang,sla_due_at) values(?,?,?,?,?,current_timestamp+interval '6 hours') returning id",code,f,field(b,"category",60),field(b,"subject",180),lang(b)).get("id");
        db.update("insert into ticket_messages(ticket_id,sender_user_id,original_text,source_lang,media_type) values(?,?,?,?,'TEXT')",id,u.getId(),field(b,"message",1200),lang(b));
        return ApiResponse.ok(Map.of("id",id,"code",code));
    }
    @GetMapping("/farmer/support-tickets/{id}/messages")
    public ApiResponse<?> farmerMessages(@AuthenticationPrincipal User u,@PathVariable long id){
        one("select id from support_tickets where id=? and farmer_id=?",id,farmerSelf(u));return ApiResponse.ok(thread(id));
    }
    @PostMapping("/farmer/support-tickets/{id}/messages")
    @Transactional
    public ApiResponse<?> farmerReply(@AuthenticationPrincipal User u,@PathVariable long id,@RequestBody Map<String,String>b){
        if(db.update("update support_tickets set status='OPEN' where id=? and farmer_id=? and status<>'RESOLVED'",id,farmerSelf(u))!=1)throw new IllegalArgumentException("Ticket closed or unavailable");
        db.update("insert into ticket_messages(ticket_id,sender_user_id,original_text,source_lang,media_type) values(?,?,?,?,'TEXT')",id,u.getId(),field(b,"message",1200),lang(b));
        return ApiResponse.ok(Map.of("status","OPEN"));
    }
    @GetMapping("/employee/mandi-entry")
    public ApiResponse<?> mandi(@AuthenticationPrincipal User u){
        staff(u,"MANDI_OPERATOR","FIELD_OFFICER","BLOCK_OFFICER");return ApiResponse.ok(rows("select * from mandi_rate_drafts where employee_user_id=? order by market_date desc,id desc limit 250",u.getId()));
    }
    @PostMapping("/employee/mandi-entry")
    @Transactional
    public ApiResponse<?> saveMandi(@AuthenticationPrincipal User u,@RequestBody Map<String,String>b,HttpServletRequest http){
        Staff s=staff(u,"MANDI_OPERATOR","FIELD_OFFICER","BLOCK_OFFICER");
        String yard=field(b,"yard",120),commodity=field(b,"commodity",100),variety=field(b,"variety",100);
        LocalDate day=LocalDate.parse(field(b,"date",10));if(day.isAfter(LocalDate.now()))throw new IllegalArgumentException("Future date");
        BigDecimal arrivals=number(b,"arrivals","0","99999999"),min=number(b,"min","0","99999999"),max=number(b,"max","0","99999999"),modal=number(b,"modal","0","99999999");
        if(min.compareTo(modal)>0||modal.compareTo(max)>0)throw new IllegalArgumentException("Min must be <= modal <= max");
        BigDecimal msp=b.getOrDefault("msp","").isBlank()?null:number(b,"msp","0","99999999");
        String slip=b.getOrDefault("slip","").strip();if(slip.length()>60)throw new IllegalArgumentException("Slip reference too long");
        var previous=rows("select modal_price from mandi_prices where district=? and mandi_name=? and commodity=? and variety=? and price_date<? order by price_date desc limit 1",s.district,yard,commodity,variety,day);
        BigDecimal delta=BigDecimal.ZERO;
        if(!previous.isEmpty()&&previous.getFirst().get("modal_price") instanceof BigDecimal last&&last.signum()>0)delta=modal.subtract(last).multiply(BigDecimal.valueOf(100)).divide(last,2,java.math.RoundingMode.HALF_UP);
        boolean flagged=delta.abs().compareTo(BigDecimal.valueOf(15))>0;
        Object id=one("insert into mandi_rate_drafts(yard_name,market_date,commodity,variety,arrivals_qtl,min_price,max_price,modal_price,msp_price,dod_pct,outlier_slip_ref,status,employee_user_id) values(?,?,?,?,?,?,?,?,?,?,?,?,?) returning id",yard,day,commodity,variety,arrivals,min,max,modal,msp,delta,slip,flagged&&slip.isEmpty()?"OUTLIER_FLAGGED":"DRAFT",u.getId()).get("id");
        log(s,http,"SAVE_MANDI_DRAFT","MANDI",id.toString(),commodity);return ApiResponse.ok(Map.of("id",id));
    }
    @PostMapping("/employee/mandi-entry/{id}/publish")
    @Transactional
    public ApiResponse<?> publishMandi(@AuthenticationPrincipal User u,@PathVariable long id,HttpServletRequest http){
        Staff s=staff(u,"MANDI_OPERATOR");var d=one("select * from mandi_rate_drafts where id=? and employee_user_id=? for update",id,u.getId());
        if("VERIFIED".equals(d.get("status")))return ApiResponse.ok(Map.of("status","VERIFIED"));
        if("OUTLIER_FLAGGED".equals(d.get("status")))throw new IllegalArgumentException("Auction slip reference required; save corrected draft");
        if(s.district.isBlank())throw new IllegalArgumentException("District assignment required");
        rows("select pg_advisory_xact_lock(hashtext(?))",s.district+"|"+d.get("yard_name")+"|"+d.get("commodity")+"|"+d.get("variety")+"|"+d.get("market_date"));
        if(!rows("select id from mandi_prices where district=? and mandi_name=? and commodity=? and variety=? and price_date=?",s.district,d.get("yard_name"),d.get("commodity"),d.get("variety"),d.get("market_date")).isEmpty())throw new IllegalArgumentException("Rate already published");
        db.update("insert into mandi_prices(district,mandi_name,commodity,variety,price_date,arrivals_qtl,min_price,max_price,modal_price,msp_price,trend_delta_pct,data_source) values(?,?,?,?,?,?,?,?,?,?,?,'OFFICER_ENTRY')",s.district,d.get("yard_name"),d.get("commodity"),d.get("variety"),d.get("market_date"),d.get("arrivals_qtl"),d.get("min_price"),d.get("max_price"),d.get("modal_price"),d.get("msp_price"),d.get("dod_pct"));
        db.update("update price_alerts set last_triggered_at=current_timestamp where is_active=true and lower(mandi_name)=lower(?) and lower(commodity)=lower(?) and ((direction='ABOVE' and ? >= target_price_inr) or (direction='BELOW' and ? <= target_price_inr))",d.get("yard_name"),d.get("commodity"),d.get("modal_price"),d.get("modal_price"));
        db.update("update mandi_rate_drafts set status='VERIFIED',published_by=? where id=?",u.getId(),id);log(s,http,"PUBLISH_RATES","MANDI",Long.toString(id),"Officer verified");return ApiResponse.ok(Map.of("status","VERIFIED"));
    }
    @GetMapping("/employee/soil-labs")
    public ApiResponse<?> soil(@AuthenticationPrincipal User u){
        Staff s=staff(u,"FIELD_OFFICER","BLOCK_OFFICER","AGRONOMIST","SOIL_LAB_TECH");
        return ApiResponse.ok(rows("select ss.*,f.full_name as farmer_name,p.plot_name,sh.ph_val,sh.org_carbon_pct,sh.n_kg_ha,sh.p_kg_ha,sh.k_kg_ha,sh.zn_ppm,sh.recommendation_en,sh.published_at from soil_samples ss join farmer_profiles f on f.id=ss.farmer_id left join plots p on p.id=ss.plot_id left join soil_health_cards sh on ss.id=sh.sample_id where "+SCOPE+" order by ss.collected_at desc,ss.id desc limit 250",s.id));
    }
    @PostMapping("/employee/soil-labs")
    @Transactional
    public ApiResponse<?> collectSoil(@AuthenticationPrincipal User u,@RequestBody Map<String,String>b,HttpServletRequest http){
        Staff s=staff(u,"FIELD_OFFICER","BLOCK_OFFICER","SOIL_LAB_TECH");long f=integer(b,"farmer");farmer(s,f);Long p=plot(f,b);if(p==null)throw new IllegalArgumentException("Plot required");
        String code=code("SL-");
        Object id=one("insert into soil_samples(sample_code,farmer_id,plot_id,lab_hub,collected_by,collected_at,qr_code_val,gps_lat,gps_lng,depth_cm) values(?,?,?,?,?,current_date,?,?,?,?) returning id",code,f,p,field(b,"lab",120),u.getId(),code,number(b,"lat","-90","90"),number(b,"lng","-180","180"),number(b,"depth","0.1","500")).get("id");
        log(s,http,"REGISTER_SAMPLE","SOIL_SAMPLE",code,"Sample registered");return ApiResponse.ok(Map.of("id",id,"code",code));
    }
    @PostMapping("/employee/soil-labs/{id}/publish")
    @Transactional
    public ApiResponse<?> soilPublish(@AuthenticationPrincipal User u,@PathVariable long id,@RequestBody Map<String,String>b,HttpServletRequest http){
        Staff s=staff(u,"SOIL_LAB_TECH");
        var sample=one("select ss.id,ss.plot_id from soil_samples ss join farmer_profiles f on f.id=ss.farmer_id where ss.id=? and "+SCOPE+" for update of ss",id,s.id);
        BigDecimal ph=number(b,"ph","0","14"),oc=number(b,"oc","0","99"),n=number(b,"n","0","9999"),p=number(b,"p","0","9999"),k=number(b,"k","0","9999"),zn=number(b,"zn","0","999");
        if(!rows("select id from soil_health_cards where sample_id=? and published_at is not null",id).isEmpty())throw new IllegalArgumentException("Card already published");
        db.update("insert into soil_health_cards(sample_id,ph_val,org_carbon_pct,n_kg_ha,p_kg_ha,k_kg_ha,zn_ppm,recommendation_en,published_at) values(?,?,?,?,?,?,?,?,current_timestamp)",id,ph,oc,n,p,k,zn,field(b,"recommendation",1500));
        db.update("update soil_samples set status='CARD_ISSUED' where id=?",id);db.update("update plots set soil_ph=? where id=?",ph,sample.get("plot_id"));
        log(s,http,"PUBLISH_SOIL_CARD","SOIL_SAMPLE",Long.toString(id),"Lab result published");return ApiResponse.ok(Map.of("status","CARD_ISSUED"));
    }
    @GetMapping("/farmer/soil-cards")
    public ApiResponse<?> farmerSoil(@AuthenticationPrincipal User u){
        return ApiResponse.ok(rows("select ss.sample_code,p.plot_name,sh.* from soil_health_cards sh join soil_samples ss on ss.id=sh.sample_id left join plots p on p.id=ss.plot_id where ss.farmer_id=? and sh.published_at is not null order by sh.published_at desc",farmerSelf(u)));
    }
    @GetMapping("/employee/reports")
    public ApiResponse<?> reports(@AuthenticationPrincipal User u){
        Staff s=staff(u);var visits=rows("select i.visit_timestamp::date as day,i.audit_type,i.status,count(*) as total from field_inspections i join farmer_profiles f on f.id=i.farmer_id where i.employee_id=? and "+SCOPE+" and i.visit_timestamp>=current_date-180 group by day,i.audit_type,i.status order by day",s.id,s.id);
        var exports=rows("select action,entity_id,created_at from audit_logs where actor_user_id=? and action='EXPORT_FIELD_REPORT' order by created_at desc limit 100",u.getId());
        return ApiResponse.ok(Map.of("visits",visits,"exports",exports,"requests",present(s),"tickets",ticketsFor(s)));
    }
    @PostMapping("/employee/reports/export")
    public ApiResponse<?> export(@AuthenticationPrincipal User u,@RequestBody Map<String,String>b,HttpServletRequest http){
        Staff s=staff(u);String format=field(b,"format",10);if(!Set.of("CSV","PDF").contains(format))throw new IllegalArgumentException("Unknown export format");
        log(s,http,"EXPORT_FIELD_REPORT","REPORT",format,field(b,"scope",200));return ApiResponse.ok(Map.of("format",format));
    }
    @GetMapping("/employee/profile")
    public ApiResponse<?> getProfile(@AuthenticationPrincipal User u){
        Staff s=staff(u);return ApiResponse.ok(Map.of("profile",profile(s),"villages",rows("select village_name from employee_territory_villages where employee_id=? and active=true order by village_name",s.id),"attendance",rows("select * from attendance_logs where employee_id=? order by shift_date desc limit 31",s.id)));
    }
    @PatchMapping("/employee/profile/preferences")
    @Transactional
    public ApiResponse<?> preferences(@AuthenticationPrincipal User u,@RequestBody Map<String,String>b){
        staff(u);String language=lang(b);db.update("update users set preferred_lang=? where id=?",language,u.getId());
        db.update("insert into employee_preferences(user_id,gps_cache,photo_compression) values(?,?,?) on conflict(user_id) do update set gps_cache=excluded.gps_cache,photo_compression=excluded.photo_compression",u.getId(),"true".equals(b.get("gps")),"true".equals(b.get("compression")));
        return ApiResponse.ok(Map.of("language",language));
    }
    @PostMapping("/employee/attendance")
    @Transactional
    public ApiResponse<?> attendance(@AuthenticationPrincipal User u,@RequestBody Map<String,String>b,HttpServletRequest http){
        Staff s=staff(u);
        if("OUT".equals(b.get("action"))){if(db.update("update attendance_logs set check_out_at=current_timestamp where employee_id=? and shift_date=current_date and check_out_at is null",s.id)!=1)throw new IllegalArgumentException("No open shift");}
        else if(db.update("insert into attendance_logs(employee_id,shift_date,check_in_at,check_in_lat,check_in_lng) values(?,current_date,current_timestamp,?,?) on conflict(employee_id,shift_date) do nothing",s.id,number(b,"lat","-90","90"),number(b,"lng","-180","180"))!=1)throw new IllegalArgumentException("Already checked in today");
        log(s,http,"ATTENDANCE","EMPLOYEE",Long.toString(s.id),b.getOrDefault("action","IN"));return ApiResponse.ok(Map.of("saved",true));
    }
    @PostMapping("/employee/profile/revoke-sessions")
    @Transactional
    public ApiResponse<?> revoke(@AuthenticationPrincipal User u,HttpServletRequest http){
        Staff s=staff(u);db.update("update users set token_version=token_version+1 where id=?",u.getId());log(s,http,"REVOKE_SESSIONS","EMPLOYEE",Long.toString(s.id),"Employee requested session revocation");return ApiResponse.ok(Map.of("revoked",true));
    }
    @GetMapping("/admin/employee-territory")
    public ApiResponse<?> territories(@AuthenticationPrincipal User u){
        if(u==null||!RoleHierarchy.isAdmin(u.getRole()))throw new AccessDeniedException("Administrator required");
        return ApiResponse.ok(rows("select e.id,e.full_name,e.emp_code,e.assigned_district,e.assigned_block,(select string_agg(v.village_name,', ' order by v.village_name) from employee_territory_villages v where v.employee_id=e.id and v.active=true) as villages from employee_profiles e where e.active=true order by e.full_name"));
    }
    @PostMapping("/admin/employee-territory/{id}")
    @Transactional
    public ApiResponse<?> setTerritory(@AuthenticationPrincipal User u,@PathVariable long id,@RequestBody Map<String,String>b,HttpServletRequest http){
        if(u==null||!RoleHierarchy.isAdmin(u.getRole()))throw new AccessDeniedException("Administrator required");
        var e=one("select ep.user_id,u.role from employee_profiles ep join users u on u.id=ep.user_id where ep.id=? for update of ep",id);
        if(!RoleHierarchy.canManageUser(u.getRole(),Objects.toString(e.get("role"))))throw new AccessDeniedException("Insufficient role");
        String district=field(b,"district",80),block=field(b,"block",140),villages=field(b,"villages",2000);
        db.update("update employee_profiles set assigned_district=?,assigned_block=? where id=?",district,block,id);
        db.update("update employee_territory_villages set active=false where employee_id=?",id);
        for(String village:new LinkedHashSet<>(Arrays.asList(villages.split(",")))){
            String name=village.strip();if(name.isEmpty()||name.length()>100)throw new IllegalArgumentException("Check village names");
            String code=UUID.nameUUIDFromBytes(name.toLowerCase(Locale.ROOT).getBytes(java.nio.charset.StandardCharsets.UTF_8)).toString().replace("-","");
            db.update("insert into employee_territory_villages(employee_id,village_code,village_name,active) values(?,?,?,true) on conflict(employee_id,village_code) do update set village_name=excluded.village_name,active=true",id,code,name);
        }
        audit.append(u.getId(),u.getRole(),u.getUsernameCode(),((Number)e.get("user_id")).longValue(),"ASSIGN_TERRITORY","EMPLOYEE",Long.toString(id),null,null,district+" "+block,http.getRemoteAddr());
        return ApiResponse.ok(Map.of("saved",true));
    }
}
