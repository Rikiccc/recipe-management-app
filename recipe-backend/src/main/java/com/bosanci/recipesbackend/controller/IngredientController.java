package com.bosanci.recipesbackend.controller;

import com.bosanci.recipesbackend.dto.IngredientDto;
import com.bosanci.recipesbackend.service.IngredientService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/ingredients")
@RequiredArgsConstructor
public class IngredientController {

    private final IngredientService ingredientService;

    @GetMapping
    public List<IngredientDto> getAll() {
        return ingredientService.getAll();
    }
}