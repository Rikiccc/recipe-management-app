import { Component, DestroyRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, catchError, concatMap, filter, forkJoin, from, map, of, switchMap, toArray } from 'rxjs';
import { AuthService } from '../../../core/auth';
import {
  ApiError,
  Ingredient,
  LookupData,
  MAX_STEP_PHOTOS,
  PREPARATION_METHODS,
  PreparationMethod,
  RecipeDetail,
  RecipeRequest,
  isDurationRequired,
} from '../../../core/models';
import { toErrorMessage } from '../../../core/services/api-error.util';
import { IngredientService } from '../../../core/services/ingredient.service';
import { LookupService } from '../../../core/services/lookup.service';
import { RecipeService } from '../../../core/services/recipe.service';
import {
  ConfirmDialog,
  ConfirmDialogData,
} from '../../../shared/components/confirm-dialog/confirm-dialog';

type IngredientRow = FormGroup<{
  ingredient: FormControl<Ingredient | string | null>;
  quantity: FormControl<number | null>;
  unit: FormControl<string | null>;
}>;

/** Photograph of a step: already uploaded (url) or chosen but not uploaded yet (file). */
interface StepPhoto {
  url: string | null;
  file: File | null;
  preview: string;
}

type StepRow = FormGroup<{
  title: FormControl<string>;
  description: FormControl<string>;
  preparationMethod: FormControl<PreparationMethod | ''>;
  durationMinutes: FormControl<number | null>;
  photos: FormControl<StepPhoto[]>;
  photoError: FormControl<string | null>;
}>;

const UNITS = ['g', 'kg', 'ml', 'l', 'kom', 'kašika', 'kašičica', 'šolja', 'prstohvat'];
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

function isIngredient(value: unknown): value is Ingredient {
  return !!value && typeof value === 'object' && 'id' in value;
}

function ingredientSelected(control: AbstractControl): ValidationErrors | null {
  return isIngredient(control.value) ? null : { ingredientRequired: true };
}

function unitWhenQuantity(group: AbstractControl): ValidationErrors | null {
  const quantity = group.get('quantity')?.value;
  const unit = group.get('unit')?.value;
  return quantity != null && !unit ? { unitRequired: true } : null;
}

function noDuplicateIngredients(array: AbstractControl): ValidationErrors | null {
  const seen = new Set<number>();
  for (const row of (array as FormArray).controls) {
    const value = row.get('ingredient')?.value;
    if (isIngredient(value)) {
      if (seen.has(value.id)) {
        return { duplicateIngredient: value.name };
      }
      seen.add(value.id);
    }
  }
  return null;
}

