import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AuthService, controlError, fieldsMatch, passwordRules } from '../../../core/auth';
import { applyFieldErrors, toErrorMessage } from '../../../core/services/api-error.util';

@Component({
  selector: 'app-reset-password',
  standalone: false,
  styleUrl: '../auth-forms.scss',
  templateUrl: './reset-password.html',
})
export class ResetPassword {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);

  readonly errorOf = controlError;
  readonly token = this.route.snapshot.queryParamMap.get('token');

  readonly form = this.fb.group(
    {
      password: ['', [Validators.required, passwordRules]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: fieldsMatch('password', 'confirmPassword') },
  );

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly done = signal<string | null>(null);
  readonly hidePassword = signal(true);

  submit(): void {
    if (!this.token || this.form.invalid || this.loading()) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set(null);

    this.auth
      .resetPassword({ token: this.token, newPassword: this.form.getRawValue().password })
      .subscribe({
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