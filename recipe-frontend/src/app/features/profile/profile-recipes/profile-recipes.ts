import { Component, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { PageEvent } from '@angular/material/paginator';
import { EMPTY, catchError, filter, switchMap, tap } from 'rxjs';
import { RecipeSummary } from '../../../core/models';
import { toErrorMessage } from '../../../core/services/api-error.util';
import { RecipeService } from '../../../core/services/recipe.service';
import { UserService } from '../../../core/services/user.service';
import {
  ConfirmDialog,
  ConfirmDialogData,
} from '../../../shared/components/confirm-dialog/confirm-dialog';

/** List of recipes published on one user's profile (own or somebody else's). */
@Component({
  selector: 'app-profile-recipes',
  standalone: false,
  styleUrl: './profile-recipes.scss',
  templateUrl: './profile-recipes.html',
})
export class ProfileRecipes {
  private readonly users = inject(UserService);
  private readonly recipeService = inject(RecipeService);
  private readonly dialog = inject(MatDialog);

  readonly userId = input.required<number>();
  /** True on the profile of the logged-in user: shows add, edit and delete actions. */
  readonly isOwn = input(false);
  /** Emitted after one of the user's recipes was deleted, so the profile can update its counter. */
  readonly recipeDeleted = output<void>();

  readonly pageSizeOptions = [6, 12, 24];
  readonly page = signal(0);
  readonly size = signal(12);

  readonly recipes = signal<RecipeSummary[]>([]);
  readonly total = signal(0);
  readonly loading = signal(true);
  readonly loaded = signal(false);
  readonly error = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);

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

  /** Asks for confirmation and deletes the recipe, so it cannot be removed by accident. */
  confirmDelete(recipe: RecipeSummary): void {
    this.actionError.set(null);
    this.dialog
      .open<ConfirmDialog, ConfirmDialogData, boolean>(ConfirmDialog, {
        data: {
          title: 'Brisanje recepta',
          message: `Da li ste sigurni da želite da obrišete recept "${recipe.name}"? Ova akcija se ne može poništiti.`,
          confirmText: 'Obriši',
        },
      })
      .afterClosed()
      .pipe(
        filter((confirmed) => confirmed === true),
        switchMap(() => this.recipeService.delete(recipe.id)),
      )
      .subscribe({
        next: () => {
          this.recipeDeleted.emit();
          // Last recipe on a later page: go one page back instead of showing an empty page.
          if (this.recipes().length === 1 && this.page() > 0) {
            this.page.update((page) => page - 1);
          } else {
            this.reload();
          }
        },
        error: (err: unknown) => this.actionError.set(toErrorMessage(err)),
      });
  }
}