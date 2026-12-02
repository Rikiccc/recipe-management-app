import { Component, inject } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { CategoryRequestService } from '../../../features/admin/services/category-request.service';

@Component({
  selector: 'app-propose-category-dialog',
  standalone: false,
  templateUrl: './propose-category-dialog.html',
  styleUrl: './propose-category-dialog.scss'
})
export class ProposeCategoryDialog {
  private readonly fb = inject(FormBuilder);
  private readonly requestService = inject(CategoryRequestService);
  private readonly snackBar = inject(MatSnackBar);
  readonly dialogRef = inject(MatDialogRef<ProposeCategoryDialog>);

  submitting = false;

  readonly form = this.fb.group({
    itemName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
    proposedCategoryName: [
      '',
      [Validators.required, Validators.minLength(2), Validators.maxLength(100)]
    ],
    explanation: ['', [Validators.maxLength(500)]]
  });

  submit(): void {
    if (this.form.invalid || this.submitting) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting = true;
    this.requestService
      .create({
        itemName: (this.form.value.itemName ?? '').trim(),
        proposedCategoryName: (this.form.value.proposedCategoryName ?? '').trim(),
        explanation: (this.form.value.explanation ?? '').trim() || undefined
      })
      .subscribe({
        next: (created) => {
          this.submitting = false;
          this.snackBar.open('Predlog kategorije je uspešno poslat administratorima.', 'Zatvori', {
            duration: 3500
          });
          this.dialogRef.close(created);
        },
        error: (err: { error?: { message?: string } }) => {
          this.submitting = false;
          this.snackBar.open(
            err?.error?.message || 'Slanje predloga kategorije nije uspelo.',
            'Zatvori',
            { duration: 3500 }
          );
        }
      });
  }
}