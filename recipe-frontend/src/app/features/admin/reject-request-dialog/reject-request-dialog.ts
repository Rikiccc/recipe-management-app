import { Component, inject } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

export interface RejectRequestDialogData {
  proposedCategoryName: string;
}

@Component({
  selector: 'app-reject-request-dialog',
  standalone: false,
  templateUrl: './reject-request-dialog.html',
  styleUrl: './reject-request-dialog.scss'
})
export class RejectRequestDialog {
  private readonly fb = inject(FormBuilder);
  readonly dialogRef = inject(MatDialogRef<RejectRequestDialog>);
  readonly data = inject<RejectRequestDialogData>(MAT_DIALOG_DATA);

  readonly form = this.fb.group({
    adminComment: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(500)]]
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const comment = (this.form.value.adminComment ?? '').trim();
    if (!comment) {
      this.form.controls.adminComment.setErrors({ required: true });
      return;
    }
    this.dialogRef.close(comment);
  }
}