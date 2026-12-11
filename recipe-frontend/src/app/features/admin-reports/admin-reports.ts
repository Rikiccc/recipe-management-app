import { Component, afterNextRender, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { PageEvent } from '@angular/material/paginator';
import { AdminReport, ReportScope, ReportStatus, ReportTargetType } from '../../core/models';
import { AdminReportService } from '../../core/services/admin-report.service';
import { toErrorMessage } from '../../core/services/api-error.util';
import { REPORT_STATUS_LABELS, REPORT_TARGET_LABELS } from './report-labels';
import { ReportReviewDialog } from './report-review-dialog/report-review-dialog';

@Component({
  selector: 'app-admin-reports',
  standalone: false,
  styleUrl: './admin-reports.scss',
  templateUrl: './admin-reports.html',
})
export class AdminReports {
  protected readonly reportService = inject(AdminReportService);
  private readonly dialog = inject(MatDialog);

  readonly scopes: { value: ReportScope; label: string }[] = [
    { value: 'ACTIVE', label: 'Aktivne' },
    { value: 'PROCESSED', label: 'Obrađene' },
    { value: 'WITHDRAWN', label: 'Povučene' },
    { value: 'ALL', label: 'Sve' },
  ];
  readonly columns = ['createdAt', 'content', 'reporter', 'reason', 'status', 'actions'];
  readonly pageSizeOptions = [5, 10, 20];

  readonly rows = signal<AdminReport[]>([]);
  readonly total = signal(0);
  readonly page = signal(0);
  readonly size = signal(10);
  readonly scope = signal<ReportScope>('ACTIVE');
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  constructor() {
    afterNextRender(() => {
      this.load();
      this.reportService.refreshActiveCount();
    });
  }

  statusLabel(status: ReportStatus): string {
    return REPORT_STATUS_LABELS[status];
  }

  targetLabel(type: ReportTargetType): string {
    return REPORT_TARGET_LABELS[type];
  }

  onScopeChange(scope: ReportScope): void {
    this.scope.set(scope);
    this.page.set(0);
    this.load();
  }

  onPage(event: PageEvent): void {
    this.page.set(event.pageIndex);
    this.size.set(event.pageSize);
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.reportService.getReports(this.scope(), this.page(), this.size()).subscribe({
      next: (result) => {
        this.rows.set(result.content);
        this.total.set(result.totalElements);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(toErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  open(report: AdminReport): void {
    this.dialog
      .open<ReportReviewDialog, number, boolean>(ReportReviewDialog, {
        width: '640px',
        maxWidth: '95vw',
        data: report.id,
      })
      .afterClosed()
      .subscribe((changed) => {
        if (changed) {
          this.load();
        }
      });
  }
}
