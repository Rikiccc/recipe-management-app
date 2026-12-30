import {
  Component,
  DestroyRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute } from '@angular/router';
import {
  EMPTY,
  Observable,
  catchError,
  concat,
  filter,
  forkJoin,
  map,
  of,
  switchMap,
  toArray,
} from 'rxjs';
import { AuthService } from '../../../core/auth';
import { CommentPhoto, CommentSort, RecipeComment } from '../../../core/models';
import { toErrorMessage } from '../../../core/services/api-error.util';
import { CommentService } from '../../../core/services/comment.service';
import {
  ConfirmDialog,
  ConfirmDialogData,
} from '../../../shared/components/confirm-dialog/confirm-dialog';
import {
  ReportDialog,
  ReportDialogData,
} from '../../../shared/components/report-dialog/report-dialog';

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
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  /** Komentar na koji treba skrolovati kada se lista učita (iz linka notifikacije). */
  private anchor: string | null = null;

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

  readonly newPhotos = signal<File[]>([]);
  readonly editPhotos = signal<File[]>([]);
  readonly removedPhotoIds = signal<number[]>([]);
  private failedUploads = 0;

  readonly loggedIn = computed(() => this.auth.user() !== null);
  readonly total = computed(() => countAll(this.items()));

  constructor() {
    afterNextRender(() => {
      let first = true;
      this.route.fragment.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((fragment) => {
        this.anchor = fragment?.startsWith('comment-') ? fragment : null;
        if (first || this.anchor) {
          this.load();
        }
        first = false;
      });
    });
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.comments.list(this.recipeId(), this.sort()).subscribe({
      next: (items) => {
        this.items.set(items);
        this.loading.set(false);
        this.scrollToAnchor();
      },
      error: (err: unknown) => {
        this.error.set(toErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  private scrollToAnchor(): void {
    const anchor = this.anchor;
    if (!anchor) {
      return;
    }
    this.anchor = null;
    // Čeka se da se komentari iscrtaju.
    setTimeout(() =>
      document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
    );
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

  canReport(comment: RecipeComment): boolean {
    return this.loggedIn() && !this.canEdit(comment);
  }

  report(comment: RecipeComment): void {
    this.openReport({
      targetType: 'COMMENT',
      targetId: comment.id,
      targetTitle: `komentar korisnika ${comment.authorUsername}`,
    });
  }

  reportPhoto(comment: RecipeComment, photo: CommentPhoto): void {
    this.openReport({
      targetType: 'PHOTO',
      targetId: photo.id,
      targetTitle: `fotografiju korisnika ${comment.authorUsername}`,
    });
  }

  isRemoved(photo: CommentPhoto): boolean {
    return this.removedPhotoIds().includes(photo.id);
  }

  toggleRemoved(photo: CommentPhoto): void {
    this.removedPhotoIds.update((ids) =>
      ids.includes(photo.id) ? ids.filter((id) => id !== photo.id) : [...ids, photo.id],
    );
  }

  keptPhotos(comment: RecipeComment): number {
    return comment.photos.filter((photo) => !this.isRemoved(photo)).length;
  }

  post(): void {
    if (this.newComment.invalid) {
      this.newComment.markAsTouched();
      return;
    }
    this.run(
      this.withPhotos(
        this.comments.create(this.recipeId(), this.newComment.value.trim()),
        this.newPhotos(),
      ),
      'Komentar je objavljen.',
      () => {
        this.newComment.reset();
        this.newPhotos.set([]);
      },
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
    this.editPhotos.set([]);
    this.removedPhotoIds.set([]);
    this.editingId.set(comment.id);
  }

  saveEdit(comment: RecipeComment): void {
    if (this.edit.invalid) {
      this.edit.markAsTouched();
      return;
    }
    const removed = this.removedPhotoIds();
    const updated = this.comments
      .update(comment.id, this.edit.value.trim())
      .pipe(
        switchMap((saved) =>
          removed.length
            ? forkJoin(removed.map((photoId) => this.comments.deletePhoto(saved.id, photoId))).pipe(
                map(() => saved),
              )
            : of(saved),
        ),
      );
    this.run(this.withPhotos(updated, this.editPhotos()), 'Komentar je izmenjen.', () => {
      this.editingId.set(null);
      this.editPhotos.set([]);
      this.removedPhotoIds.set([]);
    });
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

  private openReport(data: ReportDialogData): void {
    this.dialog.open<ReportDialog, ReportDialogData>(ReportDialog, { data, width: '480px' });
  }

  private withPhotos(request: Observable<RecipeComment>, files: File[]): Observable<RecipeComment> {
    return request.pipe(
      switchMap((comment) =>
        files.length
          ? concat(
              ...files.map((file) =>
                this.comments.uploadPhoto(comment.id, file).pipe(
                  catchError(() => {
                    this.failedUploads++;
                    return EMPTY;
                  }),
                ),
              ),
            ).pipe(
              toArray(),
              map(() => comment),
            )
          : of(comment),
      ),
    );
  }

  private run(request: Observable<unknown>, message: string, after: () => void): void {
    this.failedUploads = 0;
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
    const failed = this.failedUploads;
    this.snackBar.open(
      failed ? `${message} Nije otpremljeno fotografija: ${failed}.` : message,
      'U redu',
      { duration: failed ? 5000 : 2500 },
    );
    this.load();
  }

  private fail(err: unknown): void {
    this.busy.set(false);
    this.snackBar.open(toErrorMessage(err), 'U redu', { duration: 5000 });
  }
}