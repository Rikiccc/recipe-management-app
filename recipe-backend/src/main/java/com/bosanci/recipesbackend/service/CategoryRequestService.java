package com.bosanci.recipesbackend.service;

import com.bosanci.recipesbackend.dto.CategoryRequestDto;
import com.bosanci.recipesbackend.dto.CreateCategoryRequestDto;
import com.bosanci.recipesbackend.dto.ResolveCategoryRequestDto;
import com.bosanci.recipesbackend.exception.BadRequestException;
import com.bosanci.recipesbackend.exception.ResourceNotFoundException;
import com.bosanci.recipesbackend.model.CategoryRequestStatus;
import com.bosanci.recipesbackend.model.IngredientCategory;
import com.bosanci.recipesbackend.model.IngredientCategoryRequest;
import com.bosanci.recipesbackend.model.NotificationType;
import com.bosanci.recipesbackend.model.Role;
import com.bosanci.recipesbackend.model.User;
import com.bosanci.recipesbackend.repository.IngredientCategoryRepository;
import com.bosanci.recipesbackend.repository.IngredientCategoryRequestRepository;
import com.bosanci.recipesbackend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class CategoryRequestService {

    private static final int MAX_MESSAGE_LENGTH = 1000;
    // Privremeno — tačnu putanju provjeravamo čim pogledamo Angular rute
    private static final String ADMIN_CATEGORY_REQUESTS_LINK = "/admin";
    private static final String MY_CATEGORY_REQUESTS_LINK = null;

    private final IngredientCategoryRequestRepository requestRepository;
    private final IngredientCategoryRepository categoryRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;

    public CategoryRequestDto createRequest(Long userId, CreateCategoryRequestDto dto) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Korisnik nije pronađen."));

        String proposedName = dto.getProposedCategoryName().trim();
        if (categoryRepository.existsByNameIgnoreCase(proposedName)) {
            throw new BadRequestException("Kategorija sastojka sa ovim nazivom već postoji.");
        }

        IngredientCategoryRequest req = new IngredientCategoryRequest();
        req.setItemName(dto.getItemName().trim());
        req.setProposedCategoryName(proposedName);
        req.setExplanation(dto.getExplanation() != null ? dto.getExplanation().trim() : null);
        req.setRequestedBy(user);
        req.setStatus(CategoryRequestStatus.PENDING);

        IngredientCategoryRequest saved = requestRepository.save(req);
        notifyAdminsOnNewRequest(saved);
        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public List<CategoryRequestDto> getMyRequests(Long userId) {
        return requestRepository.findByRequestedByIdOrderByCreatedAtDesc(userId)
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<CategoryRequestDto> getAllRequests() {
        return requestRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(this::toDto)
                .toList();
    }

    public CategoryRequestDto resolveRequest(Long requestId, ResolveCategoryRequestDto dto) {
        IngredientCategoryRequest req = requestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Zahtev za kategoriju nije pronađen."));

        if (req.getStatus() != CategoryRequestStatus.PENDING) {
            throw new BadRequestException("Ovaj zahtev je već obrađen.");
        }

        String action = dto.getAction().trim().toUpperCase();
        switch (action) {
            case "APPROVE" -> {
                if (categoryRepository.existsByNameIgnoreCase(req.getProposedCategoryName())) {
                    throw new BadRequestException("Kategorija već postoji. Umesto toga koristite opciju REASSIGN.");
                }
                IngredientCategory created = new IngredientCategory();
                created.setName(req.getProposedCategoryName());
                IngredientCategory savedCategory = categoryRepository.save(created);

                req.setStatus(CategoryRequestStatus.APPROVED);
                req.setAssignedCategory(savedCategory);
                req.setAdminComment(dto.getAdminComment());
            }
            case "REJECT" -> {
                if (dto.getAdminComment() == null || dto.getAdminComment().trim().isEmpty()) {
                    throw new BadRequestException("Unesite razlog za odbijanje zahteva za kategoriju.");
                }
                req.setStatus(CategoryRequestStatus.REJECTED);
                req.setAdminComment(dto.getAdminComment().trim());
            }
            case "REASSIGN" -> {
                if (dto.getExistingCategoryId() == null) {
                    throw new BadRequestException("Izaberite postojeću kategoriju na koju želite da preusmerite zahtev.");
                }
                IngredientCategory existing = categoryRepository.findById(dto.getExistingCategoryId())
                        .orElseThrow(() -> new ResourceNotFoundException("Izabrana kategorija nije pronađena."));
                req.setStatus(CategoryRequestStatus.REASSIGNED);
                req.setAssignedCategory(existing);
                req.setAdminComment(dto.getAdminComment());
            }
            default -> throw new BadRequestException("Neispravna akcija. Podržane akcije su: APPROVE, REJECT, REASSIGN.");
        }

        req.setResolvedAt(LocalDateTime.now());
        IngredientCategoryRequest saved = requestRepository.save(req);
        notifyRequesterOnResolve(saved);
        return toDto(saved);
    }

    private void notifyAdminsOnNewRequest(IngredientCategoryRequest req) {
        List<User> admins = userRepository.findByRole(Role.ADMIN);
        String title = "Novi predlog kategorije";
        String message = truncate("Korisnik " + req.getRequestedBy().getUsername()
                + " je predložio kategoriju „" + req.getProposedCategoryName()
                + "“ za namirnicu „" + req.getItemName() + "“.");

        for (User admin : admins) {
            notificationService.notify(
                    admin,
                    NotificationType.CATEGORY_REQUEST_CREATED,
                    title,
                    message,
                    ADMIN_CATEGORY_REQUESTS_LINK);
        }
    }

    private void notifyRequesterOnResolve(IngredientCategoryRequest req) {
        NotificationType type;
        String title;
        String message;

        switch (req.getStatus()) {
            case APPROVED -> {
                type = NotificationType.CATEGORY_REQUEST_APPROVED;
                title = "Predlog kategorije je prihvaćen";
                message = "Vaš predlog kategorije „" + req.getProposedCategoryName()
                        + "“ za namirnicu „" + req.getItemName() + "“ je prihvaćen.";
            }
            case REJECTED -> {
                type = NotificationType.CATEGORY_REQUEST_REJECTED;
                title = "Predlog kategorije je odbijen";
                message = "Vaš predlog kategorije „" + req.getProposedCategoryName()
                        + "“ za namirnicu „" + req.getItemName() + "“ je odbijen.";
            }
            case REASSIGNED -> {
                type = NotificationType.CATEGORY_REQUEST_REASSIGNED;
                title = "Predlog kategorije je preusmeren";
                String assignedName = req.getAssignedCategory() != null ? req.getAssignedCategory().getName() : "";
                message = "Vaš predlog „" + req.getProposedCategoryName()
                        + "“ za namirnicu „" + req.getItemName()
                        + "“ je preusmeren na postojeću kategoriju „" + assignedName + "“.";
            }
            default -> {
                return;
            }
        }

        String comment = req.getAdminComment() != null ? req.getAdminComment().trim() : "";
        if (!comment.isEmpty()) {
            message = message + " Komentar administratora: " + comment;
        }

        notificationService.notify(
                req.getRequestedBy(),
                type,
                title,
                truncate(message),
                MY_CATEGORY_REQUESTS_LINK);
    }

    private String truncate(String text) {
        if (text.length() <= MAX_MESSAGE_LENGTH) {
            return text;
        }
        return text.substring(0, MAX_MESSAGE_LENGTH - 3) + "...";
    }

    private CategoryRequestDto toDto(IngredientCategoryRequest req) {
        return new CategoryRequestDto(
                req.getId(),
                req.getItemName(),
                req.getProposedCategoryName(),
                req.getExplanation(),
                req.getStatus(),
                req.getAdminComment(),
                req.getAssignedCategory() != null ? req.getAssignedCategory().getName() : null,
                req.getRequestedBy().getUsername(),
                req.getCreatedAt(),
                req.getResolvedAt()
        );
    }
}