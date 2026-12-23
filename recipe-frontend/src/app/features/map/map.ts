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
import { FormControl, FormGroup } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import type * as Leaflet from 'leaflet';
import {
  MapCoordinates,
  MapDisplayMode,
  MapLocationSuggestion,
  MapRecipeCluster,
  RecipeMapFilterOptions,
  RecipeMapFilters,
  RecipeMapItem,
} from './models/recipe-map.model';
import { RecipeMapService } from './services/recipe-map.service';
import { DETAIL_ZOOM_THRESHOLD, clusterRecipesByZoom } from './utils/map-cluster.util';

interface SelectOption<T> {
  label: string;
  value: T;
}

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

  readonly detailZoomThreshold = DETAIL_ZOOM_THRESHOLD;

  readonly prepTimeOptions: readonly SelectOption<number>[] = [
    { label: 'Do 15 min', value: 15 },
    { label: 'Do 30 min', value: 30 },
    { label: 'Do 45 min', value: 45 },
    { label: 'Do 60 min', value: 60 },
    { label: 'Do 90 min', value: 90 },
    { label: 'Do 120 min', value: 120 },
    { label: 'Do 180 min', value: 180 },
  ];

  readonly ratingOptions: readonly SelectOption<number>[] = [
    { label: '2.0+ ★', value: 2 },
    { label: '3.0+ ★', value: 3 },
    { label: '3.5+ ★', value: 3.5 },
    { label: '4.0+ ★', value: 4 },
    { label: '4.5+ ★', value: 4.5 },
    { label: '5.0 ★', value: 5 },
  ];

  mode: MapDisplayMode = 'ORIGIN';
  recipes: RecipeMapItem[] = [];
  visibleZoomedRecipes: RecipeMapItem[] = [];
  highlightedRecipeId: number | null = null;
  currentZoom = 5;
  hasLoadedOnce = false;

  filterOptions: RecipeMapFilterOptions = {
    dishTypes: [],
    mealTypes: [],
    countries: [],
    regions: [],
  };

  filterForm = new FormGroup({
    dishType: new FormControl('', { nonNullable: true }),
    mealType: new FormControl('', { nonNullable: true }),
    country: new FormControl('', { nonNullable: true }),
    region: new FormControl('', { nonNullable: true }),
    maxPrepTime: new FormControl<number | null>(null),
    minRating: new FormControl<number | null>(null),
  });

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
  private filterFormSub?: Subscription;
  private recipesSub?: Subscription;
  private filterOptionsSub?: Subscription;

  get isDetailedZoom(): boolean {
    return this.currentZoom >= this.detailZoomThreshold;
  }

  get activeFilterCount(): number {
    const raw = this.filterForm.getRawValue();
    let count = 0;
    if (raw.dishType) count++;
    if (raw.mealType) count++;
    if (raw.country) count++;
    if (raw.region) count++;
    if (raw.maxPrepTime !== null) count++;
    if (raw.minRating !== null) count++;
    return count;
  }

  ngOnInit(): void {
    this.searchSub = this.locationSearchControl.valueChanges.subscribe(
      (value: string | MapLocationSuggestion) => {
        this.filterSuggestions(value);
      }
    );

    this.filterFormSub = this.filterForm.valueChanges.subscribe(() => {
      this.loadRecipes();
    });
  }

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    void this.initMap();
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
    this.filterFormSub?.unsubscribe();
    this.recipesSub?.unsubscribe();
    this.filterOptionsSub?.unsubscribe();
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
    this.filterForm.patchValue({ region: '' }, { emitEvent: false });
    this.loadFilterOptions();
    this.loadRecipes();
  }

  resetFilters(): void {
    this.filterForm.reset(
      {
        dishType: '',
        mealType: '',
        country: '',
        region: '',
        maxPrepTime: null,
        minRating: null,
      },
      { emitEvent: false }
    );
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

  openRecipe(recipeId: number): void {
    void this.router.navigate(['/recipes', recipeId]);
  }

  onHighlightRecipe(recipeId: number | null): void {
    if (this.highlightedRecipeId === recipeId) {
      return;
    }
    this.highlightedRecipeId = recipeId;
    if (this.isDetailedZoom) {
      this.renderMarkers();
    }
  }

  formatOrigin(recipe: RecipeMapItem): string {
    const parts = [recipe.originCity, recipe.originRegion, recipe.originCountry].filter(
      (part): part is string => Boolean(part && part.trim())
    );
    return parts.length > 0 ? parts.join(', ') : 'Nije navedeno';
  }

  private buildActiveFilters(): RecipeMapFilters {
    const raw = this.filterForm.getRawValue();
    return {
      dishType: raw.dishType || undefined,
      mealType: raw.mealType || undefined,
      country: raw.country || undefined,
      region: raw.region || undefined,
      maxPrepTime: raw.maxPrepTime,
      minRating: raw.minRating,
    };
  }

  private loadFilterOptions(): void {
    this.filterOptionsSub?.unsubscribe();
    this.filterOptionsSub = this.recipeMapService.getFilterOptions(this.mode).subscribe({
      next: (options: RecipeMapFilterOptions) => {
        this.filterOptions = options;
        this.cdr.markForCheck();
      },
      error: () => {
        this.filterOptions = {
          dishTypes: [],
          mealTypes: [],
          countries: [],
          regions: [],
        };
        this.cdr.markForCheck();
      },
    });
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
    this.currentZoom = this.mapInstance.getZoom();

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap saradnici',
    }).addTo(this.mapInstance);

    this.mapInstance.on('zoomend', () => {
      this.ngZone.run(() => {
        if (!this.mapInstance) {
          return;
        }
        this.currentZoom = this.mapInstance.getZoom();
        this.renderMarkers();
        this.updateVisibleZoomedRecipes();
        this.cdr.markForCheck();
      });
    });

    this.mapInstance.on('moveend', () => {
      this.ngZone.run(() => {
        this.updateVisibleZoomedRecipes();
        this.cdr.markForCheck();
      });
    });

    this.mapInstance.on('popupopen', (event: Leaflet.PopupEvent) => {
      const popupEl = event.popup.getElement();
      const card = popupEl?.querySelector<HTMLElement>('.recipe-popup-card');
      const recipeIdAttr = card?.dataset['recipeId'];
      if (card && recipeIdAttr) {
        const recipeId = Number(recipeIdAttr);
        card.addEventListener('click', (clickEvent: MouseEvent) => {
          clickEvent.preventDefault();
          this.ngZone.run(() => {
            this.openRecipe(recipeId);
          });
        });
      }
    });

    this.markersLayer = L.layerGroup().addTo(this.mapInstance);
    this.loadFilterOptions();
    this.loadRecipes();
  }

  private loadRecipes(): void {
    this.recipesSub?.unsubscribe();
    this.loading = true;
    this.errorMessage = '';
    this.cdr.markForCheck();

    const filters = this.buildActiveFilters();
    this.recipesSub = this.recipeMapService.getMapRecipes(this.mode, filters).subscribe({
      next: (items: RecipeMapItem[]) => {
        this.recipes = items;
        this.hasLoadedOnce = true;
        this.loading = false;
        this.buildLocationSuggestions();
        if (items.length > 0) {
          this.fitAllMarkers();
        }
        this.renderMarkers();
        this.updateVisibleZoomedRecipes();
        this.cdr.markForCheck();
      },
      error: (err: { error?: { message?: string } }) => {
        this.loading = false;
        this.hasLoadedOnce = true;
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
        addPoint(recipe.originRegion, 'Region', recipe.latitude, recipe.longitude, 9);
      } else {
        addPoint(recipe.authorRegion, 'Region', recipe.latitude, recipe.longitude, 9);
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
    this.mapInstance.fitBounds(L.latLngBounds(bounds), { padding: [45, 45], maxZoom: 6 });
  }

  private updateVisibleZoomedRecipes(): void {
    if (!this.mapInstance || !this.isDetailedZoom) {
      this.visibleZoomedRecipes = [];
      return;
    }
    const bounds = this.mapInstance.getBounds();
    this.visibleZoomedRecipes = this.recipes.filter((recipe) =>
      bounds.contains([recipe.latitude, recipe.longitude])
    );
  }

  private renderMarkers(): void {
    const L = this.leafletLib;
    const map = this.mapInstance;
    if (!L || !map || !this.markersLayer) {
      return;
    }

    this.markersLayer.clearLayers();
    if (this.recipes.length === 0) {
      return;
    }

    const clusters = clusterRecipesByZoom(this.recipes, this.currentZoom, (lat, lon) => {
      const pt = map.latLngToLayerPoint([lat, lon]);
      return { x: pt.x, y: pt.y };
    });

    const coordUsage: Record<string, number> = {};

    for (const cluster of clusters) {
      if (cluster.tier === 'single') {
        const recipe = cluster.recipes[0];
        this.addSingleRecipeMarker(L, recipe, coordUsage);
      } else {
        this.addClusterMarker(L, cluster);
      }
    }
  }

  private addSingleRecipeMarker(
    L: typeof Leaflet,
    recipe: RecipeMapItem,
    coordUsage: Record<string, number>
  ): void {
    if (!this.markersLayer) {
      return;
    }

    const key = `${recipe.latitude.toFixed(4)}:${recipe.longitude.toFixed(4)}`;
    const count = coordUsage[key] ?? 0;
    coordUsage[key] = count + 1;

    const angle = count * 1.1;
    const radius = count === 0 ? 0 : 0.035 * Math.ceil(count / 4);
    const lat = recipe.latitude + radius * Math.sin(angle);
    const lon = recipe.longitude + radius * Math.cos(angle);

    const isHighlighted = this.highlightedRecipeId === recipe.id;
    const pinIcon = L.divIcon({
      className: 'recipe-map-pin-wrapper',
      html: `<div class="recipe-map-pin ${isHighlighted ? 'is-highlighted' : ''}"></div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 28],
      popupAnchor: [0, -28],
    });

    const marker = L.marker([lat, lon], { icon: pinIcon });
    marker.bindPopup(this.buildPopupHtml(recipe), { maxWidth: 280, minWidth: 240 });
    marker.addTo(this.markersLayer);
  }

  private addClusterMarker(L: typeof Leaflet, cluster: MapRecipeCluster): void {
    if (!this.markersLayer || !this.mapInstance) {
      return;
    }

    const count = cluster.recipes.length;
    const sizeByTier: Record<MapRecipeCluster['tier'], number> = {
      single: 28,
      small: 40,
      medium: 48,
      large: 56,
    };
    const size = sizeByTier[cluster.tier];
    const word = this.pluralizeRecipes(count);

    const clusterIcon = L.divIcon({
      className: 'recipe-cluster-wrapper',
      html: `
        <div class="recipe-cluster-badge cluster-${cluster.tier}" style="width:${size}px;height:${size}px;">
          <span class="cluster-count">${count}</span>
          <span class="cluster-word">${word}</span>
        </div>
      `,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
    });

    const marker = L.marker([cluster.latitude, cluster.longitude], { icon: clusterIcon });
    const sampleNames = cluster.recipes
      .slice(0, 3)
      .map((r) => this.escapeHtml(r.name))
      .join(', ');
    const moreSuffix = count > 3 ? ` i još ${count - 3}` : '';
    marker.bindTooltip(
      `<strong>${count} ${word}</strong><br/>${sampleNames}${moreSuffix}<br/><em>Kliknite za uvećanje</em>`,
      { direction: 'top', offset: [0, -size / 2] }
    );

    marker.on('click', () => {
      this.ngZone.run(() => {
        this.zoomIntoCluster(L, cluster);
      });
    });

    marker.addTo(this.markersLayer);
  }

  private zoomIntoCluster(L: typeof Leaflet, cluster: MapRecipeCluster): void {
    if (!this.mapInstance) {
      return;
    }

    const bounds = L.latLngBounds(
      cluster.recipes.map((r) => [r.latitude, r.longitude] as Leaflet.LatLngExpression)
    );
    const center = bounds.getCenter();

    if (bounds.getNorthEast().equals(bounds.getSouthWest())) {
      const targetZoom = Math.max(this.detailZoomThreshold, this.currentZoom + 3);
      this.mapInstance.flyTo(center, targetZoom, { duration: 0.8 });
      return;
    }

    const boundsZoom = this.mapInstance.getBoundsZoom(bounds, false, L.point(70, 70));
    const targetZoom = Math.min(11, Math.max(boundsZoom, this.currentZoom + 2));
    this.mapInstance.flyTo(center, targetZoom, { duration: 0.8 });
  }

  private pluralizeRecipes(count: number): string {
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod10 === 1 && mod100 !== 11) {
      return 'recept';
    }
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
      return 'recepta';
    }
    return 'recepata';
  }

  private buildPopupHtml(recipe: RecipeMapItem): string {
    const safeName = this.escapeHtml(recipe.name);
    const safeAuthor = recipe.authorUsername
      ? this.escapeHtml(recipe.authorUsername)
      : 'Nepoznat autor';
    const dishTypeHtml = recipe.dishType
      ? `<span class="recipe-popup-badge">${this.escapeHtml(recipe.dishType)}</span>`
      : '';
    const mealTypeHtml = recipe.mealType
      ? `<div class="recipe-popup-meta"><strong>Obrok:</strong> ${this.escapeHtml(recipe.mealType)}</div>`
      : '';
    const prepTimeHtml =
      recipe.preparationTimeMinutes !== null
        ? `<div class="recipe-popup-meta"><strong>Vreme pripreme:</strong> ${recipe.preparationTimeMinutes} min</div>`
        : '';
    const originText = this.escapeHtml(this.formatOrigin(recipe));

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
      <div class="recipe-popup-card" data-recipe-id="${recipe.id}" role="button" tabindex="0">
        ${imageHtml}
        <div class="recipe-popup-body">
          ${dishTypeHtml}
          <h3 class="recipe-popup-title">${safeName}</h3>
          <div class="recipe-popup-meta"><strong>Autor:</strong> ${safeAuthor}</div>
          ${mealTypeHtml}
          <div class="recipe-popup-meta"><strong>Poreklo:</strong> ${originText}</div>
          ${authorRegionHtml}
          ${prepTimeHtml}
          ${ratingHtml}
          <a class="recipe-popup-link" href="/recipes/${recipe.id}">
            Otvori recept →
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