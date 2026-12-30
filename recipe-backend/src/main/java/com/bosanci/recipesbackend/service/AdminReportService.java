package com.bosanci.recipesbackend.service;

import com.bosanci.recipesbackend.config.AppProperties;
import com.bosanci.recipesbackend.dto.AdminReportDetailDto;
import com.bosanci.recipesbackend.dto.AdminReportDto;
import com.bosanci.recipesbackend.dto.PageResponse;
import com.bosanci.recipesbackend.dto.ReportedContentDto;
import com.bosanci.recipesbackend.exception.BadRequestException;
import com.bosanci.recipesbackend.exception.ResourceNotFoundException;
import com.bosanci.recipesbackend.model.Comment;
import com.bosanci.recipesbackend.model.CommentPhoto;
import com.bosanci.recipesbackend.model.ContentReport;
import com.bosanci.recipesbackend.model.NotificationType;
import com.bosanci.recipesbackend.model.Recipe;
import com.bosanci.recipesbackend.model.ReportScope;
import com.bosanci.recipesbackend.model.ReportStatus;
import com.bosanci.recipesbackend.model.ReportTargetType;
import com.bosanci.recipesbackend.model.User;
import com.bosanci.recipesbackend.repository.CommentPhotoRepository;
import com.bosanci.recipesbackend.repository.CommentRepository;
import com.bosanci.recipesbackend.repository.ContentReportRepository;
import com.bosanci.recipesbackend.repository.RecipeRepository;
import com.bosanci.recipesbackend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class AdminReportService {

    private static final int MAX_PAGE_SIZE = 50;
    private static final String MY_REPORTS_LINK = "/reports?report=";

    private final ContentReportRepository reportRepository;
    private final RecipeRepository recipeRepository;
    private final UserRepository userRepository;
    private final RecipeService recipeService;
    private final CommentRepository commentRepository;
    private final CommentPhotoRepository photoRepository;
    private final CommentService commentService;
    private final NotificationService notificationService;
    private final AppProperties properties;

    @Transactional(readOnly = true)
    public PageResponse<AdminReportDto> getReports(ReportScope scope, int page, int size) {
        ReportScope effectiveScope = scope == null ? ReportScope.ACTIVE : scope;
        Sort sort = effectiveScope == ReportScope.ACTIVE
                ? Sort.by(Sort.Order.asc("createdAt"), Sort.Order.asc("id"))
                : Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"));
        PageRequest pageRequest = pageRequest(page, size, sort);
        return PageResponse.of(reportRepository.findByStatusIn(effectiveScope.statuses(), pageRequest),
                list -> list.stream().map(this::toDto).toList());
    }

    @Transactional(readOnly = true)
    public long countActive() {
        return reportRepository.countByStatus(ReportStatus.NEW);
    }

    @Transactional(readOnly = true)
    public AdminReportDetailDto getReport(Long id) {
        ContentReport report = findReport(id);
        long openReports = reportRepository.countByTargetTypeAndTargetIdAndStatus(
                report.getTargetType(), report.getTargetId(), ReportStatus.NEW);
        return new AdminReportDetailDto(toDto(report), loadContent(report), openReports);
    }

    public AdminReportDto accept(Long id, boolean removeContent, Long adminId) {
        ContentReport report = findOpenReport(id);
        User admin = findUser(adminId);
        LocalDateTime now = LocalDateTime.now();

        if (!removeContent) {
            resolveAccepted(report, admin, now, false);
            notifyAccepted(report, false);
            notifyAuthorOfAcceptedReport(report);
            return toDto(report);
        }

        removeContent(report);

        List<ContentReport> openReports = reportRepository.findByTargetTypeAndTargetIdAndStatus(
                report.getTargetType(), report.getTargetId(), ReportStatus.NEW);
        for (ContentReport openReport : openReports) {
            resolveAccepted(openReport, admin, now, true);
            notifyAccepted(openReport, true);
        }
        return toDto(report);
    }

    public AdminReportDto reject(Long id, String reason, Long adminId) {
        ContentReport report = findOpenReport(id);
        User admin = findUser(adminId);
        String trimmedReason = reason.trim();

        report.setStatus(ReportStatus.REJECTED);
        report.setRejectionReason(trimmedReason);
        report.setResolvedBy(admin);
        report.setResolvedAt(LocalDateTime.now());

        notificationService.notify(
                report.getReporter(),
                NotificationType.REPORT_REJECTED,
                "Prijava je odbijena",
                "Vaša prijava za „" + report.getTargetTitle() + "“ je odbijena. Razlog: " + trimmedReason,
                MY_REPORTS_LINK + report.getId());
        return toDto(report);
    }

    private void removeContent(ContentReport report) {
        if (report.getTargetType() == ReportTargetType.COMMENT) {
            commentRepository.findById(report.getTargetId()).ifPresent(comment -> {
                notificationService.notify(
                        comment.getAuthor(),
                        NotificationType.CONTENT_REMOVED,
                        "Komentar je uklonjen",
                        "Vaš komentar na receptu „" + comment.getRecipe().getName() + "“ je uklonjen nakon prijave"
                                + " korisnika jer krši pravila korišćenja aplikacije.",
                        "/recipes/" + comment.getRecipe().getId());
                commentService.deleteByAdmin(comment.getId());
            });
            return;
        }
        if (report.getTargetType() == ReportTargetType.PHOTO) {
            photoRepository.findWithCommentById(report.getTargetId()).ifPresent(photo -> {
                notificationService.notify(
                        photo.getComment().getAuthor(),
                        NotificationType.CONTENT_REMOVED,
                        "Fotografija je uklonjena",
                        "Vaša fotografija uz komentar na receptu „" + photo.getComment().getRecipe().getName()
                                + "“ je uklonjena nakon prijave korisnika jer krši pravila korišćenja aplikacije.",
                        "/recipes/" + photo.getComment().getRecipe().getId());
                commentService.deletePhotoByAdmin(photo.getId());
            });
            return;
        }
        recipeRepository.findById(report.getTargetId()).ifPresent(recipe -> {
            notificationService.notify(
                    recipe.getAuthor(),
                    NotificationType.CONTENT_REMOVED,
                    "Recept je uklonjen",
                    "Vaš recept „" + recipe.getName() + "“ je uklonjen nakon prijave korisnika jer krši pravila"
                            + " korišćenja aplikacije.",
                    null);
            recipeService.deleteByAdmin(recipe.getId());
        });
    }

    private void resolveAccepted(ContentReport report, User admin, LocalDateTime now, boolean contentRemoved) {
        report.setStatus(ReportStatus.ACCEPTED);
        report.setResolvedBy(admin);
        report.setResolvedAt(now);
        report.setContentRemoved(contentRemoved);
    }

    private void notifyAccepted(ContentReport report, boolean contentRemoved) {
        String message = contentRemoved
                ? "Vaša prijava za „" + report.getTargetTitle() + "“ je prihvaćena i sadržaj je uklonjen."
                : "Vaša prijava za „" + report.getTargetTitle() + "“ je prihvaćena.";
        notificationService.notify(report.getReporter(), NotificationType.REPORT_ACCEPTED,
                "Prijava je prihvaćena", message, MY_REPORTS_LINK + report.getId());
    }

    /** Sadržaj ostaje, ali njegov autor saznaje da je prijava na njega prihvaćena. */
    private void notifyAuthorOfAcceptedReport(ContentReport report) {
        if (report.getTargetType() == ReportTargetType.COMMENT) {
            commentRepository.findById(report.getTargetId())
                    .ifPresent(comment -> notifyCommentAuthor(comment, "vaš komentar"));
            return;
        }
        if (report.getTargetType() == ReportTargetType.PHOTO) {
            photoRepository.findWithCommentById(report.getTargetId())
                    .ifPresent(photo -> notifyCommentAuthor(photo.getComment(), "vašu fotografiju uz komentar"));
            return;
        }
        recipeRepository.findById(report.getTargetId()).ifPresent(recipe -> notificationService.notify(
                recipe.getAuthor(),
                NotificationType.RECIPE_REPORT_ACCEPTED,
                "Prijava na vaš recept je prihvaćena",
                "Prijava na vaš recept „" + recipe.getName() + "“ je prihvaćena. Proverite da li recept"
                        + " poštuje pravila korišćenja.",
                "/recipes/" + recipe.getId()));
    }

    private void notifyCommentAuthor(Comment comment, String content) {
        notificationService.notify(
                comment.getAuthor(),
                NotificationType.COMMENT_REPORT_ACCEPTED,
                "Prijava na vaš sadržaj je prihvaćena",
                "Prijava na " + content + " na receptu „" + comment.getRecipe().getName() + "“ je prihvaćena.",
                "/recipes/" + comment.getRecipe().getId() + "#comment-" + comment.getId());
    }

    private ReportedContentDto loadContent(ContentReport report) {
        if (report.getTargetType() == ReportTargetType.COMMENT) {
            return commentRepository.findById(report.getTargetId())
                    .map(this::toContent)
                    .orElseGet(() -> ReportedContentDto.unavailable(report.getTargetTitle()));
        }
        if (report.getTargetType() == ReportTargetType.PHOTO) {
            return photoRepository.findWithCommentById(report.getTargetId())
                    .map(this::toContent)
                    .orElseGet(() -> ReportedContentDto.unavailable(report.getTargetTitle()));
        }
        return recipeRepository.findById(report.getTargetId())
                .map(this::toContent)
                .orElseGet(() -> ReportedContentDto.unavailable(report.getTargetTitle()));
    }

    private ReportedContentDto toContent(Recipe recipe) {
        return new ReportedContentDto(
                true,
                recipe.getName(),
                recipe.getAuthor().getId(),
                recipe.getAuthor().getUsername(),
                publicUrl(recipe.getMainImageUrl()),
                recipe.getDescription(),
                "/recipes/" + recipe.getId());
    }

    private ReportedContentDto toContent(Comment comment) {
        return new ReportedContentDto(
                true,
                "Komentar na receptu „" + comment.getRecipe().getName() + "“",
                comment.getAuthor().getId(),
                comment.getAuthor().getUsername(),
                comment.getPhotos().isEmpty() ? null : publicUrl(comment.getPhotos().get(0).getUrl()),
                comment.getText(),
                "/recipes/" + comment.getRecipe().getId());
    }

    private ReportedContentDto toContent(CommentPhoto photo) {
        Comment comment = photo.getComment();
        return new ReportedContentDto(
                true,
                "Fotografija uz komentar na receptu „" + comment.getRecipe().getName() + "“",
                comment.getAuthor().getId(),
                comment.getAuthor().getUsername(),
                publicUrl(photo.getUrl()),
                comment.getText(),
                "/recipes/" + comment.getRecipe().getId());
    }

    private ContentReport findReport(Long id) {
        return reportRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Prijava nije pronađena."));
    }

    private ContentReport findOpenReport(Long id) {
        ContentReport report = findReport(id);
        if (report.getStatus() != ReportStatus.NEW) {
            throw new BadRequestException("Prijava je već obrađena ili povučena.");
        }
        return report;
    }

    private User findUser(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Korisnik nije pronađen."));
    }

    private PageRequest pageRequest(int page, int size, Sort sort) {
        if (page < 0) {
            throw new BadRequestException("Broj stranice ne može biti negativan.");
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new BadRequestException("Veličina stranice mora biti između 1 i " + MAX_PAGE_SIZE + ".");
        }
        return PageRequest.of(page, size, sort);
    }

    private String publicUrl(String path) {
        if (path == null || path.isBlank()) {
            return null;
        }
        if (path.startsWith("http://") || path.startsWith("https://")) {
            return path;
        }
        String base = properties.publicBaseUrl();
        return (base.endsWith("/") ? base.substring(0, base.length() - 1) : base) + path;
    }

    private AdminReportDto toDto(ContentReport report) {
        return new AdminReportDto(
                report.getId(),
                report.getTargetType(),
                report.getTargetId(),
                report.getTargetTitle(),
                report.getReason(),
                report.getStatus(),
                report.getRejectionReason(),
                report.isContentRemoved(),
                report.getReporter().getId(),
                report.getReporter().getUsername(),
                report.getResolvedBy() != null ? report.getResolvedBy().getUsername() : null,
                report.getCreatedAt(),
                report.getResolvedAt()
        );
    }
}