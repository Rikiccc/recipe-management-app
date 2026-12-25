package com.bosanci.recipesbackend.controller;

import com.bosanci.recipesbackend.dto.PageResponse;
import com.bosanci.recipesbackend.dto.PantryItemDto;
import com.bosanci.recipesbackend.dto.PantryItemRequest;
import com.bosanci.recipesbackend.dto.PreparableRecipeDto;
import com.bosanci.recipesbackend.security.AuthenticatedUser;
import com.bosanci.recipesbackend.service.PantryService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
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

import java.util.List;

@RestController
@RequestMapping("/api/pantry")
@RequiredArgsConstructor
public class PantryController {

    private final PantryService pantryService;

    @GetMapping
    public List<PantryItemDto> getMine(@AuthenticationPrincipal AuthenticatedUser user) {
        return pantryService.getForUser(user.id());
    }

    @GetMapping("/recipes")
    public PageResponse<PreparableRecipeDto> getPreparableRecipes(@AuthenticationPrincipal AuthenticatedUser user,
                                                                  @RequestParam(defaultValue = "2") int maxMissing,
                                                                  @RequestParam(defaultValue = "0") int page,
                                                                  @RequestParam(defaultValue = "12") int size) {
        return pantryService.getPreparableRecipes(user.id(), maxMissing, page, size);
    }

    @PostMapping
    public ResponseEntity<PantryItemDto> create(@Valid @RequestBody PantryItemRequest request,
                                                @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.status(HttpStatus.CREATED).body(pantryService.create(request, user.id()));
    }

    @PutMapping("/{id}")
    public PantryItemDto update(@PathVariable Long id, @Valid @RequestBody PantryItemRequest request,
                                @AuthenticationPrincipal AuthenticatedUser user) {
        return pantryService.update(id, request, user.id());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id, @AuthenticationPrincipal AuthenticatedUser user) {
        pantryService.delete(id, user.id());
        return ResponseEntity.noContent().build();
    }
}
