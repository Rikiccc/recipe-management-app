package com.bosanci.recipesbackend.service;

import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class PantryExpiryScheduler {

    private static final Logger log = LoggerFactory.getLogger(PantryExpiryScheduler.class);

    private final PantryService pantryService;

    @EventListener(ApplicationReadyEvent.class)
    public void onStartup() {
        run();
    }

    @Scheduled(cron = "0 0 8 * * *")
    public void daily() {
        run();
    }

    private void run() {
        int sent = pantryService.notifyExpiringItems();
        if (sent > 0) {
            log.info("Poslato obaveštenja o isteku roka namirnica: {}", sent);
        }
    }
}
