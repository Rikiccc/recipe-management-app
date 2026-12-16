package com.bosanci.recipesbackend.controller;

import com.bosanci.recipesbackend.dto.PageResponse;
import com.bosanci.recipesbackend.dto.RecipeSummaryDto;
import com.bosanci.recipesbackend.dto.UpdateProfileRequest;
import com.bosanci.recipesbackend.dto.UserDto;
import com.bosanci.recipesbackend.dto.UserProfileDto;
import com.bosanci.recipesbackend.security.AuthenticatedUser;
import com.bosanci.recipesbackend.service.FavoriteService;
import com.bosanci.recipesbackend.service.RecipeService;
import com.bosanci.recipesbackend.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;
    private final RecipeService recipeService;
    private final FavoriteService favoriteService;

    @GetMapping("/{id}/profile")
    public UserProfileDto getProfile(@PathVariable Long id) {
        return userService.getProfile(id);
    }

    @GetMapping("/{id}/recipes")
    public PageResponse<RecipeSummaryDto> getRecipes(@PathVariable Long id,
                                                     @RequestParam(defaultValue = "0") int page,
                                                     @RequestParam(defaultValue = "12") int size) {
        return recipeService.getByAuthor(id, page, size);
    }

    /** Private collection: only the logged-in user can see their own favorites (not public in SecurityConfig). */
    @GetMapping("/me/favorites")
    public PageResponse<RecipeSummaryDto> getFavorites(@AuthenticationPrincipal AuthenticatedUser user,
                                                       @RequestParam(defaultValue = "0") int page,
                                                       @RequestParam(defaultValue = "12") int size) {
        return recipeService.getFavorites(user.id(), page, size);
    }

    @GetMapping("/me/favorites/ids")
    public List<Long> getFavoriteIds(@AuthenticationPrincipal AuthenticatedUser user) {
        return favoriteService.getFavoriteRecipeIds(user.id());
    }

    @PutMapping("/me/profile")
    public UserDto updateProfile(@AuthenticationPrincipal AuthenticatedUser user,
                                 @Valid @RequestBody UpdateProfileRequest request) {
        return userService.updateProfile(user.id(), request);
    }

    @PostMapping(value = "/me/profile-image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public UserDto updateProfileImage(@AuthenticationPrincipal AuthenticatedUser user,
                                      @RequestParam("file") MultipartFile file) {
        return userService.updateProfileImage(user.id(), file);
    }
}