package com.smartkrishi.controller;

import com.smartkrishi.common.ApiResponse;
import com.smartkrishi.common.CryptoService;
import com.smartkrishi.common.RoleHierarchy;
import com.smartkrishi.model.FarmerProfile;
import com.smartkrishi.model.User;
import com.smartkrishi.repository.FarmerProfileRepository;
import com.smartkrishi.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class FarmerRegistrationController {
    private final JdbcTemplate db;
    private final CryptoService crypto;
    private final PasswordEncoder passwords;
    private final UserRepository users;
    private final FarmerProfileRepository profiles;
    private final boolean enabled;
    private final boolean inPerson;
    private final SecureRandom random = new SecureRandom();

    public FarmerRegistrationController(JdbcTemplate db, CryptoService crypto,
            PasswordEncoder passwords, UserRepository users, FarmerProfileRepository profiles,
            @Value("${smartkrishi.registration.enabled:false}") boolean enabled,
            @Value("${smartkrishi.registration.in-person:false}") boolean inPerson) {
        this.db = db;
        this.crypto = crypto;
        this.passwords = passwords;
        this.users = users;
        this.profiles = profiles;
        this.enabled = enabled;
        this.inPerson = inPerson;
    }

    @GetMapping("/auth/registration")
    public ApiResponse<?> capabilities() {
        return ApiResponse.ok(Map.of("enabled", enabled, "inPerson", enabled && inPerson));
    }

    private void checkEnabled() {
        if (!enabled) throw new SecurityException("Registration is not configured");
    }

    private static String field(Map<String,String> body, String key) {
        String value = body.get(key);
        int maximum = key.equals("email") ? 254 : 100;
        if (value == null || value.isBlank() || value.length() > maximum || value.chars().anyMatch(Character::isISOControl))
            throw new IllegalArgumentException("Check your registration details");
        return value.strip();
    }

    @PostMapping("/auth/registration")
    @Transactional
    public ResponseEntity<?> submit(@RequestBody Map<String,String> body) {
        checkEnabled();
        String email = field(body, "email").toLowerCase(java.util.Locale.ROOT);
        if (!email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) throw new IllegalArgumentException("Enter a valid email address");
        String password = body.get("password");
        if (password == null || password.length() < 12 || password.getBytes(StandardCharsets.UTF_8).length > 72)
            throw new IllegalArgumentException("Use a password of at least 12 characters");
        if (!password.equals(body.get("confirmPassword"))) throw new IllegalArgumentException("Passwords do not match");
        String number = field(body, "mobile").replaceAll("[ ()-]", "");
        if (number.matches("[6-9]\\d{9}")) number = "+91" + number;
        if (!number.matches("\\+91[6-9]\\d{9}")) throw new IllegalArgumentException("Enter an Indian mobile number");
        lockAccountKeys(email, number);
        if (Boolean.TRUE.equals(db.queryForObject("SELECT EXISTS(SELECT 1 FROM users WHERE lower(email)=? OR mobile_number IN (?,?,?)) OR EXISTS(SELECT 1 FROM farmer_registration WHERE lower(email)=? OR mobile IN (?,?,?))", Boolean.class,
                email, number, number.substring(3), number.substring(1), email, number, number.substring(3), number.substring(1))))
            return ResponseEntity.status(409).body(ApiResponse.fail("An account or registration already uses this email or mobile number"));
        int inserted = db.update("""
            INSERT INTO farmer_registration (id, full_name, email, password_hash, mobile, district, state_name, village, taluk, acreage, preferred_lang)
            SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE NOT EXISTS
              (SELECT 1 FROM users WHERE lower(email)=? OR mobile_number IN (?, ?, ?))
              AND NOT EXISTS (SELECT 1 FROM farmer_registration WHERE lower(email)=? OR mobile IN (?, ?, ?))
            ON CONFLICT (mobile) DO NOTHING
            """, UUID.randomUUID(), field(body,"fullName"), email, passwords.encode(password), number, field(body,"district"), field(body,"state"),
                optional(body,"village"), optional(body,"taluk"), acreage(body), language(body), email, number, number.substring(3), number.substring(1),
                email, number, number.substring(3), number.substring(1));
        if (inserted != 1) return ResponseEntity.status(409).body(ApiResponse.fail("An account or registration already uses this email or mobile number"));
        return ResponseEntity.status(201).body(ApiResponse.ok("Registration received. Sign in after office verification.", null));
    }

    private static String optional(Map<String,String> body,String key) {
        String value=body.get(key);
        return value==null||value.isBlank()?null:field(body,key);
    }

    private void lockAccountKeys(String email, String mobile) {
        // Share the same database locks with Employee onboarding so the account namespace stays unique.
        db.query("SELECT pg_advisory_xact_lock(hashtextextended(?, 1))", rs -> null, "account-email:" + email);
        db.query("SELECT pg_advisory_xact_lock(hashtextextended(?, 1))", rs -> null, "account-mobile:" + mobile);
    }

    private static java.math.BigDecimal acreage(Map<String,String> body) {
        if(body.getOrDefault("acreage","").isBlank())return null;
        var value=new java.math.BigDecimal(body.get("acreage"));
        if(value.signum()<0||value.compareTo(new java.math.BigDecimal("999999"))>0)throw new IllegalArgumentException("Invalid acreage");
        return value;
    }

    private static String language(Map<String,String> body) {
        String value=body.getOrDefault("language","en");
        if(!java.util.Set.of("en","kn","hi").contains(value))throw new IllegalArgumentException("Invalid language");
        return value;
    }

    private User reviewer(Authentication auth) {
        checkEnabled();
        if (auth == null || !(auth.getPrincipal() instanceof User actor) || !java.util.Set.of("ADMIN","SUPER_ADMIN").contains(actor.getRole()))
            throw new SecurityException("Administrator required");
        return actor;
    }

    @GetMapping("/admin/registrations")
    public ResponseEntity<?> pending(Authentication auth) {
        reviewer(auth);
        var requests = db.queryForList("""
            SELECT id, full_name, mobile, district, state_name, village, taluk, acreage, status, submitted_at,
                   (status IN ('PENDING','VERIFIED')) AS reviewable,
                   (status = 'VERIFIED' AND expires_at > now() AND attempts < 5) AS code_issued
            FROM farmer_registration WHERE status <> 'ACTIVE' ORDER BY submitted_at
            """);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.ok(requests));
    }

    @PostMapping("/admin/registrations/{id}/verify")
    @Transactional
    public ResponseEntity<?> verify(@PathVariable UUID id, Authentication auth, @RequestBody Map<String,Object> body) {
        User actor = reviewer(auth);
        if (!inPerson || !Boolean.TRUE.equals(body.get("verifiedInPerson")))
            throw new SecurityException("In-person identity and phone verification required");
        if(actor.getLockedUntil()!=null&&actor.getLockedUntil().isAfter(java.time.LocalDateTime.now()))
            return ResponseEntity.status(423).body(ApiResponse.fail("Account temporarily locked"));
        String password=java.util.Objects.toString(body.get("password"),"");
        if(!passwords.matches(password,actor.getPasswordHash())){
            db.update("update users set failed_attempts=failed_attempts+1,locked_until=case when failed_attempts+1>=5 then current_timestamp+interval '30 minutes' else locked_until end where id=?",actor.getId());
            return ResponseEntity.status(403).body(ApiResponse.fail("Administrator verification failed"));
        }
        db.update("update users set failed_attempts=0,locked_until=null where id=?",actor.getId());
        byte[] bytes = new byte[24];
        random.nextBytes(bytes);
        String handover = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        int count = db.update("""
            UPDATE farmer_registration SET status='VERIFIED', verified_by=?, verified_at=now(),
                token_hash=?, expires_at=now()+interval '30 minutes', attempts=0, enrollment_enc=NULL
            WHERE id=? AND status IN ('PENDING','VERIFIED')
            """, actor.getId(), crypto.sha256Hex(handover), id);
        if (count != 1) return ResponseEntity.status(409).body(ApiResponse.fail("Registration is no longer eligible for verification"));
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.ok(Map.of("activationCode", handover)));
    }

    private Map<String,Object> lockedRequest(Map<String,String> body) {
        checkEnabled();
        if (!inPerson) throw new SecurityException("Activation paused");
        var rows = db.queryForList("""
            SELECT * FROM farmer_registration WHERE token_hash=? AND status='VERIFIED'
                AND expires_at>clock_timestamp() AND attempts<5 FOR UPDATE
            """, crypto.sha256Hex(field(body,"activationCode")));
        if (rows.size() != 1) throw new IllegalArgumentException("Invalid or expired activation");
        return rows.getFirst();
    }

    @PostMapping("/auth/registration/activate")
    @Transactional
    public ResponseEntity<?> activate(@RequestBody Map<String,String> body) {
        var row = lockedRequest(body);
        String email = ((String) row.get("email")).toLowerCase(java.util.Locale.ROOT);
        String number = (String) row.get("mobile");
        lockAccountKeys(email, number);
        if (Boolean.TRUE.equals(db.queryForObject(
                "SELECT EXISTS(SELECT FROM users WHERE lower(email)=? OR mobile_number IN (?,?,?))", Boolean.class,
                email, number, number.substring(3), number.substring(1))))
            return ResponseEntity.status(409).body(ApiResponse.fail("Contact your administrator"));
        User farmer = new User();
        farmer.setUsernameCode("F-" + UUID.randomUUID());
        farmer.setMobileNumber(number);
        farmer.setRole("FARMER");
        farmer.setEmail((String) row.get("email"));
        farmer.setFullName((String)row.get("full_name"));
        farmer.setPreferredLang(java.util.Objects.toString(row.get("preferred_lang"),"en"));
        farmer.setCreatedByAdminId((Long)row.get("verified_by"));
        farmer.setPasswordHash((String) row.get("password_hash"));
        users.saveAndFlush(farmer);
        FarmerProfile profile = new FarmerProfile();
        profile.setUserId(farmer.getId());
        profile.setFarmerCode(farmer.getUsernameCode());
        profile.setFullName((String)row.get("full_name"));
        profile.setDistrict((String)row.get("district"));
        profile.setState((String)row.get("state_name"));
        profile.setVillage((String)row.get("village"));
        profile.setTaluk((String)row.get("taluk"));
        if(row.get("acreage") instanceof java.math.BigDecimal area)profile.setTotalAcreage(area);
        profiles.saveAndFlush(profile);
        db.update("""
            UPDATE farmer_registration SET status='ACTIVE', activated_user=?, activated_at=now(),
                token_hash=NULL, expires_at=NULL, enrollment_enc=NULL WHERE id=?
            """, farmer.getId(), row.get("id"));
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
            .body(ApiResponse.ok(Map.of("farmerId", farmer.getUsernameCode())));
    }
}
