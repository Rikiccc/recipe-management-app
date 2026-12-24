package com.bosanci.recipesbackend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdateCommentRequest(
        @NotBlank(message = "Komentar ne može biti prazan.")
        @Size(max = 2000, message = "Komentar može imati najviše 2000 karaktera.")
        String text
) {
}
