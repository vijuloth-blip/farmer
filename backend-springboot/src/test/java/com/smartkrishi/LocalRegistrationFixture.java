package com.smartkrishi;

import com.smartkrishi.model.User;
import com.smartkrishi.repository.UserRepository;
import org.springframework.boot.SpringApplication;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.DriverManager;
import java.time.LocalDateTime;
import java.util.UUID;
import java.util.Map;
import java.util.HashMap;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.*;
import static org.junit.jupiter.api.Assertions.*;

/** Test classpath only. Uses a new isolated PostgreSQL schema on loopback for every run. */
public class LocalRegistrationFixture {
    private static final String PASSWORD = UUID.randomUUID().toString();
    private static org.springframework.context.ConfigurableApplicationContext context;

    public static void main(String[] args) throws Exception {
        String url = "jdbc:postgresql://127.0.0.1:55596/postgres";
        String schema = "fixture_" + UUID.randomUUID().toString().replace("-", "");
        String pass = System.getenv("SK_TEST_PG_PASS");
        try (var connection = DriverManager.getConnection(url, "sk_local", pass);
             var sql = connection.createStatement()) {
            sql.execute("CREATE SCHEMA " + schema);
        }
        context = SpringApplication.run(SmartKrishiApplication.class,
            "--spring.profiles.active=dev", "--server.address=127.0.0.1", "--server.port=18097",
            "--spring.datasource.url=" + url + "?currentSchema=" + schema,
            "--spring.datasource.username=sk_local", "--spring.datasource.password=" + pass,
            "--spring.datasource.driver-class-name=org.postgresql.Driver",
            "--spring.jpa.hibernate.ddl-auto=update", "--spring.h2.console.enabled=false",
            "--smartkrishi.seed.enabled=false", "--smartkrishi.jwt.secret=" + UUID.randomUUID(),
            "--smartkrishi.registration.enabled=true",
            "--smartkrishi.registration.in-person=" + !Boolean.getBoolean("pendingOnly"));
        var db = context.getBean(JdbcTemplate.class);
        var users = context.getBean(UserRepository.class);
        var encoder = context.getBean(PasswordEncoder.class);
        String hash = encoder.encode(PASSWORD);
        for (String code : new String[]{"legacy", "expired", "owner", "employee"}) {
            User u = new User();
            u.setEmail(code + "@example.test");
            if (!"owner".equals(code)) u.setUsernameCode(code);
            u.setRole(switch (code) {
                case "legacy" -> "ADMIN";
                case "employee" -> "FIELD_OFFICER";
                default -> "SUPER_ADMIN";
            });
            u.setPasswordHash(hash);
            if ("expired".equals(code)) {
                u.setTempPasswordExpiresAt(LocalDateTime.now().minusHours(1));
                u.setForcePasswordChange(true);
            }
            users.saveAndFlush(u);
        }
        db.execute(Files.readString(Path.of("../database/migrations/001_farmer_registration.sql")));
        if (users.count() != 4) throw new IllegalStateException("Unexpected fixture records");
        System.out.println("PG fixture ready " + db.queryForObject("show server_version",String.class));
    }

    private final TestRestTemplate http = new TestRestTemplate();
    private Map call(String path, Object data, String token, int expected) {
        var headers = new HttpHeaders();
        if (token != null) headers.setBearerAuth(token);
        var result = http.exchange("http://127.0.0.1:18097/api/v1/" + path,
                data == null ? HttpMethod.GET : HttpMethod.POST, new HttpEntity<>(data, headers), Map.class);
        assertEquals(expected, result.getStatusCode().value(), path);
        return result.getBody();
    }

    private Map<String,String> form() {
        return new HashMap<>();
    }

    private String login(String prefix, String identifier, int expected) {
        var body = form();
        body.putAll(Map.of("identifier",identifier,"password",PASSWORD));
        var result = call(prefix+"auth/login", body, null, expected);
        if (expected == 200) return (String)((Map)result.get("data")).get("token");
        assertNull(result.get("data"));
        return (String) result.get("message");
    }

    @Test void registration() throws Exception {
        try {
            http.getRestTemplate().setRequestFactory(new org.springframework.http.client.JdkClientHttpRequestFactory());
            main(new String[0]);
            assertEquals("Admin privileges required",login("admin/","legacy@example.test",403));
            assertEquals("Temporary password expired; request Admin reset",login("admin/","expired@example.test",403));
            String owner = login("admin/","owner@example.test",200);
            String employee = login("employee/","employee",200);
            assertEquals("SUPER_ADMIN", ((Map)call("session",null,owner,200).get("data")).get("role"));
            String list = call("admin/security/users",null,owner,200).toString();
            assertFalse(list.contains("passwordHash") || list.contains("mfaSecretEnc"));
            var registration = form();
            registration.putAll(Map.of("fullName","Test Farmer","email","farmer@example.test","password",PASSWORD,
                    "confirmPassword",PASSWORD,"district","Tumakuru","state","Karnataka","mobile","9000000007"));
            assertNull(call("auth/registration",registration,null,201).get("data"));
            call("auth/registration",registration,null,409);
            login("","+919000000007",401);
            String queue = "admin/registrations";
            call(queue,null,employee,403);
            var rows = (java.util.List)call(queue,null,owner,200).get("data");
            assertEquals(1,rows.size());
            String verify = queue + "/" + ((Map) rows.getFirst()).get("id") + "/verify";
            call(verify,Map.of("verifiedInPerson",false,"password",PASSWORD),owner,403);
            var approval = Map.of("verifiedInPerson",true,"password",PASSWORD);
            if (Boolean.getBoolean("pendingOnly")) {
                call(verify,approval,owner,403);
                assertTrue(call(queue,null,owner,200).toString().contains("PENDING"));
                return;
            }
            var code = (Map)call(verify,approval,owner,200).get("data");
            var reissuedCode = (Map)call(verify,approval,owner,200).get("data");
            assertNotEquals(code.get("activationCode"),reissuedCode.get("activationCode"));
            String activate = "auth/registration/activate";
            call(activate,code,null,400);
            var created = (Map)call(activate,reissuedCode,null,200).get("data");
            assertFalse(created.containsKey("token"));
            String farmer = login("",(String)created.get("farmerId"),200);
            assertEquals("FARMER",((Map)call("session",null,farmer,200).get("data")).get("role"));
            call("farmer/requirements",null,farmer,200);
            assertNotNull(login("", "farmer@example.test", 200));
            call(queue,null,farmer,403);
        } finally {
            if (context != null) context.close();
        }
    }
}
