import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { RecipesRoutingModule } from './recipes-routing-module';
import { RecipeDetails } from './recipe-details/recipe-details';
import { RecipeIngredients } from './recipe-ingredients/recipe-ingredients';
import { RecipeSteps } from './recipe-steps/recipe-steps';
import { SharedModule } from '../../shared/shared-module';

@NgModule({
  declarations: [RecipeDetails, RecipeIngredients, RecipeSteps],
  imports: [
    CommonModule,
    RouterModule,
    RecipesRoutingModule,
    SharedModule,
    MatButtonModule,
    MatChipsModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
})
export class RecipesModule {}