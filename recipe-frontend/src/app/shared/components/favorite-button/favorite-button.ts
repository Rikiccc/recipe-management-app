import { Component, computed, inject, input, output, signal } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AuthService } from '../../../core/auth';
import { toErrorMessage } from '../../../core/services/api-error.util';
import { FavoritesService } from '../../../core/services/favorites.service';

/** Heart button that marks a recipe as favorite or removes it from favorites (2.2). Only for logged-in users. */
@Component({
  selector: 'app-favorite-button',
  standalone: false,
  template: `
    @if (visible()) {
      <button
        mat-icon-button
        type="button"
        class="favorite"
        [class.active]="active()"
        [disabled]="busy()"
        [attr.aria-pressed]="active()"
        [attr.aria-label]="label()"
        [title]="label()"
        (click)="toggle()"
      >
        <mat-icon>{{ active() ? 'favorite' : 'favorite_border' }}</mat-icon>
      </button>
    }
  `,
  styles: `
    .favorite.active {
      color: #c62828;
    }
  `,
})
export class FavoriteButton {
  private readonly auth = inject(AuthService);
  private readonly favorites = inject(FavoritesService);
  private readonly snackBar = inject(MatSnackBar);

  readonly recipeId = input.required<number>();
  readonly recipeName = input('');
  /** Emitted with the new state after the backend confirmed the change. */
  readonly changed = output<boolean>();

  readonly busy = signal(false);
  readonly visible = computed(() => this.auth.user() !== null);
  readonly active = computed(() => this.favorites.isFavorite(this.recipeId()));
  readonly label = computed(() => {
    const name = this.recipeName();
    const suffix = name ? ` ${name}` : '';
    return this.active()
      ? `Ukloni iz omiljenih recepata:${suffix}`
      : `Dodaj u omiljene recepte:${suffix}`;
  });

  toggle(): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.favorites.toggle(this.recipeId()).subscribe({
      next: (isFavorite) => {
        this.busy.set(false);
        this.changed.emit(isFavorite);
        this.snackBar.open(
          isFavorite ? 'Recept je dodat u omiljene.' : 'Recept je uklonjen iz omiljenih.',
          'U redu',
          { duration: 3000 },
        );
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.snackBar.open(toErrorMessage(err), 'U redu', { duration: 5000 });
      },
    });
  }
}