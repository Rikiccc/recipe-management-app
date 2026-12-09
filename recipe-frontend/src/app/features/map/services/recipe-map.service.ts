import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { MapDisplayMode, RecipeMapItem } from '../models/recipe-map.model';

@Injectable({
  providedIn: 'root',
})
export class RecipeMapService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/recipes/map`;

  getMapRecipes(mode: MapDisplayMode): Observable<RecipeMapItem[]> {
    const params = new HttpParams().set('mode', mode);
    return this.http.get<RecipeMapItem[]>(this.baseUrl, { params });
  }
}