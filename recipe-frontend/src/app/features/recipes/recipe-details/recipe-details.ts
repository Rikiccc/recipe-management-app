import { HttpErrorResponse } from '@angular/common/http';
import { Location } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, catchError, switchMap, tap } from 'rxjs';
import { RecipeDetail } from '../../../core/models';
import { toErrorMessage } from '../../../core/services/api-error.util';
import { RecipeService } from '../../../core/services/recipe.service';
import { formatDuration } from '../../../shared/utils/duration';

@Component({
  selector: 'app-recipe-details',
  standalone: false,
  styleUrl: './recipe-details.scss',
  templateUrl: './recipe-details.html',
})
export class RecipeDetails {
  private readonly route = inject(ActivatedRoute);
  private readonly recipes = inject(RecipeService);
  private readonly router = inject(Router);
  private readonly location = inject(Location);

  readonly recipe = signal<RecipeDetail | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  /** True when the recipe does not exist (or was deleted), so it cannot be opened. */
  readonly unavailable = signal(false);

  readonly preparationTime = computed(() => {
    const recipe = this.recipe();
    return recipe ? formatDuration(recipe.preparationTimeMinutes) : '';
  });

  readonly tags = computed(() => {
    const r = this.recipe();
    return r ? [r.mealType, r.dishType, r.dietType].filter((tag): tag is string => !!tag) : [];
  });

  readonly stars = computed(() => {
    const rating = this.recipe()?.averageRating ?? 0;
    return [1, 2, 3, 4, 5].map((i) => {
      if (rating >= i) {
        return 'star';
      }
      return rating >= i - 0.5 ? 'star_half' : 'star_border';
    });
  });

  constructor() {
    this.route.paramMap
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
          this.unavailable.set(false);
          this.recipe.set(null);
        }),
        switchMap((params) =>
          this.recipes.getById(Number(params.get('id'))).pipe(
            catchError((err: unknown) => {
              if (err instanceof HttpErrorResponse && err.status === 404) {
                this.unavailable.set(true);
              } else {
                this.error.set(toErrorMessage(err));
              }
              this.loading.set(false);
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((recipe) => {
        this.recipe.set(recipe);
        this.loading.set(false);
      });
  }

  /**
   * Returns to the page the recipe was opened from (profile list, home...).
   * When the recipe was opened directly by URL there is no such page, so go to the author's profile.
   */
  goBack(): void {
    const navigationId = (this.location.getState() as { navigationId?: number } | null)
      ?.navigationId;
    if (navigationId !== undefined && navigationId > 1) {
      this.location.back();
      return;
    }
    const authorId = this.recipe()?.authorId;
    void this.router.navigate(authorId ? ['/profile', authorId] : ['/home']);
  }
}