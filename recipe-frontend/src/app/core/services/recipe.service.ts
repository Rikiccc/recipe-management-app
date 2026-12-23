import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Page, RecipeDetail, RecipeRequest, RecipeSearchCriteria, RecipeSummary } from '../models';


@Injectable({ providedIn: 'root' })
export class RecipeService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/recipes`;


  getNewest(page = 0, size = 12): Observable<Page<RecipeSummary>> {
    return this.http.get<Page<RecipeSummary>>(`${this.baseUrl}/newest`, {
      params: this.pageParams(page, size),
    });
  }


  getPopular(page = 0, size = 12): Observable<Page<RecipeSummary>> {
    return this.http.get<Page<RecipeSummary>>(`${this.baseUrl}/popular`, {
      params: this.pageParams(page, size),
    });
  }

  search(criteria: RecipeSearchCriteria, page = 0, size = 12): Observable<Page<RecipeSummary>> {
    let params = this.pageParams(page, size).set('sort', criteria.sort ?? 'NEWEST');
    const query = criteria.query?.trim();
    if (query) {
      params = params.set('query', query);
    }
    params = this.appendAll(params, 'mealTypeIds', criteria.mealTypeIds);
    params = this.appendAll(params, 'dishTypeIds', criteria.dishTypeIds);
    params = this.appendAll(params, 'dietTypeIds', criteria.dietTypeIds);
    params = this.appendAll(params, 'preparationMethods', criteria.preparationMethods);
    params = this.appendAll(params, 'excludedAllergenIds', criteria.excludedAllergenIds);
    if (criteria.minTime != null) {
      params = params.set('minTime', criteria.minTime);
    }
    if (criteria.maxTime != null) {
      params = params.set('maxTime', criteria.maxTime);
    }
    return this.http.get<Page<RecipeSummary>>(`${this.baseUrl}/search`, { params });
  }

  /** Full recipe with ingredients and steps. The backend answers 404 for missing or deleted recipes. */
  getById(id: number): Observable<RecipeDetail> {
    return this.http.get<RecipeDetail>(`${this.baseUrl}/${id}`);
  }

  /** Marks the recipe as a favorite of the logged-in user (safe to repeat). */
  addFavorite(id: number): Observable<void> {
    return this.http.put<void>(`${this.baseUrl}/${id}/favorite`, null);
  }

  /** Removes the recipe from favorites of the logged-in user. */
  removeFavorite(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}/favorite`);
  }

  create(request: RecipeRequest): Observable<RecipeDetail> {
    return this.http.post<RecipeDetail>(this.baseUrl, request);
  }

  update(id: number, request: RecipeRequest): Observable<RecipeDetail> {
    return this.http.put<RecipeDetail>(`${this.baseUrl}/${id}`, request);
  }

  uploadImage(id: number, file: File): Observable<RecipeDetail> {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<RecipeDetail>(`${this.baseUrl}/${id}/image`, body);
  }

  /** Uploads one photograph of a step. The recipe has to be saved first, steps are numbered from 1. */
  uploadStepPhoto(id: number, stepNumber: number, file: File): Observable<RecipeDetail> {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<RecipeDetail>(`${this.baseUrl}/${id}/steps/${stepNumber}/photos`, body);
  }

  /** Deletes a recipe of the logged-in user. The backend answers 403 for recipes of other users. */
  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  private appendAll(params: HttpParams, name: string, values?: (string | number)[]): HttpParams {
    return (values ?? []).reduce((acc, value) => acc.append(name, value), params);
  }

  private pageParams(page: number, size: number): HttpParams {
    return new HttpParams().set('page', page).set('size', size);
  }
}