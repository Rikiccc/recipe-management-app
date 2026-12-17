package com.bosanci.recipesbackend.service;

import com.bosanci.recipesbackend.dto.IngredientDto;
import com.bosanci.recipesbackend.model.Allergen;
import com.bosanci.recipesbackend.model.Ingredient;
import com.bosanci.recipesbackend.repository.IngredientRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class IngredientService {

    private final IngredientRepository ingredientRepository;

    public List<IngredientDto> getAll() {
        return ingredientRepository.findAllByOrderByNameAsc().stream()
                .map(this::toDto)
                .toList();
    }

    private IngredientDto toDto(Ingredient ingredient) {
        List<String> allergens = ingredient.getAllergens().stream()
                .map(Allergen::getName)
                .sorted(Comparator.naturalOrder())
                .toList();
        return new IngredientDto(
                ingredient.getId(),
                ingredient.getName(),
                ingredient.getCategory() != null ? ingredient.getCategory().getName() : null,
                ingredient.getDefaultUnit(),
                ingredient.isBranded(),
                allergens
        );
    }
}