import { Component, DestroyRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { PageEvent } from '@angular/material/paginator';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { Subscription, debounceTime } from 'rxjs';
import {
  LookupData,
  PREPARATION_METHODS,
  RecipeSearchCriteria,
  RecipeSort,
  RecipeSummary,
} from '../../core/models';
import { LookupService } from '../../core/services/lookup.service';
import { RecipeService } from '../../core/services/recipe.service';
import { toErrorMessage } from '../../core/services/api-error.util';

type TimeUnit = 'min' | 'h';

const PAGE_SIZE = 12;
const SORTS: RecipeSort[] = ['NEWEST', 'NAME', 'FASTEST'];

function timeRangeValidator(group: AbstractControl): ValidationErrors | null {
  const min = group.get('minTime')?.value;
  const max = group.get('maxTime')?.value;
  return min != null && max != null && min > max ? { timeRange: true } : null;
}

function idList(value: string | null): number[] {
  return (value ?? '')
    .split(',')
    .map((part) => Number(part))
    .filter((id) => Number.isInteger(id) && id > 0);
}

function textList(value: string | null): string[] {
  return (value ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function numberOrNull(value: string | null): number | null {
  if (value === null || value === '') {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

@Component({
  selector: 'app-search',
  standalone: false,
  styleUrl: './search.scss',
  templateUrl: './search.html',
})
export class Search {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly recipeService = inject(RecipeService);
  private readonly lookupService = inject(LookupService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly sortOptions: { value: RecipeSort; label: string }[] = [
    { value: 'NEWEST', label: 'Najnoviji' },
    { value: 'NAME', label: 'Naziv (A–Ž)' },
    { value: 'FASTEST', label: 'Najkraće vreme pripreme' },
  ];
  readonly preparationMethods = PREPARATION_METHODS;
  readonly pageSizeOptions = [6, 12, 24];

  readonly form = this.fb.group(
    {
      query: [''],
      mealTypeIds: [[] as number[]],
      dishTypeIds: [[] as number[]],
      dietTypeIds: [[] as number[]],
      preparationMethods: [[] as string[]],
      excludedAllergenIds: [[] as number[]],
      minTime: this.fb.control<number | null>(null, Validators.min(0)),
      maxTime: this.fb.control<number | null>(null, Validators.min(0)),
      timeUnit: this.fb.control<TimeUnit>('min'),
      sort: this.fb.control<RecipeSort>('NEWEST'),
    },
    { validators: timeRangeValidator },
  );

  readonly lookups = signal<LookupData | null>(null);
  readonly lookupError = signal<string | null>(null);

  readonly recipes = signal<RecipeSummary[]>([]);
  readonly total = signal(0);
  readonly page = signal(0);
  readonly size = signal(PAGE_SIZE);
  readonly loading = signal(false);
  readonly loaded = signal(false);
  readonly error = signal<string | null>(null);

  private readonly formValue = signal(this.form.getRawValue());

  readonly activeFilters = computed(() => {
    const value = this.formValue();
    const lists = [
      value.mealTypeIds,
      value.dishTypeIds,
      value.dietTypeIds,
      value.preparationMethods,
      value.excludedAllergenIds,
    ];
    const listCount = lists.filter((list) => (list?.length ?? 0) > 0).length;
    const timeCount = value.minTime != null || value.maxTime != null ? 1 : 0;
    return listCount + timeCount;
  });

  private request?: Subscription;

  constructor() {
    this.restoreFromUrl();
    this.formValue.set(this.form.getRawValue());
    this.form.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.formValue.set(this.form.getRawValue()));

    afterNextRender(() => {
      this.loadLookups();
      this.search();
      this.form.valueChanges
        .pipe(debounceTime(350), takeUntilDestroyed(this.destroyRef))
        .subscribe(() => {
          this.page.set(0);
          this.search();
        });
    });
  }

  submit(): void {
    this.page.set(0);
    this.search();
  }

  clearQuery(): void {
    this.form.controls.query.setValue('');
  }

  resetFilters(): void {
    this.form.patchValue({
      mealTypeIds: [],
      dishTypeIds: [],
      dietTypeIds: [],
      preparationMethods: [],
      excludedAllergenIds: [],
      minTime: null,
      maxTime: null,
      timeUnit: 'min',
    });
  }

  onPage(event: PageEvent): void {
    this.page.set(event.pageIndex);
    this.size.set(event.pageSize);
    this.search();
  }

  retry(): void {
    this.search();
  }

  loadLookups(): void {
    this.lookupError.set(null);
    this.lookupService.getAll().subscribe({
      next: (data) => this.lookups.set(data),
      error: (err: unknown) => this.lookupError.set(toErrorMessage(err)),
    });
  }

  search(): void {
    if (this.form.invalid) {
      return;
    }
    this.updateUrl();
    this.loading.set(true);
    this.error.set(null);

    this.request?.unsubscribe();
    this.request = this.recipeService
      .search(this.criteria(), this.page(), this.size())
      .subscribe({
        next: (result) => {
          this.recipes.set(result.content);
          this.total.set(result.totalElements);
          this.page.set(result.page);
          this.size.set(result.size);
          this.loading.set(false);
          this.loaded.set(true);
        },
        error: (err: unknown) => {
          this.error.set(toErrorMessage(err));
          this.loading.set(false);
          this.loaded.set(true);
        },
      });
  }

  private criteria(): RecipeSearchCriteria {
    const value = this.form.getRawValue();
    const factor = value.timeUnit === 'h' ? 60 : 1;
    const toMinutes = (time: number | null) => (time == null ? null : Math.round(time * factor));
    return {
      query: value.query,
      mealTypeIds: value.mealTypeIds,
      dishTypeIds: value.dishTypeIds,
      dietTypeIds: value.dietTypeIds,
      preparationMethods: value.preparationMethods,
      excludedAllergenIds: value.excludedAllergenIds,
      minTime: toMinutes(value.minTime),
      maxTime: toMinutes(value.maxTime),
      sort: value.sort,
    };
  }

  private restoreFromUrl(): void {
    const params = this.route.snapshot.queryParamMap;
    const sort = params.get('sort') as RecipeSort | null;
    const unit = params.get('unit');
    this.form.patchValue(
      {
        query: params.get('q') ?? '',
        mealTypeIds: idList(params.get('meal')),
        dishTypeIds: idList(params.get('dish')),
        dietTypeIds: idList(params.get('diet')),
        preparationMethods: textList(params.get('method')),
        excludedAllergenIds: idList(params.get('without')),
        minTime: numberOrNull(params.get('min')),
        maxTime: numberOrNull(params.get('max')),
        timeUnit: unit === 'h' ? 'h' : 'min',
        sort: sort && SORTS.includes(sort) ? sort : 'NEWEST',
      },
      { emitEvent: false },
    );
    const page = numberOrNull(params.get('page'));
    const size = numberOrNull(params.get('size'));
    if (page != null) {
      this.page.set(Math.floor(page));
    }
    if (size != null && this.pageSizeOptions.includes(size)) {
      this.size.set(size);
    }
  }

  private updateUrl(): void {
    const value = this.form.getRawValue();
    const join = (list: (string | number)[]) => (list.length ? list.join(',') : null);
    const queryParams: Params = {
      q: value.query.trim() || null,
      meal: join(value.mealTypeIds),
      dish: join(value.dishTypeIds),
      diet: join(value.dietTypeIds),
      method: join(value.preparationMethods),
      without: join(value.excludedAllergenIds),
      min: value.minTime,
      max: value.maxTime,
      unit: value.minTime != null || value.maxTime != null ? value.timeUnit : null,
      sort: value.sort === 'NEWEST' ? null : value.sort,
      page: this.page() > 0 ? this.page() : null,
      size: this.size() !== PAGE_SIZE ? this.size() : null,
    };
    this.router.navigate([], { relativeTo: this.route, queryParams, replaceUrl: true });
  }
}
