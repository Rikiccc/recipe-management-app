package com.bosanci.recipesbackend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class CreateCategoryRequestDto {

    @NotBlank(message = "Item name is required.")
    @Size(min = 2, max = 120, message = "Item name must be between 2 and 120 characters.")
    private String itemName;

    @NotBlank(message = "Proposed category name is required.")
    @Size(min = 2, max = 100, message = "Proposed category name must be between 2 and 100 characters.")
    private String proposedCategoryName;

    @Size(max = 500, message = "Explanation cannot exceed 500 characters.")
    private String explanation;
}