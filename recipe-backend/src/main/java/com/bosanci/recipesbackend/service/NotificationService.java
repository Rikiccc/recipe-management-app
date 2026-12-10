package com.bosanci.recipesbackend.service;

import com.bosanci.recipesbackend.model.Notification;
import com.bosanci.recipesbackend.model.NotificationType;
import com.bosanci.recipesbackend.model.User;
import com.bosanci.recipesbackend.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Stores notifications for users. Listing, read status and real-time delivery belong to S3-15.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class NotificationService {

    private final NotificationRepository notificationRepository;

    public Notification notify(User recipient, NotificationType type, String title, String message, String link) {
        Notification notification = new Notification();
        notification.setRecipient(recipient);
        notification.setType(type);
        notification.setTitle(title);
        notification.setMessage(message);
        notification.setLink(link);
        return notificationRepository.save(notification);
    }
}
