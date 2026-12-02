package com.bosanci.recipesbackend.dto;

import com.bosanci.recipesbackend.model.CategoryRequestStatus;
import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@AllArgsConstructor
public class CategoryRequestDto {
    private Long id;
    private String itemName;
    private String proposedCategoryName;
    private String explanation;
    private CategoryRequestStatus status;
    private String adminComment;
    private String assignedCategoryName;
    private String requestedByUsername;
    private LocalDateTime createdAt;
    private LocalDateTime resolvedAt;
}