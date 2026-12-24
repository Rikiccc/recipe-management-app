import { HttpErrorResponse } from '@angular/common/http';
import { Location } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, catchError, switchMap, tap } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { AuthService } from '../../../core/auth';
import { RatingSummary, RecipeDetail } from '../../../core/models';
import { toErrorMessage } from '../../../core/services/api-error.util';
import { RecipeService } from '../../../core/services/recipe.service';
import { formatDuration } from '../../../shared/utils/duration';
import {
  ReportDialog,
  ReportDialogData,
} from '../../../shared/components/report-dialog/report-dialog';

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
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);

  readonly recipe = signal<RecipeDetail | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  /** True when the recipe does not exist (or was deleted), so it cannot be opened. */
  readonly unavailable = signal(false);

  readonly canReport = computed(() => {
    const user = this.auth.user();
    const recipe = this.recipe();
    return !!user && !!recipe && user.id !== recipe.authorId;
  });

  readonly isAuthor = computed(() => {
    const user = this.auth.user();
    const recipe = this.recipe();
    return !!user && !!recipe && user.id === recipe.authorId;
  });

  readonly origin = computed(() => {
    const r = this.recipe();
    if (!r) {
      return null;
    }
    const parts = [r.originCity, r.originRegion, r.originCountry].filter(
      (part): part is string => !!part,
    );
    return parts.length ? parts.join(', ') : null;
  });

  readonly preparationTime = computed(() => {
    const recipe = this.recipe();
    return recipe ? formatDuration(recipe.preparationTimeMinutes) : '';
  });

  readonly tags = computed(() => {
    const r = this.recipe();
    return r ? [r.mealType, r.dishType, r.dietType].filter((tag): tag is string => !!tag) : [];
  });

  onRated(rating: RatingSummary): void {
    this.recipe.update((recipe) =>
      recipe
        ? { ...recipe, averageRating: rating.averageRating, ratingCount: rating.ratingCount }
        : recipe,
    );
  }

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

  openReport(): void {
    const recipe = this.recipe();
    if (!recipe) {
      return;
    }
    this.dialog.open<ReportDialog, ReportDialogData>(ReportDialog, {
      width: '480px',
      data: { targetType: 'RECIPE', targetId: recipe.id, targetTitle: recipe.name },
    });
  }
}