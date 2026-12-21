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
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

@RestController
@RequestMapping("/api/v1")
public class FarmerOperationsController {
    private final JdbcTemplate db;
    private final AuditLogService audit;
    private static final List<String> STAGES=List.of("PLANNED","SOWN","GROWING","HARVESTED","SOLD","ARCHIVED");

    public FarmerOperationsController(JdbcTemplate db,AuditLogService audit){this.db=db;this.audit=audit;}
    private record Farmer(User user,long id){}
    private Farmer farmer(User u){
        if(u==null||!RoleHierarchy.isFarmer(u.getRole()))throw new AccessDeniedException("Farmer account required");
        return new Farmer(u,((Number)one("select id from farmer_profiles where user_id=?",u.getId()).get("id")).longValue());
    }
    private List<Map<String,Object>> rows(String sql,Object...args){return db.queryForList(sql,args);}
    private Map<String,Object> one(String sql,Object...args){return rows(sql,args).stream().findFirst().orElseThrow(()->new AccessDeniedException("Record unavailable for your account"));}
    private String field(Map<String,String>b,String k,int max){
        String v=Objects.toString(b.get(k),"").strip();
        if(v.isEmpty()||v.length()>max)throw new IllegalArgumentException("Check "+k+" (maximum "+max+" characters)");
        return v;
    }
    private String optional(Map<String,String>b,String k,int max){
        String v=Objects.toString(b.get(k),"").strip();if(v.length()>max)throw new IllegalArgumentException("Check "+k);return v;
    }
    private String choice(Map<String,String>b,String k,String...allowed){
        String v=field(b,k,60);if(!Arrays.asList(allowed).contains(v))throw new IllegalArgumentException("Choose valid "+k);return v;
    }
    private BigDecimal number(Map<String,String>b,String k,String min,String max){
        try {BigDecimal v=new BigDecimal(b.get(k));if(v.compareTo(new BigDecimal(min))<0||v.compareTo(new BigDecimal(max))>0)throw new NumberFormatException();return v.setScale(2,RoundingMode.HALF_UP);}
        catch(Exception e){throw new IllegalArgumentException("Enter a valid "+k);}
    }
    private long id(Map<String,String>b,String k){try{return Long.parseLong(b.get(k));}catch(Exception e){throw new IllegalArgumentException("Select a "+k);}}
    private LocalDate day(Map<String,String>b,String key){try{return LocalDate.parse(b.get(key));}catch(Exception e){throw new IllegalArgumentException("Enter a valid "+key);}}
    private String code(String prefix){return prefix+UUID.randomUUID().toString().replace("-","").substring(0,24);}
    private boolean claim(Farmer f,Map<String,String>b,String op){
        UUID key;try{key=UUID.fromString(b.get("clientId"));}catch(Exception e){throw new IllegalArgumentException("Refresh the form before saving");}
        int n=db.update("insert into farmer_mutations(farmer_id,client_id,operation) values(?,?,?) on conflict do nothing",f.id,key,op);
        if(n==0&&!op.equals(one("select operation from farmer_mutations where farmer_id=? and client_id=?",f.id,key).get("operation")))throw new IllegalArgumentException("This form has already been used");
        return n==1;
    }
    private ApiResponse<?> saved(){return ApiResponse.ok(Map.of("saved",true));}
    private void log(Farmer f,HttpServletRequest http,String action,String entity,String entityId,String reason){
        audit.append(f.user.getId(),f.user.getRole(),f.user.getUsernameCode(),null,action,entity,entityId,null,null,reason,http.getRemoteAddr());
    }
    private Map<String,Object> plot(Farmer f,long id){return one("select id,acreage from plots where id=? and farmer_id=?",id,f.id);}
    private Map<String,Object> unlockedCrop(Farmer f,long id){
        var crop=one("select * from crop_cycles where id=? and farmer_id=? for update",id,f.id);
        if(Boolean.TRUE.equals(crop.get("is_locked"))||"ARCHIVED".equals(crop.get("stage")))throw new AccessDeniedException("Archived records are locked; submit a past audit request");
        return crop;
    }
    private Long optionalCrop(Farmer f,Map<String,String>b){
        if(b.getOrDefault("crop","").isBlank())return null;
        long crop=id(b,"crop");unlockedCrop(f,crop);return crop;
    }
    private String attachment(Map<String,String>b,String key){
        String uri=b.getOrDefault(key,"");
        if(uri.isBlank())return null;
        int comma=uri.indexOf(',');
        if(comma<0||uri.length()>478000||!Set.of("data:image/jpeg;base64","data:image/webp;base64","data:application/pdf;base64").contains(uri.substring(0,comma)))
            throw new IllegalArgumentException("Upload PDF, JPEG or WebP under 350 KB");
        byte[] bytes;
        try{bytes=Base64.getDecoder().decode(uri.substring(comma+1));}catch(Exception e){throw new IllegalArgumentException("Invalid attachment");}
        if(bytes.length==0||bytes.length>350*1024)throw new IllegalArgumentException("Attachment must be under 350 KB");
        boolean valid=uri.startsWith("data:application/pdf")?bytes.length>=5&&bytes[0]=='%'&&bytes[1]=='P'&&bytes[2]=='D'&&bytes[3]=='F':
            uri.startsWith("data:image/jpeg")?bytes.length>=3&&(bytes[0]&255)==255&&(bytes[1]&255)==216:
            bytes.length>=12&&bytes[0]=='R'&&bytes[1]=='I'&&bytes[2]=='F'&&bytes[3]=='F'&&bytes[8]=='W'&&bytes[9]=='E'&&bytes[10]=='B'&&bytes[11]=='P';
        if(!valid)throw new IllegalArgumentException("Attachment contents do not match its type");
        return uri;
    }
    private Map<String,Object> profile(Farmer f){
        return one("select f.id,f.full_name as name,f.farmer_code,f.state,f.district,f.taluk,f.village,f.total_acreage,f.soil_type,f.kyc_status,f.aadhaar_last4,f.bank_name,f.bank_last4,f.dbt_enabled,u.preferred_lang,u.mfa_enrolled,(u.mobile_number is not null) as mobile_registered from farmer_profiles f join users u on u.id=f.user_id where f.id=?",f.id);
    }
    private Map<String,Object> totals(Farmer f){
        return one("select coalesce(sum(amount_inr) filter(where tx_type='INCOME'),0) as revenue,coalesce(sum(amount_inr) filter(where tx_type='EXPENSE'),0) as expenses,count(*) filter(where settlement_status='PAYMENT_PENDING') as pending from transactions where farmer_id=?",f.id);
    }
    private List<Map<String,Object>> plots(Farmer f){return rows("select id,plot_name,survey_number,acreage,soil_type,irrigation_type,soil_ph,moisture_pct,npk_status from plots where farmer_id=? order by id desc",f.id);}
    private List<Map<String,Object>> crops(Farmer f){return rows("select c.*,p.plot_name,p.acreage,p.soil_ph,p.moisture_pct,p.npk_status from crop_cycles c join plots p on p.id=c.plot_id where c.farmer_id=? order by c.year desc,c.id desc",f.id);}
    @GetMapping("/farmer/dashboard")
    public ApiResponse<?> dashboard(@AuthenticationPrincipal User u){
        Farmer f=farmer(u);
        var yearly=rows("select extract(year from tx_date)::int as year,coalesce(sum(amount_inr) filter(where tx_type='INCOME'),0) as revenue,coalesce(sum(amount_inr) filter(where tx_type='EXPENSE'),0) as expenses from transactions where farmer_id=? group by year order by year",f.id);
        return ApiResponse.ok(Map.of("profile",profile(f),"totals",totals(f),"plots",plots(f),"crops",crops(f),"yearly",yearly,"tasks",rows("select d.*,p.plot_name from daily_tasks d left join plots p on p.id=d.plot_id where d.farmer_id=? and (d.due_date>=current_date or not d.is_done) order by d.is_done,d.due_date nulls last,d.id desc limit 100",f.id)));
    }
    @PostMapping("/farmer/tasks")
    @Transactional
    public ApiResponse<?> task(@AuthenticationPrincipal User u,@RequestBody Map<String,String>b){
        Farmer f=farmer(u);if(!claim(f,b,"TASK"))return saved();
        db.update("insert into daily_tasks(farmer_id,title,due_date,task_type) values(?,?,?,'FIELD')",f.id,field(b,"title",200),day(b,"date"));return saved();
    }
    @PatchMapping("/farmer/tasks/{id}")
    @Transactional
    public ApiResponse<?> taskDone(@AuthenticationPrincipal User u,@PathVariable long id,@RequestBody Map<String,String>b){
        Farmer f=farmer(u);boolean done="true".equals(b.get("done"));
        if(db.update("update daily_tasks set is_done=?,completed_at=case when ? then current_timestamp else null end where farmer_id=? and id=?",done,done,f.id,id)!=1)throw new AccessDeniedException("Task unavailable");return saved();
    }
    @GetMapping("/farmer/crops")
    public ApiResponse<?> farmCrops(@AuthenticationPrincipal User u){
        Farmer f=farmer(u);return ApiResponse.ok(Map.of("plots",plots(f),"crops",crops(f),"equipment",rows("select e.*,p.plot_name from equipment_labor_bookings e join plots p on p.id=e.plot_id where e.farmer_id=? order by e.scheduled_date desc,e.id desc",f.id)));
    }
    @PostMapping("/farmer/plots")
    @Transactional
    public ApiResponse<?> createPlot(@AuthenticationPrincipal User u,@RequestBody Map<String,String>b,HttpServletRequest http){
        Farmer f=farmer(u);if(!claim(f,b,"PLOT"))return saved();
        one("select id from farmer_profiles where id=? for update",f.id);
        String name=field(b,"name",120),survey=optional(b,"survey",60);
        if(!rows("select id from plots where farmer_id=? and (lower(plot_name)=lower(?) or (survey_number<>'' and lower(survey_number)=lower(?)))",f.id,name,survey).isEmpty())
            throw new IllegalArgumentException("Plot name or survey number already exists");
        Object id=one("insert into plots(farmer_id,plot_name,survey_number,acreage,soil_type,irrigation_type) values(?,?,?,?,?,?) returning id",f.id,name,survey,number(b,"acreage","0.01","99999"),field(b,"soil",80),field(b,"irrigation",60)).get("id");
        db.update("update farmer_profiles set total_acreage=(select sum(acreage) from plots where farmer_id=?) where id=?",f.id,f.id);
        log(f,http,"ADD_PLOT","PLOT",id.toString(),"Farmer registered plot");return saved();
    }
    @PostMapping("/farmer/crop-cycles")
    @Transactional
    public ApiResponse<?> createCrop(@AuthenticationPrincipal User u,@RequestBody Map<String,String>b,HttpServletRequest http){
        Farmer f=farmer(u);if(!claim(f,b,"CROP"))return saved();
        long p=id(b,"plot");one("select id from plots where farmer_id=? and id=? for update",f.id,p);
        if(!rows("select id from crop_cycles where farmer_id=? and plot_id=? and is_locked=false and stage<>'ARCHIVED'",f.id,p).isEmpty())throw new IllegalArgumentException("An active crop already exists on this plot; archive it first");
        int year=number(b,"year","1900","2100").intValueExact();
        LocalDate sow=day(b,"sowing"),harvest=day(b,"harvest");if(harvest.isBefore(sow))throw new IllegalArgumentException("Harvest must be after sowing");
        Object id=one("insert into crop_cycles(plot_id,farmer_id,crop_name,variety,season,year,sowing_date,est_harvest_date,stage,est_budget_inr,expected_yield_qtl) values(?,?,?,?,?,?,?,?,'PLANNED',?,?) returning id",p,f.id,field(b,"cropName",100),optional(b,"variety",100),choice(b,"season","KHARIF","RABI","ZAID"),year,sow,harvest,number(b,"budget","0","9999999999"),number(b,"yield","0","99999999")).get("id");
        log(f,http,"ADD_CROP","CROP_CYCLE",id.toString(),"Crop plan saved");return saved();
    }
    @PatchMapping("/farmer/crop-cycles/{id}")
    @Transactional
    public ApiResponse<?> stage(@AuthenticationPrincipal User u,@PathVariable long id,@RequestBody Map<String,String>b,HttpServletRequest http){
        Farmer f=farmer(u);if(!claim(f,b,"STAGE"))return saved();
        var crop=unlockedCrop(f,id);String current=Objects.toString(crop.get("stage")),next=field(b,"stage",12);
        if(STAGES.indexOf(current)<0||STAGES.indexOf(next)!=STAGES.indexOf(current)+1)throw new IllegalArgumentException("Advance one stage at a time");
        if("HARVESTED".equals(next))db.update("update crop_cycles set actual_yield_qtl=? where id=?",number(b,"yield","0","99999999"),id);
        if("SOLD".equals(next)){
            var sales=one("select count(*) as n from transactions where farmer_id=? and crop_cycle_id=? and tx_type='INCOME'",f.id,id);
            if(((Number)sales.get("n")).longValue()==0)throw new IllegalArgumentException("Record the sale in Ledger before marking Sold");
        }
        if("ARCHIVED".equals(next))db.update("update transactions set is_locked=true where farmer_id=? and crop_cycle_id=?",f.id,id);
        int progress=switch(next){case "SOWN"->10;case "GROWING"->35;default->100;};
        db.update("update crop_cycles set stage=?,progress_pct=?,is_locked=?,version=version+1 where farmer_id=? and id=?",next,progress,"ARCHIVED".equals(next),f.id,id);
        log(f,http,"ADVANCE_CROP","CROP_CYCLE",Long.toString(id),current+" -> "+next);return saved();
    }
    @PostMapping("/farmer/equipment")
    @Transactional
    public ApiResponse<?> equipment(@AuthenticationPrincipal User u,@RequestBody Map<String,String>b,HttpServletRequest http){
        Farmer f=farmer(u);if(!claim(f,b,"EQUIPMENT"))return saved();
        long cropId=id(b,"crop");var crop=unlockedCrop(f,cropId);long plot=((Number)crop.get("plot_id")).longValue();
        String type=field(b,"type",80),provider=optional(b,"provider",120);LocalDate date=day(b,"date");BigDecimal cost=number(b,"amount","0.01","9999999999");
        if(date.isAfter(LocalDate.now()))throw new IllegalArgumentException("Record completed activity using today's or earlier date");
        Object id=one("insert into equipment_labor_bookings(farmer_id,plot_id,crop_cycle_id,booking_type,provider_name,scheduled_date,cost_inr,status) values(?,?,?,?,?,?,?,'COMPLETED') returning id",f.id,plot,cropId,type,provider,date,cost).get("id");
        db.update("insert into transactions(farmer_id,crop_cycle_id,tx_type,category,description,amount_inr,tx_date,settlement_status) values(?,?,'EXPENSE','EQUIPMENT_LABOR',?,?,?,'PAID')",f.id,cropId,type+(provider.isBlank()?"":" / "+provider),cost,date);
        log(f,http,"LOG_ACTIVITY","EQUIPMENT",id.toString(),"Matching expense created");return saved();
    }
    @GetMapping("/farmer/ledger")
    public ApiResponse<?> ledger(@AuthenticationPrincipal User u,@RequestParam(defaultValue="0") int year,
            @RequestParam(defaultValue="ALL") String filter,@RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="10") int size){
        Farmer f=farmer(u);int limit=Math.max(1,Math.min(100,size));long offset=(long)Math.max(0,page)*limit;
        if(!Set.of("ALL","INCOME","EXPENSE","PENDING").contains(filter))throw new IllegalArgumentException("Unknown ledger filter");
        String period=" where t.farmer_id=? and (?=0 or extract(year from t.tx_date)=?)";
        String selection=period+" and (?='ALL' or t.tx_type=? or (?='PENDING' and t.settlement_status in ('PAYMENT_PENDING','PARTIAL_PAYMENT')))";
        var tx=rows("select t.id,t.tx_type,t.category,t.description,t.amount_inr,t.tx_date,t.settlement_status,t.is_locked,(t.receipt_url is not null) as has_receipt,c.crop_name,p.plot_name from transactions t left join crop_cycles c on c.id=t.crop_cycle_id left join plots p on p.id=c.plot_id"+selection+" order by t.tx_date desc,t.id desc limit ? offset ?",f.id,year,year,filter,filter,filter,limit,offset);
        var counts=one("select count(*) as total from transactions t"+selection,f.id,year,year,filter,filter,filter);
        var summary=one("select coalesce(sum(t.amount_inr) filter(where t.tx_type='INCOME'),0) as revenue,coalesce(sum(t.amount_inr) filter(where t.tx_type='EXPENSE'),0) as expenses,count(*) filter(where t.settlement_status in ('PAYMENT_PENDING','PARTIAL_PAYMENT')) as pending from transactions t"+period,f.id,year,year);
        var monthly=rows("select to_char(tx_date,'YYYY-MM') as month,coalesce(sum(amount_inr) filter(where tx_type='INCOME'),0) as revenue,coalesce(sum(amount_inr) filter(where tx_type='EXPENSE'),0) as expenses from transactions t"+period+" group by month order by month",f.id,year,year);
        var categories=rows("select category,sum(amount_inr) as amount from transactions t"+period+" and tx_type='EXPENSE' group by category order by amount desc",f.id,year,year);
        var years=rows("select distinct extract(year from tx_date)::int as year from transactions where farmer_id=? order by year desc",f.id);
        return ApiResponse.ok(Map.of("transactions",tx,"totals",summary,"totalRows",counts.get("total"),"monthly",monthly,"categories",categories,"years",years,"crops",crops(f),"plots",plots(f)));
    }
    @PostMapping("/farmer/transactions")
    @Transactional
    public ApiResponse<?> createTransaction(@AuthenticationPrincipal User u,@RequestBody Map<String,String>b,HttpServletRequest http){
        Farmer f=farmer(u);if(!claim(f,b,"TRANSACTION"))return saved();
        Long crop=optionalCrop(f,b);String type=choice(b,"type","INCOME","EXPENSE"),status=choice(b,"status","PAID","SETTLED","PARTIAL_PAYMENT","PAYMENT_PENDING");
        LocalDate date=day(b,"date");if(date.isAfter(LocalDate.now()))throw new IllegalArgumentException("Transaction date cannot be in the future");
        Object id=one("insert into transactions(farmer_id,crop_cycle_id,tx_type,category,description,amount_inr,tx_date,settlement_status,receipt_url) values(?,?,?,?,?,?,?,?,?) returning id",f.id,crop,type,field(b,"category",60),field(b,"description",255),number(b,"amount","0.01","9999999999"),date,status,attachment(b,"receipt")).get("id");
        log(f,http,"ADD_TRANSACTION","TRANSACTION",id.toString(),type);return saved();
    }
    @GetMapping("/farmer/transactions/{id}/receipt")
    public ApiResponse<?> receipt(@AuthenticationPrincipal User u,@PathVariable long id){
        Farmer f=farmer(u);return ApiResponse.ok(one("select coalesce(receipt_url,'') as attachment from transactions where farmer_id=? and id=?",f.id,id));
    }
    @RequestMapping(value="/farmer/transactions/{id}",method={RequestMethod.PUT,RequestMethod.DELETE,RequestMethod.PATCH})
    public ApiResponse<?> immutableTransaction(@AuthenticationPrincipal User u,@PathVariable long id){
        Farmer f=farmer(u);one("select id from transactions where farmer_id=? and id=?",f.id,id);
        throw new AccessDeniedException("Ledger entries cannot be directly altered; use the controlled audit workflow");
    }
    @GetMapping("/farmer/past-audit")
    public ApiResponse<?> past(@AuthenticationPrincipal User u){
        Farmer f=farmer(u);
        return ApiResponse.ok(Map.of("problems",rows("select * from past_problems where farmer_id=? order by year desc,id desc",f.id),
            "requests",rows("select id,audit_code,target_record_id,field_name,old_value,requested_value,reason,status,review_comment,created_at,(proof_url is not null) as has_proof from record_update_requests where farmer_id=? order by created_at desc",f.id)));
    }
    @PostMapping("/farmer/past-problems")
    @Transactional
    public ApiResponse<?> historical(@AuthenticationPrincipal User u,@RequestBody Map<String,String>b,HttpServletRequest http){
        Farmer f=farmer(u);if(!claim(f,b,"HISTORICAL"))return saved();
        int year=number(b,"year","1900",Integer.toString(LocalDate.now().getYear())).intValueExact();
        BigDecimal impact=number(b,"impact","0","9999999999"),recovered=number(b,"recovered","0","9999999999");
        String title=field(b,"title",200),season=choice(b,"season","KHARIF","RABI","ZAID"),crop=field(b,"crop",100);
        if(recovered.compareTo(impact)>0)throw new IllegalArgumentException("Recovery exceeds recorded loss");
        Object id=one("insert into past_problems(farmer_id,crop_name,season,year,problem_type,title,root_cause,financial_impact_inr,recovered_inr,status,locked,historical_entry) values(?,?,?,?,?,?,?,?,?,?,true,true) returning id",f.id,crop,season,year,field(b,"category",80),title,field(b,"cause",500),impact,recovered,recovered.compareTo(impact)>=0?"RESOLVED":"PENDING_SETTLEMENT").get("id");
        if(recovered.signum()>0){
            LocalDate received=day(b,"recoveryDate");
            if(received.isAfter(LocalDate.now()))throw new IllegalArgumentException("Recovery date cannot be in the future");
            db.update("insert into transactions(farmer_id,tx_type,category,description,amount_inr,tx_date,settlement_status,is_locked,source_problem_id) values(?,'INCOME','PAST_RECOVERY',?,?,?,'SETTLED',true,?)",f.id,"Historical recovery: "+title,recovered,received,id);
        }
        log(f,http,"ADD_HISTORICAL_RECORD","PAST_PROBLEM",id.toString(),"Farmer declared past-season loss");return saved();
    }
    @PostMapping("/farmer/record-update-requests")
    @Transactional
    public ApiResponse<?> auditRequest(@AuthenticationPrincipal User u,@RequestBody Map<String,String>b,HttpServletRequest http){
        Farmer f=farmer(u);if(!claim(f,b,"AUDIT_REQUEST"))return saved();
        long record=id(b,"record");var p=one("select id,recovered_inr,financial_impact_inr,locked from past_problems where farmer_id=? and id=? for update",f.id,record);
        if(!Boolean.TRUE.equals(p.get("locked")))throw new IllegalArgumentException("Historical record is not locked");
        BigDecimal next=number(b,"recovered","0","9999999999"),old=new BigDecimal(p.get("recovered_inr").toString());
        if(next.compareTo(old)==0||next.compareTo(new BigDecimal(p.get("financial_impact_inr").toString()))>0)throw new IllegalArgumentException("Enter a changed recovery amount within recorded loss");
        if(!rows("select id from record_update_requests where farmer_id=? and target_table='past_problems' and target_record_id=? and status not in ('APPROVED','REJECTED')",f.id,record).isEmpty())throw new IllegalArgumentException("An audit request is already awaiting decision");
        String proof=attachment(b,"proof");if(proof==null)throw new IllegalArgumentException("Upload supporting proof");
        LocalDate recoveryDate=day(b,"recoveryDate");if(recoveryDate.isAfter(LocalDate.now()))throw new IllegalArgumentException("Recovery date cannot be in the future");
        String code=code("AUD-");
        db.update("insert into record_update_requests(audit_code,farmer_id,target_table,target_record_id,field_name,old_value,requested_value,reason,comments,proof_url,recovery_date,status,version,created_at) values(?,?,'past_problems',?,'recovered_inr',?,?,?,?,?,?,'PENDING_REVIEW',1,current_timestamp)",code,f.id,record,old.toPlainString(),next.toPlainString(),field(b,"reason",200),field(b,"notes",500),proof,recoveryDate);
        log(f,http,"REQUEST_RECORD_UPDATE","PAST_PROBLEM",code,"Proof submitted for verification");return saved();
    }
    @GetMapping("/farmer/record-update-requests/{id}/proof")
    public ApiResponse<?> ownProof(@AuthenticationPrincipal User u,@PathVariable long id){
        Farmer f=farmer(u);return ApiResponse.ok(one("select coalesce(proof_url,'') as attachment from record_update_requests where farmer_id=? and id=?",f.id,id));
    }
    @GetMapping("/admin/past-audits/{id}/proof")
    public ApiResponse<?> adminProof(@AuthenticationPrincipal User u,@PathVariable long id){
        if(u==null||!RoleHierarchy.isAdmin(u.getRole()))throw new AccessDeniedException("Administrator required");
        return ApiResponse.ok(one("select coalesce(proof_url,'') as attachment from record_update_requests where id=?",id));
    }
    @GetMapping("/farmer/present")
    public ApiResponse<?> present(@AuthenticationPrincipal User u){
        Farmer f=farmer(u);
        return ApiResponse.ok(Map.of("items",rows("select r.id,r.req_code,r.category,r.title,r.quantity,r.est_cost_inr,r.priority,r.status,r.notes,r.office_response,r.created_at,p.plot_name,(r.attachment_url is not null) as has_attachment from present_requirements r left join plots p on p.id=r.plot_id where r.farmer_id=? order by r.created_at desc,r.id desc",f.id),"plots",plots(f)));
    }
    @PostMapping("/farmer/present")
    @Transactional
    public ApiResponse<?> presentSave(@AuthenticationPrincipal User u,@RequestBody Map<String,String>b,HttpServletRequest http){
        Farmer f=farmer(u);if(!claim(f,b,"REQUIREMENT"))return saved();
        Long plotId=b.getOrDefault("plot","").isBlank()?null:id(b,"plot");if(plotId!=null)plot(f,plotId);
        String code=code("REQ-");
        db.update("insert into present_requirements(req_code,farmer_id,plot_id,category,title,quantity,est_cost_inr,priority,status,notes,attachment_url,created_at) values(?,?,?,?,?,?,?,?,'REQUESTED',?,?,current_timestamp)",code,f.id,plotId,field(b,"category",60),field(b,"title",120),field(b,"quantity",60),number(b,"cost","0","9999999999"),choice(b,"priority","LOW","MEDIUM","HIGH","URGENT"),field(b,"notes",1000),attachment(b,"attachment"));
        log(f,http,"SUBMIT_REQUIREMENT","PRESENT_REQUIREMENT",code,"Farmer requested assistance");return saved();
    }
    @GetMapping("/farmer/present/{id}/attachment")
    public ApiResponse<?> requirementProof(@AuthenticationPrincipal User u,@PathVariable long id){
        Farmer f=farmer(u);return ApiResponse.ok(one("select coalesce(attachment_url,'') as attachment from present_requirements where farmer_id=? and id=?",f.id,id));
    }
    @GetMapping("/farmer/planner")
    public ApiResponse<?> planner(@AuthenticationPrincipal User u){
        Farmer f=farmer(u);var profile=profile(f);
        var goals=rows("select * from future_goals where farmer_id=? order by target_year desc,id desc",f.id);
        var hubs=rows("select h.id,h.hub_name,h.block,h.total_capacity_qtl,h.rate_per_qtl_month,coalesce((select sum(b.quantity_qtl) from cold_storage_bookings b where b.hub_id=h.id and b.status='BOOKED' and b.end_date>=current_date),0) as booked_qtl from cold_storage_hubs h where total_capacity_qtl>0 order by hub_name");
        var bookings=rows("select b.*,h.hub_name from cold_storage_bookings b join cold_storage_hubs h on h.id=b.hub_id where b.farmer_id=? order by b.created_at desc",f.id);
        var guides=rows("select crop_name,season,soil_type,suitability_score,est_cost_per_acre,est_income_per_acre,water_req,duration_days from crop_guidance_guides where lower(region)=lower(?) or lower(region)=lower(?) order by suitability_score desc limit 12",Objects.toString(profile.get("district"),""),Objects.toString(profile.get("state"),""));
        return ApiResponse.ok(Map.of("goals",goals,"hubs",hubs,"bookings",bookings,"guides",guides,"crops",crops(f)));
    }
    @PostMapping("/farmer/future-goals")
    @Transactional
    public ApiResponse<?> goal(@AuthenticationPrincipal User u,@RequestBody Map<String,String>b,HttpServletRequest http){
        Farmer f=farmer(u);if(!claim(f,b,"GOAL"))return saved();
        BigDecimal seed=number(b,"seed","0","9999999999"),fertilizer=number(b,"fertilizer","0","9999999999"),labor=number(b,"labor","0","9999999999"),irrigation=number(b,"irrigation","0","9999999999");
        BigDecimal profit=number(b,"revenue","0","9999999999").subtract(seed.add(fertilizer).add(labor).add(irrigation));if(profit.abs().compareTo(new BigDecimal("9999999999"))>0)throw new IllegalArgumentException("Plan total too large");
        Object id=one("insert into future_goals(farmer_id,target_season,target_year,recommended_crop,acreage,seed_budget,fertilizer_budget,labor_budget,irrigation_budget,projected_yield_qtl,est_net_profit_inr,status) values(?,?,?,?,?,?,?,?,?,?,?,'PLANNED') returning id",f.id,choice(b,"season","KHARIF","RABI","ZAID"),number(b,"year",Integer.toString(LocalDate.now().getYear()),"2100").intValueExact(),field(b,"crop",100),number(b,"acreage","0.01","99999"),seed,fertilizer,labor,irrigation,number(b,"yield","0","99999999"),profit).get("id");
        log(f,http,"CREATE_FUTURE_GOAL","FUTURE_GOAL",id.toString(),"Farmer estimate");return saved();
    }
    @PostMapping("/farmer/cold-storage")
    @Transactional
    public ApiResponse<?> reserve(@AuthenticationPrincipal User u,@RequestBody Map<String,String>b,HttpServletRequest http){
        Farmer f=farmer(u);if(!claim(f,b,"STORAGE"))return saved();
        long hub=id(b,"hub");var h=one("select * from cold_storage_hubs where id=? for update",hub);
        LocalDate start=day(b,"start"),end=day(b,"end");if(start.isBefore(LocalDate.now())||!end.isAfter(start)||ChronoUnit.DAYS.between(start,end)>365)throw new IllegalArgumentException("Choose a valid future reservation under one year");
        BigDecimal qty=number(b,"quantity","0.01","99999999"),capacity=new BigDecimal(h.get("total_capacity_qtl").toString());
        db.update("update cold_storage_bookings set status='COMPLETED' where hub_id=? and status='BOOKED' and end_date<current_date",hub);
        BigDecimal booked=new BigDecimal(one("select coalesce(sum(quantity_qtl),0) as total from cold_storage_bookings where hub_id=? and status='BOOKED'",hub).get("total").toString());
        if(booked.add(qty).compareTo(capacity)>0)throw new IllegalArgumentException("Insufficient available capacity");
        Long goal=b.getOrDefault("goal","").isBlank()?null:id(b,"goal");if(goal!=null)one("select id from future_goals where id=? and farmer_id=?",goal,f.id);
        BigDecimal rate=new BigDecimal(h.get("rate_per_qtl_month").toString());
        BigDecimal fee=qty.multiply(rate).multiply(BigDecimal.valueOf(Math.max(1,(ChronoUnit.DAYS.between(start,end)+29)/30)));
        if(fee.compareTo(new BigDecimal("9999999999"))>0)throw new IllegalArgumentException("Fee exceeds permitted amount");
        Object id=one("insert into cold_storage_bookings(farmer_id,future_goal_id,hub_id,quantity_qtl,start_date,end_date,est_fee_inr,status) values(?,?,?,?,?,?,?,'BOOKED') returning id",f.id,goal,hub,qty,start,end,fee).get("id");
        db.update("update cold_storage_hubs set booked_qtl=?,updated_at=current_timestamp where id=?",booked.add(qty),hub);
        log(f,http,"RESERVE_STORAGE","BOOKING",id.toString(),"Capacity reserved");return saved();
    }
    @PostMapping("/farmer/cold-storage/{id}/cancel")
    @Transactional
    public ApiResponse<?> cancelStorage(@AuthenticationPrincipal User u,@PathVariable long id,HttpServletRequest http){
        Farmer f=farmer(u);var b=one("select hub_id from cold_storage_bookings where farmer_id=? and id=?",f.id,id);Object hub=b.get("hub_id");
        one("select id from cold_storage_hubs where id=? for update",hub);
        if(db.update("update cold_storage_bookings set status='CANCELLED' where id=? and farmer_id=? and status='BOOKED' and start_date>current_date",id,f.id)!=1)throw new IllegalArgumentException("Only future booked reservations can be cancelled");
        db.update("update cold_storage_hubs set booked_qtl=coalesce((select sum(quantity_qtl) from cold_storage_bookings where hub_id=? and status='BOOKED'),0),updated_at=current_timestamp where id=?",hub,hub);
        log(f,http,"CANCEL_STORAGE","BOOKING",Long.toString(id),"Reservation cancelled");return saved();
    }
    @GetMapping("/farmer/market")
    public ApiResponse<?> market(@AuthenticationPrincipal User u){
        Farmer f=farmer(u);
        var rates=rows("select id,state,district,mandi_name as market,commodity,variety,min_price,max_price,modal_price,msp_price,arrivals_qtl,trend_delta_pct,price_date,data_source as source_name from mandi_prices where upper(coalesce(data_source,'')) in ('OFFICER_ENTRY','AGMARKNET_API','LIVE_AGMARKNET','ADMIN_SYNCED') order by price_date desc,id desc limit 500");
        var alerts=rows("select * from price_alerts where farmer_id=? order by created_at desc",f.id);
        return ApiResponse.ok(Map.of("rates",rates,"alerts",alerts));
    }
    @PostMapping("/farmer/price-alerts")
    @Transactional
    public ApiResponse<?> priceAlert(@AuthenticationPrincipal User u,@RequestBody Map<String,String>b){
        Farmer f=farmer(u);if(!claim(f,b,"PRICE_ALERT"))return saved();
        String mandi=field(b,"mandi",120),crop=field(b,"commodity",100),direction=choice(b,"direction","ABOVE","BELOW");BigDecimal target=number(b,"price","0.01","99999999");
        if(!rows("select id from price_alerts where farmer_id=? and mandi_name=? and commodity=? and direction=? and target_price_inr=? and is_active=true",f.id,mandi,crop,direction,target).isEmpty())throw new IllegalArgumentException("Alert already exists");
        db.update("insert into price_alerts(farmer_id,mandi_name,commodity,target_price_inr,direction) values(?,?,?,?,?)",f.id,mandi,crop,target,direction);return saved();
    }
    @PatchMapping("/farmer/price-alerts/{id}")
    @Transactional
    public ApiResponse<?> changeAlert(@AuthenticationPrincipal User u,@PathVariable long id,@RequestBody Map<String,String>b){
        Farmer f=farmer(u);if(db.update("update price_alerts set is_active=? where id=? and farmer_id=?","true".equals(b.get("active")),id,f.id)!=1)throw new AccessDeniedException("Alert unavailable");return saved();
    }
    @GetMapping("/farmer/schemes")
    public ApiResponse<?> schemes(@AuthenticationPrincipal User u){
        Farmer f=farmer(u);Map<String,Object> p=profile(f);
        var advisories=rows("select category,target_crop,message_en,message_kn,message_hi,created_at from advisories where status='BROADCAST' and (target_block='ALL' or target_block=?) and (target_crop='ALL' or exists(select 1 from crop_cycles c where c.farmer_id=? and lower(c.crop_name)=lower(target_crop))) and (scheduled_at is null or scheduled_at<=current_timestamp) order by created_at desc limit 50",Objects.toString(p.get("district"),""),f.id);
        return ApiResponse.ok(Map.of("applications",rows("select * from schemes_applications where farmer_id=? order by updated_at desc",f.id),"advisories",advisories,
            "guides",rows("select crop_name,season,soil_type,duration_days,water_req,sowing_window,varieties from crop_guidance_guides where lower(region)=lower(?) or lower(region)=lower(?) order by crop_name",Objects.toString(p.get("district"),""),Objects.toString(p.get("state"),""))));
    }
    @PostMapping("/farmer/schemes")
    @Transactional
    public ApiResponse<?> scheme(@AuthenticationPrincipal User u,@RequestBody Map<String,String>b,HttpServletRequest http){
        Farmer f=farmer(u);if(!claim(f,b,"SCHEME_TRACK"))return saved();
        String type=choice(b,"scheme","PM-KISAN","PMFBY","KCC","SUBSIDY","OTHER");
        String ref=optional(b,"reference",80);
        if(!ref.isBlank()&&!rows("select id from schemes_applications where farmer_id=? and scheme_name=? and reference_no=?",f.id,type,ref).isEmpty())throw new IllegalArgumentException("Application reference already recorded");
        LocalDate milestone=b.getOrDefault("milestone","").isBlank()?null:day(b,"milestone");
        Object id=one("insert into schemes_applications(farmer_id,scheme_name,reference_no,amount_inr,status,next_milestone_date,details) values(?,?,?,?,'SELF_RECORDED',?,?) returning id",f.id,type,ref,number(b,"amount","0","9999999999"),milestone,field(b,"details",255)).get("id");
        log(f,http,"TRACK_SCHEME","SCHEME_APPLICATION",id.toString(),"Farmer recorded application; no government submission");return saved();
    }
    @GetMapping("/farmer/settings")
    public ApiResponse<?> settings(@AuthenticationPrincipal User u){
        Farmer f=farmer(u);
        var pref=rows("select mandi_sms_whatsapp,pest_weather_alerts,scheme_deadlines,past_approval_notice from notification_preferences where farmer_id=?",f.id);
        return ApiResponse.ok(Map.of("profile",profile(f),"preferences",pref.isEmpty()?Map.of("mandi_sms_whatsapp",true,"pest_weather_alerts",true,"scheme_deadlines",true,"past_approval_notice",true):pref.getFirst(),"plotCount",one("select count(*) as total from plots where farmer_id=?",f.id).get("total")));
    }
    @PatchMapping("/farmer/settings/profile")
    @Transactional
    public ApiResponse<?> updateProfile(@AuthenticationPrincipal User u,@RequestBody Map<String,String>b,HttpServletRequest http){
        Farmer f=farmer(u);
        String name=field(b,"name",140),state=field(b,"state",60),district=field(b,"district",80),village=field(b,"village",100),taluk=optional(b,"taluk",80),soil=optional(b,"soil",80);
        db.update("update farmer_profiles set kyc_status=case when (full_name,state,district,village,taluk) is distinct from (?,?,?,?,?) then 'PENDING_SCAN' else kyc_status end,full_name=?,state=?,district=?,village=?,taluk=?,soil_type=? where id=?",name,state,district,village,taluk,name,state,district,village,taluk,soil,f.id);
        db.update("update users set full_name=? where id=?",name,u.getId());
        log(f,http,"EDIT_FARMER_PROFILE","FARMER_PROFILE",Long.toString(f.id),"Farmer profile updated; identity changes require review");return saved();
    }
    @PatchMapping("/farmer/settings/preferences")
    @Transactional
    public ApiResponse<?> preferences(@AuthenticationPrincipal User u,@RequestBody Map<String,String>b){
        Farmer f=farmer(u);String language=choice(b,"language","en","kn","hi");
        db.update("update users set preferred_lang=? where id=?",language,u.getId());
        db.update("insert into notification_preferences(farmer_id,mandi_sms_whatsapp,pest_weather_alerts,scheme_deadlines,past_approval_notice) values(?,?,?,?,?) on conflict(farmer_id) do update set mandi_sms_whatsapp=excluded.mandi_sms_whatsapp,pest_weather_alerts=excluded.pest_weather_alerts,scheme_deadlines=excluded.scheme_deadlines,past_approval_notice=excluded.past_approval_notice,updated_at=current_timestamp",f.id,"true".equals(b.get("mandi")),"true".equals(b.get("pest")),"true".equals(b.get("scheme")),"true".equals(b.get("audit")));
        return saved();
    }
    @PostMapping("/farmer/settings/revoke-sessions")
    @Transactional
    public ApiResponse<?> revoke(@AuthenticationPrincipal User u,HttpServletRequest http){
        Farmer f=farmer(u);db.update("update users set token_version=token_version+1 where id=?",u.getId());log(f,http,"REVOKE_FARMER_SESSIONS","FARMER_PROFILE",Long.toString(f.id),"Farmer requested sign out of all sessions");return saved();
    }
    @PostMapping("/farmer/export-log")
    public ApiResponse<?> export(@AuthenticationPrincipal User u,@RequestBody Map<String,String>b,HttpServletRequest http){
        Farmer f=farmer(u);log(f,http,"EXPORT_FARMER_DATA","FARMER_PROFILE",Long.toString(f.id),field(b,"scope",150));return saved();
    }
    @GetMapping("/farmer/backup")
    public ApiResponse<?> backup(@AuthenticationPrincipal User u){
        Farmer f=farmer(u);
        return ApiResponse.ok(Map.ofEntries(Map.entry("profile",profile(f)),Map.entry("plots",plots(f)),Map.entry("crops",crops(f)),
            Map.entry("transactions",rows("select * from transactions where farmer_id=? order by tx_date,id",f.id)),
            Map.entry("equipment",rows("select * from equipment_labor_bookings where farmer_id=?",f.id)),
            Map.entry("tasks",rows("select * from daily_tasks where farmer_id=?",f.id)),
            Map.entry("past",rows("select * from past_problems where farmer_id=?",f.id)),
            Map.entry("recordUpdateRequests",rows("select * from record_update_requests where farmer_id=?",f.id)),
            Map.entry("requirements",rows("select * from present_requirements where farmer_id=?",f.id)),
            Map.entry("goals",rows("select * from future_goals where farmer_id=?",f.id)),
            Map.entry("bookings",rows("select * from cold_storage_bookings where farmer_id=?",f.id)),
            Map.entry("soilCards",rows("select sc.* from soil_health_cards sc join soil_samples ss on ss.id=sc.sample_id where ss.farmer_id=? and sc.published_at is not null",f.id)),
            Map.entry("schemeRecords",rows("select * from schemes_applications where farmer_id=?",f.id)),
            Map.entry("alerts",rows("select * from price_alerts where farmer_id=?",f.id)),
            Map.entry("tickets",rows("select * from support_tickets where farmer_id=?",f.id)),
            Map.entry("ticketMessages",rows("select m.* from ticket_messages m join support_tickets t on t.id=m.ticket_id where t.farmer_id=?",f.id))));
    }

    @PostMapping("/admin/hubs")
    @Transactional
    public ApiResponse<?> createHub(@AuthenticationPrincipal User u,@RequestBody Map<String,String>b,HttpServletRequest http){
        if(u==null||!RoleHierarchy.isAdmin(u.getRole()))throw new AccessDeniedException("Administrator required");
        String name=field(b,"name",140);
        if(!rows("select id from cold_storage_hubs where lower(hub_name)=lower(?)",name).isEmpty())throw new IllegalArgumentException("Hub name already exists");
        Object id=one("insert into cold_storage_hubs(hub_name,block,total_capacity_qtl,rate_per_qtl_month,early_discount_pct) values(?,?,?,?,0) returning id",name,field(b,"block",80),number(b,"capacity","0.01","99999999"),number(b,"rate","0","999999")).get("id");
        audit.append(u.getId(),u.getRole(),u.getUsernameCode(),null,"CREATE_HUB","HUB",id.toString(),null,null,"Admin registered storage capacity",http.getRemoteAddr());return saved();
    }
}
