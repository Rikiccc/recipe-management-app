import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatStepperModule } from '@angular/material/stepper';

import { RecipesRoutingModule } from './recipes-routing-module';
import { RecipeDetails } from './recipe-details/recipe-details';
import { RecipeForm } from './recipe-form/recipe-form';
import { RecipeIngredients } from './recipe-ingredients/recipe-ingredients';
import { RecipeSteps } from './recipe-steps/recipe-steps';
import { SharedModule } from '../../shared/shared-module';

@NgModule({
  declarations: [RecipeDetails, RecipeForm, RecipeIngredients, RecipeSteps],
  imports: [
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    RecipesRoutingModule,
    SharedModule,
    MatAutocompleteModule,
    MatButtonModule,
    MatCardModule,
    MatChipsModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    MatStepperModule,
  ],
})
export class RecipesModule {}