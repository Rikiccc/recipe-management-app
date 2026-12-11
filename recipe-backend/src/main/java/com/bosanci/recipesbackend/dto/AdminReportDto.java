package com.bosanci.recipesbackend.dto;

import com.bosanci.recipesbackend.model.ReportStatus;
import com.bosanci.recipesbackend.model.ReportTargetType;

import java.time.LocalDateTime;

public record AdminReportDto(
        Long id,
        ReportTargetType targetType,
        Long targetId,
        String targetTitle,
        String reason,
        ReportStatus status,
        String rejectionReason,
        boolean contentRemoved,
        Long reporterId,
        String reporterUsername,
        String resolvedByUsername,
        LocalDateTime createdAt,
        LocalDateTime resolvedAt
) {
}
