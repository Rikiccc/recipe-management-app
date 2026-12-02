package com.bosanci.recipesbackend.dto;

import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
        @Size(max = 100, message = "Region može imati najviše 100 karaktera.")
        String region,

        @Size(max = 1000, message = "Biografija može imati najviše 1000 karaktera.")
        String biography
) {
}