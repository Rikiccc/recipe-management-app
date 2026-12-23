import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { RatingSummary } from '../models';

@Injectable({ providedIn: 'root' })
export class RatingService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/recipes`;

  get(recipeId: number): Observable<RatingSummary> {
    return this.http.get<RatingSummary>(`${this.baseUrl}/${recipeId}/rating`);
  }

  rate(recipeId: number, score: number): Observable<RatingSummary> {
    return this.http.put<RatingSummary>(`${this.baseUrl}/${recipeId}/rating`, { score });
  }
}
