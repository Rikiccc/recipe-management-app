import { NgModule } from '@angular/core';
import { RouterModule, Routes, UrlMatcher } from '@angular/router';
import { authGuard } from '../../core/auth';
import { RecipeDetails } from './recipe-details/recipe-details';
import { RecipeForm } from './recipe-form/recipe-form';

/** Matches only numeric ids, so other paths (e.g. "new") fall through to other routes. */
export const recipeIdMatcher: UrlMatcher = (segments) =>
  segments.length === 1 && /^\d+$/.test(segments[0].path)
    ? { consumed: segments, posParams: { id: segments[0] } }
    : null;

const routes: Routes = [
  { path: '', redirectTo: '/search', pathMatch: 'full' },
  { path: 'new', component: RecipeForm, canActivate: [authGuard], title: 'Novi recept' },
  { path: ':id/edit', component: RecipeForm, canActivate: [authGuard], title: 'Izmena recepta' },
  { matcher: recipeIdMatcher, component: RecipeDetails, title: 'Recept' },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class RecipesRoutingModule {}