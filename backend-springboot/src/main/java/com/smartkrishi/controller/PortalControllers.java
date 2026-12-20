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

    PortalSummaryController(FarmerProfileRepository farmerRepo, PresentRequirementRepository reqRepo,
                            PastProblemRepository pastRepo, RecordUpdateRequestRepository auditReqRepo,
                            MandiPriceRepository mandiRepo, AuditLogRepository auditLogRepo,
                            AuditLogService auditLogService) {
        this.farmerRepo = farmerRepo;
        this.reqRepo = reqRepo;
        this.pastRepo = pastRepo;
        this.auditReqRepo = auditReqRepo;
        this.mandiRepo = mandiRepo;
        this.auditLogRepo = auditLogRepo;
        this.auditLogService = auditLogService;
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

    // ---- Employee: Pre-verify request (cannot unlock locked past record directly) ----
    @PostMapping("/employee/requests/{id}/verify")
    public ApiResponse<PresentRequirement> employeeVerifyReq(@PathVariable Long id,
                                                             @RequestBody Map<String, String> body,
                                                             Authentication auth, HttpServletRequest req) {
        User u = (User) auth.getPrincipal();
        PresentRequirement pr = reqRepo.findById(id).orElseThrow(() -> new IllegalArgumentException("Requirement not found"));
        String oldStatus = pr.getStatus();
        String decision = body.getOrDefault("decision", "FORWARD");
        pr.setStatus("HOLD".equalsIgnoreCase(decision) ? "HOLD_INFO" : "PRE_VERIFIED");
        pr.setNotes(body.getOrDefault("notes", ""));
        reqRepo.save(pr);
        auditLogService.append(u.getId(), u.getRole(), u.getUsernameCode(), null,
                "PRE_VERIFY_REQUEST", "PRESENT_REQUIREMENT", pr.getReqCode(),
                oldStatus, pr.getStatus(), pr.getNotes(), req.getRemoteAddr());
        return ApiResponse.ok("Verification recorded", pr);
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
                Map.entry("version", r.getVersion()))).toList());
    }

    @PostMapping("/admin/past-audits/{id}/unlock")
    @Transactional
    public ApiResponse<RecordUpdateRequest> adminUnlockPastRecord(@PathVariable Long id,
                                                                  @RequestBody Map<String, String> body,
                                                                  Authentication auth, HttpServletRequest req) {
        User u = requireAuditAdministrator(auth);
        String note = body.getOrDefault("note", "").trim();
        if (note.isEmpty()) {
            throw new IllegalArgumentException("Mandatory Admin verification note is required");
        }
        RecordUpdateRequest rur = auditReqRepo.findById(id).orElseThrow(() -> new IllegalArgumentException("Audit request not found"));
        String oldVal = rur.getOldValue();
        rur.setStatus("APPROVED");
        rur.setReviewedBy(u.getId());
        rur.setReviewComment(note);
        auditReqRepo.save(rur);

        if ("past_problems".equalsIgnoreCase(rur.getTargetTable())) {
            pastRepo.findById(rur.getTargetRecordId()).ifPresent(pp -> {
                if ("recovered_inr".equalsIgnoreCase(rur.getFieldName())) {
                    pp.setRecoveredInr(new BigDecimal(rur.getRequestedValue().replaceAll("[^0-9.]", "")));
                    pp.setStatus("RESOLVED");
                    pastRepo.save(pp);
                }
            });
        }
        auditLogService.append(u.getId(), u.getRole(), u.getUsernameCode(), null,
                "UNLOCK_RECORD", rur.getTargetTable().toUpperCase(), rur.getAuditCode(),
                oldVal, rur.getRequestedValue(), note, req.getRemoteAddr());
        return ApiResponse.ok("Locked record unlocked and updated atomically", rur);
    }

    // ---- Admin: Read-only Append-Only Audit Logs (no PUT or DELETE routes exist) ----
    @GetMapping("/admin/audit-logs")
    public ApiResponse<?> getAuditLogs(@RequestParam(defaultValue = "0") int page,
                                       @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(auditLogRepo.findAllByOrderByCreatedAtDesc(PageRequest.of(page, size)));
    }
}
