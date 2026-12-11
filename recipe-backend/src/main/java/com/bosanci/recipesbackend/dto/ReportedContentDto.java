package com.bosanci.recipesbackend.dto;

public record ReportedContentDto(
        boolean available,
        String title,
        Long authorId,
        String authorUsername,
        String imageUrl,
        String description,
        String link
) {
    public static ReportedContentDto unavailable(String title) {
        return new ReportedContentDto(false, title, null, null, null, null, null);
    }
}
