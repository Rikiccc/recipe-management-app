import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ContentReport, CreateReportRequest, Page, ReportStatus } from '../models';

@Injectable({ providedIn: 'root' })
export class ReportService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/reports`;

  create(request: CreateReportRequest): Observable<ContentReport> {
    return this.http.post<ContentReport>(this.baseUrl, request);
  }

  getMine(page = 0, size = 10, status?: ReportStatus): Observable<Page<ContentReport>> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (status) {
      params = params.set('status', status);
    }
    return this.http.get<Page<ContentReport>>(`${this.baseUrl}/my`, { params });
  }

  getMineById(id: number): Observable<ContentReport> {
    return this.http.get<ContentReport>(`${this.baseUrl}/${id}`);
  }

  withdraw(id: number): Observable<ContentReport> {
    return this.http.patch<ContentReport>(`${this.baseUrl}/${id}/withdraw`, null);
  }
}
