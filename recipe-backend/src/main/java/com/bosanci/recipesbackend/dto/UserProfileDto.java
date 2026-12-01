package com.bosanci.recipesbackend.dto;

public record UserProfileDto(
        Long id,
        String username,
        String profileImage,
        String region,
        String biography,
        long recipeCount
) {
}