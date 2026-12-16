import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Observable, map } from 'rxjs';
import { AuthService } from '../auth';
import { RecipeService } from './recipe.service';
import { UserService } from './user.service';

/**
 * Favorite recipes of the logged-in user (2.2).
 * Keeps the ids of favorites in a signal, so every heart button on the screen stays in sync.
 * The ids are loaded when a user logs in and cleared on logout.
 */
@Injectable({ providedIn: 'root' })
export class FavoritesService {
  private readonly auth = inject(AuthService);
  private readonly users = inject(UserService);
  private readonly recipes = inject(RecipeService);

  private readonly ids = signal<ReadonlySet<number>>(new Set());
  private readonly userId = computed(() => this.auth.user()?.id ?? null);

  constructor() {
    effect(() => {
      const userId = this.userId();
      untracked(() => (userId === null ? this.ids.set(new Set()) : this.load()));
    });
  }

  /** Reactive: templates and computed values re-evaluate when the recipe is (un)marked. */
  isFavorite(recipeId: number): boolean {
    return this.ids().has(recipeId);
  }

  /** Marks or unmarks the recipe. Emits the new state once the backend confirmed the change. */
  toggle(recipeId: number): Observable<boolean> {
    const wasFavorite = this.isFavorite(recipeId);
    const request = wasFavorite
      ? this.recipes.removeFavorite(recipeId)
      : this.recipes.addFavorite(recipeId);
    return request.pipe(
      map(() => {
        this.ids.update((current) => {
          const next = new Set(current);
          if (wasFavorite) {
            next.delete(recipeId);
          } else {
            next.add(recipeId);
          }
          return next;
        });
        return !wasFavorite;
      }),
    );
  }

  private load(): void {
    this.users.getFavoriteIds().subscribe({
      next: (ids) => this.ids.set(new Set(ids)),
      // Without the list the hearts are simply shown as empty; toggling still works.
      error: () => this.ids.set(new Set()),
    });
  }
}