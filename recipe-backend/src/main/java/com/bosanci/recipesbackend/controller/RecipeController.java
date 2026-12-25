package com.bosanci.recipesbackend.controller;

import com.bosanci.recipesbackend.dto.PageResponse;
import com.bosanci.recipesbackend.dto.RecipeDetailDto;
import com.bosanci.recipesbackend.dto.PreparableRecipeDto;
import com.bosanci.recipesbackend.dto.RecipeMapItemDto;
import com.bosanci.recipesbackend.dto.RecipeRequest;
import com.bosanci.recipesbackend.dto.RecipeSearchCriteria;
import com.bosanci.recipesbackend.dto.RecipeSummaryDto;
import com.bosanci.recipesbackend.exception.BadRequestException;
import com.bosanci.recipesbackend.model.RecipeSort;
import com.bosanci.recipesbackend.security.AuthenticatedUser;
import com.bosanci.recipesbackend.service.GeocodingService.Coordinates;
import com.bosanci.recipesbackend.service.FavoriteService;
import com.bosanci.recipesbackend.service.RecipeManagementService;
import com.bosanci.recipesbackend.service.RecipeService;
import com.bosanci.recipesbackend.dto.RecipeMapFilterOptionsDto;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/recipes")
@RequiredArgsConstructor
public class RecipeController {

    private final RecipeService recipeService;
    private final FavoriteService favoriteService;
    private final RecipeManagementService recipeManagementService;

    @GetMapping("/newest")
    public PageResponse<RecipeSummaryDto> getNewest(@RequestParam(defaultValue = "0") int page,
                                                    @RequestParam(defaultValue = "12") int size) {
        return recipeService.getNewest(page, size);
    }

    @GetMapping("/popular")
    public PageResponse<RecipeSummaryDto> getPopular(@RequestParam(defaultValue = "0") int page,
                                                     @RequestParam(defaultValue = "12") int size) {
        return recipeService.getPopular(page, size);
    }

    @GetMapping("/search")
    public PageResponse<RecipeSummaryDto> search(@RequestParam(required = false) String query,
                                                 @RequestParam(required = false) List<Long> mealTypeIds,
                                                 @RequestParam(required = false) List<Long> dishTypeIds,
                                                 @RequestParam(required = false) List<Long> dietTypeIds,
                                                 @RequestParam(required = false) List<String> preparationMethods,
                                                 @RequestParam(required = false) List<Long> excludedAllergenIds,
                                                 @RequestParam(required = false) Integer minTime,
                                                 @RequestParam(required = false) Integer maxTime,
                                                 @RequestParam(defaultValue = "NEWEST") RecipeSort sort,
                                                 @RequestParam(defaultValue = "0") int page,
                                                 @RequestParam(defaultValue = "12") int size) {
        RecipeSearchCriteria criteria = new RecipeSearchCriteria(query, mealTypeIds, dishTypeIds, dietTypeIds,
                preparationMethods, excludedAllergenIds, minTime, maxTime);
        return recipeService.search(criteria, sort, page, size);
    }

    @GetMapping("/by-ingredients")
    public PageResponse<PreparableRecipeDto> findByIngredients(@RequestParam(required = false) List<Long> ingredientIds,
                                                               @RequestParam(defaultValue = "2") int maxMissing,
                                                               @RequestParam(defaultValue = "0") int page,
                                                               @RequestParam(defaultValue = "12") int size) {
        if (ingredientIds == null || ingredientIds.isEmpty()) {
            throw new BadRequestException("Izaberite bar jednu namirnicu.");
        }
        return recipeService.findPreparable(ingredientIds, maxMissing, page, size);
    }

    @GetMapping("/map")
    public List<RecipeMapItemDto> getForMap(
            @RequestParam(defaultValue = "ORIGIN") String mode,
            @RequestParam(required = false) String dishType,
            @RequestParam(required = false) String mealType,
            @RequestParam(required = false) String country,
            @RequestParam(required = false) String region,
            @RequestParam(required = false) Integer maxPrepTime,
            @RequestParam(required = false) Double minRating) {
        return recipeService.getRecipesForMap(mode, dishType, mealType, country, region, maxPrepTime, minRating);
    }

    @GetMapping("/map/filters")
    public RecipeMapFilterOptionsDto getMapFilterOptions(
            @RequestParam(defaultValue = "ORIGIN") String mode) {
        return recipeService.getMapFilterOptions(mode);
    }

    @GetMapping("/map/geocode")
    public Coordinates geocodeLocation(@RequestParam String query) {
        return recipeService.geocodeMapSearch(query);
    }

    @GetMapping("/{id}")
    public RecipeDetailDto getById(@PathVariable Long id) {
        return recipeService.getById(id);
    }

    @PostMapping
    public ResponseEntity<RecipeDetailDto> create(@Valid @RequestBody RecipeRequest request,
                                                  @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.status(HttpStatus.CREATED).body(recipeManagementService.create(request, user.id()));
    }

    @PutMapping("/{id}")
    public RecipeDetailDto update(@PathVariable Long id, @Valid @RequestBody RecipeRequest request,
                                  @AuthenticationPrincipal AuthenticatedUser user) {
        return recipeManagementService.update(id, request, user.id());
    }

    @PostMapping(value = "/{id}/image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public RecipeDetailDto updateImage(@PathVariable Long id, @RequestParam("file") MultipartFile file,
                                       @AuthenticationPrincipal AuthenticatedUser user) {
        return recipeManagementService.updateImage(id, file, user.id());
    }

    @PostMapping(value = "/{id}/steps/{stepNumber}/photos", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public RecipeDetailDto addStepPhoto(@PathVariable Long id, @PathVariable int stepNumber,
                                        @RequestParam("file") MultipartFile file,
                                        @AuthenticationPrincipal AuthenticatedUser user) {
        return recipeManagementService.addStepPhoto(id, stepNumber, file, user.id());
    }

    /** Marks the recipe as a favorite of the logged-in user. */
    @PutMapping("/{id}/favorite")
    public ResponseEntity<Void> addFavorite(@PathVariable Long id, @AuthenticationPrincipal AuthenticatedUser user) {
        favoriteService.add(user.id(), id);
        return ResponseEntity.noContent().build();
    }

    /** Removes the recipe from favorites of the logged-in user. */
    @DeleteMapping("/{id}/favorite")
    public ResponseEntity<Void> removeFavorite(@PathVariable Long id, @AuthenticationPrincipal AuthenticatedUser user) {
        favoriteService.remove(user.id(), id);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id, @AuthenticationPrincipal AuthenticatedUser user) {
        recipeService.delete(id, user.id());
        return ResponseEntity.noContent().build();
    }
}