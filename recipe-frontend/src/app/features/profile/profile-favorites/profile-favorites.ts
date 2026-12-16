import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { PageEvent } from '@angular/material/paginator';
import { EMPTY, catchError, switchMap, tap } from 'rxjs';
import { RecipeSummary } from '../../../core/models';
import { toErrorMessage } from '../../../core/services/api-error.util';
import { UserService } from '../../../core/services/user.service';

/** Private collection of favorite recipes (2.2). Shown only on the profile of the logged-in user. */
@Component({
  selector: 'app-profile-favorites',
  standalone: false,
  styleUrl: './profile-favorites.scss',
  templateUrl: './profile-favorites.html',
})
export class ProfileFavorites {
  private readonly users = inject(UserService);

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
          this.users.getFavorites(query.page, query.size).pipe(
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

  /** The heart on a card was clicked: a recipe that is no longer a favorite leaves the list. */
  onFavoriteChanged(isFavorite: boolean): void {
    if (isFavorite) {
      return;
    }
    // Last recipe on a later page: go one page back instead of showing an empty page.
    if (this.recipes().length === 1 && this.page() > 0) {
      this.page.update((page) => page - 1);
    } else {
      this.reload();
    }
  }
}