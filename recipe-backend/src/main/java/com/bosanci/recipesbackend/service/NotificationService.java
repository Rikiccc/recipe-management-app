package com.bosanci.recipesbackend.service;

import com.bosanci.recipesbackend.dto.NotificationDto;
import com.bosanci.recipesbackend.dto.PageResponse;
import com.bosanci.recipesbackend.exception.BadRequestException;
import com.bosanci.recipesbackend.exception.ResourceNotFoundException;
import com.bosanci.recipesbackend.model.Notification;
import com.bosanci.recipesbackend.model.NotificationType;
import com.bosanci.recipesbackend.model.Role;
import com.bosanci.recipesbackend.model.User;
import com.bosanci.recipesbackend.repository.NotificationRepository;
import com.bosanci.recipesbackend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class NotificationService {

    private static final int MAX_PAGE_SIZE = 50;

    private final NotificationRepository notificationRepository;
    private final ApplicationEventPublisher eventPublisher;
    private final UserRepository userRepository;

    @Transactional
    public Notification notify(User recipient, NotificationType type, String title, String message, String link) {
        Notification notification = new Notification();
        notification.setRecipient(recipient);
        notification.setType(type.name());
        notification.setTitle(title);
        notification.setMessage(message);
        notification.setLink(link);
        Notification saved = notificationRepository.save(notification);

        if (saved.getRecipient() != null && saved.getRecipient().getId() != null) {
            eventPublisher.publishEvent(new NotificationCreatedEvent(saved.getRecipient().getId(), toDto(saved)));
        }
        return saved;
    }

    /** Šalje notifikaciju svim aktivnim administratorima, osim onome ko je pokrenuo akciju. */
    @Transactional
    public void notifyAdmins(NotificationType type, String title, String message, String link, Long excludedUserId) {
        for (User admin : userRepository.findByRole(Role.ADMIN)) {
            if (admin.isEnabled() && !admin.getId().equals(excludedUserId)) {
                notify(admin, type, title, message, link);
            }
        }
    }

    public PageResponse<NotificationDto> getForUser(Long recipientId, String status, int page, int size) {
        if (page < 0) {
            throw new BadRequestException("Broj stranice ne može biti negativan.");
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new BadRequestException("Veličina stranice mora biti između 1 i " + MAX_PAGE_SIZE + ".");
        }

        String normalizedStatus = (status == null || status.isBlank())
                ? "ALL"
                : status.trim().toUpperCase(Locale.ROOT);
        PageRequest request = PageRequest.of(page, size);

        Page<Notification> notifications;
        if ("ALL".equals(normalizedStatus)) {
            notifications = notificationRepository.findByRecipientIdOrderByCreatedAtDescIdDesc(recipientId, request);
        } else if ("UNREAD".equals(normalizedStatus)) {
            notifications = notificationRepository.findByRecipientIdAndReadOrderByCreatedAtDescIdDesc(
                    recipientId, false, request);
        } else if ("READ".equals(normalizedStatus)) {
            notifications = notificationRepository.findByRecipientIdAndReadOrderByCreatedAtDescIdDesc(
                    recipientId, true, request);
        } else {
            throw new BadRequestException("Nepoznat filter notifikacija. Dozvoljene vrednosti su ALL, UNREAD i READ.");
        }

        return PageResponse.of(notifications, this::toDtos);
    }

    public long getUnreadCount(Long recipientId) {
        return notificationRepository.countByRecipientIdAndReadFalse(recipientId);
    }

    @Transactional
    public NotificationDto updateReadStatus(Long notificationId, Long recipientId, boolean read) {
        Notification notification = notificationRepository.findByIdAndRecipientId(notificationId, recipientId)
                .orElseThrow(() -> new ResourceNotFoundException("Notifikacija", notificationId));
        notification.setRead(read);
        return toDto(notification);
    }

    @Transactional
    public long markAllAsRead(Long recipientId) {
        notificationRepository.markAllAsReadByRecipientId(recipientId);
        return notificationRepository.countByRecipientIdAndReadFalse(recipientId);
    }

    private List<NotificationDto> toDtos(List<Notification> notifications) {
        List<NotificationDto> result = new ArrayList<>();
        for (Notification notification : notifications) {
            result.add(toDto(notification));
        }
        return result;
    }

    private NotificationDto toDto(Notification notification) {
        return new NotificationDto(
                notification.getId(),
                notification.getType(),
                notification.getTitle(),
                notification.getMessage(),
                notification.getLink(),
                notification.isRead(),
                notification.getCreatedAt()
        );
    }
}