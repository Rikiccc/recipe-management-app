package com.bosanci.recipesbackend.service;

import com.bosanci.recipesbackend.exception.ResourceNotFoundException;
import com.bosanci.recipesbackend.model.FavoriteRecipe;
import com.bosanci.recipesbackend.model.NotificationType;
import com.bosanci.recipesbackend.model.Recipe;
import com.bosanci.recipesbackend.model.User;
import com.bosanci.recipesbackend.repository.FavoriteRecipeRepository;
import com.bosanci.recipesbackend.repository.RecipeRepository;
import com.bosanci.recipesbackend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/** Marking recipes as favorite and removing them from favorites (2.2). */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class FavoriteService {

    private final FavoriteRecipeRepository favoriteRepository;
    private final RecipeRepository recipeRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;

    /** Marks the recipe as favorite. Doing it again for the same recipe changes nothing. */
    @Transactional
    public void add(Long userId, Long recipeId) {
        Recipe recipe = recipeRepository.findById(recipeId)
                .orElseThrow(() -> new ResourceNotFoundException("Recept", recipeId));
        if (favoriteRepository.existsByUserIdAndRecipeId(userId, recipeId)) {
            return;
        }
        favoriteRepository.save(FavoriteRecipe.builder()
                .user(userRepository.getReferenceById(userId))
                .recipe(recipe)
                .build());

        if (!recipe.getAuthor().getId().equals(userId)) {
            User user = userRepository.findById(userId)
                    .orElseThrow(() -> new ResourceNotFoundException("Korisnik", userId));
            notificationService.notify(
                    recipe.getAuthor(),
                    NotificationType.RECIPE_FAVORITED,
                    "Recept dodat u omiljene",
                    "Korisnik " + user.getUsername() + " je dodao vaš recept „" + recipe.getName() + "“ u omiljene.",
                    "/recipes/" + recipeId);
        }
    }

    /** Removes the recipe from favorites. A recipe that is not a favorite is ignored. */
    @Transactional
    public void remove(Long userId, Long recipeId) {
        favoriteRepository.deleteByUserIdAndRecipeId(userId, recipeId);
    }

    public List<Long> getFavoriteRecipeIds(Long userId) {
        return favoriteRepository.findRecipeIdsByUserId(userId);
    }
}