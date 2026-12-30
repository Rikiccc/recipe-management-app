package com.bosanci.recipesbackend.service;

import com.bosanci.recipesbackend.dto.PageResponse;
import com.bosanci.recipesbackend.dto.UserDto;
import com.bosanci.recipesbackend.exception.BadRequestException;
import com.bosanci.recipesbackend.exception.ResourceNotFoundException;
import com.bosanci.recipesbackend.model.NotificationType;
import com.bosanci.recipesbackend.model.Role;
import com.bosanci.recipesbackend.model.User;
import com.bosanci.recipesbackend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AdminUserService {

    private static final int MAX_PAGE_SIZE = 50;

    private final UserRepository userRepository;
    private final UserMapper userMapper;
    private final NotificationService notificationService;

    @Transactional(readOnly = true)
    public PageResponse<UserDto> search(String query, int page, int size) {
        String text = query == null ? "" : query.trim();
        PageRequest request = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), MAX_PAGE_SIZE),
                Sort.by("username").ascending());
        Page<User> users = userRepository
                .findByUsernameContainingIgnoreCaseOrEmailContainingIgnoreCase(text, text, request);
        return PageResponse.of(users, list -> list.stream().map(userMapper::toDto).toList());
    }

    @Transactional
    public UserDto grantAdmin(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Korisnik", userId));
        if (!user.isEnabled()) {
            throw new BadRequestException("Nalog još nije aktiviran.");
        }
        if (user.getRole() == Role.ADMIN) {
            return userMapper.toDto(user);
        }
        user.setRole(Role.ADMIN);
        User saved = userRepository.save(user);
        notificationService.notify(
                saved,
                NotificationType.ADMIN_GRANTED,
                "Dobili ste administratorska prava",
                "Odjavite se i ponovo prijavite da biste videli administratorske stranice.",
                null);
        return userMapper.toDto(saved);
    }
}