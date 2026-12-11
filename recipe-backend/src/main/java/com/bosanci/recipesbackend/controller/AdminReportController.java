package com.bosanci.recipesbackend.controller;

import com.bosanci.recipesbackend.dto.AcceptReportRequest;
import com.bosanci.recipesbackend.dto.AdminReportDetailDto;
import com.bosanci.recipesbackend.dto.AdminReportDto;
import com.bosanci.recipesbackend.dto.CountResponse;
import com.bosanci.recipesbackend.dto.PageResponse;
import com.bosanci.recipesbackend.dto.RejectReportRequest;
import com.bosanci.recipesbackend.model.ReportScope;
import com.bosanci.recipesbackend.security.AuthenticatedUser;
import com.bosanci.recipesbackend.service.AdminReportService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/reports")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminReportController {

    private final AdminReportService adminReportService;

    @GetMapping
    public PageResponse<AdminReportDto> getReports(@RequestParam(defaultValue = "ACTIVE") ReportScope scope,
                                                   @RequestParam(defaultValue = "0") int page,
                                                   @RequestParam(defaultValue = "10") int size) {
        return adminReportService.getReports(scope, page, size);
    }

    @GetMapping("/active-count")
    public CountResponse countActive() {
        return new CountResponse(adminReportService.countActive());
    }

    @GetMapping("/{id}")
    public AdminReportDetailDto getReport(@PathVariable Long id) {
        return adminReportService.getReport(id);
    }

    @PutMapping("/{id}/accept")
    public AdminReportDto accept(@AuthenticationPrincipal AuthenticatedUser admin,
                                 @PathVariable Long id,
                                 @RequestBody(required = false) AcceptReportRequest request) {
        boolean removeContent = request != null && request.isRemoveContent();
        return adminReportService.accept(id, removeContent, admin.id());
    }

    @PutMapping("/{id}/reject")
    public AdminReportDto reject(@AuthenticationPrincipal AuthenticatedUser admin,
                                 @PathVariable Long id,
                                 @Valid @RequestBody RejectReportRequest request) {
        return adminReportService.reject(id, request.getReason(), admin.id());
    }
}
