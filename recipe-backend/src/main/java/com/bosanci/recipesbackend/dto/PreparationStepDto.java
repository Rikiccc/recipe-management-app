package com.bosanci.recipesbackend.dto;

public record PreparationStepDto(
        int stepNumber,
        String title,
        String description,
        String preparationMethod,
        Integer durationMinutes
) {
}