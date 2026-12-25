import { Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { FormControl } from '@angular/forms';
import { MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { PageEvent } from '@angular/material/paginator';
import { toSignal } from '@angular/core/rxjs-interop';
import { AuthService } from '../../../core/auth';
import { Ingredient, PantryItem, PreparableRecipe } from '../../../core/models';
import { toErrorMessage } from '../../../core/services/api-error.util';
import { IngredientService } from '../../../core/services/ingredient.service';
import { PantryService } from '../../../core/services/pantry.service';
import {
  MAX_MISSING_INGREDIENTS,
  PreparableRecipeService,
} from '../../../core/services/preparable-recipe.service';

type IngredientSource = 'manual' | 'pantry';

const PAGE_SIZE = 12;

@Component({
  selector: 'app-ingredient-search',
  standalone: false,
  styleUrl: './ingredient-search.scss',
  templateUrl: './ingredient-search.html',
})
export class IngredientSearch {
  private readonly auth = inject(AuthService);
  private readonly ingredientService = inject(IngredientService);
  private readonly pantryService = inject(PantryService);
  private readonly preparableService = inject(PreparableRecipeService);

  readonly missingOptions = [0, 1, 2, 3, 4, 5];
  readonly pageSizeOptions = [6, 12, 24];

  readonly loggedIn = computed(() => this.auth.user() !== null);
  readonly source = signal<IngredientSource>('manual');
  readonly maxMissing = signal(MAX_MISSING_INGREDIENTS);

  readonly ingredients = signal<Ingredient[]>([]);
  readonly selected = signal<Ingredient[]>([]);
  readonly pantry = signal<PantryItem[]>([]);
  readonly pantryLoaded = signal(false);

  readonly results = signal<PreparableRecipe[]>([]);
  readonly total = signal(0);
  readonly page = signal(0);
  readonly size = signal(PAGE_SIZE);
  readonly loading = signal(false);
  readonly searched = signal(false);
  readonly error = signal<string | null>(null);

  readonly query = new FormControl<Ingredient | string>('', { nonNullable: true });
  private readonly queryValue = toSignal(this.query.valueChanges, { initialValue: '' });

  readonly options = computed(() => {
    const value = this.queryValue();
    const text = (typeof value === 'string' ? value : value.name).trim().toLowerCase();
    const chosen = new Set(this.selected().map((item) => item.id));
    return this.ingredients()
      .filter((item) => !chosen.has(item.id))
      .filter((item) => !text || item.name.toLowerCase().includes(text));
  });

  readonly pantryNames = computed(() =>
    [...new Set(this.pantry().map((item) => item.ingredientName))].sort((a, b) =>
      a.localeCompare(b, 'sr'),
    ),
  );

  readonly readyCount = computed(
    () => this.results().filter((item) => item.missingIngredients.length === 0).length,
  );

  constructor() {
    afterNextRender(() => {
      this.ingredientService.getAll().subscribe({
        next: (items) => this.ingredients.set(items),
        error: (err: unknown) => this.error.set(toErrorMessage(err)),
      });
    });
  }

  display = (value: Ingredient | string | null): string =>
    !value ? '' : typeof value === 'string' ? value : value.name;

  changeSource(source: IngredientSource): void {
    this.source.set(source);
    this.page.set(0);
    if (source === 'pantry') {
      this.loadPantry();
    } else {
      this.search();
    }
  }

  add(event: MatAutocompleteSelectedEvent): void {
    const ingredient = event.option.value as Ingredient;
    this.selected.update((items) => [...items, ingredient]);
    this.query.setValue('');
    this.page.set(0);
    this.search();
  }

  remove(ingredient: Ingredient): void {
    this.selected.update((items) => items.filter((item) => item.id !== ingredient.id));
    this.page.set(0);
    this.search();
  }

  clear(): void {
    this.selected.set([]);
    this.results.set([]);
    this.total.set(0);
    this.searched.set(false);
  }

  changeMaxMissing(value: number): void {
    this.maxMissing.set(value);
    this.page.set(0);
    this.search();
  }

  onPage(event: PageEvent): void {
    this.page.set(event.pageIndex);
    this.size.set(event.pageSize);
    this.search();
  }

  search(): void {
    this.error.set(null);
    if (this.source() === 'manual' && !this.selected().length) {
      this.results.set([]);
      this.total.set(0);
      this.searched.set(false);
      return;
    }
    const request =
      this.source() === 'pantry'
        ? this.preparableService.getPreparable(this.page(), this.size(), this.maxMissing())
        : this.preparableService.findByIngredients(
            this.selected().map((item) => item.id),
            this.maxMissing(),
            this.page(),
            this.size(),
          );
    this.loading.set(true);
    request.subscribe({
      next: (result) => {
        this.results.set(result.content);
        this.total.set(result.totalElements);
        this.page.set(result.page);
        this.loading.set(false);
        this.searched.set(true);
      },
      error: (err: unknown) => {
        this.error.set(toErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  private loadPantry(): void {
    this.pantryService.getMine().subscribe({
      next: (items) => {
        this.pantry.set(items);
        this.pantryLoaded.set(true);
        if (items.length) {
          this.search();
        } else {
          this.results.set([]);
          this.total.set(0);
          this.searched.set(false);
        }
      },
      error: (err: unknown) => this.error.set(toErrorMessage(err)),
    });
  }
}
