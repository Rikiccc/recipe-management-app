package com.bosanci.recipesbackend.dto;

public record RecipeMapItemDto(
        Long id,
        String name,
        Long authorId,
        String authorUsername,
        String dishType,
        String originCountry,
        String originRegion,
        String originCity,
        String authorRegion,
        String locationLabel,
        Double latitude,
        Double longitude,
        String mainImageUrl,
        Double averageRating,
        long ratingCount,
        String mealType,
        Integer preparationTimeMinutes
) {
}