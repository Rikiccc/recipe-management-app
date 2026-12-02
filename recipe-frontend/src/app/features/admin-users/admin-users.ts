import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { PageEvent } from '@angular/material/paginator';
import { MatSnackBar } from '@angular/material/snack-bar';
import { EMPTY, Subject, catchError, debounceTime, distinctUntilChanged, switchMap, tap } from 'rxjs';
import { User } from '../../core/models';
import { AdminUserService } from '../../core/services/admin-user.service';
import { toErrorMessage } from '../../core/services/api-error.util';
import { ConfirmDialog } from '../../shared/components/confirm-dialog/confirm-dialog';

@Component({
  selector: 'app-admin-users',
  standalone: false,
  styleUrl: './admin-users.scss',
  templateUrl: './admin-users.html',
})
export class AdminUsers {
  private readonly adminUsers = inject(AdminUserService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly reload$ = new Subject<void>();

  readonly columns = ['user', 'email', 'role', 'actions'];
  readonly search = new FormControl('', { nonNullable: true });

  readonly rows = signal<User[]>([]);
  readonly total = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(10);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly grantingId = signal<number | null>(null);

  constructor() {
    this.reload$
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap(() =>
          this.adminUsers.search(this.search.value, this.pageIndex(), this.pageSize()).pipe(
            catchError((err: unknown) => {
              this.error.set(toErrorMessage(err));
              this.loading.set(false);
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((page) => {
        this.rows.set(page.content);
        this.total.set(page.totalElements);
        this.loading.set(false);
      });

    this.search.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(() => {
        this.pageIndex.set(0);
        this.reload$.next();
      });

    this.reload$.next();
  }

  onPage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.reload$.next();
  }

  retry(): void {
    this.reload$.next();
  }

  grantAdmin(user: User): void {
    this.dialog
      .open(ConfirmDialog, {
        data: {
          title: 'Postavi za administratora',
          message: `Korisnik ${user.username} će dobiti pristup svim administratorskim funkcijama. Nastaviti?`,
          confirmLabel: 'Postavi za admina',
        },
      })
      .afterClosed()
      .subscribe((confirmed: boolean | undefined) => {
        if (!confirmed) {
          return;
        }
        this.grantingId.set(user.id);
        this.adminUsers.grantAdmin(user.id).subscribe({
          next: (updated) => {
            this.rows.update((rows) => rows.map((row) => (row.id === updated.id ? updated : row)));
            this.grantingId.set(null);
            this.snackBar.open(`${updated.username} je sada administrator.`, 'U redu', { duration: 4000 });
          },
          error: (err: unknown) => {
            this.grantingId.set(null);
            this.snackBar.open(toErrorMessage(err), 'U redu', { duration: 6000 });
          },
        });
      });
  }
}