package com.bosanci.recipesbackend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public record RecipeRequest(
        @NotBlank(message = "Naziv recepta je obavezan.")
        @Size(max = 150, message = "Naziv recepta može imati najviše 150 karaktera.")
        String name,

        @Size(max = 2000, message = "Opis može imati najviše 2000 karaktera.")
        String description,

        @NotNull(message = "Tip obroka je obavezan.")
        Long mealTypeId,

        @NotNull(message = "Tip jela je obavezan.")
        Long dishTypeId,

        Long dietTypeId,

        @NotNull(message = "Broj porcija je obavezan.")
        @Min(value = 1, message = "Recept mora biti bar za jednu osobu.")
        @Max(value = 100, message = "Broj porcija može biti najviše 100.")
        Integer servings,

        @NotNull(message = "Vreme pripreme je obavezno.")
        @Min(value = 1, message = "Vreme pripreme mora biti bar 1 minut.")
        @Max(value = 10080, message = "Vreme pripreme može biti najviše 7 dana.")
        Integer preparationTimeMinutes,

        @NotEmpty(message = "Recept mora imati bar jednu namirnicu.")
        List<@Valid RecipeIngredientRequest> ingredients,

        @NotEmpty(message = "Recept mora imati bar jedan korak pripreme.")
        List<@Valid PreparationStepRequest> steps,

        @Size(max = 4000, message = "Priča o receptu može imati najviše 4000 karaktera.")
        String story,

        @Size(max = 500, message = "Link ka videu može imati najviše 500 karaktera.")
        @Pattern(regexp = "^(https?://\\S+)?$", message = "Link ka videu mora počinjati sa http:// ili https://.")
        String videoUrl,

        @Size(max = 100, message = "Naziv države može imati najviše 100 karaktera.")
        String originCountry,

        @Size(max = 100, message = "Naziv regiona može imati najviše 100 karaktera.")
        String originRegion,

        @Size(max = 100, message = "Naziv grada može imati najviše 100 karaktera.")
        String originCity
) {
}