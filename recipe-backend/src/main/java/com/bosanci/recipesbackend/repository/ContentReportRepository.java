package com.bosanci.recipesbackend.repository;

import com.bosanci.recipesbackend.model.ContentReport;
import com.bosanci.recipesbackend.model.ReportStatus;
import com.bosanci.recipesbackend.model.ReportTargetType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ContentReportRepository extends JpaRepository<ContentReport, Long> {

    Page<ContentReport> findByReporterIdOrderByCreatedAtDesc(Long reporterId, Pageable pageable);

    Page<ContentReport> findByReporterIdAndStatusOrderByCreatedAtDesc(Long reporterId, ReportStatus status,
                                                                     Pageable pageable);

    boolean existsByReporterIdAndTargetTypeAndTargetIdAndStatus(Long reporterId, ReportTargetType targetType,
                                                                Long targetId, ReportStatus status);
}
