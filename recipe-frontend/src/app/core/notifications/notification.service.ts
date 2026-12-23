import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, Subject, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  NotificationItem,
  NotificationPageResponse,
  NotificationStatusFilter,
  UnreadCountResponse,
} from './notification.model';

@Injectable({
  providedIn: 'root',
})
export class NotificationService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/notifications`;

  private readonly incomingSubject = new Subject<NotificationItem>();

  readonly unreadCount = signal(0);
  readonly incoming$ = this.incomingSubject.asObservable();

  getNotifications(
    status: NotificationStatusFilter = 'ALL',
    page = 0,
    size = 10
  ): Observable<NotificationPageResponse> {
    const params = new HttpParams()
      .set('status', status)
      .set('page', String(page))
      .set('size', String(size));
    return this.http.get<NotificationPageResponse>(this.baseUrl, { params });
  }

  refreshUnreadCount(): void {
    this.http.get<UnreadCountResponse>(`${this.baseUrl}/unread-count`).subscribe({
      next: (res) => this.unreadCount.set(res.unreadCount),
      error: () => {
        // Silent fail for badge polling/refresh
      },
    });
  }

  markAsRead(id: number): Observable<NotificationItem> {
    return this.http
      .patch<NotificationItem>(`${this.baseUrl}/${id}/read`, {})
      .pipe(tap(() => this.refreshUnreadCount()));
  }

  markAsUnread(id: number): Observable<NotificationItem> {
    return this.http
      .patch<NotificationItem>(`${this.baseUrl}/${id}/unread`, {})
      .pipe(tap(() => this.refreshUnreadCount()));
  }

  markAllAsRead(): Observable<UnreadCountResponse> {
    return this.http
      .patch<UnreadCountResponse>(`${this.baseUrl}/read-all`, {})
      .pipe(tap((res) => this.unreadCount.set(res.unreadCount)));
  }

  emitIncoming(notification: NotificationItem): void {
    if (!notification.read) {
      this.unreadCount.update((count) => count + 1);
    }
    this.incomingSubject.next(notification);
  }

  resetState(): void {
    this.unreadCount.set(0);
  }
}