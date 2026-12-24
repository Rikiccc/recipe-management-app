package com.bosanci.recipesbackend.repository;

import com.bosanci.recipesbackend.model.PantryItem;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface PantryItemRepository extends JpaRepository<PantryItem, Long> {

    @EntityGraph(attributePaths = {"ingredient", "ingredient.category"})
    List<PantryItem> findByUserIdOrderByIdDesc(Long userId);

    @EntityGraph(attributePaths = {"user", "ingredient"})
    List<PantryItem> findByExpiryNotifiedFalseAndExpiryDateBetween(LocalDate from, LocalDate to);

    @Query("select distinct p.ingredient.id from PantryItem p where p.user.id = :userId")
    List<Long> findIngredientIdsByUserId(@Param("userId") Long userId);
}
