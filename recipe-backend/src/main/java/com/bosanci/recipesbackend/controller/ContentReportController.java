package com.bosanci.recipesbackend.controller;

import com.bosanci.recipesbackend.dto.CreateReportRequest;
import com.bosanci.recipesbackend.dto.PageResponse;
import com.bosanci.recipesbackend.dto.ReportDto;
import com.bosanci.recipesbackend.model.ReportStatus;
import com.bosanci.recipesbackend.security.AuthenticatedUser;
import com.bosanci.recipesbackend.service.ContentReportService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/reports")
@RequiredArgsConstructor
@PreAuthorize("isAuthenticated()")
public class ContentReportController {

    private final ContentReportService reportService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ReportDto create(@AuthenticationPrincipal AuthenticatedUser user,
                            @Valid @RequestBody CreateReportRequest request) {
        return reportService.create(user.id(), request);
    }

    @GetMapping("/my")
    public PageResponse<ReportDto> getMyReports(@AuthenticationPrincipal AuthenticatedUser user,
                                                @RequestParam(required = false) ReportStatus status,
                                                @RequestParam(defaultValue = "0") int page,
                                                @RequestParam(defaultValue = "10") int size) {
        return reportService.getMyReports(user.id(), status, page, size);
    }

    @GetMapping("/{id}")
    public ReportDto getMyReport(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return reportService.getMyReport(user.id(), id);
    }

    @PatchMapping("/{id}/withdraw")
    public ReportDto withdraw(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return reportService.withdraw(user.id(), id);
    }
}
