import { Component, inject } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

export interface LookupDialogData {
  mode: 'create' | 'edit';
  categoryLabel: string;
  initialName?: string;
}

@Component({
  selector: 'app-lookup-dialog',
  standalone: false,
  templateUrl: './lookup-dialog.html',
  styleUrl: './lookup-dialog.scss'
})
export class LookupDialog {
  private readonly fb = inject(FormBuilder);
  readonly dialogRef = inject(MatDialogRef<LookupDialog>);
  readonly data = inject<LookupDialogData>(MAT_DIALOG_DATA);

  readonly form = this.fb.group({
    name: [
      this.data.initialName ?? '',
      [Validators.required, Validators.minLength(2), Validators.maxLength(80)]
    ]
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const trimmed = (this.form.value.name ?? '').trim();
    if (trimmed.length < 2) {
      this.form.controls.name.setErrors({ minlength: true });
      return;
    }
    this.dialogRef.close(trimmed);
  }
}