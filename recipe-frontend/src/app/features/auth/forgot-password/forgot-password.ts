import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, Validators } from '@angular/forms';
import { AuthService, controlError } from '../../../core/auth';
import { applyFieldErrors, toErrorMessage } from '../../../core/services/api-error.util';

@Component({
  selector: 'app-forgot-password',
  standalone: false,
  styleUrl: '../auth-forms.scss',
  templateUrl: './forgot-password.html',
})
export class ForgotPassword {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);

  readonly errorOf = controlError;

  readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
  });

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly done = signal<string | null>(null);

  submit(): void {
    if (this.form.invalid || this.loading()) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set(null);

    this.auth.forgotPassword(this.form.getRawValue().email).subscribe({
      next: (response) => {
        this.done.set(response.message);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        if (!applyFieldErrors(this.form, err)) {
          this.error.set(toErrorMessage(err));
        }
      },
    });
  }
}