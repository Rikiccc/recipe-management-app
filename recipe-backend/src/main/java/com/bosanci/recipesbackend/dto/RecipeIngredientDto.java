package com.bosanci.recipesbackend.dto;

import java.math.BigDecimal;

public record RecipeIngredientDto(
        Long ingredientId,
        String name,
        String category,
        BigDecimal quantity,
        String unit,
        boolean branded
) {
}