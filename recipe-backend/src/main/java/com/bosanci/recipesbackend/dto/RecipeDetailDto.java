package com.bosanci.recipesbackend.dto;

import java.time.LocalDateTime;
import java.util.List;

public record RecipeDetailDto(
        Long id,
        String name,
        String description,
        Long authorId,
        String authorUsername,
        String mealType,
        String dishType,
        String dietType,
        List<String> allergens,
        Integer servings,
        Integer preparationTimeMinutes,
        String mainImageUrl,
        Double averageRating,
        long ratingCount,
        LocalDateTime createdAt,
        List<RecipeIngredientDto> ingredients,
        List<PreparationStepDto> steps,
        Long mealTypeId,
        Long dishTypeId,
        Long dietTypeId,
        String story,
        String videoUrl,
        String originCountry,
        String originRegion,
        String originCity
) {
}