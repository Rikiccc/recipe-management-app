import {
  Component,
  OnDestroy,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { AuthService } from '../../core/auth';
import { NotificationService } from '../../core/notifications/notification.service';
import { ProposeCategoryDialog } from '../../shared/components/propose-category-dialog/propose-category-dialog';

@Component({
  selector: 'app-header',
  standalone: false,
  styleUrl: './header.scss',
  templateUrl: './header.html',
})
export class Header implements OnDestroy {
  protected readonly auth = inject(AuthService);
  protected readonly notificationService = inject(NotificationService);
  private readonly dialog = inject(MatDialog);

  protected readonly ready = signal(false);

  protected readonly initial = computed(() => (this.auth.user()?.username ?? '?').charAt(0).toUpperCase());

  protected readonly notificationBadge = computed(() => {
    const count = this.notificationService.unreadCount();
    return count > 99 ? '99+' : String(count);
  });

  protected readonly notificationAriaLabel = computed(() => {
    const count = this.notificationService.unreadCount();
    return count > 0 ? `Notifikacije — nepročitano: ${count}` : 'Notifikacije';
  });

  constructor() {
    afterNextRender(() => this.ready.set(true));

    effect(() => {
      if (!this.ready()) {
        return;
      }
      const token = this.auth.token();
      untracked(() => this.notificationService.syncRealtime(token));
    });
  }

  ngOnDestroy(): void {
    this.notificationService.stopRealtime(false);
  }

  protected openProposeCategory(): void {
    this.dialog.open(ProposeCategoryDialog, { width: '460px' });
  }

  protected logout(): void {
    this.auth.logout();
  }
}