@Component({
  selector: 'app-recipe-form',
  standalone: false,
  styleUrl: './recipe-form.scss',
  templateUrl: './recipe-form.html',
})
export class RecipeForm {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly recipeService = inject(RecipeService);
  private readonly ingredientService = inject(IngredientService);
  private readonly lookupService = inject(LookupService);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);

  readonly methods = PREPARATION_METHODS;
  readonly units = UNITS;
  readonly maxStepPhotos = MAX_STEP_PHOTOS;

  readonly recipeId = signal<number | null>(null);
  readonly isEdit = computed(() => this.recipeId() !== null);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly forbidden = signal(false);
  readonly saving = signal(false);
  readonly saveError = signal<string | null>(null);

  readonly lookups = signal<LookupData | null>(null);
  readonly ingredients = signal<Ingredient[]>([]);

  readonly currentImageUrl = signal<string | null>(null);
  readonly imageFile = signal<File | null>(null);
  readonly imagePreview = signal<string | null>(null);
  readonly imageError = signal<string | null>(null);
  readonly dragOver = signal(false);
  readonly dragOverStep = signal<StepRow | null>(null);

  readonly basics = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(150)]],
    description: ['', Validators.maxLength(2000)],
    mealTypeId: this.fb.control<number | null>(null, Validators.required),
    dishTypeId: this.fb.control<number | null>(null, Validators.required),
    dietTypeId: this.fb.control<number | null>(null),
    servings: this.fb.control<number | null>(4, [
      Validators.required,
      Validators.min(1),
      Validators.max(100),
    ]),
    preparationTimeMinutes: this.fb.control<number | null>(null, [
      Validators.required,
      Validators.min(1),
      Validators.max(10080),
    ]),
  });

  readonly ingredientRows = new FormArray<IngredientRow>([], {
    validators: [Validators.minLength(1), noDuplicateIngredients],
  });

  readonly steps = new FormArray<StepRow>([], { validators: Validators.minLength(1) });

  readonly media = this.fb.nonNullable.group({
    story: ['', Validators.maxLength(4000)],
    videoUrl: ['', [Validators.maxLength(500), Validators.pattern(/^(https?:\/\/\S+)?$/)]],
    originCountry: ['', Validators.maxLength(100)],
    originRegion: ['', Validators.maxLength(100)],
    originCity: ['', Validators.maxLength(100)],
  });

  private readonly selectedIngredients = signal<Ingredient[]>([]);

  readonly allergenPreview = computed(() => {
    const names = new Set<string>();
    for (const ingredient of this.selectedIngredients()) {
      ingredient.allergens.forEach((allergen) => names.add(allergen));
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  });

  constructor() {
    const param = this.route.snapshot.paramMap.get('id');
    const id = Number(param);
    this.recipeId.set(param !== null && Number.isInteger(id) && id > 0 ? id : null);
    if (param !== null && this.recipeId() === null) {
      this.loadError.set('Recept nije pronađen. Možda je obrisan.');
      this.loading.set(false);
      return;
    }

    this.ingredientRows.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.refreshSelectedIngredients());

    this.destroyRef.onDestroy(() => {
      this.revokePreview();
      this.steps.controls.forEach((step) => this.revokeStepPreviews(step.controls.photos.value));
    });

    afterNextRender(() => this.load());
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    const id = this.recipeId();
    forkJoin({
      lookups: this.lookupService.getAll(),
      ingredients: this.ingredientService.getAll(),
      recipe: id ? this.recipeService.getById(id) : of(null),
    }).subscribe({
      next: ({ lookups, ingredients, recipe }) => {
        this.lookups.set(lookups);
        this.ingredients.set(ingredients);
        if (recipe) {
          if (recipe.authorId !== this.auth.user()?.id) {
            this.forbidden.set(true);
          } else {
            this.fill(recipe);
          }
        } else if (!this.ingredientRows.length) {
          this.addIngredient();
          this.addStep();
        }
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loadError.set(
          err instanceof HttpErrorResponse && err.status === 404
            ? 'Recept nije pronađen. Možda je obrisan.'
            : toErrorMessage(err),
        );
        this.loading.set(false);
      },
    });
  }

  ingredientOptions(row: IngredientRow): Ingredient[] {
    const value = row.controls.ingredient.value;
    const text = (isIngredient(value) ? value.name : (value ?? '')).trim().toLowerCase();
    const all = this.ingredients();
    return text ? all.filter((item) => item.name.toLowerCase().includes(text)) : all;
  }

  displayIngredient = (value: Ingredient | string | null): string =>
    isIngredient(value) ? value.name : (value ?? '');

  unitOptions(row: IngredientRow): string[] {
    const unit = row.controls.unit.value;
    return unit && !UNITS.includes(unit) ? [unit, ...UNITS] : UNITS;
  }

  onIngredientSelected(row: IngredientRow, event: MatAutocompleteSelectedEvent): void {
    const ingredient = event.option.value as Ingredient;
    if (!row.controls.unit.value && UNITS.includes(ingredient.defaultUnit)) {
      row.controls.unit.setValue(ingredient.defaultUnit);
    }
  }

  addIngredient(
    ingredient: Ingredient | null = null,
    quantity: number | null = null,
    unit: string | null = null,
  ): void {
    this.ingredientRows.push(
      new FormGroup(
        {
          ingredient: new FormControl<Ingredient | string | null>(ingredient, ingredientSelected),
          quantity: new FormControl<number | null>(quantity, Validators.min(0.01)),
          unit: new FormControl<string | null>(unit),
        },
        { validators: unitWhenQuantity },
      ),
    );
  }

  removeIngredient(index: number): void {
    this.ingredientRows.removeAt(index);
  }

  addStep(
    title = '',
    description = '',
    preparationMethod: PreparationMethod | '' = '',
    durationMinutes: number | null = null,
    photoUrls: string[] = [],
  ): void {
    const group: StepRow = this.fb.nonNullable.group({
      title: [title, Validators.maxLength(150)],
      description: [description, [Validators.required, Validators.maxLength(2000)]],
      preparationMethod: this.fb.nonNullable.control<PreparationMethod | ''>(
        preparationMethod,
        Validators.required,
      ),
      durationMinutes: this.fb.control<number | null>(durationMinutes),
      photos: this.fb.nonNullable.control<StepPhoto[]>(
        photoUrls.map((url) => ({ url, file: null, preview: url })),
      ),
      photoError: this.fb.control<string | null>(null),
    });
    // Conditional validator: the duration is required unless the type is "no heat treatment" or "other".
    const applyDurationRule = (method: string) => {
      const duration = group.controls.durationMinutes;
      const rules = [Validators.min(1), Validators.max(10080)];
      duration.setValidators(isDurationRequired(method) ? [Validators.required, ...rules] : rules);
      duration.updateValueAndValidity({ emitEvent: false });
    };
    applyDurationRule(preparationMethod);
    group.controls.preparationMethod.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(applyDurationRule);
    this.steps.push(group);
  }

  isDurationRequired(step: StepRow): boolean {
    return isDurationRequired(step.controls.preparationMethod.value);
  }

  removeStep(index: number): void {
    this.revokeStepPreviews(this.steps.at(index).controls.photos.value);
    this.steps.removeAt(index);
  }

  moveStep(index: number, offset: number): void {
    const target = index + offset;
    if (target < 0 || target >= this.steps.length) {
      return;
    }
    const step = this.steps.at(index);
    this.steps.removeAt(index);
    this.steps.insert(target, step);
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.selectImage(file);
    }
    input.value = '';
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(true);
  }

  onDragLeave(): void {
    this.dragOver.set(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      this.selectImage(file);
    }
  }

  onStepPhotosSelected(step: StepRow, event: Event): void {
    const input = event.target as HTMLInputElement;
    this.addStepPhotos(step, Array.from(input.files ?? []));
    input.value = '';
  }

  onStepDragOver(step: StepRow, event: DragEvent): void {
    event.preventDefault();
    this.dragOverStep.set(step);
  }

  onStepDragLeave(step: StepRow): void {
    if (this.dragOverStep() === step) {
      this.dragOverStep.set(null);
    }
  }

  onStepDrop(step: StepRow, event: DragEvent): void {
    event.preventDefault();
    this.dragOverStep.set(null);
    this.addStepPhotos(step, Array.from(event.dataTransfer?.files ?? []));
  }

  removeStepPhoto(step: StepRow, index: number): void {
    const photos = step.controls.photos.value;
    const removed = photos[index];
    if (removed?.file) {
      URL.revokeObjectURL(removed.preview);
    }
    step.controls.photos.setValue(photos.filter((_, i) => i !== index));
    step.controls.photoError.setValue(null);
  }

  clearImage(): void {
    this.revokePreview();
    this.imageFile.set(null);
    this.imagePreview.set(null);
    this.imageError.set(null);
  }

  save(): void {
    this.saveError.set(null);
    const forms = [this.basics, this.ingredientRows, this.steps, this.media];
    forms.forEach((form) => form.markAllAsTouched());
    if (forms.some((form) => form.invalid)) {
      this.saveError.set('Proverite označena polja u svim koracima forme.');
      return;
    }
    if (!this.isEdit()) {
      this.persist();
      return;
    }
    this.dialog
      .open<ConfirmDialog, ConfirmDialogData, boolean>(ConfirmDialog, {
        data: {
          title: 'Čuvanje izmena',
          message: 'Da li ste sigurni da želite da sačuvate izmene recepta?',
          confirmText: 'Sačuvaj',
        },
      })
      .afterClosed()
      .pipe(filter((confirmed) => confirmed === true))
      .subscribe(() => this.persist());
  }

  confirmDelete(): void {
    const id = this.recipeId();
    if (!id) {
      return;
    }
    this.dialog
      .open<ConfirmDialog, ConfirmDialogData, boolean>(ConfirmDialog, {
        data: {
          title: 'Brisanje recepta',
          message: `Da li ste sigurni da želite da obrišete recept "${this.basics.controls.name.value}"? Ova akcija se ne može poništiti.`,
          confirmText: 'Obriši',
        },
      })
      .afterClosed()
      .pipe(
        filter((confirmed) => confirmed === true),
        switchMap(() => this.recipeService.delete(id)),
      )
      .subscribe({
        next: () => {
          this.snackBar.open('Recept je obrisan.', 'U redu', { duration: 3000 });
          void this.router.navigate(['/profile', this.auth.user()?.id ?? '']);
        },
        error: (err: unknown) => this.saveError.set(toErrorMessage(err)),
      });
  }

  private persist(): void {
    this.saving.set(true);
    const id = this.recipeId();
    const request = this.buildRequest();
    const save$: Observable<RecipeDetail> = id
      ? this.recipeService.update(id, request)
      : this.recipeService.create(request);
    // Photographs can only be uploaded once the recipe (and so its steps) exists.
    const stepUploads = this.steps.controls.flatMap((step, index) =>
      step.controls.photos.value
        .filter((photo) => photo.file)
        .map((photo) => ({ stepNumber: index + 1, file: photo.file as File })),
    );
    let imageFailed: string | null = null;
    let photosFailed = 0;

    save$
      .pipe(
        switchMap((recipe) => {
          const file = this.imageFile();
          if (!file) {
            return of(recipe);
          }
          return this.recipeService.uploadImage(recipe.id, file).pipe(
            catchError((err: unknown) => {
              imageFailed = toErrorMessage(err);
              return of(recipe);
            }),
          );
        }),
        switchMap((recipe) =>
          from(stepUploads).pipe(
            concatMap((upload) =>
              this.recipeService.uploadStepPhoto(recipe.id, upload.stepNumber, upload.file).pipe(
                catchError(() => {
                  photosFailed++;
                  return of(null);
                }),
              ),
            ),
            toArray(),
            map(() => recipe),
          ),
        ),
      )
      .subscribe({
        next: (recipe) => {
          this.saving.set(false);
          const message = imageFailed
            ? `Recept je sačuvan, ali slika nije otpremljena: ${imageFailed}`
            : photosFailed
              ? `Recept je sačuvan, ali ${photosFailed} fotografija koraka nije otpremljeno.`
              : id
              ? 'Izmene su sačuvane.'
              : 'Recept je objavljen.';
          this.snackBar.open(message, 'U redu', { duration: imageFailed || photosFailed ? 6000 : 3000 });
          void this.router.navigate(['/recipes', recipe.id]);
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.saveError.set(toErrorMessage(err));
          this.applyServerErrors(err);
        },
      });
  }

  private buildRequest(): RecipeRequest {
    const basics = this.basics.getRawValue();
    const media = this.media.getRawValue();
    const text = (value: string) => (value.trim() ? value.trim() : null);
    return {
      name: basics.name.trim(),
      description: text(basics.description),
      mealTypeId: basics.mealTypeId as number,
      dishTypeId: basics.dishTypeId as number,
      dietTypeId: basics.dietTypeId,
      servings: basics.servings as number,
      preparationTimeMinutes: basics.preparationTimeMinutes as number,
      ingredients: this.ingredientRows.controls.map((row) => {
        const value = row.getRawValue();
        return {
          ingredientId: (value.ingredient as Ingredient).id,
          quantity: value.quantity,
          unit: value.quantity == null ? null : value.unit,
        };
      }),
      steps: this.steps.controls.map((step) => {
        const value = step.getRawValue();
        return {
          title: text(value.title),
          description: value.description.trim(),
          preparationMethod: value.preparationMethod as PreparationMethod,
          durationMinutes: value.durationMinutes,
          photoUrls: value.photos
            .map((photo) => photo.url)
            .filter((url): url is string => url !== null),
        };
      }),
      story: text(media.story),
      videoUrl: text(media.videoUrl),
      originCountry: text(media.originCountry),
      originRegion: text(media.originRegion),
      originCity: text(media.originCity),
    };
  }

  private fill(recipe: RecipeDetail): void {
    this.basics.patchValue({
      name: recipe.name,
      description: recipe.description ?? '',
      mealTypeId: recipe.mealTypeId,
      dishTypeId: recipe.dishTypeId,
      dietTypeId: recipe.dietTypeId,
      servings: recipe.servings,
      preparationTimeMinutes: recipe.preparationTimeMinutes,
    });
    this.media.patchValue({
      story: recipe.story ?? '',
      videoUrl: recipe.videoUrl ?? '',
      originCountry: recipe.originCountry ?? '',
      originRegion: recipe.originRegion ?? '',
      originCity: recipe.originCity ?? '',
    });

    const byId = new Map(this.ingredients().map((item) => [item.id, item]));
    this.ingredientRows.clear();
    for (const line of recipe.ingredients) {
      const ingredient: Ingredient = byId.get(line.ingredientId) ?? {
        id: line.ingredientId,
        name: line.name,
        category: line.category,
        defaultUnit: line.unit ?? '',
        branded: line.branded,
        allergens: [],
      };
      this.addIngredient(ingredient, line.quantity, line.unit);
    }

    this.steps.controls.forEach((step) => this.revokeStepPreviews(step.controls.photos.value));
    this.steps.clear();
    for (const step of recipe.steps) {
      this.addStep(
        step.title ?? '',
        step.description,
        step.preparationMethod ?? '',
        step.durationMinutes,
        step.photoUrls ?? [],
      );
    }
    this.currentImageUrl.set(recipe.mainImageUrl);
    this.refreshSelectedIngredients();
  }

  private refreshSelectedIngredients(): void {
    this.selectedIngredients.set(
      this.ingredientRows.controls
        .map((row) => row.controls.ingredient.value)
        .filter((value): value is Ingredient => isIngredient(value)),
    );
  }

  private selectImage(file: File): void {
    this.imageError.set(null);
    if (!file.type.startsWith('image/')) {
      this.imageError.set('Izaberite sliku (JPG, PNG, WEBP ili GIF).');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      this.imageError.set('Slika može imati najviše 3 MB.');
      return;
    }
    this.revokePreview();
    this.imageFile.set(file);
    this.imagePreview.set(URL.createObjectURL(file));
  }

  private addStepPhotos(step: StepRow, files: File[]): void {
    const photos = [...step.controls.photos.value];
    let error: string | null = null;
    for (const file of files) {
      if (!file.type.startsWith('image/')) {
        error = 'Izaberite sliku (JPG, PNG, WEBP ili GIF).';
      } else if (file.size > MAX_IMAGE_BYTES) {
        error = 'Svaka fotografija može imati najviše 3 MB.';
      } else if (photos.length >= MAX_STEP_PHOTOS) {
        error = `Korak može imati najviše ${MAX_STEP_PHOTOS} fotografija.`;
      } else {
        photos.push({ url: null, file, preview: URL.createObjectURL(file) });
      }
    }
    step.controls.photos.setValue(photos);
    step.controls.photoError.setValue(error);
  }

  private revokeStepPreviews(photos: StepPhoto[]): void {
    photos.filter((photo) => photo.file).forEach((photo) => URL.revokeObjectURL(photo.preview));
  }

  private revokePreview(): void {
    const preview = this.imagePreview();
    if (preview) {
      URL.revokeObjectURL(preview);
    }
  }

  private applyServerErrors(err: unknown): void {
    if (!(err instanceof HttpErrorResponse)) {
      return;
    }
    const fieldErrors = (err.error as Partial<ApiError> | null)?.fieldErrors ?? {};
    for (const [field, message] of Object.entries(fieldErrors)) {
      const path = field.replace(/\[(\d+)\]/g, '.$1');
      const [root, ...rest] = path.split('.');
      const control: AbstractControl | null =
        root === 'ingredients'
          ? this.ingredientRows.get(rest.join('.'))
          : root === 'steps'
            ? this.steps.get(rest.join('.'))
            : (this.basics.get(root) ?? this.media.get(root));
      if (control) {
        control.setErrors({ server: message });
        control.markAsTouched();
      }
    }
  }
}