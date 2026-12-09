import { Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { PageEvent } from '@angular/material/paginator';
import { EMPTY, catchError, switchMap, tap } from 'rxjs';
import { RecipeSummary } from '../../../core/models';
import { toErrorMessage } from '../../../core/services/api-error.util';
import { UserService } from '../../../core/services/user.service';

/** List of recipes published on one user's profile (own or somebody else's). */
@Component({
  selector: 'app-profile-recipes',
  standalone: false,
  styleUrl: './profile-recipes.scss',
  templateUrl: './profile-recipes.html',
})
export class ProfileRecipes {
  private readonly users = inject(UserService);

  readonly userId = input.required<number>();

  readonly pageSizeOptions = [6, 12, 24];
  readonly page = signal(0);
  readonly size = signal(12);

  readonly recipes = signal<RecipeSummary[]>([]);
  readonly total = signal(0);
  readonly loading = signal(true);
  readonly loaded = signal(false);
  readonly error = signal<string | null>(null);

  /** Bumped to load the current page again. */
  private readonly reloadTick = signal(0);

  private readonly query = computed(() => ({
    userId: this.userId(),
    page: this.page(),
    size: this.size(),
    tick: this.reloadTick(),
  }));

  constructor() {
    toObservable(this.query)
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap((query) =>
          this.users.getRecipes(query.userId, query.page, query.size).pipe(
            catchError((err: unknown) => {
              this.error.set(toErrorMessage(err));
              this.loading.set(false);
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.recipes.set(result.content);
        this.total.set(result.totalElements);
        this.loading.set(false);
        this.loaded.set(true);
      });
  }

  onPage(event: PageEvent): void {
    this.page.set(event.pageIndex);
    this.size.set(event.pageSize);
  }

  reload(): void {
    this.reloadTick.update((tick) => tick + 1);
  }
}