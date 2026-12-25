package com.bosanci.recipesbackend.dto;

import java.util.List;

public record PreparableRecipeDto(
        RecipeSummaryDto recipe,
        List<String> missingIngredients,
        int totalIngredients
) {
}
