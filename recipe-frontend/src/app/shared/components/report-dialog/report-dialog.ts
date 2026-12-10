import { Component, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ContentReport, ReportTargetType } from '../../../core/models';
import { ReportService } from '../../../core/services/report.service';
import { toErrorMessage } from '../../../core/services/api-error.util';

export interface ReportDialogData {
  targetType: ReportTargetType;
  targetId: number;
  targetTitle: string;
}

const OTHER = 'Drugo';

@Component({
  selector: 'app-report-dialog',
  standalone: false,
  templateUrl: './report-dialog.html',
  styleUrl: './report-dialog.scss',
})
export class ReportDialog {
  private readonly fb = inject(FormBuilder);
  private readonly reportService = inject(ReportService);
  private readonly snackBar = inject(MatSnackBar);
  readonly dialogRef = inject(MatDialogRef<ReportDialog, ContentReport>);
  readonly data = inject<ReportDialogData>(MAT_DIALOG_DATA);

  readonly reasons = [
    'Neprikladan ili uvredljiv sadržaj',
    'Spam ili reklama',
    'Netačne ili opasne informacije',
    'Kršenje autorskih prava',
    OTHER,
  ];

  readonly submitting = signal(false);
  readonly error = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    category: ['', Validators.required],
    details: ['', Validators.maxLength(900)],
  });

  get detailsRequired(): boolean {
    return this.form.controls.category.value === OTHER;
  }

  submit(): void {
    const { category, details } = this.form.getRawValue();
    const trimmed = details.trim();

    if (this.form.invalid || (this.detailsRequired && trimmed.length < 10)) {
      this.form.markAllAsTouched();
      if (this.detailsRequired && trimmed.length < 10) {
        this.form.controls.details.setErrors({ minlength: true });
      }
      return;
    }

    const reason = category === OTHER ? trimmed : trimmed ? `${category}: ${trimmed}` : category;

    this.submitting.set(true);
    this.error.set(null);
    this.reportService
      .create({ targetType: this.data.targetType, targetId: this.data.targetId, reason })
      .subscribe({
        next: (report) => {
          this.submitting.set(false);
          this.snackBar.open('Prijava je poslata. Status možete pratiti u „Moje prijave“.', 'Zatvori', {
            duration: 4000,
          });
          this.dialogRef.close(report);
        },
        error: (err: unknown) => {
          this.submitting.set(false);
          this.error.set(toErrorMessage(err));
        },
      });
  }
}
