package com.bosanci.recipesbackend.service;

import com.bosanci.recipesbackend.config.AppProperties;
import com.bosanci.recipesbackend.dto.PageResponse;
import com.bosanci.recipesbackend.dto.PreparableRecipeDto;
import com.bosanci.recipesbackend.dto.PreparationStepDto;
import com.bosanci.recipesbackend.dto.RecipeDetailDto;
import com.bosanci.recipesbackend.dto.RecipeIngredientDto;
import com.bosanci.recipesbackend.dto.RecipeMapItemDto;
import com.bosanci.recipesbackend.dto.RecipeSearchCriteria;
import com.bosanci.recipesbackend.dto.RecipeSummaryDto;
import com.bosanci.recipesbackend.exception.BadRequestException;
import com.bosanci.recipesbackend.exception.ForbiddenException;
import com.bosanci.recipesbackend.exception.ResourceNotFoundException;
import com.bosanci.recipesbackend.model.Allergen;
import com.bosanci.recipesbackend.model.FavoriteRecipe;
import com.bosanci.recipesbackend.model.Recipe;
import com.bosanci.recipesbackend.model.RecipeIngredient;
import com.bosanci.recipesbackend.model.RecipeSort;
import com.bosanci.recipesbackend.model.User;
import com.bosanci.recipesbackend.repository.FavoriteRecipeRepository;
import com.bosanci.recipesbackend.repository.CommentRepository;
import com.bosanci.recipesbackend.repository.RatingRepository;
import com.bosanci.recipesbackend.repository.RatingRepository.RatingSummary;
import com.bosanci.recipesbackend.repository.RecipeRepository;
import com.bosanci.recipesbackend.repository.RecipeSpecifications;
import com.bosanci.recipesbackend.repository.UserRepository;
import com.bosanci.recipesbackend.service.GeocodingService.Coordinates;
import com.bosanci.recipesbackend.dto.RecipeMapFilterOptionsDto;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;


