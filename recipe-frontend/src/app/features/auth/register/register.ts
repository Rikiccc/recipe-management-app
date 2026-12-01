import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, Validators } from '@angular/forms';
import {
  AuthService,
  controlError,
  emailAvailable,
  fieldsMatch,
  passwordRules,
  usernameAvailable,
  usernameRules,
} from '../../../core/auth';
import { applyFieldErrors, toErrorMessage } from '../../../core/services/api-error.util';

@Component({
  selector: 'app-register',
  standalone: false,
  styleUrl: '../auth-forms.scss',
  templateUrl: './register.html',
})
export class Register {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);

  readonly errorOf = controlError;

  readonly form = this.fb.group(
    {
      username: [
        '',
        {
          validators: [Validators.required, Validators.minLength(3), Validators.maxLength(30), usernameRules],
          asyncValidators: [usernameAvailable(this.auth)],
        },
      ],
      email: [
        '',
        {
          validators: [Validators.required, Validators.email, Validators.maxLength(254)],
          asyncValidators: [emailAvailable(this.auth)],
        },
      ],
      password: ['', [Validators.required, passwordRules]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: fieldsMatch('password', 'confirmPassword') },
  );

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly done = signal<string | null>(null);
  readonly hidePassword = signal(true);

  sentTo = '';

  submit(): void {
    if (this.form.invalid || this.form.pending || this.loading()) {
      this.form.markAllAsTouched();
      return;
    }
    const { username, email, password } = this.form.getRawValue();
    this.loading.set(true);
    this.error.set(null);

    this.auth.register({ username, email, password }).subscribe({
      next: (response) => {
        this.sentTo = email;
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