package com.bosanci.recipesbackend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class ResolveCategoryRequestDto {

    /**
     * Allowed actions: APPROVE, REJECT, REASSIGN
     */
    @NotBlank(message = "Polje ne smije biti prazno")
    private String action;

    private Long existingCategoryId;

    @Size(max = 500, message = "Komentar mora imati do 500 karaktera")
    private String adminComment;
}