package com.smartkrishi.controller;

import com.smartkrishi.audit.AuditLogRepository;
import com.smartkrishi.audit.AuditLogService;
import com.smartkrishi.common.ApiResponse;
import com.smartkrishi.common.RoleHierarchy;
import com.smartkrishi.model.*;
import com.smartkrishi.repository.*;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.*;

@RestController
@RequestMapping("/api/v1")
class PortalSummaryController {
    private final FarmerProfileRepository farmerRepo;
    private final PresentRequirementRepository reqRepo;
    private final PastProblemRepository pastRepo;
    private final RecordUpdateRequestRepository auditReqRepo;
    private final MandiPriceRepository mandiRepo;
    private final AuditLogRepository auditLogRepo;
    private final AuditLogService auditLogService;
    private final org.springframework.jdbc.core.JdbcTemplate db;

    PortalSummaryController(FarmerProfileRepository farmerRepo, PresentRequirementRepository reqRepo,
                            PastProblemRepository pastRepo, RecordUpdateRequestRepository auditReqRepo,
                            MandiPriceRepository mandiRepo, AuditLogRepository auditLogRepo,
                            AuditLogService auditLogService,org.springframework.jdbc.core.JdbcTemplate db) {
        this.farmerRepo = farmerRepo;
        this.reqRepo = reqRepo;
        this.pastRepo = pastRepo;
        this.auditReqRepo = auditReqRepo;
        this.mandiRepo = mandiRepo;
        this.auditLogRepo = auditLogRepo;
        this.auditLogService = auditLogService;
        this.db=db;
    }

    private User requireAuditAdministrator(Authentication auth) {
        User user = (User) auth.getPrincipal();
        if (!RoleHierarchy.isAdmin(user.getRole()))
            throw new org.springframework.security.access.AccessDeniedException("Administrator role required");
        return user;
    }

    // ---- Farmer: Direct edit/delete of locked past records blocked with 403 ----
    @PutMapping("/farmer/past-problems/{id}")
    public ResponseEntity<ApiResponse<Void>> blockLockedPastEdit(@PathVariable Long id) {
        return lockedPastRecordResponse();
    }

    @DeleteMapping("/farmer/past-problems/{id}")
    public ResponseEntity<ApiResponse<Void>> blockLockedPastDelete(@PathVariable Long id) {
        return lockedPastRecordResponse();
    }

    private ResponseEntity<ApiResponse<Void>> lockedPastRecordResponse() {
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(ApiResponse.fail("Locked past record cannot be edited directly. Submit a Request Past Record Update instead."));
    }

