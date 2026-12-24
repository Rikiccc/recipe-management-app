import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  MapCoordinates,
  MapDisplayMode,
  RecipeMapFilterOptions,
  RecipeMapFilters,
  RecipeMapItem,
} from '../models/recipe-map.model';

@Injectable({
  providedIn: 'root',
})
export class RecipeMapService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/recipes/map`;

  getMapRecipes(mode: MapDisplayMode, filters?: RecipeMapFilters): Observable<RecipeMapItem[]> {
    let params = new HttpParams().set('mode', mode);

    if (filters?.dishType?.trim()) {
      params = params.set('dishType', filters.dishType.trim());
    }
    if (filters?.mealType?.trim()) {
      params = params.set('mealType', filters.mealType.trim());
    }
    if (filters?.country?.trim()) {
      params = params.set('country', filters.country.trim());
    }
    if (filters?.region?.trim()) {
      params = params.set('region', filters.region.trim());
    }
    if (filters?.maxPrepTime !== null && filters?.maxPrepTime !== undefined) {
      params = params.set('maxPrepTime', String(filters.maxPrepTime));
    }
    if (filters?.minRating !== null && filters?.minRating !== undefined) {
      params = params.set('minRating', String(filters.minRating));
    }

    return this.http.get<RecipeMapItem[]>(this.baseUrl, { params });
  }

  getFilterOptions(mode: MapDisplayMode): Observable<RecipeMapFilterOptions> {
    const params = new HttpParams().set('mode', mode);
    return this.http.get<RecipeMapFilterOptions>(`${this.baseUrl}/filters`, { params });
  }

  geocodeLocation(query: string): Observable<MapCoordinates> {
    const params = new HttpParams().set('query', query);
    return this.http.get<MapCoordinates>(`${this.baseUrl}/geocode`, { params });
  }
}