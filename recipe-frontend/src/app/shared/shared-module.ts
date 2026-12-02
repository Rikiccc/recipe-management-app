import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RecipeCard } from './components/recipe-card/recipe-card';
import { ConfirmDialog } from './components/confirm-dialog/confirm-dialog';
import { ProposeCategoryDialog } from './components/propose-category-dialog/propose-category-dialog';

@NgModule({
  declarations: [RecipeCard, ConfirmDialog, ProposeCategoryDialog],
  imports: [
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule
  ],
  exports: [RecipeCard, ConfirmDialog, ProposeCategoryDialog]
})
export class SharedModule {}