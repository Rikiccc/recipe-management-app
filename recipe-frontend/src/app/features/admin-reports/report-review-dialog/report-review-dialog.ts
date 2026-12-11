import { Component, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AdminReportDetail, ReportStatus, ReportTargetType } from '../../../core/models';
import { AdminReportService } from '../../../core/services/admin-report.service';
import { toErrorMessage } from '../../../core/services/api-error.util';
import { REPORT_STATUS_LABELS, REPORT_TARGET_LABELS } from '../report-labels';

type Mode = 'view' | 'reject';

@Component({
  selector: 'app-report-review-dialog',
  standalone: false,
  templateUrl: './report-review-dialog.html',
  styleUrl: './report-review-dialog.scss',
})
export class ReportReviewDialog {
  private readonly reportService = inject(AdminReportService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly fb = inject(FormBuilder);
  readonly dialogRef = inject(MatDialogRef<ReportReviewDialog, boolean>);
  readonly reportId = inject<number>(MAT_DIALOG_DATA);

  readonly detail = signal<AdminReportDetail | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly saving = signal(false);
  readonly mode = signal<Mode>('view');

  readonly removeContent = this.fb.nonNullable.control(true);
  readonly rejectReason = this.fb.nonNullable.control('', [
    Validators.required,
    Validators.minLength(5),
    Validators.maxLength(500),
  ]);

  constructor() {
    this.load();
  }

  statusLabel(status: ReportStatus): string {
    return REPORT_STATUS_LABELS[status];
  }

  targetLabel(type: ReportTargetType): string {
    return REPORT_TARGET_LABELS[type];
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.reportService.getReport(this.reportId).subscribe({
      next: (detail) => {
        this.detail.set(detail);
        this.removeContent.setValue(detail.content.available);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(toErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  startReject(): void {
    this.mode.set('reject');
  }

  cancelReject(): void {
    this.mode.set('view');
    this.rejectReason.reset('');
  }

  accept(): void {
    const detail = this.detail();
    if (!detail || this.saving()) {
      return;
    }
    const remove = detail.content.available && this.removeContent.value;
    this.saving.set(true);
    this.reportService.accept(detail.report.id, remove).subscribe({
      next: () => this.finish(remove ? 'Prijava je prihvaćena i sadržaj je uklonjen.' : 'Prijava je prihvaćena.'),
      error: (err: unknown) => this.fail(err),
    });
  }

  reject(): void {
    const detail = this.detail();
    if (!detail || this.saving()) {
      return;
    }
    if (this.rejectReason.invalid) {
      this.rejectReason.markAsTouched();
      return;
    }
    this.saving.set(true);
    this.reportService.reject(detail.report.id, this.rejectReason.value.trim()).subscribe({
      next: () => this.finish('Prijava je odbijena. Korisnik je obavešten o razlogu.'),
      error: (err: unknown) => this.fail(err),
    });
  }

  private finish(message: string): void {
    this.saving.set(false);
    this.snackBar.open(message, 'Zatvori', { duration: 3500 });
    this.dialogRef.close(true);
  }

  private fail(err: unknown): void {
    this.saving.set(false);
    this.snackBar.open(toErrorMessage(err), 'Zatvori', { duration: 4000 });
  }
}
