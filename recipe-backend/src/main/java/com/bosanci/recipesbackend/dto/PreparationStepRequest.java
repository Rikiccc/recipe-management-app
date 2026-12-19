package com.bosanci.recipesbackend.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.List;

public record PreparationStepRequest(
        @Size(max = 150, message = "Naslov koraka može imati najviše 150 karaktera.")
        String title,

        @NotBlank(message = "Opis koraka je obavezan.")
        @Size(max = 2000, message = "Opis koraka može imati najviše 2000 karaktera.")
        String description,

        @NotBlank(message = "Tip pripreme je obavezan.")
        String preparationMethod,

        @Min(value = 1, message = "Trajanje mora biti bar 1 minut.")
        @Max(value = 10080, message = "Trajanje može biti najviše 7 dana.")
        Integer durationMinutes,

        /** Photographs of an existing step that should be kept (public URLs or relative paths). */
        @Size(max = 5, message = "Korak može imati najviše 5 fotografija.")
        List<String> photoUrls
) {
}