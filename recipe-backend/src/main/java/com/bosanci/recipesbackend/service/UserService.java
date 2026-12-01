package com.bosanci.recipesbackend.service;

import com.bosanci.recipesbackend.dto.UpdateProfileRequest;
import com.bosanci.recipesbackend.dto.UserDto;
import com.bosanci.recipesbackend.dto.UserProfileDto;
import com.bosanci.recipesbackend.exception.ResourceNotFoundException;
import com.bosanci.recipesbackend.model.User;
import com.bosanci.recipesbackend.repository.RecipeRepository;
import com.bosanci.recipesbackend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final RecipeRepository recipeRepository;
    private final UserMapper userMapper;
    private final FileStorageService fileStorage;

    @Transactional(readOnly = true)
    public UserProfileDto getProfile(Long userId) {
        User user = userRepository.findById(userId)
                .filter(User::isEnabled)
                .orElseThrow(() -> new ResourceNotFoundException("Korisnik", userId));
        return userMapper.toProfileDto(user, recipeRepository.countByAuthorId(userId));
    }

    @Transactional
    public UserDto updateProfile(Long userId, UpdateProfileRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Korisnik", userId));
        user.setRegion(blankToNull(request.region()));
        user.setBiography(blankToNull(request.biography()));
        return userMapper.toDto(userRepository.save(user));
    }

    @Transactional
    public UserDto updateProfileImage(Long userId, MultipartFile file) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Korisnik", userId));
        String oldImage = user.getProfileImage();
        user.setProfileImage(fileStorage.saveProfileImage(file, userId));
        UserDto result = userMapper.toDto(userRepository.save(user));
        fileStorage.delete(oldImage);
        return result;
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}