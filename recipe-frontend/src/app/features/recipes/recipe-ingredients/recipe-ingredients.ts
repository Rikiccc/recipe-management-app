import { Component, input } from '@angular/core';
import { RecipeIngredient } from '../../../core/models';

@Component({
  selector: 'app-recipe-ingredients',
  standalone: false,
  styleUrl: './recipe-ingredients.scss',
  templateUrl: './recipe-ingredients.html',
})
export class RecipeIngredients {
  readonly ingredients = input.required<RecipeIngredient[]>();
}