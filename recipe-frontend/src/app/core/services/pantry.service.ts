import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PantryItem, PantryItemRequest } from '../models';

@Injectable({ providedIn: 'root' })
export class PantryService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/pantry`;

  getMine(): Observable<PantryItem[]> {
    return this.http.get<PantryItem[]>(this.baseUrl);
  }

  create(request: PantryItemRequest): Observable<PantryItem> {
    return this.http.post<PantryItem>(this.baseUrl, request);
  }

  update(id: number, request: PantryItemRequest): Observable<PantryItem> {
    return this.http.put<PantryItem>(`${this.baseUrl}/${id}`, request);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}
