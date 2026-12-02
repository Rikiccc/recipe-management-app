import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Page, User } from '../models';

@Injectable({ providedIn: 'root' })
export class AdminUserService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/admin/users`;

  search(query: string, page: number, size: number): Observable<Page<User>> {
    const params = new HttpParams().set('query', query).set('page', page).set('size', size);
    return this.http.get<Page<User>>(this.baseUrl, { params });
  }

  grantAdmin(id: number): Observable<User> {
    return this.http.post<User>(`${this.baseUrl}/${id}/grant-admin`, {});
  }
}