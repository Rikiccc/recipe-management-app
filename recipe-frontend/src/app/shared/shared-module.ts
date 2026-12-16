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
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { RecipeCard } from './components/recipe-card/recipe-card';
import { FavoriteButton } from './components/favorite-button/favorite-button';
import { ConfirmDialog } from './components/confirm-dialog/confirm-dialog';
import { ProposeCategoryDialog } from './components/propose-category-dialog/propose-category-dialog';
import { ReportDialog } from './components/report-dialog/report-dialog';

@NgModule({
  declarations: [RecipeCard, FavoriteButton, ConfirmDialog, ProposeCategoryDialog, ReportDialog],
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
    MatInputModule,
    MatSelectModule,
    MatSnackBarModule
  ],
  exports: [RecipeCard, FavoriteButton, ConfirmDialog, ProposeCategoryDialog, ReportDialog]
})
export class SharedModule {}