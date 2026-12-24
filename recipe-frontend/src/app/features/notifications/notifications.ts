import { Component, OnDestroy, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { PageEvent } from '@angular/material/paginator';
import { Subscription } from 'rxjs';
import {
  NotificationItem,
  NotificationStatusFilter,
} from '../../core/notifications/notification.model';
import { NotificationService } from '../../core/notifications/notification.service';

interface NotificationVisual {
  icon: string;
  label: string;
  cssClass: string;
}

@Component({
  selector: 'app-notifications',
  standalone: false,
  styleUrl: './notifications.scss',
  templateUrl: './notifications.html',
})
export class Notifications implements OnInit, OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly router = inject(Router);
  protected readonly notificationService = inject(NotificationService);

  protected readonly notifications = signal<NotificationItem[]>([]);
  protected readonly statusFilter = signal<NotificationStatusFilter>('ALL');
  protected readonly page = signal(0);
  protected readonly pageSize = signal(10);
  protected readonly totalElements = signal(0);
  protected readonly loading = signal(false);
  protected readonly markingAll = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly updatingIds = signal<Set<number>>(new Set());

  private incomingSub?: Subscription;
  private reconnectedSub?: Subscription;
  private listSub?: Subscription;

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.loadNotifications();
    this.notificationService.refreshUnreadCount();

    this.reconnectedSub = this.notificationService.reconnected$.subscribe(() =>
      this.loadNotifications(),
    );

    this.incomingSub = this.notificationService.incoming$.subscribe((incoming) => {
      const currentStatus = this.statusFilter();
      if (currentStatus === 'READ') {
        return;
      }

      if (this.page() === 0) {
        const exists = this.notifications().some((n) => n.id === incoming.id);
        if (!exists) {
          this.notifications.update((items) => [incoming, ...items].slice(0, this.pageSize()));
          this.totalElements.update((total) => total + 1);
        }
      } else {
        this.totalElements.update((total) => total + 1);
      }
    });
  }

  ngOnDestroy(): void {
    this.incomingSub?.unsubscribe();
    this.reconnectedSub?.unsubscribe();
    this.listSub?.unsubscribe();
  }

  protected onStatusFilterChange(status: NotificationStatusFilter): void {
    if (this.statusFilter() === status) {
      return;
    }
    this.statusFilter.set(status);
    this.page.set(0);
    this.loadNotifications();
  }

  protected onPageChange(event: PageEvent): void {
    this.page.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.loadNotifications();
  }

  protected onOpenNotification(item: NotificationItem): void {
    if (!item.read) {
      this.setReadState(item, true, true);
      return;
    }
    this.navigateToLink(item.link);
  }

  protected onToggleRead(item: NotificationItem): void {
    this.setReadState(item, !item.read, false);
  }

  protected onMarkAllAsRead(): void {
    if (this.notificationService.unreadCount() === 0 || this.markingAll()) {
      return;
    }

    this.markingAll.set(true);
    this.errorMessage.set('');

    this.notificationService.markAllAsRead().subscribe({
      next: () => {
        this.markingAll.set(false);
        if (this.statusFilter() === 'UNREAD') {
          this.page.set(0);
          this.loadNotifications();
          return;
        }
        this.notifications.update((items) => items.map((item) => ({ ...item, read: true })));
      },
      error: (err: { error?: { message?: string } }) => {
        this.markingAll.set(false);
        this.errorMessage.set(
          err?.error?.message || 'Greška pri označavanju svih notifikacija kao pročitanih.'
        );
      },
    });
  }

  protected isUpdating(id: number): boolean {
    return this.updatingIds().has(id);
  }

  protected hasValidLink(link: string | null): boolean {
    return this.isInternalLink(link) || this.isExternalLink(link);
  }

  protected getVisual(type: string | null): NotificationVisual {
    const normalized = (type ?? '').toUpperCase();

    if (normalized.includes('REMOV') || normalized.includes('DELET')) {
      return { icon: 'delete_forever', label: 'Uklonjen sadržaj', cssClass: 'type-danger' };
    }
    if (normalized.includes('REPORT')) {
      return { icon: 'flag', label: 'Prijava', cssClass: 'type-report' };
    }
    if (normalized.includes('CATEGORY') || normalized.includes('PROPOS')) {
      return { icon: 'category', label: 'Predlog kategorije', cssClass: 'type-category' };
    }
    if (normalized.includes('EXPIR') || normalized.includes('PANTRY')) {
      return { icon: 'event_busy', label: 'Istek roka', cssClass: 'type-warning' };
    }
    if (normalized.includes('SHOPPING') || normalized.includes('LIST')) {
      return { icon: 'shopping_cart', label: 'Lista za kupovinu', cssClass: 'type-shopping' };
    }
    if (
      normalized.includes('RECIPE') ||
      normalized.includes('RATING') ||
      normalized.includes('COMMENT')
    ) {
      return { icon: 'restaurant', label: 'Recept', cssClass: 'type-recipe' };
    }
    return { icon: 'notifications', label: 'Obaveštenje', cssClass: 'type-default' };
  }

  protected formatDate(isoDate: string): string {
    const parsed = new Date(isoDate);
    if (Number.isNaN(parsed.getTime())) {
      return '';
    }

    try {
      return new Intl.DateTimeFormat('sr-Latn-RS', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(parsed);
    } catch {
      return parsed.toLocaleString();
    }
  }

  private loadNotifications(): void {
    this.listSub?.unsubscribe();
    this.loading.set(true);
    this.errorMessage.set('');

    this.listSub = this.notificationService
      .getNotifications(this.statusFilter(), this.page(), this.pageSize())
      .subscribe({
        next: (response) => {
          this.notifications.set(response.content);
          this.totalElements.set(response.totalElements);
          this.loading.set(false);
        },
        error: (err: { error?: { message?: string } }) => {
          this.loading.set(false);
          this.errorMessage.set(err?.error?.message || 'Greška pri učitavanju notifikacija.');
        },
      });
  }

  private setReadState(item: NotificationItem, read: boolean, navigateAfter: boolean): void {
    if (this.isUpdating(item.id)) {
      return;
    }

    this.setUpdating(item.id, true);
    this.errorMessage.set('');

    const request$ = read
      ? this.notificationService.markAsRead(item.id)
      : this.notificationService.markAsUnread(item.id);

    request$.subscribe({
      next: (updated) => {
        this.setUpdating(item.id, false);
        const filter = this.statusFilter();

        if ((filter === 'UNREAD' && updated.read) || (filter === 'READ' && !updated.read)) {
          this.notifications.update((items) => items.filter((n) => n.id !== item.id));
          this.totalElements.update((total) => Math.max(0, total - 1));
          if (this.notifications().length === 0 && this.page() > 0) {
            this.page.update((p) => p - 1);
            this.loadNotifications();
          }
        } else {
          this.notifications.update((items) =>
            items.map((n) => (n.id === item.id ? updated : n))
          );
        }

        if (navigateAfter) {
          this.navigateToLink(item.link);
        }
      },
      error: (err: { error?: { message?: string } }) => {
        this.setUpdating(item.id, false);
        this.errorMessage.set(
          err?.error?.message || 'Greška pri ažuriranju statusa notifikacije.'
        );
        if (navigateAfter) {
          this.navigateToLink(item.link);
        }
      },
    });
  }

  private setUpdating(id: number, active: boolean): void {
    this.updatingIds.update((prev) => {
      const next = new Set(prev);
      if (active) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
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