    // ---- Admin: Atomic Locked-Record Final Unlock (optimistic lock + mandatory note) ----
    @GetMapping("/admin/past-audits")
    public ApiResponse<?> getPastAuditRequests(Authentication auth, @RequestParam(defaultValue = "0") int page,
                                               @RequestParam(defaultValue = "50") int size) {
        requireAuditAdministrator(auth);
        int safePage = Math.max(0, page);
        int safeSize = Math.min(100, Math.max(1, size));
        return ApiResponse.ok(auditReqRepo.findAll(PageRequest.of(safePage, safeSize,
                org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "createdAt")))
                .getContent().stream().map(r -> Map.ofEntries(
                Map.entry("id", r.getId()), Map.entry("audit_code", Objects.toString(r.getAuditCode(), "")),
                Map.entry("farmer_id", Objects.toString(r.getFarmerId(), "")),
                Map.entry("target_table", Objects.toString(r.getTargetTable(), "")),
                Map.entry("target_record_id", Objects.toString(r.getTargetRecordId(), "")),
                Map.entry("field_name", Objects.toString(r.getFieldName(), "")),
                Map.entry("old_value", Objects.toString(r.getOldValue(), "")),
                Map.entry("requested_value", Objects.toString(r.getRequestedValue(), "")),
                Map.entry("reason", Objects.toString(r.getReason(), "")),
                Map.entry("status", Objects.toString(r.getStatus(), "")),
                Map.entry("created_at", Objects.toString(r.getCreatedAt(), "")),
                Map.entry("recovery_date",Objects.toString(r.getRecoveryDate(),"")),
                Map.entry("version", r.getVersion()))).toList());
    }

    @PostMapping("/admin/past-audits/{id}/unlock")
    @Transactional
    public ApiResponse<RecordUpdateRequest> adminUnlockPastRecord(@PathVariable Long id,
                                                                  @RequestBody Map<String, String> body,
                                                                  Authentication auth, HttpServletRequest req) {
        User u = requireAuditAdministrator(auth);
        String note = body.getOrDefault("note", "").trim();
        if (note.isEmpty() || note.length()>250) {
            throw new IllegalArgumentException("Mandatory Admin verification note is required");
        }
        RecordUpdateRequest rur = auditReqRepo.findById(id).orElseThrow(() -> new IllegalArgumentException("Audit request not found"));
        if (!"PRE_VERIFIED".equals(rur.getStatus()) || rur.getPreVerifiedBy()==null)
            throw new IllegalArgumentException("Employee pre-verification is required before approval");
        if (!"past_problems".equalsIgnoreCase(rur.getTargetTable()) || !"recovered_inr".equalsIgnoreCase(rur.getFieldName()))
            throw new IllegalArgumentException("Unsupported field");
        PastProblem target = pastRepo.findForUpdate(rur.getTargetRecordId()).orElseThrow();
        if (!Objects.equals(target.getFarmerId(),rur.getFarmerId()) || !target.isLocked())
            throw new IllegalArgumentException("Record mismatch");
        BigDecimal value = new BigDecimal(rur.getRequestedValue());
        if (value.signum()<0 || value.compareTo(target.getFinancialImpactInr())>0 || target.getRecoveredInr().compareTo(new BigDecimal(rur.getOldValue()))!=0)
            throw new IllegalArgumentException("Verify the ledger values");
        String oldVal = rur.getOldValue();
        java.time.LocalDate received=rur.getRecoveryDate();
        if(received==null) {
            try {received=java.time.LocalDate.parse(body.get("recoveryDate"));}
            catch(Exception e){throw new IllegalArgumentException("Actual recovery date required");}
        }
        if(received.isAfter(java.time.LocalDate.now()))throw new IllegalArgumentException("Recovery date cannot be in the future");
        BigDecimal adjustment=value.subtract(new BigDecimal(oldVal));
        rur.setStatus("APPROVED");
        rur.setReviewedBy(u.getId());
        rur.setReviewComment(note);
        auditReqRepo.saveAndFlush(rur);

        target.setRecoveredInr(value);
        target.setStatus(value.compareTo(target.getFinancialImpactInr())>=0?"RESOLVED":"PENDING_SETTLEMENT");
        pastRepo.saveAndFlush(target);
        if(adjustment.signum()!=0)db.update("insert into transactions(farmer_id,tx_type,category,description,amount_inr,tx_date,settlement_status,is_locked,source_audit_request_id) values(?,'INCOME','PAST_RECOVERY_ADJUSTMENT',?,?,?,'SETTLED',true,?)",
            rur.getFarmerId(),"Approved recovery adjustment "+rur.getAuditCode(),adjustment,received,id);
        auditLogService.append(u.getId(), u.getRole(), u.getUsernameCode(), null,
                "UNLOCK_RECORD", rur.getTargetTable().toUpperCase(), rur.getAuditCode(),
                oldVal, rur.getRequestedValue(), note, req.getRemoteAddr());
        return ApiResponse.ok("Locked record unlocked and updated atomically", rur);
    }

    @PostMapping("/admin/past-audits/{id}/reject")
    @Transactional
    public ApiResponse<?> reject(@PathVariable Long id, @RequestBody Map<String,String> body,
                                 Authentication auth, HttpServletRequest http) {
        User actor = requireAuditAdministrator(auth);
        String note = Objects.toString(body.get("note"),"").strip();
        RecordUpdateRequest row = auditReqRepo.findById(id).orElseThrow();
        if (note.isEmpty() || note.length()>250 || Set.of("APPROVED","REJECTED").contains(row.getStatus()))
            throw new IllegalArgumentException("Check note and decision status");
        String previous = row.getStatus();
        row.setStatus("REJECTED");
        row.setReviewedBy(actor.getId());
        row.setReviewComment(note);
        auditReqRepo.saveAndFlush(row);
        auditLogService.append(actor.getId(),actor.getRole(),actor.getFullName(),null,"REJECT_UPDATE",
                "RECORD_UPDATE",row.getAuditCode(),previous,"REJECTED",note,http.getRemoteAddr());
        return ApiResponse.ok(Map.of("status","REJECTED"));
    }

    // ---- Admin: Read-only Append-Only Audit Logs (no PUT or DELETE routes exist) ----
    @GetMapping("/admin/audit-logs")
    public ApiResponse<?> getAuditLogs(@RequestParam(defaultValue = "0") int page,
                                       @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(auditLogRepo.findAllByOrderByCreatedAtDesc(PageRequest.of(page, size)));
    }
}
