package com.bosanci.recipesbackend.dto;

public record AdminReportDetailDto(
        AdminReportDto report,
        ReportedContentDto content,
        long openReportsForContent
) {
}
