package com.bosanci.recipesbackend.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record RateRecipeRequest(
        @NotNull(message = "Ocena je obavezna.")
        @Min(value = 1, message = "Ocena mora biti od 1 do 5.")
        @Max(value = 5, message = "Ocena mora biti od 1 do 5.")
        Integer score
) {
}
