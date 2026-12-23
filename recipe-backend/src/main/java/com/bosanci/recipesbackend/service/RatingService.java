package com.bosanci.recipesbackend.service;

import com.bosanci.recipesbackend.dto.RatingDto;
import com.bosanci.recipesbackend.exception.ForbiddenException;
import com.bosanci.recipesbackend.exception.ResourceNotFoundException;
import com.bosanci.recipesbackend.model.Rating;
import com.bosanci.recipesbackend.model.Recipe;
import com.bosanci.recipesbackend.repository.RatingRepository;
import com.bosanci.recipesbackend.repository.RatingRepository.RatingSummary;
import com.bosanci.recipesbackend.repository.RecipeRepository;
import com.bosanci.recipesbackend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class RatingService {

    private final RatingRepository ratingRepository;
    private final RecipeRepository recipeRepository;
    private final UserRepository userRepository;

    public RatingDto get(Long recipeId, Long userId) {
        ensureRecipeExists(recipeId);
        return summary(recipeId, userId);
    }

    @Transactional
    public RatingDto rate(Long recipeId, Long userId, int score) {
        Recipe recipe = recipeRepository.findById(recipeId)
                .orElseThrow(() -> new ResourceNotFoundException("Recept", recipeId));
        if (recipe.getAuthor().getId().equals(userId)) {
            throw new ForbiddenException("Ne možete oceniti svoj recept.");
        }
        Rating rating = ratingRepository.findByRecipeIdAndUserId(recipeId, userId)
                .orElseGet(() -> Rating.builder()
                        .recipe(recipe)
                        .user(userRepository.getReferenceById(userId))
                        .build());
        rating.setScore(score);
        ratingRepository.saveAndFlush(rating);
        return summary(recipeId, userId);
    }

    private RatingDto summary(Long recipeId, Long userId) {
        RatingSummary summary = ratingRepository.summarize(List.of(recipeId)).stream().findFirst().orElse(null);
        Double average = summary == null ? null : Math.round(summary.getAverageScore() * 10.0) / 10.0;
        long count = summary == null ? 0 : summary.getRatingCount();
        Integer myScore = userId == null ? null : ratingRepository.findByRecipeIdAndUserId(recipeId, userId)
                .map(Rating::getScore)
                .orElse(null);
        return new RatingDto(average, count, myScore);
    }

    private void ensureRecipeExists(Long recipeId) {
        if (!recipeRepository.existsById(recipeId)) {
            throw new ResourceNotFoundException("Recept", recipeId);
        }
    }
}
