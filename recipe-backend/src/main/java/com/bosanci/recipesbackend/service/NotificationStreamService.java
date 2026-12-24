package com.bosanci.recipesbackend.service;

import com.bosanci.recipesbackend.dto.NotificationDto;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

@Service
public class NotificationStreamService {

    private static final Logger log = LoggerFactory.getLogger(NotificationStreamService.class);
    private static final long STREAM_TIMEOUT_MS = 30L * 60L * 1000L;

    private final Map<Long, CopyOnWriteArrayList<SseEmitter>> emittersByUser = new ConcurrentHashMap<>();

    public SseEmitter subscribe(Long userId) {
        SseEmitter emitter = new SseEmitter(STREAM_TIMEOUT_MS);
        emittersByUser.compute(userId, (key, list) -> {
            CopyOnWriteArrayList<SseEmitter> emitters = list != null ? list : new CopyOnWriteArrayList<>();
            emitters.add(emitter);
            return emitters;
        });

        emitter.onCompletion(() -> removeEmitter(userId, emitter));
        emitter.onTimeout(() -> removeEmitter(userId, emitter));
        emitter.onError(ex -> removeEmitter(userId, emitter));

        try {
            emitter.send(SseEmitter.event()
                    .name("connected")
                    .data("ok"));
        } catch (IOException | IllegalStateException ex) {
            removeEmitter(userId, emitter);
            emitter.complete();
        }

        return emitter;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onNotificationCreated(NotificationCreatedEvent event) {
        CopyOnWriteArrayList<SseEmitter> emitters = emittersByUser.get(event.recipientId());
        if (emitters == null || emitters.isEmpty()) {
            return;
        }

        NotificationDto dto = event.notification();
        List<SseEmitter> deadEmitters = new ArrayList<>();

        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event()
                        .id(String.valueOf(dto.id()))
                        .name("notification")
                        .data(dto));
            } catch (IOException | IllegalStateException ex) {
                log.debug("Uklonjena zatvorena SSE konekcija za korisnika {}.", event.recipientId());
                deadEmitters.add(emitter);
            }
        }

        for (SseEmitter dead : deadEmitters) {
            removeEmitter(event.recipientId(), dead);
        }
    }

    private void removeEmitter(Long userId, SseEmitter emitter) {
        emittersByUser.computeIfPresent(userId, (id, list) -> {
            list.remove(emitter);
            return list.isEmpty() ? null : list;
        });
    }
}