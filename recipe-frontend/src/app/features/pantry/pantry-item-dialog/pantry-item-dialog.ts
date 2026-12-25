import { Component, afterNextRender, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Ingredient, MEASUREMENT_UNITS, PantryItem, PantryItemRequest } from '../../../core/models';
import { toErrorMessage } from '../../../core/services/api-error.util';
import { IngredientService } from '../../../core/services/ingredient.service';
import { PantryService } from '../../../core/services/pantry.service';

export interface PantryItemDialogData {
  item: PantryItem | null;
}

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

@Component({
  selector: 'app-pantry-item-dialog',
  standalone: false,
  styleUrl: './pantry-item-dialog.scss',
  templateUrl: './pantry-item-dialog.html',
})
export class PantryItemDialog {
  private readonly data = inject<PantryItemDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<PantryItemDialog, PantryItem>);
  private readonly ingredientService = inject(IngredientService);
  private readonly pantryService = inject(PantryService);

  readonly editing = this.data.item !== null;
  readonly units = MEASUREMENT_UNITS;
  readonly ingredients = signal<Ingredient[]>([]);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  readonly form = new FormGroup(
    {
      ingredient: new FormControl<Ingredient | string | null>(null, ingredientSelected),
      brand: new FormControl('', { nonNullable: true, validators: Validators.maxLength(100) }),
      quantity: new FormControl<number | null>(null, Validators.min(0.01)),
      unit: new FormControl<string | null>(null),
      expiryDate: new FormControl<string | null>(null),
    },
    { validators: unitWhenQuantity },
  );

  constructor() {
    afterNextRender(() => {
      this.ingredientService.getAll().subscribe({
        next: (items) => {
          this.ingredients.set(items);
          this.fill(items);
        },
        error: (err: unknown) => this.error.set(toErrorMessage(err)),
      });
    });
  }

  options(): Ingredient[] {
    const value = this.form.controls.ingredient.value;
    const text = (isIngredient(value) ? value.name : (value ?? '')).trim().toLowerCase();
    const all = this.ingredients();
    return text ? all.filter((item) => item.name.toLowerCase().includes(text)) : all;
  }

  unitOptions(): string[] {
    const unit = this.form.controls.unit.value;
    return unit && !MEASUREMENT_UNITS.includes(unit)
      ? [unit, ...MEASUREMENT_UNITS]
      : MEASUREMENT_UNITS;
  }

  display = (value: Ingredient | string | null): string =>
    isIngredient(value) ? value.name : (value ?? '');

  onSelected(event: MatAutocompleteSelectedEvent): void {
    const ingredient = event.option.value as Ingredient;
    if (!this.form.controls.unit.value && MEASUREMENT_UNITS.includes(ingredient.defaultUnit)) {
      this.form.controls.unit.setValue(ingredient.defaultUnit);
    }
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const request: PantryItemRequest = {
      ingredientId: (value.ingredient as Ingredient).id,
      brand: value.brand.trim() || null,
      quantity: value.quantity,
      unit: value.quantity == null ? null : value.unit,
      expiryDate: value.expiryDate || null,
    };
    this.saving.set(true);
    this.error.set(null);
    const item = this.data.item;
    const request$ = item
      ? this.pantryService.update(item.id, request)
      : this.pantryService.create(request);
    request$.subscribe({
      next: (saved) => this.dialogRef.close(saved),
      error: (err: unknown) => {
        this.saving.set(false);
        this.error.set(toErrorMessage(err));
      },
    });
  }

  private fill(ingredients: Ingredient[]): void {
    const item = this.data.item;
    if (!item) {
      return;
    }
    const ingredient = ingredients.find((candidate) => candidate.id === item.ingredientId) ?? {
      id: item.ingredientId,
      name: item.ingredientName,
      category: item.category,
      defaultUnit: item.unit ?? '',
      branded: false,
      allergens: [],
    };
    this.form.patchValue({
      ingredient,
      brand: item.brand ?? '',
      quantity: item.quantity,
      unit: item.unit,
      expiryDate: item.expiryDate,
    });
  }
}
