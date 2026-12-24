import { Component, afterNextRender, computed, inject, input, signal } from '@angular/core';
import { FormControl, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable, filter, switchMap } from 'rxjs';
import { AuthService } from '../../../core/auth';
import { CommentSort, RecipeComment } from '../../../core/models';
import { toErrorMessage } from '../../../core/services/api-error.util';
import { CommentService } from '../../../core/services/comment.service';
import {
  ConfirmDialog,
  ConfirmDialogData,
} from '../../../shared/components/confirm-dialog/confirm-dialog';

const MAX_LENGTH = 2000;

function countAll(comments: RecipeComment[]): number {
  return comments.reduce((sum, comment) => sum + 1 + countAll(comment.replies), 0);
}

function textControl(): FormControl<string> {
  return new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(MAX_LENGTH), Validators.pattern(/\S/)],
  });
}

@Component({
  selector: 'app-recipe-comments',
  standalone: false,
  styleUrl: './recipe-comments.scss',
  templateUrl: './recipe-comments.html',
})
export class RecipeComments {
  private readonly comments = inject(CommentService);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  readonly recipeId = input.required<number>();

  readonly maxLength = MAX_LENGTH;
  readonly sortOptions: { value: CommentSort; label: string }[] = [
    { value: 'NEWEST', label: 'Najnoviji' },
    { value: 'OLDEST', label: 'Najstariji' },
  ];

  readonly items = signal<RecipeComment[]>([]);
  readonly sort = signal<CommentSort>('NEWEST');
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly busy = signal(false);

  readonly replyingTo = signal<number | null>(null);
  readonly editingId = signal<number | null>(null);

  readonly newComment = textControl();
  readonly reply = textControl();
  readonly edit = textControl();

  readonly loggedIn = computed(() => this.auth.user() !== null);
  readonly total = computed(() => countAll(this.items()));

  constructor() {
    afterNextRender(() => this.load());
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.comments.list(this.recipeId(), this.sort()).subscribe({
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

  changeSort(sort: CommentSort): void {
    if (sort !== this.sort()) {
      this.sort.set(sort);
      this.load();
    }
  }

  canEdit(comment: RecipeComment): boolean {
    return this.auth.user()?.id === comment.authorId;
  }

  canDelete(comment: RecipeComment): boolean {
    return this.canEdit(comment) || this.auth.isAdmin();
  }

  post(): void {
    if (this.newComment.invalid) {
      this.newComment.markAsTouched();
      return;
    }
    this.run(
      this.comments.create(this.recipeId(), this.newComment.value.trim()),
      'Komentar je objavljen.',
      () => this.newComment.reset(),
    );
  }

  startReply(comment: RecipeComment): void {
    this.editingId.set(null);
    this.reply.reset();
    this.replyingTo.set(comment.id);
  }

  sendReply(comment: RecipeComment): void {
    if (this.reply.invalid) {
      this.reply.markAsTouched();
      return;
    }
    this.run(
      this.comments.create(this.recipeId(), this.reply.value.trim(), comment.id),
      'Odgovor je objavljen.',
      () => this.replyingTo.set(null),
    );
  }

  startEdit(comment: RecipeComment): void {
    this.replyingTo.set(null);
    this.edit.setValue(comment.text);
    this.editingId.set(comment.id);
  }

  saveEdit(comment: RecipeComment): void {
    if (this.edit.invalid) {
      this.edit.markAsTouched();
      return;
    }
    this.run(
      this.comments.update(comment.id, this.edit.value.trim()),
      'Komentar je izmenjen.',
      () => this.editingId.set(null),
    );
  }

  cancel(): void {
    this.replyingTo.set(null);
    this.editingId.set(null);
  }

  remove(comment: RecipeComment): void {
    const replies = countAll(comment.replies);
    const message = replies
      ? `Da li ste sigurni da želite da obrišete komentar? Biće obrisani i odgovori na njega (${replies}).`
      : 'Da li ste sigurni da želite da obrišete komentar?';
    this.dialog
      .open<ConfirmDialog, ConfirmDialogData, boolean>(ConfirmDialog, {
        data: { title: 'Brisanje komentara', message, confirmText: 'Obriši' },
      })
      .afterClosed()
      .pipe(
        filter((confirmed) => confirmed === true),
        switchMap(() => {
          this.busy.set(true);
          return this.comments.delete(comment.id);
        }),
      )
      .subscribe({
        next: () => this.done('Komentar je obrisan.'),
        error: (err: unknown) => this.fail(err),
      });
  }

  private run(request: Observable<unknown>, message: string, after: () => void): void {
    this.busy.set(true);
    request.subscribe({
      next: () => {
        after();
        this.done(message);
      },
      error: (err: unknown) => this.fail(err),
    });
  }

  private done(message: string): void {
    this.busy.set(false);
    this.snackBar.open(message, 'U redu', { duration: 2500 });
    this.load();
  }

  private fail(err: unknown): void {
    this.busy.set(false);
    this.snackBar.open(toErrorMessage(err), 'U redu', { duration: 5000 });
  }
}
