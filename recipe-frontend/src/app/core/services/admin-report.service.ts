import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AdminReport, AdminReportDetail, Page, ReportScope } from '../models';

@Injectable({ providedIn: 'root' })
export class AdminReportService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/admin/reports`;

  readonly activeCount = signal(0);

  getReports(scope: ReportScope, page = 0, size = 10): Observable<Page<AdminReport>> {
    const params = new HttpParams().set('scope', scope).set('page', page).set('size', size);
    return this.http.get<Page<AdminReport>>(this.baseUrl, { params });
  }

  refreshActiveCount(): void {
    this.http
      .get<{ count: number }>(`${this.baseUrl}/active-count`)
      .subscribe({ next: (result) => this.activeCount.set(result.count), error: () => undefined });
  }

  getReport(id: number): Observable<AdminReportDetail> {
    return this.http.get<AdminReportDetail>(`${this.baseUrl}/${id}`);
  }

  accept(id: number, removeContent: boolean): Observable<AdminReport> {
    return this.http
      .put<AdminReport>(`${this.baseUrl}/${id}/accept`, { removeContent })
      .pipe(tap(() => this.refreshActiveCount()));
  }

  reject(id: number, reason: string): Observable<AdminReport> {
    return this.http
      .put<AdminReport>(`${this.baseUrl}/${id}/reject`, { reason })
      .pipe(tap(() => this.refreshActiveCount()));
  }
}
