package com.bosanci.recipesbackend.repository;

import com.bosanci.recipesbackend.model.Ingredient;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface IngredientRepository extends JpaRepository<Ingredient, Long> {
    Optional<Ingredient> findByNameIgnoreCase(String name);

    @EntityGraph(attributePaths = {"category", "allergens"})
    List<Ingredient> findAllByOrderByNameAsc();

    @EntityGraph(attributePaths = {"allergens"})
    List<Ingredient> findWithAllergensByIdIn(List<Long> ids);
}