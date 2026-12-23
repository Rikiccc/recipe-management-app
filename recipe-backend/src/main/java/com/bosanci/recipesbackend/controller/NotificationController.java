package com.bosanci.recipesbackend.controller;

import com.bosanci.recipesbackend.dto.NotificationDto;
import com.bosanci.recipesbackend.dto.PageResponse;
import com.bosanci.recipesbackend.dto.UnreadCountDto;
import com.bosanci.recipesbackend.security.AuthenticatedUser;
import com.bosanci.recipesbackend.service.NotificationService;
import com.bosanci.recipesbackend.service.NotificationStreamService;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService notificationService;
    private final NotificationStreamService notificationStreamService;

    @GetMapping
    public PageResponse<NotificationDto> getNotifications(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(defaultValue = "ALL") String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return notificationService.getForUser(user.id(), status, page, size);
    }

    @GetMapping("/unread-count")
    public UnreadCountDto getUnreadCount(@AuthenticationPrincipal AuthenticatedUser user) {
        return new UnreadCountDto(notificationService.getUnreadCount(user.id()));
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream(@AuthenticationPrincipal AuthenticatedUser user, HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-cache");
        response.setHeader("X-Accel-Buffering", "no");
        return notificationStreamService.subscribe(user.id());
    }

    @PatchMapping("/{id}/read")
    public NotificationDto markAsRead(@PathVariable Long id,
                                      @AuthenticationPrincipal AuthenticatedUser user) {
        return notificationService.updateReadStatus(id, user.id(), true);
    }

    @PatchMapping("/{id}/unread")
    public NotificationDto markAsUnread(@PathVariable Long id,
                                        @AuthenticationPrincipal AuthenticatedUser user) {
        return notificationService.updateReadStatus(id, user.id(), false);
    }

    @PatchMapping("/read-all")
    public UnreadCountDto markAllAsRead(@AuthenticationPrincipal AuthenticatedUser user) {
        return new UnreadCountDto(notificationService.markAllAsRead(user.id()));
    }
}