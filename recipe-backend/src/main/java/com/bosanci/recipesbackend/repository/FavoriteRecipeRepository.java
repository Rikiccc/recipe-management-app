package com.bosanci.recipesbackend.repository;

import com.bosanci.recipesbackend.model.FavoriteRecipe;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface FavoriteRecipeRepository extends JpaRepository<FavoriteRecipe, Long> {

    boolean existsByUserIdAndRecipeId(Long userId, Long recipeId);

    /** One page of the user's favorites together with everything needed to build recipe summaries. */
    @EntityGraph(attributePaths = {"recipe", "recipe.author", "recipe.mealType", "recipe.dishType", "recipe.dietType"})
    Page<FavoriteRecipe> findByUserId(Long userId, Pageable pageable);

    /** Ids of all recipes the user marked as favorite (used to show the heart state on cards and pages). */
    @Query("select f.recipe.id from FavoriteRecipe f where f.user.id = :userId")
    List<Long> findRecipeIdsByUserId(@Param("userId") Long userId);

    void deleteByUserIdAndRecipeId(Long userId, Long recipeId);

    /** Used when a recipe is deleted, so nobody keeps a favorite that points to it. */
    void deleteByRecipeId(Long recipeId);
}