import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.text.Collator;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.Collection;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class RecipeService {

    private static final int POPULARITY_PERIOD_DAYS = 30;
    private static final int MAX_PAGE_SIZE = 50;
    private static final int MAX_MISSING_LIMIT = 10;

    private final RecipeRepository recipeRepository;
    private final RatingRepository ratingRepository;
    private final FavoriteRecipeRepository favoriteRepository;
    private final CommentRepository commentRepository;
    private final UserRepository userRepository;
    private final GeocodingService geocodingService;
    private final AppProperties properties;

    public PageResponse<RecipeSummaryDto> getNewest(int page, int size) {
        PageRequest request = pageRequest(page, size,
                Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id")));
        return toPageResponse(recipeRepository.findAllBy(request));
    }

    public PageResponse<RecipeSummaryDto> getPopular(int page, int size) {
        LocalDateTime since = LocalDateTime.now().minusDays(POPULARITY_PERIOD_DAYS);
        return toPageResponse(recipeRepository.findPopularSince(since, pageRequest(page, size, Sort.unsorted())));
    }

    public PageResponse<RecipeSummaryDto> search(RecipeSearchCriteria criteria, RecipeSort sort, int page, int size) {
        if ((criteria.minTime() != null && criteria.minTime() < 0)
                || (criteria.maxTime() != null && criteria.maxTime() < 0)) {
            throw new BadRequestException("Vreme pripreme ne može biti negativno.");
        }
        if (criteria.minTime() != null && criteria.maxTime() != null && criteria.minTime() > criteria.maxTime()) {
            throw new BadRequestException("Minimalno vreme pripreme ne može biti veće od maksimalnog.");
        }
        RecipeSort order = sort == null ? RecipeSort.NEWEST : sort;
        PageRequest request = pageRequest(page, size, order.sort());
        return toPageResponse(recipeRepository.findAll(RecipeSpecifications.matching(criteria), request));
    }

    public List<RecipeMapItemDto> getRecipesForMap(String mode) {
        return getRecipesForMap(mode, null, null, null, null, null, null);
    }

    public List<RecipeMapItemDto> getRecipesForMap(String mode,
                                                   String dishType,
                                                   String mealType,
                                                   String country,
                                                   String region,
                                                   Integer maxPrepTime,
                                                   Double minRating) {
        String normalizedMode = normalizeMapMode(mode);

        if (maxPrepTime != null && maxPrepTime <= 0) {
            throw new BadRequestException("Maksimalno vreme pripreme mora biti pozitivan broj.");
        }
        if (minRating != null && (minRating < 1.0 || minRating > 5.0)) {
            throw new BadRequestException("Minimalna ocena mora biti između 1 i 5.");
        }

        List<Recipe> recipes = recipeRepository.findAllForMap();
        if (recipes.isEmpty()) {
            return List.of();
        }

        List<Long> ids = new ArrayList<>();
        for (Recipe recipe : recipes) {
            ids.add(recipe.getId());
        }

        Map<Long, RatingSummary> ratingsByRecipeId = new HashMap<>();
        for (RatingSummary summary : ratingRepository.summarize(ids)) {
            ratingsByRecipeId.put(summary.getRecipeId(), summary);
        }

        List<RecipeMapItemDto> result = new ArrayList<>();
        for (Recipe recipe : recipes) {
            User author = recipe.getAuthor();
            Double latitude;
            Double longitude;
            String locationLabel;
            String regionToMatch;

            if ("AUTHOR".equals(normalizedMode)) {
                if (author == null || author.getRegionLatitude() == null || author.getRegionLongitude() == null) {
                    continue;
                }
                latitude = author.getRegionLatitude();
                longitude = author.getRegionLongitude();
                locationLabel = author.getRegion();
                regionToMatch = author.getRegion();
            } else {
                if (recipe.getOriginLatitude() == null || recipe.getOriginLongitude() == null) {
                    continue;
                }
                latitude = recipe.getOriginLatitude();
                longitude = recipe.getOriginLongitude();
                locationLabel = buildOriginLabel(recipe);
                regionToMatch = recipe.getOriginRegion();
            }

            String recipeDishType = recipe.getDishType() != null ? recipe.getDishType().getName() : null;
            String recipeMealType = recipe.getMealType() != null ? recipe.getMealType().getName() : null;

            if (!matchesExactIgnoreCase(recipeDishType, dishType)) {
                continue;
            }
            if (!matchesExactIgnoreCase(recipeMealType, mealType)) {
                continue;
            }
            if (!matchesContainsIgnoreCase(recipe.getOriginCountry(), country)) {
                continue;
            }
            if (!matchesContainsIgnoreCase(regionToMatch, region)) {
                continue;
            }
            if (maxPrepTime != null
                    && (recipe.getPreparationTimeMinutes() == null || recipe.getPreparationTimeMinutes() > maxPrepTime)) {
                continue;
            }

            RatingSummary rating = ratingsByRecipeId.get(recipe.getId());
            Double averageRating = rating == null ? null : Math.round(rating.getAverageScore() * 10.0) / 10.0;
            long ratingCount = rating == null ? 0 : rating.getRatingCount();

            if (minRating != null && (averageRating == null || ratingCount == 0 || averageRating < minRating)) {
                continue;
            }

            result.add(new RecipeMapItemDto(
                    recipe.getId(),
                    recipe.getName(),
                    author != null ? author.getId() : null,
                    author != null ? author.getUsername() : null,
                    recipeDishType,
                    recipe.getOriginCountry(),
                    recipe.getOriginRegion(),
                    recipe.getOriginCity(),
                    author != null ? author.getRegion() : null,
                    locationLabel,
                    latitude,
                    longitude,
                    publicUrl(recipe.getMainImageUrl()),
                    averageRating,
                    ratingCount,
                    recipeMealType,
                    recipe.getPreparationTimeMinutes()
            ));
        }

        return result;
    }

    public RecipeMapFilterOptionsDto getMapFilterOptions(String mode) {
        String normalizedMode = normalizeMapMode(mode);
        List<Recipe> recipes = recipeRepository.findAllForMap();

        Set<String> dishTypes = new HashSet<>();
        Set<String> mealTypes = new HashSet<>();
        Set<String> countries = new HashSet<>();
        Set<String> regions = new HashSet<>();

        for (Recipe recipe : recipes) {
            User author = recipe.getAuthor();
            boolean hasCoords = "AUTHOR".equals(normalizedMode)
                    ? (author != null && author.getRegionLatitude() != null && author.getRegionLongitude() != null)
                    : (recipe.getOriginLatitude() != null && recipe.getOriginLongitude() != null);
            if (!hasCoords) {
                continue;
            }

            if (recipe.getDishType() != null) {
                addIfNotBlank(dishTypes, recipe.getDishType().getName());
            }
            if (recipe.getMealType() != null) {
                addIfNotBlank(mealTypes, recipe.getMealType().getName());
            }
            addIfNotBlank(countries, recipe.getOriginCountry());
            addIfNotBlank(regions, "AUTHOR".equals(normalizedMode)
                    ? (author != null ? author.getRegion() : null)
                    : recipe.getOriginRegion());
        }

        return new RecipeMapFilterOptionsDto(
                sortSerbian(dishTypes),
                sortSerbian(mealTypes),
                sortSerbian(countries),
                sortSerbian(regions)
        );
    }

    private String normalizeMapMode(String mode) {
        String normalizedMode = (mode == null || mode.isBlank()) ? "ORIGIN" : mode.trim().toUpperCase(Locale.ROOT);
        if (!"ORIGIN".equals(normalizedMode) && !"AUTHOR".equals(normalizedMode)) {
            throw new BadRequestException("Nepoznat režim prikaza mape. Dozvoljene vrednosti su ORIGIN i AUTHOR.");
        }
        return normalizedMode;
    }

    private boolean matchesExactIgnoreCase(String actual, String filter) {
        if (filter == null || filter.isBlank()) {
            return true;
        }
        return actual != null && actual.trim().equalsIgnoreCase(filter.trim());
    }

    private boolean matchesContainsIgnoreCase(String actual, String filter) {
        if (filter == null || filter.isBlank()) {
            return true;
        }
        return actual != null && actual.trim().toLowerCase(Locale.ROOT)
                .contains(filter.trim().toLowerCase(Locale.ROOT));
    }

    private void addIfNotBlank(Set<String> target, String value) {
        if (value != null && !value.isBlank()) {
            target.add(value.trim());
        }
    }

    private List<String> sortSerbian(Set<String> values) {
        Collator collator = Collator.getInstance(Locale.forLanguageTag("sr-Latn-RS"));
        List<String> sorted = new ArrayList<>(values);
        sorted.sort(collator);
        return sorted;
    }

    public Coordinates geocodeMapSearch(String query) {
        if (query == null || query.isBlank()) {
            throw new BadRequestException("Unesite naziv države ili regiona za pretragu.");
        }
        return geocodingService.geocode(query.trim())
                .orElseThrow(() -> new BadRequestException("Tražena lokacija nije pronađena na mapi."));
    }

    /** Full recipe with ingredients and steps. A recipe that does not exist (or was deleted) gives 404. */
    public RecipeDetailDto getById(Long id) {
        Recipe recipe = recipeRepository.findDetailedById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Recept", id));
        RatingSummary rating = ratingRepository.summarize(List.of(id)).stream().findFirst().orElse(null);
        return toDetail(recipe, rating);
    }

    /** Recipes published by one user, newest first. Unknown or disabled users give 404. */
    public PageResponse<RecipeSummaryDto> getByAuthor(Long authorId, int page, int size) {
        userRepository.findById(authorId)
                .filter(User::isEnabled)
                .orElseThrow(() -> new ResourceNotFoundException("Korisnik", authorId));
        PageRequest request = pageRequest(page, size,
                Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id")));
        return toPageResponse(recipeRepository.findByAuthorId(authorId, request));
    }

    /** Favorite recipes of one user, most recently added first. */
    public PageResponse<RecipeSummaryDto> getFavorites(Long userId, int page, int size) {
        PageRequest request = pageRequest(page, size,
                Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id")));
        Page<FavoriteRecipe> favorites = favoriteRepository.findByUserId(userId, request);
        return PageResponse.of(favorites,
                items -> toSummaries(items.stream().map(FavoriteRecipe::getRecipe).toList()));
    }

    /** Deletes a recipe. Only its author may do it; after that the recipe cannot be opened any more. */
    @Transactional
    public void delete(Long recipeId, Long userId) {
        Recipe recipe = recipeRepository.findById(recipeId)
                .orElseThrow(() -> new ResourceNotFoundException("Recept", recipeId));
        if (!recipe.getAuthor().getId().equals(userId)) {
            throw new ForbiddenException("Možete obrisati samo svoje recepte.");
        }
        ratingRepository.deleteByRecipeId(recipeId);
        favoriteRepository.deleteByRecipeId(recipeId);
        commentRepository.deleteAllByRecipeId(recipeId);
        recipeRepository.delete(recipe);
    }

    @Transactional
    public void deleteByAdmin(Long recipeId) {
        Recipe recipe = recipeRepository.findById(recipeId)
                .orElseThrow(() -> new ResourceNotFoundException("Recept", recipeId));
        ratingRepository.deleteByRecipeId(recipeId);
        favoriteRepository.deleteByRecipeId(recipeId);
        commentRepository.deleteAllByRecipeId(recipeId);
        recipeRepository.delete(recipe);
    }

    private String buildOriginLabel(Recipe recipe) {
        List<String> parts = new ArrayList<>();
        if (recipe.getOriginCity() != null && !recipe.getOriginCity().isBlank()) {
            parts.add(recipe.getOriginCity().trim());
        }
        if (recipe.getOriginRegion() != null && !recipe.getOriginRegion().isBlank()) {
            parts.add(recipe.getOriginRegion().trim());
        }
        if (recipe.getOriginCountry() != null && !recipe.getOriginCountry().isBlank()) {
            parts.add(recipe.getOriginCountry().trim());
        }
        return parts.isEmpty() ? null : String.join(", ", parts);
    }

    public PageResponse<PreparableRecipeDto> findPreparable(Collection<Long> ownedIngredientIds, int maxMissing,
                                                            int page, int size) {
        if (maxMissing < 0 || maxMissing > MAX_MISSING_LIMIT) {
            throw new BadRequestException("Broj namirnica koje smeju da nedostaju mora biti između 0 i "
                    + MAX_MISSING_LIMIT + ".");
        }
        pageRequest(page, size, Sort.unsorted());
        Set<Long> owned = new HashSet<>(ownedIngredientIds);
        Collator collator = Collator.getInstance(Locale.forLanguageTag("sr-Latn-RS"));

        record Match(Recipe recipe, List<String> missing) {
        }
        List<Match> matches = recipeRepository.findAllWithIngredients().stream()
                .filter(recipe -> !recipe.getIngredients().isEmpty())
                .map(recipe -> new Match(recipe, recipe.getIngredients().stream()
                        .map(RecipeIngredient::getIngredient)
                        .filter(ingredient -> !owned.contains(ingredient.getId()))
                        .map(ingredient -> ingredient.getName())
                        .distinct()
                        .toList()))
                .filter(match -> match.missing().size() <= maxMissing)
                .sorted(Comparator.<Match>comparingInt(match -> match.missing().size())
                        .thenComparing(match -> match.recipe().getName(), collator))
                .toList();

        int from = Math.min(page * size, matches.size());
        int to = Math.min(from + size, matches.size());
        List<Match> slice = matches.subList(from, to);
        List<RecipeSummaryDto> summaries = toSummaries(slice.stream().map(Match::recipe).toList());
        List<PreparableRecipeDto> content = new ArrayList<>();
        for (int i = 0; i < slice.size(); i++) {
            Match match = slice.get(i);
            content.add(new PreparableRecipeDto(summaries.get(i), match.missing(),
                    match.recipe().getIngredients().size()));
        }
        int totalPages = (int) Math.ceil((double) matches.size() / size);
        return new PageResponse<>(content, page, size, matches.size(), totalPages);
    }

    private PageRequest pageRequest(int page, int size, Sort sort) {
        if (page < 0) {
            throw new BadRequestException("Broj stranice ne moze biti negativan.");
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new BadRequestException("Velicina stranice mora biti izmedju 1 i " + MAX_PAGE_SIZE + ".");
        }
        return PageRequest.of(page, size, sort);
    }

    private PageResponse<RecipeSummaryDto> toPageResponse(Page<Recipe> recipes) {
        return PageResponse.of(recipes, this::toSummaries);
    }

    private List<RecipeSummaryDto> toSummaries(List<Recipe> recipes) {
        if (recipes.isEmpty()) {
            return List.of();
        }
        List<Long> ids = recipes.stream().map(Recipe::getId).toList();
        Map<Long, RatingSummary> ratings = ratingRepository.summarize(ids).stream()
                .collect(Collectors.toMap(RatingSummary::getRecipeId, Function.identity()));
        return recipes.stream().map(recipe -> toSummary(recipe, ratings.get(recipe.getId()))).toList();
    }

    private RecipeSummaryDto toSummary(Recipe recipe, RatingSummary rating) {
        List<String> allergens = recipe.getAllergens().stream()
                .map(Allergen::getName)
                .sorted(Comparator.naturalOrder())
                .toList();
        Double average = rating == null ? null : Math.round(rating.getAverageScore() * 10.0) / 10.0;
        long count = rating == null ? 0 : rating.getRatingCount();

        return new RecipeSummaryDto(
                recipe.getId(),
                recipe.getName(),
                recipe.getAuthor().getId(),
                recipe.getAuthor().getUsername(),
                recipe.getMealType() != null ? recipe.getMealType().getName() : null,
                recipe.getDishType() != null ? recipe.getDishType().getName() : null,
                recipe.getDietType() != null ? recipe.getDietType().getName() : null,
                allergens,
                recipe.getServings(),
                recipe.getPreparationTimeMinutes(),
                publicUrl(recipe.getMainImageUrl()),
                average,
                count,
                recipe.getCreatedAt()
        );
    }

    private RecipeDetailDto toDetail(Recipe recipe, RatingSummary rating) {
        RecipeSummaryDto summary = toSummary(recipe, rating);
        List<RecipeIngredientDto> ingredients = recipe.getIngredients().stream()
                .map(this::toIngredientDto)
                .toList();
        List<PreparationStepDto> steps = recipe.getSteps().stream()
                .map(step -> new PreparationStepDto(step.getStepNumber(), step.getTitle(), step.getDescription(),
                        step.getPreparationMethod(), step.getDurationMinutes(),
                        step.getPhotoUrls().stream().map(this::publicUrl).toList()))
                .toList();

        return new RecipeDetailDto(
                summary.id(),
                summary.name(),
                recipe.getDescription(),
                summary.authorId(),
                summary.authorUsername(),
                summary.mealType(),
                summary.dishType(),
                summary.dietType(),
                summary.allergens(),
                summary.servings(),
                summary.preparationTimeMinutes(),
                summary.mainImageUrl(),
                summary.averageRating(),
                summary.ratingCount(),
                summary.createdAt(),
                ingredients,
                steps,
                recipe.getMealType() != null ? recipe.getMealType().getId() : null,
                recipe.getDishType() != null ? recipe.getDishType().getId() : null,
                recipe.getDietType() != null ? recipe.getDietType().getId() : null,
                recipe.getStory(),
                recipe.getVideoUrl(),
                recipe.getOriginCountry(),
                recipe.getOriginRegion(),
                recipe.getOriginCity()
        );
    }

    private RecipeIngredientDto toIngredientDto(RecipeIngredient line) {
        return new RecipeIngredientDto(
                line.getIngredient().getId(),
                line.getIngredient().getName(),
                line.getIngredient().getCategory() != null ? line.getIngredient().getCategory().getName() : null,
                line.getQuantity(),
                line.getUnit(),
                line.getIngredient().isBranded()
        );
    }

    /** Converts a relative image path (i.e /uploads/recipes/pica.jpg) to a full URL. */
    private String publicUrl(String path) {
        if (path == null || path.isBlank()) {
            return null;
        }
        if (path.startsWith("http://") || path.startsWith("https://")) {
            return path;
        }
        String base = properties.publicBaseUrl();
        return (base.endsWith("/") ? base.substring(0, base.length() - 1) : base) + path;
    }
}