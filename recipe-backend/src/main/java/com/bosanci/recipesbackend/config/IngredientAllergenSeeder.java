package com.bosanci.recipesbackend.config;

import com.bosanci.recipesbackend.model.Allergen;
import com.bosanci.recipesbackend.model.Ingredient;
import com.bosanci.recipesbackend.model.IngredientCategory;
import com.bosanci.recipesbackend.repository.AllergenRepository;
import com.bosanci.recipesbackend.repository.IngredientCategoryRepository;
import com.bosanci.recipesbackend.repository.IngredientRepository;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import static java.util.Map.entry;

@Component
@RequiredArgsConstructor
public class IngredientAllergenSeeder {

    private static final Logger log = LoggerFactory.getLogger(IngredientAllergenSeeder.class);

    private record Extra(String name, String category, String unit) {
    }

    private static final List<Extra> EXTRA_INGREDIENTS = List.of(
            new Extra("Krompir", "Povrće", "g"),
            new Extra("Beli luk", "Povrće", "kom"),
            new Extra("Spanać", "Povrće", "g"),
            new Extra("Jabuka", "Voće", "kom"),
            new Extra("Banana", "Voće", "kom"),
            new Extra("Mleveno meso", "Meso", "g"),
            new Extra("Junetina", "Meso", "g"),
            new Extra("Losos", "Riba", "g"),
            new Extra("Pavlaka", "Mlečni proizvodi", "g"),
            new Extra("Jogurt", "Mlečni proizvodi", "ml"),
            new Extra("Testenina", "Žitarice", "g"),
            new Extra("Prezle", "Žitarice", "g"),
            new Extra("Sojin sos", "Začini", "ml"),
            new Extra("Kikiriki", "Orašasti plodovi", "g"),
            new Extra("Lešnici", "Orašasti plodovi", "g"),
            new Extra("Med", "Začini", "g")
    );

    private static final Map<String, List<String>> ALLERGENS = Map.ofEntries(
            entry("Brašno", List.of("Gluten")),
            entry("Hleb za sendvič", List.of("Gluten")),
            entry("Lepinje za burger", List.of("Gluten", "Soja")),
            entry("Ovsene pahuljice", List.of("Gluten")),
            entry("Testenina", List.of("Gluten", "Jaja")),
            entry("Prezle", List.of("Gluten")),
            entry("Mleko", List.of("Mleko")),
            entry("Maslac", List.of("Mleko")),
            entry("Mocarela", List.of("Mleko")),
            entry("Parmezan", List.of("Mleko")),
            entry("Feta sir", List.of("Mleko")),
            entry("Pavlaka", List.of("Mleko")),
            entry("Jogurt", List.of("Mleko")),
            entry("Čokolada za kuvanje", List.of("Mleko", "Soja")),
            entry("Jaja", List.of("Jaja")),
            entry("Majonez", List.of("Jaja")),
            entry("Svež file tune", List.of("Riba")),
            entry("Losos", List.of("Riba")),
            entry("Sojin sos", List.of("Soja", "Gluten")),
            entry("Orasi", List.of("Orašasti plodovi")),
            entry("Lešnici", List.of("Orašasti plodovi")),
            entry("Kikiriki", List.of("Kikiriki"))
    );

    private final IngredientRepository ingredientRepository;
    private final IngredientCategoryRepository categoryRepository;
    private final AllergenRepository allergenRepository;

    public void assignMissingAllergens() {
        Map<String, IngredientCategory> categories = categoryRepository.findAll().stream()
                .collect(Collectors.toMap(IngredientCategory::getName, Function.identity(), (a, b) -> a));
        for (Extra extra : EXTRA_INGREDIENTS) {
            if (ingredientRepository.findByNameIgnoreCase(extra.name()).isEmpty()) {
                ingredientRepository.save(Ingredient.builder()
                        .name(extra.name())
                        .category(categories.get(extra.category()))
                        .defaultUnit(extra.unit())
                        .branded(false)
                        .build());
            }
        }

        Map<String, Allergen> allergens = allergenRepository.findAll().stream()
                .collect(Collectors.toMap(Allergen::getName, Function.identity(), (a, b) -> a));
        int updated = 0;
        for (Ingredient ingredient : ingredientRepository.findAllByOrderByNameAsc()) {
            List<String> names = ALLERGENS.get(ingredient.getName());
            if (names == null || !ingredient.getAllergens().isEmpty()) {
                continue;
            }
            for (String name : names) {
                Allergen allergen = allergens.get(name);
                if (allergen != null) {
                    ingredient.getAllergens().add(allergen);
                }
            }
            ingredientRepository.save(ingredient);
            updated++;
        }
        if (updated > 0) {
            log.info("Povezani alergeni za {} namirnica.", updated);
        }
    }
}