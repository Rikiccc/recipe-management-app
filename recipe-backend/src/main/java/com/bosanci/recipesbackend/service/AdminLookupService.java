package com.bosanci.recipesbackend.service;

import com.bosanci.recipesbackend.dto.LookupItemDto;
import com.bosanci.recipesbackend.dto.LookupRequestDto;
import com.bosanci.recipesbackend.exception.BadRequestException;
import com.bosanci.recipesbackend.exception.ResourceNotFoundException;
import com.bosanci.recipesbackend.model.Allergen;
import com.bosanci.recipesbackend.model.DietType;
import com.bosanci.recipesbackend.model.DishType;
import com.bosanci.recipesbackend.model.IngredientCategory;
import com.bosanci.recipesbackend.model.MealType;
import com.bosanci.recipesbackend.repository.AllergenRepository;
import com.bosanci.recipesbackend.repository.DietTypeRepository;
import com.bosanci.recipesbackend.repository.DishTypeRepository;
import com.bosanci.recipesbackend.repository.IngredientCategoryRepository;
import com.bosanci.recipesbackend.repository.MealTypeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class AdminLookupService {

    private final MealTypeRepository mealTypeRepository;
    private final DishTypeRepository dishTypeRepository;
    private final DietTypeRepository dietTypeRepository;
    private final IngredientCategoryRepository ingredientCategoryRepository;
    private final AllergenRepository allergenRepository;

    // --- MEAL TYPES ---
    public LookupItemDto createMealType(LookupRequestDto request) {
        String name = normalizeAndValidate(request.getName());
        if (mealTypeRepository.existsByNameIgnoreCase(name)) {
            throw new BadRequestException("Tip obroka sa ovim nazivom već postoji.");
        }
        MealType entity = new MealType();
        entity.setName(name);
        MealType saved = mealTypeRepository.save(entity);
        return new LookupItemDto(saved.getId(), saved.getName());
    }

    public LookupItemDto updateMealType(Long id, LookupRequestDto request) {
        MealType entity = mealTypeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Tip obroka nije pronađen."));
        String name = normalizeAndValidate(request.getName());
        if (!entity.getName().equalsIgnoreCase(name) && mealTypeRepository.existsByNameIgnoreCase(name)) {
            throw new BadRequestException("Tip obroka sa ovim nazivom već postoji.");
        }
        entity.setName(name);
        MealType saved = mealTypeRepository.save(entity);
        return new LookupItemDto(saved.getId(), saved.getName());
    }

    public void deleteMealType(Long id) {
        MealType entity = mealTypeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Tip obroka nije pronađen."));
        try {
            mealTypeRepository.delete(entity);
            mealTypeRepository.flush();
        } catch (DataIntegrityViolationException ex) {
            throw new BadRequestException("Ovaj tip obroka ne može biti obrisan jer se trenutno koristi u receptima.");
        }
    }

    // --- DISH TYPES ---
    public LookupItemDto createDishType(LookupRequestDto request) {
        String name = normalizeAndValidate(request.getName());
        if (dishTypeRepository.existsByNameIgnoreCase(name)) {
            throw new BadRequestException("Tip jela sa ovim nazivom već postoji.");
        }
        DishType entity = new DishType();
        entity.setName(name);
        DishType saved = dishTypeRepository.save(entity);
        return new LookupItemDto(saved.getId(), saved.getName());
    }

    public LookupItemDto updateDishType(Long id, LookupRequestDto request) {
        DishType entity = dishTypeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Tip jela nije pronađen."));
        String name = normalizeAndValidate(request.getName());
        if (!entity.getName().equalsIgnoreCase(name) && dishTypeRepository.existsByNameIgnoreCase(name)) {
            throw new BadRequestException("Tip jela sa ovim nazivom već postoji.");
        }
        entity.setName(name);
        DishType saved = dishTypeRepository.save(entity);
        return new LookupItemDto(saved.getId(), saved.getName());
    }

    public void deleteDishType(Long id) {
        DishType entity = dishTypeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Tip jela nije pronađen."));
        try {
            dishTypeRepository.delete(entity);
            dishTypeRepository.flush();
        } catch (DataIntegrityViolationException ex) {
            throw new BadRequestException("Ovaj tip jela ne može biti obrisan jer se trenutno koristi u receptima.");
        }
    }

    // --- DIET TYPES ---
    public LookupItemDto createDietType(LookupRequestDto request) {
        String name = normalizeAndValidate(request.getName());
        if (dietTypeRepository.existsByNameIgnoreCase(name)) {
            throw new BadRequestException("Tip ishrane sa ovim nazivom već postoji.");
        }
        DietType entity = new DietType();
        entity.setName(name);
        DietType saved = dietTypeRepository.save(entity);
        return new LookupItemDto(saved.getId(), saved.getName());
    }

    public LookupItemDto updateDietType(Long id, LookupRequestDto request) {
        DietType entity = dietTypeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Tip ishrane nije pronađen."));
        String name = normalizeAndValidate(request.getName());
        if (!entity.getName().equalsIgnoreCase(name) && dietTypeRepository.existsByNameIgnoreCase(name)) {
            throw new BadRequestException("Tip ishrane sa ovim nazivom već postoji.");
        }
        entity.setName(name);
        DietType saved = dietTypeRepository.save(entity);
        return new LookupItemDto(saved.getId(), saved.getName());
    }

    public void deleteDietType(Long id) {
        DietType entity = dietTypeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Tip ishrane nije pronađen."));
        try {
            dietTypeRepository.delete(entity);
            dietTypeRepository.flush();
        } catch (DataIntegrityViolationException ex) {
            throw new BadRequestException("Ovaj tip ishrane ne može biti obrisan jer se trenutno koristi u receptima.");
        }
    }

    // --- INGREDIENT CATEGORIES ---
    public LookupItemDto createIngredientCategory(LookupRequestDto request) {
        String name = normalizeAndValidate(request.getName());
        if (ingredientCategoryRepository.existsByNameIgnoreCase(name)) {
            throw new BadRequestException("Kategorija sastojka sa ovim nazivom već postoji.");
        }
        IngredientCategory entity = new IngredientCategory();
        entity.setName(name);
        IngredientCategory saved = ingredientCategoryRepository.save(entity);
        return new LookupItemDto(saved.getId(), saved.getName());
    }

    public LookupItemDto updateIngredientCategory(Long id, LookupRequestDto request) {
        IngredientCategory entity = ingredientCategoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Kategorija sastojka nije pronađena."));
        String name = normalizeAndValidate(request.getName());
        if (!entity.getName().equalsIgnoreCase(name) && ingredientCategoryRepository.existsByNameIgnoreCase(name)) {
            throw new BadRequestException("Kategorija sastojka sa ovim nazivom već postoji.");
        }
        entity.setName(name);
        IngredientCategory saved = ingredientCategoryRepository.save(entity);
        return new LookupItemDto(saved.getId(), saved.getName());
    }

    public void deleteIngredientCategory(Long id) {
        IngredientCategory entity = ingredientCategoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Kategorija sastojka nije pronađena."));
        try {
            ingredientCategoryRepository.delete(entity);
            ingredientCategoryRepository.flush();
        } catch (DataIntegrityViolationException ex) {
            throw new BadRequestException("Ova kategorija sastojka ne može biti obrisana jer se trenutno koristi.");
        }
    }

    // --- ALLERGENS ---
    public LookupItemDto createAllergen(LookupRequestDto request) {
        String name = normalizeAndValidate(request.getName());
        if (allergenRepository.existsByNameIgnoreCase(name)) {
            throw new BadRequestException("Alergen sa ovim nazivom već postoji.");
        }
        Allergen entity = new Allergen();
        entity.setName(name);
        Allergen saved = allergenRepository.save(entity);
        return new LookupItemDto(saved.getId(), saved.getName());
    }

    public LookupItemDto updateAllergen(Long id, LookupRequestDto request) {
        Allergen entity = allergenRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Alergen nije pronađen."));
        String name = normalizeAndValidate(request.getName());
        if (!entity.getName().equalsIgnoreCase(name) && allergenRepository.existsByNameIgnoreCase(name)) {
            throw new BadRequestException("Alergen sa ovim nazivom već postoji.");
        }
        entity.setName(name);
        Allergen saved = allergenRepository.save(entity);
        return new LookupItemDto(saved.getId(), saved.getName());
    }

    public void deleteAllergen(Long id) {
        Allergen entity = allergenRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Alergen nije pronađen."));
        try {
            allergenRepository.delete(entity);
            allergenRepository.flush();
        } catch (DataIntegrityViolationException ex) {
            throw new BadRequestException("Ovaj alergen ne može biti obrisan jer se trenutno koristi.");
        }
    }

    private String normalizeAndValidate(String rawName) {
        if (rawName == null || rawName.trim().length() < 2) {
            throw new BadRequestException("Naziv mora sadržati najmanje 2 karaktera.");
        }
        return rawName.trim();
    }
}