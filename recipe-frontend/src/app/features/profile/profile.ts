import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { EMPTY, catchError, switchMap, tap } from 'rxjs';
import { AuthService } from '../../core/auth';
import { toErrorMessage } from '../../core/services/api-error.util';
import { UserService } from '../../core/services/user.service';
import { UserProfile } from '../../core/models';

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
}