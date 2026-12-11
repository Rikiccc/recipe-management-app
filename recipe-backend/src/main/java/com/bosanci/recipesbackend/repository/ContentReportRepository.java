package com.bosanci.recipesbackend.repository;

import com.bosanci.recipesbackend.model.ContentReport;
import com.bosanci.recipesbackend.model.ReportStatus;
import com.bosanci.recipesbackend.model.ReportTargetType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface ContentReportRepository extends JpaRepository<ContentReport, Long> {

    Page<ContentReport> findByReporterIdOrderByCreatedAtDesc(Long reporterId, Pageable pageable);

    Page<ContentReport> findByReporterIdAndStatusOrderByCreatedAtDesc(Long reporterId, ReportStatus status,
                                                                     Pageable pageable);

    boolean existsByReporterIdAndTargetTypeAndTargetIdAndStatus(Long reporterId, ReportTargetType targetType,
                                                                Long targetId, ReportStatus status);

    Page<ContentReport> findByStatusIn(Collection<ReportStatus> statuses, Pageable pageable);

    List<ContentReport> findByTargetTypeAndTargetIdAndStatus(ReportTargetType targetType, Long targetId,
                                                             ReportStatus status);

    long countByStatus(ReportStatus status);

    long countByTargetTypeAndTargetIdAndStatus(ReportTargetType targetType, Long targetId, ReportStatus status);
}
