package com.bosanci.recipesbackend.dto;

import java.util.List;

public record IngredientDto(
        Long id,
        String name,
        String category,
        String defaultUnit,
        boolean branded,
        List<String> allergens
) {
}