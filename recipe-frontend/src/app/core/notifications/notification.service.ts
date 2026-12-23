import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable, Subject, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth';
import {
  NotificationItem,
  NotificationPageResponse,
  NotificationStatusFilter,
  UnreadCountResponse,
} from './notification.model';

const INITIAL_RETRY_MS = 3000;
const MAX_RETRY_MS = 30000;
const TOAST_DURATION_MS = 5000;
const MAX_TOAST_LENGTH = 140;

@Injectable({
  providedIn: 'root',
})
export class NotificationService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);
  private readonly auth = inject(AuthService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly baseUrl = `${environment.apiUrl}/notifications`;

  private readonly incomingSubject = new Subject<NotificationItem>();

  private readonly reconnectedSubject = new Subject<void>();

  private activeToken: string | null = null;
  private abortController: AbortController | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private retryDelayMs = INITIAL_RETRY_MS;
  private connectionId = 0;

  readonly unreadCount = signal(0);
  readonly incoming$ = this.incomingSubject.asObservable();
  /** Emituje posle ponovnog povezivanja, jer su notifikacije mogle stići dok veze nije bilo. */
  readonly reconnected$ = this.reconnectedSubject.asObservable();

  getNotifications(
    status: NotificationStatusFilter = 'ALL',
    page = 0,
    size = 10,
  ): Observable<NotificationPageResponse> {
    const params = new HttpParams()
      .set('status', status)
      .set('page', String(page))
      .set('size', String(size));
    return this.http.get<NotificationPageResponse>(this.baseUrl, { params });
  }

  refreshUnreadCount(): void {
    if (!this.isBrowser || !this.auth.token()) {
      return;
    }
    this.http.get<UnreadCountResponse>(`${this.baseUrl}/unread-count`).subscribe({
      next: (res) => this.unreadCount.set(res.unreadCount),
      error: () => {
        // Silent fail for badge refresh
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

  syncRealtime(token: string | null): void {
    if (!this.isBrowser) {
      return;
    }
    if (!token) {
      this.stopRealtime(true);
      return;
    }
    if (this.activeToken === token && (this.abortController || this.reconnectTimer)) {
      return;
    }

    this.stopRealtime(false);
    this.activeToken = token;
    this.retryDelayMs = INITIAL_RETRY_MS;
    const id = ++this.connectionId;

    this.refreshUnreadCount();
    void this.openStream(token, id, false);
  }

  stopRealtime(resetCount = true): void {
    this.connectionId++;
    this.activeToken = null;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    if (resetCount) {
      this.unreadCount.set(0);
    }
  }

  resetState(): void {
    this.unreadCount.set(0);
  }

  private async openStream(token: string, id: number, isReconnect: boolean): Promise<void> {
    if (id !== this.connectionId || this.activeToken !== token) {
      return;
    }

    const controller = new AbortController();
    this.abortController = controller;
    let shouldReconnect = true;

    try {
      const response = await fetch(`${this.baseUrl}/stream`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'text/event-stream',
        },
        signal: controller.signal,
      });

      if (id !== this.connectionId || this.activeToken !== token) {
        return;
      }

      if (response.status === 401) {
        shouldReconnect = false;
        this.handleUnauthorized();
        return;
      }

      if (response.status === 403 || !response.ok || !response.body) {
        shouldReconnect = response.status !== 403;
        return;
      }

      this.retryDelayMs = INITIAL_RETRY_MS;
      if (isReconnect) {
        this.refreshUnreadCount();
        this.reconnectedSubject.next();
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (id === this.connectionId && !controller.signal.aborted) {
        const { value, done } = await reader.read();
        if (done) {
          break;
        }

        buffer = (buffer + decoder.decode(value, { stream: true })).replace(/\r\n/g, '\n');

        let boundaryIndex = buffer.indexOf('\n\n');
        while (boundaryIndex !== -1) {
          const rawEvent = buffer.slice(0, boundaryIndex);
          buffer = buffer.slice(boundaryIndex + 2);
          this.handleSseEvent(rawEvent);
          boundaryIndex = buffer.indexOf('\n\n');
        }
      }
    } catch {
      if (controller.signal.aborted || id !== this.connectionId) {
        return;
      }
    } finally {
      if (this.abortController === controller) {
        this.abortController = null;
      }
      if (shouldReconnect && id === this.connectionId && this.activeToken === token) {
        this.scheduleReconnect(token, id);
      }
    }
  }

  private scheduleReconnect(token: string, id: number): void {
    const delay = this.retryDelayMs;
    this.retryDelayMs = Math.min(this.retryDelayMs * 2, MAX_RETRY_MS);

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.openStream(token, id, true);
    }, delay);
  }

  private handleSseEvent(rawEvent: string): void {
    const lines = rawEvent.split('\n');
    let eventName = 'message';
    const dataLines: string[] = [];

    for (const line of lines) {
      if (!line || line.startsWith(':')) {
        continue;
      }
      const colonIndex = line.indexOf(':');
      const field = colonIndex === -1 ? line : line.slice(0, colonIndex);
      let value = colonIndex === -1 ? '' : line.slice(colonIndex + 1);
      if (value.startsWith(' ')) {
        value = value.slice(1);
      }

      if (field === 'event') {
        eventName = value;
      } else if (field === 'data') {
        dataLines.push(value);
      }
    }

    if (eventName !== 'notification' || dataLines.length === 0) {
      return;
    }

    try {
      const payload = JSON.parse(dataLines.join('\n')) as NotificationItem;
      if (payload && typeof payload.id === 'number') {
        this.emitIncoming(payload);
        this.showToast(payload);
      }
    } catch {
      // Ignore malformed SSE payload
    }
  }

  private showToast(notification: NotificationItem): void {
    const rawMessage = notification.message
      ? `${notification.title}: ${notification.message}`
      : notification.title;
    const text =
      rawMessage.length > MAX_TOAST_LENGTH
        ? `${rawMessage.slice(0, MAX_TOAST_LENGTH - 3)}...`
        : rawMessage;
    const hasLink = this.isInternalLink(notification.link) || this.isExternalLink(notification.link);
    const actionLabel = hasLink ? 'Otvori' : 'Zatvori';

    const snackRef = this.snackBar.open(text, actionLabel, {
      duration: TOAST_DURATION_MS,
      horizontalPosition: 'end',
      verticalPosition: 'top',
    });

    if (hasLink) {
      snackRef.onAction().subscribe(() => {
        if (!notification.read) {
          this.markAsRead(notification.id).subscribe({
            error: () => undefined,
          });
        }
        this.navigateToLink(notification.link);
      });
    }
  }

  private handleUnauthorized(): void {
    this.stopRealtime(true);
    if (!this.auth.hasSession()) {
      return;
    }
    const returnUrl = this.router.url;
    this.auth.clearSession();
    void this.router.navigate(['/auth/login'], {
      queryParams: {
        reason: 'expired',
        ...(returnUrl.startsWith('/auth') ? {} : { returnUrl }),
      },
    });
  }

  private navigateToLink(link: string | null): void {
    if (this.isInternalLink(link)) {
      void this.router.navigateByUrl(link as string);
      return;
    }
    if (this.isExternalLink(link)) {
      window.open(link as string, '_blank', 'noopener,noreferrer');
    }
  }

  private isInternalLink(link: string | null): boolean {
    return Boolean(link && link.startsWith('/') && !link.startsWith('//'));
  }

  private isExternalLink(link: string | null): boolean {
    return Boolean(link && (link.startsWith('http://') || link.startsWith('https://')));
  }
}