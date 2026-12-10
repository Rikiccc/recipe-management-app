import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { EMPTY, catchError, switchMap, tap } from 'rxjs';
import { AuthService, controlError } from '../../core/auth';
import { applyFieldErrors, toErrorMessage } from '../../core/services/api-error.util';
import { UserService } from '../../core/services/user.service';
import { User, UserProfile } from '../../core/models';

const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

@Component({
  selector: 'app-profile',
  standalone: false,
  styleUrl: './profile.scss',
  templateUrl: './profile.html',
})
export class Profile {
  private readonly route = inject(ActivatedRoute);
  private readonly users = inject(UserService);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly errorOf = controlError;

  readonly form = this.fb.group({
    region: ['', [Validators.maxLength(100)]],
    biography: ['', [Validators.maxLength(1000)]],
  });

  readonly editing = signal(false);
  readonly saving = signal(false);
  readonly saveError = signal<string | null>(null);
  readonly uploading = signal(false);
  readonly imageError = signal<string | null>(null);

  readonly profile = signal<UserProfile | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly isOwn = computed(() => {
    const profile = this.profile();
    return !!profile && this.auth.user()?.id === profile.id;
  });

  readonly initial = computed(() => (this.profile()?.username ?? '?').charAt(0).toUpperCase());

  readonly recipeLabel = computed(() => {
    const count = this.profile()?.recipeCount ?? 0;
    const lastTwo = count % 100;
    const last = count % 10;
    if (last === 1 && lastTwo !== 11) {
      return 'recept';
    }
    if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) {
      return 'recepta';
    }
    return 'recepata';
  });

  constructor() {
    this.route.paramMap
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
          this.profile.set(null);
        }),
        switchMap((params) =>
          this.users.getProfile(Number(params.get('id'))).pipe(
            catchError((err: unknown) => {
              this.error.set(toErrorMessage(err));
              this.loading.set(false);
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((profile) => {
        this.profile.set(profile);
        this.loading.set(false);
      });
  }

  startEdit(): void {
    const profile = this.profile();
    if (!profile) {
      return;
    }
    this.form.reset({ region: profile.region ?? '', biography: profile.biography ?? '' });
    this.saveError.set(null);
    this.imageError.set(null);
    this.editing.set(true);
  }

  cancelEdit(): void {
    this.editing.set(false);
  }

  save(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.saveError.set(null);

    this.users.updateProfile(this.form.getRawValue()).subscribe({
      next: (user) => {
        this.applyUser(user);
        this.saving.set(false);
        this.editing.set(false);
      },
      error: (err: unknown) => {
        this.saving.set(false);
        if (!applyFieldErrors(this.form, err)) {
          this.saveError.set(toErrorMessage(err));
        }
      },
    });
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    if (!file.type.startsWith('image/')) {
      this.imageError.set('Izaberite sliku (JPG, PNG, WEBP ili GIF).');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      this.imageError.set('Slika je prevelika. Najveća dozvoljena veličina je 3 MB.');
      return;
    }
    this.imageError.set(null);
    this.uploading.set(true);

    this.users.uploadProfileImage(file).subscribe({
      next: (user) => {
        this.applyUser(user);
        this.uploading.set(false);
      },
      error: (err: unknown) => {
        this.uploading.set(false);
        this.imageError.set(toErrorMessage(err));
      },
    });
  }

  onRecipeDeleted(): void {
    this.profile.update((profile) =>
      profile ? { ...profile, recipeCount: Math.max(0, profile.recipeCount - 1) } : profile,
    );
  }

  private applyUser(user: User): void {
    this.auth.updateUser(user);
    this.profile.update((profile) =>
      profile
        ? {
            ...profile,
            profileImage: user.profileImage ?? null,
            region: user.region ?? null,
            biography: user.biography ?? null,
          }
        : profile,
    );
  }
}