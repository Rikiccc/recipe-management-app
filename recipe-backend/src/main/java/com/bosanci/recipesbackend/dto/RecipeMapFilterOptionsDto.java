package com.bosanci.recipesbackend.dto;

import java.util.List;

public record RecipeMapFilterOptionsDto(
        List<String> dishTypes,
        List<String> mealTypes,
        List<String> countries,
        List<String> regions
) {
}