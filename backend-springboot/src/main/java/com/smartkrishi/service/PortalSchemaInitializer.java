package com.smartkrishi.service;

import javax.sql.DataSource;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.stereotype.Component;

@Component
@Profile("prod")
@Order(2)
public class PortalSchemaInitializer implements CommandLineRunner {
    private final DataSource dataSource;

    public PortalSchemaInitializer(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @Override
    public void run(String... args) {
        new ResourceDatabasePopulator(new ClassPathResource("admin-portal-schema.sql"), new ClassPathResource("employee-portal-schema.sql"), new ClassPathResource("farmer-portal-schema.sql")).execute(dataSource);
    }
}
