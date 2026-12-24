package com.bosanci.recipesbackend.controller;

import com.bosanci.recipesbackend.dto.RateRecipeRequest;
import com.bosanci.recipesbackend.dto.RatingDto;
import com.bosanci.recipesbackend.security.AuthenticatedUser;
import com.bosanci.recipesbackend.service.RatingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/recipes/{recipeId}/rating")
@RequiredArgsConstructor
public class RatingController {

    private final RatingService ratingService;

    @GetMapping
    public RatingDto get(@PathVariable Long recipeId, @AuthenticationPrincipal AuthenticatedUser user) {
        return ratingService.get(recipeId, user == null ? null : user.id());
    }

    @PutMapping
    public RatingDto rate(@PathVariable Long recipeId, @Valid @RequestBody RateRecipeRequest request,
                          @AuthenticationPrincipal AuthenticatedUser user) {
        return ratingService.rate(recipeId, user.id(), request.score());
    }
}
