package com.bosanci.recipesbackend.service;

import com.bosanci.recipesbackend.dto.CreateReportRequest;
import com.bosanci.recipesbackend.dto.PageResponse;
import com.bosanci.recipesbackend.dto.ReportDto;
import com.bosanci.recipesbackend.exception.BadRequestException;
import com.bosanci.recipesbackend.exception.ForbiddenException;
import com.bosanci.recipesbackend.exception.ResourceNotFoundException;
import com.bosanci.recipesbackend.model.Comment;
import com.bosanci.recipesbackend.model.CommentPhoto;
import com.bosanci.recipesbackend.model.ContentReport;
import com.bosanci.recipesbackend.model.NotificationType;
import com.bosanci.recipesbackend.model.Recipe;
import com.bosanci.recipesbackend.model.ReportStatus;
import com.bosanci.recipesbackend.model.ReportTargetType;
import com.bosanci.recipesbackend.model.User;
import com.bosanci.recipesbackend.repository.CommentPhotoRepository;
import com.bosanci.recipesbackend.repository.CommentRepository;
import com.bosanci.recipesbackend.repository.ContentReportRepository;
import com.bosanci.recipesbackend.repository.RecipeRepository;
import com.bosanci.recipesbackend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
@Transactional
public class ContentReportService {

    private static final int MAX_PAGE_SIZE = 50;

    private final ContentReportRepository reportRepository;
    private final RecipeRepository recipeRepository;
    private final CommentRepository commentRepository;
    private final CommentPhotoRepository photoRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;

    public ReportDto create(Long userId, CreateReportRequest request) {
        User reporter = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Korisnik nije pronađen."));

        String targetTitle = resolveTargetTitle(request.getTargetType(), request.getTargetId(), userId);

        boolean alreadyReported = reportRepository.existsByReporterIdAndTargetTypeAndTargetIdAndStatus(
                userId, request.getTargetType(), request.getTargetId(), ReportStatus.NEW);
        if (alreadyReported) {
            throw new BadRequestException("Već ste prijavili ovaj sadržaj. Prijava čeka odluku administratora.");
        }

        ContentReport report = new ContentReport();
        report.setTargetType(request.getTargetType());
        report.setTargetId(request.getTargetId());
        report.setTargetTitle(targetTitle.length() <= 200 ? targetTitle : targetTitle.substring(0, 197) + "...");
        report.setReason(request.getReason().trim());
        report.setReporter(reporter);
        report.setStatus(ReportStatus.NEW);

        ContentReport saved = reportRepository.save(report);
        notificationService.notifyAdmins(
                NotificationType.REPORT_SUBMITTED,
                "Nova prijava sadržaja",
                "Korisnik " + reporter.getUsername() + " je prijavio „" + targetTitle + "“.",
                "/admin/reports?report=" + saved.getId(),
                userId);
        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<ReportDto> getMyReports(Long userId, ReportStatus status, int page, int size) {
        PageRequest pageRequest = pageRequest(page, size);
        Page<ContentReport> reports = status == null
                ? reportRepository.findByReporterIdOrderByCreatedAtDesc(userId, pageRequest)
                : reportRepository.findByReporterIdAndStatusOrderByCreatedAtDesc(userId, status, pageRequest);
        return PageResponse.of(reports, list -> list.stream().map(this::toDto).toList());
    }

    @Transactional(readOnly = true)
    public ReportDto getMyReport(Long userId, Long reportId) {
        ContentReport report = reportRepository.findById(reportId)
                .filter(found -> found.getReporter().getId().equals(userId))
                .orElseThrow(() -> new ResourceNotFoundException("Prijava nije pronađena."));
        return toDto(report);
    }

    public ReportDto withdraw(Long userId, Long reportId) {
        ContentReport report = reportRepository.findById(reportId)
                .orElseThrow(() -> new ResourceNotFoundException("Prijava nije pronađena."));
        if (!report.getReporter().getId().equals(userId)) {
            throw new ForbiddenException("Možete povući samo svoje prijave.");
        }
        if (report.getStatus() != ReportStatus.NEW) {
            throw new BadRequestException("Prijava je već obrađena i ne može se povući.");
        }
        report.setStatus(ReportStatus.WITHDRAWN);
        report.setResolvedAt(LocalDateTime.now());
        return toDto(report);
    }

    private String resolveTargetTitle(ReportTargetType type, Long targetId, Long userId) {
        if (type == ReportTargetType.COMMENT) {
            Comment comment = commentRepository.findById(targetId)
                    .orElseThrow(() -> new ResourceNotFoundException("Komentar", targetId));
            if (comment.getAuthor().getId().equals(userId)) {
                throw new BadRequestException("Ne možete prijaviti svoj komentar.");
            }
            return "Komentar korisnika " + comment.getAuthor().getUsername() + ": " + excerpt(comment.getText());
        }
        if (type == ReportTargetType.PHOTO) {
            CommentPhoto photo = photoRepository.findWithCommentById(targetId)
                    .orElseThrow(() -> new ResourceNotFoundException("Fotografija", targetId));
            if (photo.getComment().getAuthor().getId().equals(userId)) {
                throw new BadRequestException("Ne možete prijaviti svoju fotografiju.");
            }
            return "Fotografija uz komentar korisnika " + photo.getComment().getAuthor().getUsername()
                    + " (recept „" + photo.getComment().getRecipe().getName() + "“)";
        }
        Recipe recipe = recipeRepository.findById(targetId)
                .orElseThrow(() -> new ResourceNotFoundException("Recept", targetId));
        if (recipe.getAuthor().getId().equals(userId)) {
            throw new BadRequestException("Ne možete prijaviti svoj recept.");
        }
        return recipe.getName();
    }

    private String excerpt(String text) {
        String clean = text.replaceAll("\\s+", " ").trim();
        return clean.length() <= 60 ? clean : clean.substring(0, 57) + "...";
    }

    private PageRequest pageRequest(int page, int size) {
        if (page < 0) {
            throw new BadRequestException("Broj stranice ne može biti negativan.");
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new BadRequestException("Veličina stranice mora biti između 1 i " + MAX_PAGE_SIZE + ".");
        }
        return PageRequest.of(page, size);
    }

    private ReportDto toDto(ContentReport report) {
        return new ReportDto(
                report.getId(),
                report.getTargetType(),
                report.getTargetId(),
                report.getTargetTitle(),
                report.getReason(),
                report.getStatus(),
                report.getRejectionReason(),
                report.getReporter().getUsername(),
                report.getCreatedAt(),
                report.getResolvedAt()
        );
    }
}
