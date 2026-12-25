package com.bosanci.recipesbackend.service;

import com.bosanci.recipesbackend.dto.PageResponse;
import com.bosanci.recipesbackend.dto.PantryItemDto;
import com.bosanci.recipesbackend.dto.PantryItemRequest;
import com.bosanci.recipesbackend.dto.PreparableRecipeDto;
import com.bosanci.recipesbackend.exception.BadRequestException;
import com.bosanci.recipesbackend.exception.ForbiddenException;
import com.bosanci.recipesbackend.exception.ResourceNotFoundException;
import com.bosanci.recipesbackend.model.Ingredient;
import com.bosanci.recipesbackend.model.NotificationType;
import com.bosanci.recipesbackend.model.PantryItem;
import com.bosanci.recipesbackend.repository.IngredientRepository;
import com.bosanci.recipesbackend.repository.PantryItemRepository;
import com.bosanci.recipesbackend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Objects;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PantryService {

    public static final int EXPIRY_WARNING_DAYS = 7;
    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("dd.MM.yyyy.");

    private final PantryItemRepository pantryRepository;
    private final IngredientRepository ingredientRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final RecipeService recipeService;

    public List<PantryItemDto> getForUser(Long userId) {
        return pantryRepository.findByUserIdOrderByIdDesc(userId).stream().map(this::toDto).toList();
    }

    public PageResponse<PreparableRecipeDto> getPreparableRecipes(Long userId, int maxMissing, int page, int size) {
        return recipeService.findPreparable(pantryRepository.findIngredientIdsByUserId(userId), maxMissing, page, size);
    }

    @Transactional
    public PantryItemDto create(PantryItemRequest request, Long userId) {
        PantryItem item = PantryItem.builder()
                .user(userRepository.findById(userId)
                        .orElseThrow(() -> new ResourceNotFoundException("Korisnik", userId)))
                .build();
        apply(item, request);
        PantryItem saved = pantryRepository.save(item);
        notifyIfExpiringSoon(saved);
        return toDto(saved);
    }

    @Transactional
    public PantryItemDto update(Long itemId, PantryItemRequest request, Long userId) {
        PantryItem item = findOwn(itemId, userId);
        LocalDate previousExpiry = item.getExpiryDate();
        apply(item, request);
        if (!Objects.equals(previousExpiry, item.getExpiryDate())) {
            item.setExpiryNotified(false);
        }
        PantryItem saved = pantryRepository.save(item);
        notifyIfExpiringSoon(saved);
        return toDto(saved);
    }

    @Transactional
    public void delete(Long itemId, Long userId) {
        pantryRepository.delete(findOwn(itemId, userId));
    }

    @Transactional
    public int notifyExpiringItems() {
        LocalDate today = LocalDate.now();
        List<PantryItem> items = pantryRepository.findByExpiryNotifiedFalseAndExpiryDateBetween(
                today, today.plusDays(EXPIRY_WARNING_DAYS));
        items.forEach(this::sendExpiryNotification);
        return items.size();
    }

    private void apply(PantryItem item, PantryItemRequest request) {
        Ingredient ingredient = ingredientRepository.findById(request.ingredientId())
                .orElseThrow(() -> new BadRequestException("Izabrana namirnica ne postoji."));
        String unit = blankToNull(request.unit());
        if (request.quantity() != null && unit == null) {
            throw new BadRequestException("Izaberite mernu jedinicu za unetu količinu.");
        }
        item.setIngredient(ingredient);
        item.setBrand(blankToNull(request.brand()));
        item.setQuantity(request.quantity());
        item.setUnit(request.quantity() == null ? null : unit);
        item.setExpiryDate(request.expiryDate());
    }

    private void notifyIfExpiringSoon(PantryItem item) {
        LocalDate expiry = item.getExpiryDate();
        LocalDate today = LocalDate.now();
        if (!item.isExpiryNotified() && expiry != null
                && !expiry.isBefore(today) && !expiry.isAfter(today.plusDays(EXPIRY_WARNING_DAYS))) {
            sendExpiryNotification(item);
        }
    }

    private void sendExpiryNotification(PantryItem item) {
        String name = item.getIngredient().getName();
        notificationService.notify(
                item.getUser(),
                NotificationType.INGREDIENT_EXPIRING,
                "Namirnica uskoro ističe",
                "Rok trajanja namirnice \"" + name + "\" ističe " + item.getExpiryDate().format(DATE_FORMAT),
                "/pantry");
        item.setExpiryNotified(true);
    }

    private PantryItem findOwn(Long itemId, Long userId) {
        PantryItem item = pantryRepository.findById(itemId)
                .orElseThrow(() -> new ResourceNotFoundException("Namirnica", itemId));
        if (!item.getUser().getId().equals(userId)) {
            throw new ForbiddenException("Možete menjati samo svoje namirnice.");
        }
        return item;
    }

    private PantryItemDto toDto(PantryItem item) {
        LocalDate today = LocalDate.now();
        LocalDate expiry = item.getExpiryDate();
        boolean expired = expiry != null && expiry.isBefore(today);
        boolean expiringSoon = expiry != null && !expired && !expiry.isAfter(today.plusDays(EXPIRY_WARNING_DAYS));
        Ingredient ingredient = item.getIngredient();
        return new PantryItemDto(
                item.getId(),
                ingredient.getId(),
                ingredient.getName(),
                ingredient.getCategory() != null ? ingredient.getCategory().getName() : null,
                item.getBrand(),
                item.getQuantity(),
                item.getUnit(),
                expiry,
                expiringSoon,
                expired
        );
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
