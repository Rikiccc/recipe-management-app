package com.bosanci.recipesbackend.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

public record PantryItemRequest(
        @NotNull(message = "Izaberite namirnicu.")
        Long ingredientId,

        @Size(max = 100, message = "Brend može imati najviše 100 karaktera.")
        String brand,

        @DecimalMin(value = "0.0", inclusive = false, message = "Količina mora biti veća od nule.")
        BigDecimal quantity,

        @Size(max = 30, message = "Merna jedinica može imati najviše 30 karaktera.")
        String unit,

        LocalDate expiryDate
) {
}
