package com.bosanci.recipesbackend.repository;

import com.bosanci.recipesbackend.model.IngredientCategoryRequest;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface IngredientCategoryRequestRepository extends JpaRepository<IngredientCategoryRequest, Long> {
    List<IngredientCategoryRequest> findAllByOrderByCreatedAtDesc();
    List<IngredientCategoryRequest> findByRequestedByIdOrderByCreatedAtDesc(Long userId);
}