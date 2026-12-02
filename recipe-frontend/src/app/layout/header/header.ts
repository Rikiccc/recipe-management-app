import { Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { AuthService } from '../../core/auth';
import { ProposeCategoryDialog } from '../../shared/components/propose-category-dialog/propose-category-dialog';

@Component({
  selector: 'app-header',
  standalone: false,
  styleUrl: './header.scss',
  templateUrl: './header.html',
})
export class Header {
  protected readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);

  protected readonly ready = signal(false);

  protected readonly initial = computed(() => (this.auth.user()?.username ?? '?').charAt(0).toUpperCase());

  constructor() {
    afterNextRender(() => this.ready.set(true));
  }

  protected openProposeCategory(): void {
    this.dialog.open(ProposeCategoryDialog, { width: '460px' });
  }

  protected logout(): void {
    this.auth.logout();
  }
}