import { Component, afterNextRender, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { PageEvent } from '@angular/material/paginator';
import { ContentReport, ReportStatus, ReportTargetType } from '../../core/models';
import { ReportService } from '../../core/services/report.service';
import { toErrorMessage } from '../../core/services/api-error.util';
import { ConfirmDialog } from '../../shared/components/confirm-dialog/confirm-dialog';

type StatusFilter = ReportStatus | 'ALL';

const STATUS_LABELS: Record<ReportStatus, string> = {
  NEW: 'Nova',
  ACCEPTED: 'Prihvaćena',
  REJECTED: 'Odbijena',
  WITHDRAWN: 'Povučena',
};

const STATUS_ICONS: Record<ReportStatus, string> = {
  NEW: 'hourglass_top',
  ACCEPTED: 'check_circle',
  REJECTED: 'cancel',
  WITHDRAWN: 'undo',
};

const TARGET_LABELS: Record<ReportTargetType, string> = {
  RECIPE: 'Recept',
  COMMENT: 'Komentar',
  PHOTO: 'Fotografija',
};

@Component({
  selector: 'app-reports',
  standalone: false,
  styleUrl: './reports.scss',
  templateUrl: './reports.html',
})
export class Reports {
  private readonly reportService = inject(ReportService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  readonly filters: { value: StatusFilter; label: string }[] = [
    { value: 'ALL', label: 'Sve' },
    { value: 'NEW', label: STATUS_LABELS.NEW },
    { value: 'ACCEPTED', label: STATUS_LABELS.ACCEPTED },
    { value: 'REJECTED', label: STATUS_LABELS.REJECTED },
    { value: 'WITHDRAWN', label: STATUS_LABELS.WITHDRAWN },
  ];
  readonly pageSizeOptions = [5, 10, 20];

  readonly reports = signal<ContentReport[]>([]);
  readonly total = signal(0);
  readonly page = signal(0);
  readonly size = signal(10);
  readonly filter = signal<StatusFilter>('ALL');
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly withdrawingId = signal<number | null>(null);

  constructor() {
    afterNextRender(() => this.load());
  }

  statusLabel(status: ReportStatus): string {
    return STATUS_LABELS[status];
  }

  statusIcon(status: ReportStatus): string {
    return STATUS_ICONS[status];
  }

  targetLabel(type: ReportTargetType): string {
    return TARGET_LABELS[type];
  }

  onFilterChange(value: StatusFilter): void {
    this.filter.set(value);
    this.page.set(0);
    this.load();
  }

  onPage(event: PageEvent): void {
    this.page.set(event.pageIndex);
    this.size.set(event.pageSize);
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    const status = this.filter() === 'ALL' ? undefined : (this.filter() as ReportStatus);

    this.reportService.getMine(this.page(), this.size(), status).subscribe({
      next: (result) => {
        this.reports.set(result.content);
        this.total.set(result.totalElements);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(toErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  withdraw(report: ContentReport): void {
    this.dialog
      .open(ConfirmDialog, {
        width: '420px',
        data: {
          title: 'Povlačenje prijave',
          message: `Da li ste sigurni da želite da povučete prijavu za „${report.targetTitle}“?`,
          confirmText: 'Povuci prijavu',
        },
      })
      .afterClosed()
      .subscribe((confirmed: boolean | undefined) => {
        if (!confirmed) {
          return;
        }
        this.withdrawingId.set(report.id);
        this.reportService.withdraw(report.id).subscribe({
          next: () => {
            this.withdrawingId.set(null);
            this.snackBar.open('Prijava je povučena.', 'Zatvori', { duration: 3000 });
            this.load();
          },
          error: (err: unknown) => {
            this.withdrawingId.set(null);
            this.snackBar.open(toErrorMessage(err), 'Zatvori', { duration: 4000 });
            this.load();
          },
        });
      });
  }
}
