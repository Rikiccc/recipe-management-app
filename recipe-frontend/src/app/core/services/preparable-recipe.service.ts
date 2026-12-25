import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Page, PreparableRecipe } from '../models';

export const MAX_MISSING_INGREDIENTS = 2;

@Injectable({ providedIn: 'root' })
export class PreparableRecipeService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  getPreparable(
    page = 0,
    size = 12,
    maxMissing = MAX_MISSING_INGREDIENTS,
  ): Observable<Page<PreparableRecipe>> {
    return this.http.get<Page<PreparableRecipe>>(`${this.apiUrl}/pantry/recipes`, {
      params: this.params(maxMissing, page, size),
    });
  }

  findByIngredients(
    ingredientIds: number[],
    maxMissing: number,
    page = 0,
    size = 12,
  ): Observable<Page<PreparableRecipe>> {
    const params = ingredientIds.reduce(
      (acc, id) => acc.append('ingredientIds', id),
      this.params(maxMissing, page, size),
    );
    return this.http.get<Page<PreparableRecipe>>(`${this.apiUrl}/recipes/by-ingredients`, {
      params,
    });
  }

  private params(maxMissing: number, page: number, size: number): HttpParams {
    return new HttpParams().set('maxMissing', maxMissing).set('page', page).set('size', size);
  }
}
