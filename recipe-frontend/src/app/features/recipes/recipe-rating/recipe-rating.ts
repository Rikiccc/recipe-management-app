import { Component, afterNextRender, computed, inject, input, output, signal } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AuthService } from '../../../core/auth';
import { RatingSummary } from '../../../core/models';
import { toErrorMessage } from '../../../core/services/api-error.util';
import { RatingService } from '../../../core/services/rating.service';

@Component({
  selector: 'app-recipe-rating',
  standalone: false,
  styleUrl: './recipe-rating.scss',
  templateUrl: './recipe-rating.html',
})
export class RecipeRating {
  private readonly ratings = inject(RatingService);
  private readonly auth = inject(AuthService);
  private readonly snackBar = inject(MatSnackBar);

  readonly recipeId = input.required<number>();
  readonly authorId = input.required<number>();
  readonly changed = output<RatingSummary>();

  readonly values = [1, 2, 3, 4, 5];
  readonly myScore = signal<number | null>(null);
  readonly hover = signal(0);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  readonly loggedIn = computed(() => this.auth.user() !== null);
  readonly isAuthor = computed(() => this.auth.user()?.id === this.authorId());
  readonly shown = computed(() => this.hover() || this.myScore() || 0);

  constructor() {
    afterNextRender(() => {
      if (this.loggedIn() && !this.isAuthor()) {
        this.ratings.get(this.recipeId()).subscribe({
          next: (rating) => this.myScore.set(rating.myScore),
          error: () => this.myScore.set(null),
        });
      }
    });
  }

  rate(score: number): void {
    if (this.saving() || score === this.myScore()) {
      return;
    }
    const updating = this.myScore() !== null;
    this.saving.set(true);
    this.error.set(null);
    this.ratings.rate(this.recipeId(), score).subscribe({
      next: (rating) => {
        this.saving.set(false);
        this.myScore.set(rating.myScore);
        this.changed.emit(rating);
        this.snackBar.open(updating ? 'Ocena je izmenjena.' : 'Hvala na oceni!', 'U redu', {
          duration: 2500,
        });
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.error.set(toErrorMessage(err));
      },
    });
  }
}
