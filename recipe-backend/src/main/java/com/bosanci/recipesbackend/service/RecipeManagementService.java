package com.bosanci.recipesbackend.service;

import com.bosanci.recipesbackend.dto.PreparationStepRequest;
import com.bosanci.recipesbackend.dto.RecipeDetailDto;
import com.bosanci.recipesbackend.dto.RecipeIngredientRequest;
import com.bosanci.recipesbackend.dto.RecipeRequest;
import com.bosanci.recipesbackend.exception.BadRequestException;
import com.bosanci.recipesbackend.exception.ForbiddenException;
import com.bosanci.recipesbackend.exception.ResourceNotFoundException;
import com.bosanci.recipesbackend.model.Allergen;
import com.bosanci.recipesbackend.model.Ingredient;
import com.bosanci.recipesbackend.model.PreparationMethods;
import com.bosanci.recipesbackend.model.PreparationStep;
import com.bosanci.recipesbackend.model.Recipe;
import com.bosanci.recipesbackend.model.RecipeIngredient;
import com.bosanci.recipesbackend.model.User;
import com.bosanci.recipesbackend.repository.DietTypeRepository;
import com.bosanci.recipesbackend.repository.DishTypeRepository;
import com.bosanci.recipesbackend.repository.IngredientRepository;
import com.bosanci.recipesbackend.repository.MealTypeRepository;
import com.bosanci.recipesbackend.repository.RecipeRepository;
import com.bosanci.recipesbackend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class RecipeManagementService {

    private final RecipeRepository recipeRepository;
    private final UserRepository userRepository;
    private final MealTypeRepository mealTypeRepository;
    private final DishTypeRepository dishTypeRepository;
    private final DietTypeRepository dietTypeRepository;
    private final IngredientRepository ingredientRepository;
    private final RecipeService recipeService;
    private final GeocodingService geocodingService;
    private final FileStorageService fileStorageService;

    private static final int MAX_STEP_PHOTOS = 5;

    public RecipeDetailDto create(RecipeRequest request, Long userId) {
        User author = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Korisnik", userId));
        Recipe recipe = Recipe.builder().author(author).build();
        apply(recipe, request);
        Recipe saved = recipeRepository.save(recipe);
        return recipeService.getById(saved.getId());
    }

    public RecipeDetailDto update(Long recipeId, RecipeRequest request, Long userId) {
        Recipe recipe = findOwnRecipe(recipeId, userId);
        Set<String> previousPhotos = stepPhotos(recipe);
        apply(recipe, request);
        recipeRepository.save(recipe);
        previousPhotos.removeAll(stepPhotos(recipe));
        previousPhotos.forEach(fileStorageService::delete);
        return recipeService.getById(recipeId);
    }

    /** Adds one photograph to the step with the given number (steps are saved with the recipe first). */
    public RecipeDetailDto addStepPhoto(Long recipeId, int stepNumber, MultipartFile file, Long userId) {
        Recipe recipe = findOwnRecipe(recipeId, userId);
        PreparationStep step = recipe.getSteps().stream()
                .filter(candidate -> candidate.getStepNumber() == stepNumber)
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Korak " + stepNumber + " ne postoji u ovom receptu."));
        if (step.getPhotoUrls().size() >= MAX_STEP_PHOTOS) {
            throw new BadRequestException("Korak može imati najviše " + MAX_STEP_PHOTOS + " fotografija.");
        }
        step.getPhotoUrls().add(fileStorageService.saveStepPhoto(file, recipeId));
        recipeRepository.save(recipe);
        return recipeService.getById(recipeId);
    }

    public RecipeDetailDto updateImage(Long recipeId, MultipartFile file, Long userId) {
        Recipe recipe = findOwnRecipe(recipeId, userId);
        String previous = recipe.getMainImageUrl();
        recipe.setMainImageUrl(fileStorageService.saveRecipeImage(file, recipeId));
        recipeRepository.save(recipe);
        if (fileStorageService.isUploadedRecipeImage(previous)) {
            fileStorageService.delete(previous);
        }
        return recipeService.getById(recipeId);
    }

    private Recipe findOwnRecipe(Long recipeId, Long userId) {
        Recipe recipe = recipeRepository.findById(recipeId)
                .orElseThrow(() -> new ResourceNotFoundException("Recept", recipeId));
        if (!recipe.getAuthor().getId().equals(userId)) {
            throw new ForbiddenException("Možete menjati samo svoje recepte.");
        }
        return recipe;
    }

    private void apply(Recipe recipe, RecipeRequest request) {
        recipe.setName(request.name().trim());
        recipe.setDescription(blankToNull(request.description()));
        recipe.setMealType(mealTypeRepository.findById(request.mealTypeId())
                .orElseThrow(() -> new BadRequestException("Izabrani tip obroka ne postoji.")));
        recipe.setDishType(dishTypeRepository.findById(request.dishTypeId())
                .orElseThrow(() -> new BadRequestException("Izabrani tip jela ne postoji.")));
        recipe.setDietType(request.dietTypeId() == null ? null : dietTypeRepository.findById(request.dietTypeId())
                .orElseThrow(() -> new BadRequestException("Izabrani tip ishrane ne postoji.")));
        recipe.setServings(request.servings());
        recipe.setPreparationTimeMinutes(request.preparationTimeMinutes());
        recipe.setStory(blankToNull(request.story()));
        recipe.setVideoUrl(blankToNull(request.videoUrl()));
        applyOrigin(recipe, request);
        applyIngredients(recipe, request.ingredients());
        applySteps(recipe, request.steps());
    }

    private void applyOrigin(Recipe recipe, RecipeRequest request) {
        String country = blankToNull(request.originCountry());
        String region = blankToNull(request.originRegion());
        String city = blankToNull(request.originCity());
        boolean changed = !Objects.equals(recipe.getOriginCountry(), country)
                || !Objects.equals(recipe.getOriginRegion(), region)
                || !Objects.equals(recipe.getOriginCity(), city);
        recipe.setOriginCountry(country);
        recipe.setOriginRegion(region);
        recipe.setOriginCity(city);

        boolean hasOrigin = country != null || region != null || city != null;
        if (!hasOrigin) {
            recipe.setOriginLatitude(null);
            recipe.setOriginLongitude(null);
        } else if (changed || recipe.getOriginLatitude() == null) {
            geocodingService.geocodeLocation(country, region, city).ifPresentOrElse(coordinates -> {
                recipe.setOriginLatitude(coordinates.latitude());
                recipe.setOriginLongitude(coordinates.longitude());
            }, () -> {
                recipe.setOriginLatitude(null);
                recipe.setOriginLongitude(null);
            });
        }
    }

    private void applyIngredients(Recipe recipe, List<RecipeIngredientRequest> lines) {
        List<Long> ids = lines.stream().map(RecipeIngredientRequest::ingredientId).toList();
        Map<Long, Ingredient> ingredients = ingredientRepository.findWithAllergensByIdIn(ids).stream()
                .collect(Collectors.toMap(Ingredient::getId, Function.identity()));

        Set<Long> used = new HashSet<>();
        Set<Allergen> allergens = new HashSet<>();
        recipe.getIngredients().clear();

        int position = 1;
        for (RecipeIngredientRequest line : lines) {
            Ingredient ingredient = ingredients.get(line.ingredientId());
            if (ingredient == null) {
                throw new BadRequestException("Izabrana namirnica ne postoji.");
            }
            if (!used.add(ingredient.getId())) {
                throw new BadRequestException("Namirnica \"" + ingredient.getName() + "\" je dodata više puta.");
            }
            String unit = blankToNull(line.unit());
            if (line.quantity() != null && unit == null) {
                throw new BadRequestException("Izaberite mernu jedinicu za namirnicu \"" + ingredient.getName() + "\".");
            }
            recipe.getIngredients().add(RecipeIngredient.builder()
                    .recipe(recipe)
                    .ingredient(ingredient)
                    .quantity(line.quantity())
                    .unit(line.quantity() == null ? null : unit)
                    .position(position++)
                    .build());
            allergens.addAll(ingredient.getAllergens());
        }

        recipe.getAllergens().clear();
        recipe.getAllergens().addAll(allergens);
    }

    private Set<String> stepPhotos(Recipe recipe) {
        return recipe.getSteps().stream()
                .flatMap(step -> step.getPhotoUrls().stream())
                .filter(fileStorageService::isUploadedStepPhoto)
                .collect(Collectors.toCollection(HashSet::new));
    }

    /** Public URL or relative path -> relative path (i.e. /uploads/steps/step-1-x.jpg). */
    private String toRelativePath(String url) {
        int index = url.indexOf(FileStorageService.URL_PREFIX);
        return index < 0 ? url : url.substring(index);
    }

    private void applySteps(Recipe recipe, List<PreparationStepRequest> steps) {
        Set<String> existingPhotos = stepPhotos(recipe);
        recipe.getSteps().clear();
        int number = 1;
        for (PreparationStepRequest step : steps) {
            String method = step.preparationMethod().trim();
            if (!PreparationMethods.ALL.contains(method)) {
                throw new BadRequestException("Korak " + number + ": nepoznat tip pripreme.");
            }
            if (step.durationMinutes() == null && !PreparationMethods.WITHOUT_REQUIRED_DURATION.contains(method)) {
                throw new BadRequestException("Korak " + number + ": trajanje je obavezno za tip pripreme \""
                        + method + "\".");
            }
            List<String> photos = new ArrayList<>();
            for (String url : step.photoUrls() == null ? List.<String>of() : step.photoUrls()) {
                String path = toRelativePath(url);
                if (!existingPhotos.contains(path)) {
                    throw new BadRequestException("Korak " + number + ": nepoznata fotografija.");
                }
                if (!photos.contains(path)) {
                    photos.add(path);
                }
            }
            recipe.getSteps().add(PreparationStep.builder()
                    .recipe(recipe)
                    .stepNumber(number++)
                    .title(blankToNull(step.title()))
                    .description(step.description().trim())
                    .preparationMethod(method)
                    .durationMinutes(step.durationMinutes())
                    .photoUrls(photos)
                    .build());
        }
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}