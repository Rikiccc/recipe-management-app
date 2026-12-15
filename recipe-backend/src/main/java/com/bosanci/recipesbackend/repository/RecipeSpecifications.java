package com.bosanci.recipesbackend.repository;

import com.bosanci.recipesbackend.dto.RecipeSearchCriteria;
import com.bosanci.recipesbackend.model.Allergen;
import com.bosanci.recipesbackend.model.PreparationStep;
import com.bosanci.recipesbackend.model.Recipe;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public final class RecipeSpecifications {

    private RecipeSpecifications() {
    }

    public static Specification<Recipe> matching(RecipeSearchCriteria criteria) {
        List<Specification<Recipe>> specs = new ArrayList<>();
        if (criteria.query() != null && !criteria.query().isBlank()) {
            specs.add(nameContains(criteria.query().trim()));
        }
        if (hasValues(criteria.mealTypeIds())) {
            specs.add(lookupIn("mealType", criteria.mealTypeIds()));
        }
        if (hasValues(criteria.dishTypeIds())) {
            specs.add(lookupIn("dishType", criteria.dishTypeIds()));
        }
        if (hasValues(criteria.dietTypeIds())) {
            specs.add(lookupIn("dietType", criteria.dietTypeIds()));
        }
        if (criteria.minTime() != null) {
            specs.add((root, query, cb) -> cb.ge(root.get("preparationTimeMinutes"), criteria.minTime()));
        }
        if (criteria.maxTime() != null) {
            specs.add((root, query, cb) -> cb.le(root.get("preparationTimeMinutes"), criteria.maxTime()));
        }
        if (hasValues(criteria.preparationMethods())) {
            specs.add(hasPreparationMethod(criteria.preparationMethods()));
        }
        if (hasValues(criteria.excludedAllergenIds())) {
            specs.add(withoutAllergens(criteria.excludedAllergenIds()));
        }
        return Specification.allOf(specs);
    }

    private static Specification<Recipe> nameContains(String text) {
        String pattern = "%" + text.toLowerCase(Locale.ROOT)
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_") + "%";
        return (root, query, cb) -> cb.like(cb.lower(root.get("name")), pattern, '\\');
    }

    private static Specification<Recipe> lookupIn(String attribute, List<Long> ids) {
        return (root, query, cb) -> root.get(attribute).get("id").in(ids);
    }

    private static Specification<Recipe> hasPreparationMethod(List<String> methods) {
        List<String> lowered = methods.stream()
                .filter(method -> method != null && !method.isBlank())
                .map(method -> method.trim().toLowerCase(Locale.ROOT))
                .toList();
        return (root, query, cb) -> {
            Subquery<Long> steps = query.subquery(Long.class);
            Root<PreparationStep> step = steps.from(PreparationStep.class);
            steps.select(step.get("id")).where(
                    cb.equal(step.get("recipe"), root),
                    cb.lower(step.get("preparationMethod")).in(lowered));
            return cb.exists(steps);
        };
    }

    private static Specification<Recipe> withoutAllergens(List<Long> allergenIds) {
        return (root, query, cb) -> {
            Subquery<Long> matches = query.subquery(Long.class);
            Root<Recipe> other = matches.from(Recipe.class);
            Join<Recipe, Allergen> allergen = other.join("allergens");
            matches.select(other.get("id")).where(
                    cb.equal(other.get("id"), root.get("id")),
                    allergen.get("id").in(allergenIds));
            return cb.not(cb.exists(matches));
        };
    }

    private static boolean hasValues(List<?> values) {
        return values != null && !values.isEmpty();
    }
}
