package com.bosanci.recipesbackend.dto;

import java.util.List;

public record PreparationStepDto(
        int stepNumber,
        String title,
        String description,
        String preparationMethod,
        Integer durationMinutes,
        List<String> photoUrls
) {
}