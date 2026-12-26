import { Component, DestroyRef, computed, inject, input, model, signal } from '@angular/core';

const MAX_BYTES = 3 * 1024 * 1024;

@Component({
  selector: 'app-photo-picker',
  standalone: false,
  styleUrl: './photo-picker.scss',
  templateUrl: './photo-picker.html',
})
export class PhotoPicker {
  readonly files = model<File[]>([]);
  readonly existingCount = input(0);
  readonly max = input(5);

  readonly dragOver = signal(false);
  readonly error = signal<string | null>(null);
  private readonly urls = new Map<File, string>();

  readonly remaining = computed(() => this.max() - this.existingCount() - this.files().length);
  readonly previews = computed(() =>
    this.files().map((file) => ({ file, url: this.urlFor(file) })),
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.urls.forEach((url) => URL.revokeObjectURL(url)));
  }

  onSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.add(Array.from(input.files ?? []));
    input.value = '';
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(true);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
    this.add(Array.from(event.dataTransfer?.files ?? []));
  }

  remove(file: File): void {
    const url = this.urls.get(file);
    if (url) {
      URL.revokeObjectURL(url);
      this.urls.delete(file);
    }
    this.files.update((files) => files.filter((candidate) => candidate !== file));
  }

  private add(selected: File[]): void {
    this.error.set(null);
    const accepted: File[] = [];
    for (const file of selected) {
      if (!file.type.startsWith('image/')) {
        this.error.set('Dozvoljene su samo slike (JPG, PNG, WEBP, GIF).');
        continue;
      }
      if (file.size > MAX_BYTES) {
        this.error.set('Slika može imati najviše 3 MB.');
        continue;
      }
      if (accepted.length >= this.remaining()) {
        this.error.set(`Komentar može imati najviše ${this.max()} fotografija.`);
        break;
      }
      accepted.push(file);
    }
    if (accepted.length) {
      this.files.update((files) => [...files, ...accepted]);
    }
  }

  private urlFor(file: File): string {
    let url = this.urls.get(file);
    if (!url) {
      url = URL.createObjectURL(file);
      this.urls.set(file, url);
    }
    return url;
  }
}
