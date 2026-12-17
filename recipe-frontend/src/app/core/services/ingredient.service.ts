import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Ingredient } from '../models';

@Injectable({ providedIn: 'root' })
export class IngredientService {
  private readonly http = inject(HttpClient);
  private cache$?: Observable<Ingredient[]>;

  getAll(): Observable<Ingredient[]> {
    this.cache$ ??= this.http
      .get<Ingredient[]>(`${environment.apiUrl}/ingredients`)
      .pipe(
        tap({ error: () => (this.cache$ = undefined) }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    return this.cache$;
  }
}