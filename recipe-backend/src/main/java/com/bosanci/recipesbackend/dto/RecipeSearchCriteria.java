package com.bosanci.recipesbackend.dto;

import java.util.List;

public record RecipeSearchCriteria(
        String query,
        List<Long> mealTypeIds,
        List<Long> dishTypeIds,
        List<Long> dietTypeIds,
        List<String> preparationMethods,
        List<Long> excludedAllergenIds,
        Integer minTime,
        Integer maxTime
) {
}
