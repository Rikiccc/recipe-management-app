package com.bosanci.recipesbackend.controller;

import com.bosanci.recipesbackend.dto.CategoryRequestDto;
import com.bosanci.recipesbackend.dto.CreateCategoryRequestDto;
import com.bosanci.recipesbackend.dto.ResolveCategoryRequestDto;
import com.bosanci.recipesbackend.security.AuthenticatedUser;
import com.bosanci.recipesbackend.service.CategoryRequestService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class CategoryRequestController {

    private final CategoryRequestService categoryRequestService;

    @PostMapping("/category-requests")
    @PreAuthorize("isAuthenticated()")
    @ResponseStatus(HttpStatus.CREATED)
    public CategoryRequestDto createRequest(
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody CreateCategoryRequestDto request
    ) {
        return categoryRequestService.createRequest(user.getId(), request);
    }

    @GetMapping("/category-requests/my")
    @PreAuthorize("isAuthenticated()")
    public List<CategoryRequestDto> getMyRequests(@AuthenticationPrincipal AuthenticatedUser user) {
        return categoryRequestService.getMyRequests(user.getId());
    }

    @GetMapping("/admin/category-requests")
    @PreAuthorize("hasRole('ADMIN')")
    public List<CategoryRequestDto> getAllRequests() {
        return categoryRequestService.getAllRequests();
    }

    @PutMapping("/admin/category-requests/{id}/resolve")
    @PreAuthorize("hasRole('ADMIN')")
    public CategoryRequestDto resolveRequest(
            @PathVariable Long id,
            @Valid @RequestBody ResolveCategoryRequestDto request
    ) {
        return categoryRequestService.resolveRequest(id, request);
    }
}