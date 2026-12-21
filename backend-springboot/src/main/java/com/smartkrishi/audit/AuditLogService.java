package com.smartkrishi.audit;

import com.smartkrishi.common.CryptoService;
import com.smartkrishi.common.MaskingUtils;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

/**
 * Append-only immutable audit trail writer with SHA-256 hash chaining.
 * Exposes NO update or delete methods.
 */
@Service
public class AuditLogService {
    private final AuditLogRepository repo;
    private final CryptoService crypto;
    @Autowired private JdbcTemplate db;
    @Value("${spring.profiles.active:}") private String profiles;

    public AuditLogService(AuditLogRepository repo, CryptoService crypto) {
        this.repo = repo;
        this.crypto = crypto;
    }

    @Transactional
    public AuditLog append(Long actorUserId, String actorRole, String actorName,
                           Long targetUserId, String action, String entityType, String entityId,
                           String oldStateJson, String newStateJson, String reason, String rawIp) {
        if(db!=null && profiles!=null && java.util.Arrays.asList(profiles.split(",")).contains("prod"))
            db.queryForList("select pg_advisory_xact_lock(723451092)");
        String prevHash = repo.findTopByOrderByIdDesc().map(AuditLog::getRowHashSha256).orElse("GENESIS");
        LocalDateTime now = LocalDateTime.now();
        String maskedIp = MaskingUtils.maskIp(rawIp);

        AuditLog log = new AuditLog();
        log.setActorUserId(actorUserId);
        log.setActorRole(actorRole != null ? actorRole : "SYSTEM");
        log.setActorName(actorName);
        log.setTargetUserId(targetUserId);
        log.setAction(action);
        log.setEntityType(entityType);
        log.setEntityId(entityId);
        log.setOldStateJson(oldStateJson);
        log.setNewStateJson(newStateJson);
        log.setReason(reason);
        log.setIpAddress(maskedIp);
        log.setPrevHash(prevHash);
        log.setCreatedAt(now);

        String payload = String.join("|",
                prevHash, String.valueOf(actorUserId), log.getActorRole(),
                String.valueOf(targetUserId), action, entityType, entityId,
                String.valueOf(oldStateJson), String.valueOf(newStateJson),
                String.valueOf(reason), maskedIp, now.toString());
        log.setRowHashSha256(crypto.sha256Hex(payload));
        return repo.saveAndFlush(log);
    }
}
