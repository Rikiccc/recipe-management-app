import { Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { filter, switchMap } from 'rxjs';
import { PantryItem } from '../../core/models';
import { toErrorMessage } from '../../core/services/api-error.util';
import { PantryService } from '../../core/services/pantry.service';
import {
  ConfirmDialog,
  ConfirmDialogData,
} from '../../shared/components/confirm-dialog/confirm-dialog';
import { PantryItemDialog, PantryItemDialogData } from './pantry-item-dialog/pantry-item-dialog';

type PantrySort = 'name' | 'expiry';

@Component({
  selector: 'app-pantry',
  standalone: false,
  styleUrl: './pantry.scss',
  templateUrl: './pantry.html',
})
export class Pantry {
  private readonly pantryService = inject(PantryService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  readonly columns = ['name', 'brand', 'quantity', 'expiry', 'actions'];
  readonly items = signal<PantryItem[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly search = signal('');
  readonly sort = signal<PantrySort>('expiry');

  readonly expiringCount = computed(() => this.items().filter((item) => item.expiringSoon).length);
  readonly expiredCount = computed(() => this.items().filter((item) => item.expired).length);

  readonly visible = computed(() => {
    const text = this.search().trim().toLowerCase();
    const list = this.items().filter(
      (item) =>
        !text ||
        item.ingredientName.toLowerCase().includes(text) ||
        (item.brand ?? '').toLowerCase().includes(text),
    );
    return [...list].sort((a, b) =>
      this.sort() === 'name'
        ? a.ingredientName.localeCompare(b.ingredientName, 'sr')
        : (a.expiryDate ?? '9999-12-31').localeCompare(b.expiryDate ?? '9999-12-31') ||
          a.ingredientName.localeCompare(b.ingredientName, 'sr'),
    );
  });

  constructor() {
    afterNextRender(() => this.load());
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.pantryService.getMine().subscribe({
      next: (items) => {
        this.items.set(items);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(toErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  add(): void {
    this.openDialog(null, 'Namirnica je dodata.');
  }

  edit(item: PantryItem): void {
    this.openDialog(item, 'Namirnica je izmenjena.');
  }

  remove(item: PantryItem): void {
    this.dialog
      .open<ConfirmDialog, ConfirmDialogData, boolean>(ConfirmDialog, {
        data: {
          title: 'Brisanje namirnice',
          message: `Da li ste sigurni da želite da uklonite "${item.ingredientName}" iz svojih namirnica?`,
          confirmText: 'Ukloni',
        },
      })
      .afterClosed()
      .pipe(
        filter((confirmed) => confirmed === true),
        switchMap(() => this.pantryService.delete(item.id)),
      )
      .subscribe({
        next: () => {
          this.items.update((items) => items.filter((candidate) => candidate.id !== item.id));
          this.snackBar.open('Namirnica je uklonjena.', 'U redu', { duration: 2500 });
        },
        error: (err: unknown) =>
          this.snackBar.open(toErrorMessage(err), 'U redu', { duration: 5000 }),
      });
  }

  private openDialog(item: PantryItem | null, message: string): void {
    this.dialog
      .open<PantryItemDialog, PantryItemDialogData, PantryItem>(PantryItemDialog, {
        data: { item },
        autoFocus: 'first-tabbable',
      })
      .afterClosed()
      .pipe(filter((saved): saved is PantryItem => !!saved))
      .subscribe((saved) => {
        this.items.update((items) =>
          item
            ? items.map((candidate) => (candidate.id === saved.id ? saved : candidate))
            : [saved, ...items],
        );
        this.snackBar.open(message, 'U redu', { duration: 2500 });
      });
  }
}
