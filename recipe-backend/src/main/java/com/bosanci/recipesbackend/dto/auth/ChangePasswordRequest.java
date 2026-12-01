package com.bosanci.recipesbackend.dto.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ChangePasswordRequest(
        @NotBlank(message = "Unesite trenutnu lozinku.")
        @Size(max = 200)
        String currentPassword,

        @NotBlank(message = "Nova lozinka je obavezna.")
        @Pattern(regexp = PasswordRules.REGEX, message = PasswordRules.MESSAGE)
        String newPassword
) {
}