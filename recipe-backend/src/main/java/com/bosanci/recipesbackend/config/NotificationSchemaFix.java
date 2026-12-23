package com.bosanci.recipesbackend.config;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Hibernate (ddl-auto=update) ne menja postojeće ograničenje nad kolonom "type" kada se doda
 * nova vrednost u NotificationType, pa bi upis novih tipova na postojećoj bazi pucao.
 */
@Component
@RequiredArgsConstructor
public class NotificationSchemaFix implements CommandLineRunner {

    private final JdbcTemplate jdbcTemplate;

    @Override
    public void run(String... args) {
        jdbcTemplate.execute("ALTER TABLE IF EXISTS notifications DROP CONSTRAINT IF EXISTS notifications_type_check");
    }
}
