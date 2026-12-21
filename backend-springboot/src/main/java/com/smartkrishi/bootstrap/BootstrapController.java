package com.smartkrishi.bootstrap;

import com.smartkrishi.common.ApiResponse;
import com.smartkrishi.model.User;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class BootstrapController {
    private final BootstrapReadPort readPort;

    public BootstrapController(BootstrapReadPort readPort) {
        this.readPort = readPort;
    }

    @GetMapping("/bootstrap")
    public ApiResponse<Map<String, Object>> bootstrap(Authentication authentication) {
        if (authentication == null || !(authentication.getPrincipal() instanceof User user))
            throw new SecurityException("Sign in required");
        return ApiResponse.ok(readPort.load(user));
    }
}
