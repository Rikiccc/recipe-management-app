package com.bosanci.recipesbackend.controller;

import com.bosanci.recipesbackend.dto.UpdateProfileRequest;
import com.bosanci.recipesbackend.dto.UserDto;
import com.bosanci.recipesbackend.dto.UserProfileDto;
import com.bosanci.recipesbackend.security.AuthenticatedUser;
import com.bosanci.recipesbackend.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    @GetMapping("/{id}/profile")
    public UserProfileDto getProfile(@PathVariable Long id) {
        return userService.getProfile(id);
    }

    @PutMapping("/me/profile")
    public UserDto updateProfile(@AuthenticationPrincipal AuthenticatedUser user,
                                 @Valid @RequestBody UpdateProfileRequest request) {
        return userService.updateProfile(user.id(), request);
    }

    @PostMapping(value = "/me/profile-image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public UserDto updateProfileImage(@AuthenticationPrincipal AuthenticatedUser user,
                                      @RequestParam("file") MultipartFile file) {
        return userService.updateProfileImage(user.id(), file);
    }
}