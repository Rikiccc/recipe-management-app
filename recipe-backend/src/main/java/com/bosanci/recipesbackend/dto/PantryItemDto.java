package com.bosanci.recipesbackend.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record PantryItemDto(
        Long id,
        Long ingredientId,
        String ingredientName,
        String category,
        String brand,
        BigDecimal quantity,
        String unit,
        LocalDate expiryDate,
        boolean expiringSoon,
        boolean expired
) {
}
