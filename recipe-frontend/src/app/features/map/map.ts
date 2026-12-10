import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  ViewChild,
  inject,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormControl } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import type * as Leaflet from 'leaflet';
import {
  MapCoordinates,
  MapDisplayMode,
  MapLocationSuggestion,
  RecipeMapItem,
} from './models/recipe-map.model';
import { RecipeMapService } from './services/recipe-map.service';

@Component({
  selector: 'app-map',
  standalone: false,
  templateUrl: './map.html',
  styleUrl: './map.scss',
})
export class Map implements OnInit, AfterViewInit, OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly recipeMapService = inject(RecipeMapService);
  private readonly router = inject(Router);
  private readonly ngZone = inject(NgZone);
  private readonly cdr = inject(ChangeDetectorRef);

  @ViewChild('mapContainer') mapContainer?: ElementRef<HTMLDivElement>;

  mode: MapDisplayMode = 'ORIGIN';
  recipes: RecipeMapItem[] = [];
  locationSuggestions: MapLocationSuggestion[] = [];
  filteredSuggestions: MapLocationSuggestion[] = [];
  locationSearchControl = new FormControl<string | MapLocationSuggestion>('', {
    nonNullable: true,
  });

  loading = false;
  searchingLocation = false;
  errorMessage = '';

  private leafletLib: typeof Leaflet | null = null;
  private mapInstance: Leaflet.Map | null = null;
  private markersLayer: Leaflet.LayerGroup | null = null;
  private searchSub?: Subscription;

  ngOnInit(): void {
    this.searchSub = this.locationSearchControl.valueChanges.subscribe(
      (value: string | MapLocationSuggestion) => {
        this.filterSuggestions(value);
      }
    );
  }

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    void this.initMap();
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
    if (this.mapInstance) {
      this.mapInstance.remove();
      this.mapInstance = null;
    }
  }

  displaySuggestion(value: string | MapLocationSuggestion | null): string {
    if (!value) {
      return '';
    }
    return typeof value === 'string' ? value : value.label;
  }

  onModeChange(newMode: MapDisplayMode): void {
    if (this.mode === newMode) {
      return;
    }
    this.mode = newMode;
    this.locationSearchControl.setValue('');
    this.loadRecipes();
  }

  onSelectSuggestion(suggestion: MapLocationSuggestion): void {
    this.focusCoordinates(suggestion.latitude, suggestion.longitude, suggestion.zoom);
  }

  onSearchLocationSubmit(): void {
    const rawValue = this.locationSearchControl.value;
    if (typeof rawValue !== 'string') {
      this.focusCoordinates(rawValue.latitude, rawValue.longitude, rawValue.zoom);
      return;
    }

    const query = rawValue.trim();
    if (!query) {
      return;
    }

    const exactMatch = this.locationSuggestions.find(
      (item) => item.label.toLowerCase() === query.toLowerCase()
    );
    if (exactMatch) {
      this.focusCoordinates(exactMatch.latitude, exactMatch.longitude, exactMatch.zoom);
      return;
    }

    this.searchingLocation = true;
    this.errorMessage = '';
    this.cdr.markForCheck();

    this.recipeMapService.geocodeLocation(query).subscribe({
      next: (coords: MapCoordinates) => {
        this.searchingLocation = false;
        this.focusCoordinates(coords.latitude, coords.longitude, 6);
        this.cdr.markForCheck();
      },
      error: (err: { error?: { message?: string } }) => {
        this.searchingLocation = false;
        this.errorMessage = err?.error?.message || 'Tražena lokacija nije pronađena na mapi.';
        this.cdr.markForCheck();
      },
    });
  }

  clearLocationSearch(): void {
    this.locationSearchControl.setValue('');
    this.errorMessage = '';
    this.fitAllMarkers();
  }

  private async initMap(): Promise<void> {
    if (!this.mapContainer) {
      return;
    }

    const leafletModule = await import('leaflet');
    const L = (leafletModule.default ?? leafletModule) as typeof Leaflet;
    this.leafletLib = L;

    this.mapInstance = L.map(this.mapContainer.nativeElement, {
      center: [44.2, 18.5],
      zoom: 5,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap saradnici',
    }).addTo(this.mapInstance);

    this.mapInstance.on('popupopen', (event: Leaflet.PopupEvent) => {
      const popupEl = event.popup.getElement();
      const link = popupEl?.querySelector<HTMLAnchorElement>('.recipe-popup-link');
      const recipeIdAttr = link?.dataset['recipeId'];
      if (link && recipeIdAttr) {
        const recipeId = Number(recipeIdAttr);
        link.addEventListener('click', (clickEvent: MouseEvent) => {
          clickEvent.preventDefault();
          this.ngZone.run(() => {
            void this.router.navigate(['/recipes', recipeId]);
          });
        });
      }
    });

    this.markersLayer = L.layerGroup().addTo(this.mapInstance);
    this.loadRecipes();
  }

  private loadRecipes(): void {
    this.loading = true;
    this.errorMessage = '';
    this.cdr.markForCheck();

    this.recipeMapService.getMapRecipes(this.mode).subscribe({
      next: (items: RecipeMapItem[]) => {
        this.recipes = items;
        this.loading = false;
        this.buildLocationSuggestions();
        this.renderMarkers();
        this.cdr.markForCheck();
      },
      error: (err: { error?: { message?: string } }) => {
        this.loading = false;
        this.errorMessage = err?.error?.message || 'Greška pri učitavanju recepata na mapi.';
        this.cdr.markForCheck();
      },
    });
  }

  private buildLocationSuggestions(): void {
    const groups: Record<
      string,
      { label: string; type: 'Država' | 'Region'; lats: number[]; lons: number[]; zoom: number }
    > = {};

    const addPoint = (
      rawLabel: string | null,
      type: 'Država' | 'Region',
      lat: number,
      lon: number,
      zoom: number
    ) => {
      if (!rawLabel || !rawLabel.trim()) {
        return;
      }
      const clean = rawLabel.trim();
      const key = `${type}:${clean.toLowerCase()}`;
      if (!groups[key]) {
        groups[key] = { label: clean, type, lats: [], lons: [], zoom };
      }
      groups[key].lats.push(lat);
      groups[key].lons.push(lon);
    };

    for (const recipe of this.recipes) {
      if (this.mode === 'ORIGIN') {
        addPoint(recipe.originCountry, 'Država', recipe.latitude, recipe.longitude, 6);
        addPoint(recipe.originRegion, 'Region', recipe.latitude, recipe.longitude, 8);
      } else {
        addPoint(recipe.authorRegion, 'Region', recipe.latitude, recipe.longitude, 7);
      }
    }

    this.locationSuggestions = Object.values(groups)
      .map((g) => ({
        label: g.label,
        type: g.type,
        latitude: g.lats.reduce((a, b) => a + b, 0) / g.lats.length,
        longitude: g.lons.reduce((a, b) => a + b, 0) / g.lons.length,
        zoom: g.zoom,
        recipeCount: g.lats.length,
      }))
      .sort((a, b) => a.label.localeCompare(b.label, 'sr'));

    this.filterSuggestions(this.locationSearchControl.value);
  }

  private filterSuggestions(value: string | MapLocationSuggestion): void {
    const query = typeof value === 'string' ? value : value.label;
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      this.filteredSuggestions = [...this.locationSuggestions];
      return;
    }
    this.filteredSuggestions = this.locationSuggestions.filter((item) =>
      item.label.toLowerCase().includes(normalized)
    );
  }

  private focusCoordinates(latitude: number, longitude: number, zoom: number): void {
    if (!this.mapInstance) {
      return;
    }
    this.mapInstance.flyTo([latitude, longitude], zoom, { duration: 1.0 });
  }

  private fitAllMarkers(): void {
    const L = this.leafletLib;
    if (!L || !this.mapInstance || this.recipes.length === 0) {
      return;
    }
    const bounds: Leaflet.LatLngExpression[] = this.recipes.map((r) => [r.latitude, r.longitude]);
    this.mapInstance.fitBounds(L.latLngBounds(bounds), { padding: [45, 45], maxZoom: 7 });
  }

  private renderMarkers(): void {
    const L = this.leafletLib;
    if (!L || !this.mapInstance || !this.markersLayer) {
      return;
    }

    this.markersLayer.clearLayers();
    if (this.recipes.length === 0) {
      return;
    }

    const pinIcon = L.divIcon({
      className: 'recipe-map-pin-wrapper',
      html: '<div class="recipe-map-pin"></div>',
      iconSize: [28, 28],
      iconAnchor: [14, 28],
      popupAnchor: [0, -28],
    });

    const coordUsage: Record<string, number> = {};

    for (const recipe of this.recipes) {
      const key = `${recipe.latitude.toFixed(4)}:${recipe.longitude.toFixed(4)}`;
      const count = coordUsage[key] ?? 0;
      coordUsage[key] = count + 1;

      const angle = count * 1.1;
      const radius = count === 0 ? 0 : 0.06 * Math.ceil(count / 4);
      const lat = recipe.latitude + radius * Math.sin(angle);
      const lon = recipe.longitude + radius * Math.cos(angle);

      const marker = L.marker([lat, lon], { icon: pinIcon });
      marker.bindPopup(this.buildPopupHtml(recipe), { maxWidth: 280, minWidth: 240 });
      marker.addTo(this.markersLayer);
    }

    this.fitAllMarkers();
  }

  private buildPopupHtml(recipe: RecipeMapItem): string {
    const safeName = this.escapeHtml(recipe.name);
    const safeAuthor = recipe.authorUsername
      ? this.escapeHtml(recipe.authorUsername)
      : 'Nepoznat autor';
    const dishTypeHtml = recipe.dishType
      ? `<span class="recipe-popup-badge">${this.escapeHtml(recipe.dishType)}</span>`
      : '';

    const originParts = [recipe.originCity, recipe.originRegion, recipe.originCountry]
      .filter((part): part is string => Boolean(part && part.trim()))
      .map((part) => this.escapeHtml(part.trim()));
    const originText = originParts.length > 0 ? originParts.join(', ') : 'Nije navedeno';

    const authorRegionHtml =
      this.mode === 'AUTHOR' && recipe.authorRegion
        ? `<div class="recipe-popup-meta"><strong>Region autora:</strong> ${this.escapeHtml(recipe.authorRegion)}</div>`
        : '';

    const ratingHtml =
      recipe.averageRating !== null && recipe.ratingCount > 0
        ? `<div class="recipe-popup-rating">★ ${recipe.averageRating.toFixed(1)} <span>(${recipe.ratingCount})</span></div>`
        : '<div class="recipe-popup-rating muted">Bez ocena</div>';

    const imageHtml = recipe.mainImageUrl
      ? `<img class="recipe-popup-image" src="${this.escapeHtml(recipe.mainImageUrl)}" alt="${safeName}" />`
      : '<div class="recipe-popup-image-placeholder">Nema fotografije</div>';

    return `
      <div class="recipe-popup-card">
        ${imageHtml}
        <div class="recipe-popup-body">
          ${dishTypeHtml}
          <h3 class="recipe-popup-title">${safeName}</h3>
          <div class="recipe-popup-meta"><strong>Autor:</strong> ${safeAuthor}</div>
          <div class="recipe-popup-meta"><strong>Poreklo:</strong> ${originText}</div>
          ${authorRegionHtml}
          ${ratingHtml}
          <a class="recipe-popup-link" href="/recipes/${recipe.id}" data-recipe-id="${recipe.id}">
            Pogledaj recept →
          </a>
        </div>
      </div>
    `;
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}