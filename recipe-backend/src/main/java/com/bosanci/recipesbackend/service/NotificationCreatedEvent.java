package com.bosanci.recipesbackend.service;

import com.bosanci.recipesbackend.dto.NotificationDto;

public record NotificationCreatedEvent(Long recipientId, NotificationDto notification) {
}