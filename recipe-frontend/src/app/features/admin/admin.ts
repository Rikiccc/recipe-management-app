import { AfterViewInit, Component, OnInit, ViewChild, inject } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatSort } from '@angular/material/sort';
import { MatPaginator } from '@angular/material/paginator';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import {
  AdminLookupService,
  LookupCategoryKey,
  LookupItem
} from './services/admin-lookup.service';
import { LookupDialog, LookupDialogData } from './lookup-dialog/lookup-dialog';
import { ConfirmDialog } from '../../shared/components/confirm-dialog/confirm-dialog';

interface LookupTab {
  key: LookupCategoryKey;
  label: string;
  singularLabel: string;
}

@Component({
  selector: 'app-admin',
  standalone: false,
  templateUrl: './admin.html',
  styleUrl: './admin.scss'
})
export class Admin implements OnInit, AfterViewInit {
  private readonly adminLookupService = inject(AdminLookupService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  readonly tabs: LookupTab[] = [
    { key: 'meal-types', label: 'Meal Types', singularLabel: 'Meal Type' },
    { key: 'dish-types', label: 'Dish Types', singularLabel: 'Dish Type' },
    { key: 'diet-types', label: 'Diet Types', singularLabel: 'Diet Type' },
    {
      key: 'ingredient-categories',
      label: 'Ingredient Categories',
      singularLabel: 'Ingredient Category'
    },
    { key: 'allergens', label: 'Allergens', singularLabel: 'Allergen' }
  ];

  selectedTabIndex = 0;
  displayedColumns: string[] = ['id', 'name', 'actions'];
  dataSource = new MatTableDataSource<LookupItem>([]);
  searchValue = '';
  loading = false;

  @ViewChild(MatSort) sort!: MatSort;
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  get currentTab(): LookupTab {
    return this.tabs[this.selectedTabIndex];
  }

  ngOnInit(): void {
    this.dataSource.filterPredicate = (item: LookupItem, filter: string): boolean =>
      item.name.toLowerCase().includes(filter) || item.id.toString().includes(filter);
    this.loadCurrentTabData();
  }

  ngAfterViewInit(): void {
    this.dataSource.sort = this.sort;
    this.dataSource.paginator = this.paginator;
  }

  onTabChange(index: number): void {
    this.selectedTabIndex = index;
    this.searchValue = '';
    this.dataSource.filter = '';
    if (this.paginator) {
      this.paginator.firstPage();
    }
    this.loadCurrentTabData();
  }

  applyFilter(value: string): void {
    this.searchValue = value;
    this.dataSource.filter = value.trim().toLowerCase();
    if (this.paginator) {
      this.paginator.firstPage();
    }
  }

  loadCurrentTabData(): void {
    this.loading = true;
    this.adminLookupService.getAll(this.currentTab.key).subscribe({
      next: (items: LookupItem[]) => {
        this.dataSource.data = items;
        this.loading = false;
      },
      error: (err: { error?: { message?: string } }) => {
        this.loading = false;
        this.showMessage(err?.error?.message || 'Failed to load lookup items.');
      }
    });
  }

  openCreateDialog(): void {
    const dialogData: LookupDialogData = {
      mode: 'create',
      categoryLabel: this.currentTab.singularLabel
    };

    const dialogRef = this.dialog.open(LookupDialog, {
      width: '400px',
      data: dialogData
    });

    dialogRef.afterClosed().subscribe((name?: string) => {
      if (!name) {
        return;
      }
      this.adminLookupService.create(this.currentTab.key, name).subscribe({
        next: () => {
          this.showMessage('Item created successfully.');
          this.loadCurrentTabData();
        },
        error: (err: { error?: { message?: string } }) => {
          this.showMessage(err?.error?.message || 'Failed to create item.');
        }
      });
    });
  }

  openEditDialog(item: LookupItem): void {
    const dialogData: LookupDialogData = {
      mode: 'edit',
      categoryLabel: this.currentTab.singularLabel,
      initialName: item.name
    };

    const dialogRef = this.dialog.open(LookupDialog, {
      width: '400px',
      data: dialogData
    });

    dialogRef.afterClosed().subscribe((name?: string) => {
      if (!name) {
        return;
      }
      this.adminLookupService.update(this.currentTab.key, item.id, name).subscribe({
        next: () => {
          this.showMessage('Item updated successfully.');
          this.loadCurrentTabData();
        },
        error: (err: { error?: { message?: string } }) => {
          this.showMessage(err?.error?.message || 'Failed to update item.');
        }
      });
    });
  }

  deleteItem(item: LookupItem): void {
    const dialogRef = this.dialog.open(ConfirmDialog, {
      width: '400px',
      data: {
        title: 'Potvrda brisanja',
        message: `Da li ste sigurni da želite da obrišete "${item.name}"?`,
        confirmText: 'Obriši',
        cancelText: 'Otkaži'
      }
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (!confirmed) {
        return;
      }
      this.adminLookupService.delete(this.currentTab.key, item.id).subscribe({
        next: () => {
          this.showMessage('Item deleted successfully.');
          this.loadCurrentTabData();
        },
        error: (err: { error?: { message?: string } }) => {
          this.showMessage(err?.error?.message || 'Failed to delete item.');
        }
      });
    });
  }

  private showMessage(message: string): void {
    this.snackBar.open(message, 'Close', { duration: 3500 });
  }
}