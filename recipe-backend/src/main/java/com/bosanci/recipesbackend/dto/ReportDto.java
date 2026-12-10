package com.bosanci.recipesbackend.dto;

import com.bosanci.recipesbackend.model.ReportStatus;
import com.bosanci.recipesbackend.model.ReportTargetType;

import java.time.LocalDateTime;

public record ReportDto(
        Long id,
        ReportTargetType targetType,
        Long targetId,
        String targetTitle,
        String reason,
        ReportStatus status,
        String rejectionReason,
        String reporterUsername,
        LocalDateTime createdAt,
        LocalDateTime resolvedAt
) {
}
