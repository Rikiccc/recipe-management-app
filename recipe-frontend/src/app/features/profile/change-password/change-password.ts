import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, Validators } from '@angular/forms';
import { AuthService, controlError, fieldsMatch, passwordRules } from '../../../core/auth';
import { applyFieldErrors, toErrorMessage } from '../../../core/services/api-error.util';

@Component({
  selector: 'app-change-password',
  standalone: false,
  styleUrl: './change-password.scss',
  templateUrl: './change-password.html',
})
export class ChangePassword {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);

  readonly errorOf = controlError;

  readonly form = this.fb.group(
    {
      currentPassword: ['', [Validators.required]],
      newPassword: ['', [Validators.required, passwordRules]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: fieldsMatch('newPassword', 'confirmPassword') },
  );

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly success = signal(false);
  readonly hidePassword = signal(true);

  submit(): void {
    if (this.form.invalid || this.loading()) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    this.success.set(false);

    const { currentPassword, newPassword } = this.form.getRawValue();
    this.auth.changePassword({ currentPassword, newPassword }).subscribe({
      next: () => {
        this.loading.set(false);
        this.success.set(true);
        this.form.reset();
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