package com.smartkrishi.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

/** Serves only the real frontend entry point and its fixed, allowlisted assets. */
@RestController
class WebFrontendController {
    private final Path devRoot;

    WebFrontendController(Environment environment,
                          @Value("${smartkrishi.web.dev-directory:}") String configured) {
        devRoot = environment.acceptsProfiles(Profiles.of("dev"))
            ? (configured.isBlank()
                ? List.of(Path.of("../web-app"), Path.of("web-app")).stream()
                    .filter(p -> Files.isRegularFile(p.resolve("production.html")))
                    .findFirst().orElse(null)
                : Path.of(configured))
            : null;
    }

    @GetMapping({"/", "/production.html"})
    ResponseEntity<Resource> index() {
        return asset("production.html", MediaType.TEXT_HTML);
    }

    @GetMapping("/css/production.css")
    ResponseEntity<Resource> productionCss() {
        return asset("css/production.css", MediaType.valueOf("text/css"));
    }

    @GetMapping("/css/styles.css")
    ResponseEntity<Resource> sharedCss() {
        return asset("css/styles.css", MediaType.valueOf("text/css"));
    }

    @GetMapping("/js/production.js")
    ResponseEntity<Resource> productionJs() {
        return asset("js/production.js", MediaType.valueOf("text/javascript"));
    }

    @GetMapping("/js/admin-security.js")
    ResponseEntity<Resource> adminSecurityJs() {
        return asset("js/admin-security.js", MediaType.valueOf("text/javascript"));
    }

    private ResponseEntity<Resource> asset(String name, MediaType type) {
        Resource resource = devRoot == null
            ? new ClassPathResource("static/" + name)
            : new FileSystemResource(devRoot.resolve(name));
        if (!resource.exists() || !resource.isReadable()) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok()
            .cacheControl(CacheControl.noCache())
            .contentType(type)
            .body(resource);
    }
}
