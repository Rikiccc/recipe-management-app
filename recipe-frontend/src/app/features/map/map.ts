import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  PLATFORM_ID,
  ViewChild,
  inject,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import type * as Leaflet from 'leaflet';
import { MapDisplayMode, RecipeMapItem } from './models/recipe-map.model';
import { RecipeMapService } from './services/recipe-map.service';

@Component({
  selector: 'app-map',
  standalone: false,
  templateUrl: './map.html',
  styleUrl: './map.scss',
})
export class Map implements AfterViewInit, OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly recipeMapService = inject(RecipeMapService);

  @ViewChild('mapContainer') mapContainer?: ElementRef<HTMLDivElement>;

  mode: MapDisplayMode = 'ORIGIN';
  recipes: RecipeMapItem[] = [];
  loading = false;
  errorMessage = '';

  private leafletLib: typeof Leaflet | null = null;
  private mapInstance: Leaflet.Map | null = null;
  private markersLayer: Leaflet.LayerGroup | null = null;

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    void this.initMap();
  }

  ngOnDestroy(): void {
    if (this.mapInstance) {
      this.mapInstance.remove();
      this.mapInstance = null;
    }
  }

  onModeChange(newMode: MapDisplayMode): void {
    if (this.mode === newMode) {
      return;
    }
    this.mode = newMode;
    this.loadRecipes();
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

    this.markersLayer = L.layerGroup().addTo(this.mapInstance);
    this.loadRecipes();
  }

  private loadRecipes(): void {
    this.loading = true;
    this.errorMessage = '';

    this.recipeMapService.getMapRecipes(this.mode).subscribe({
      next: (items: RecipeMapItem[]) => {
        this.recipes = items;
        this.loading = false;
        this.renderMarkers();
      },
      error: (err: { error?: { message?: string } }) => {
        this.loading = false;
        this.errorMessage = err?.error?.message || 'Greška pri učitavanju recepata na mapi.';
      },
    });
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

    const bounds: Leaflet.LatLngExpression[] = [];
    const coordUsage = new Map<string, number>();

    for (const recipe of this.recipes) {
      const key = `${recipe.latitude.toFixed(4)}:${recipe.longitude.toFixed(4)}`;
      const count = coordUsage.get(key) ?? 0;
      coordUsage.set(key, count + 1);

      const angle = count * 1.1;
      const radius = count === 0 ? 0 : 0.06 * Math.ceil(count / 4);
      const lat = recipe.latitude + radius * Math.sin(angle);
      const lon = recipe.longitude + radius * Math.cos(angle);

      const marker = L.marker([lat, lon], { icon: pinIcon });
      const label = recipe.locationLabel ? this.escapeHtml(recipe.locationLabel) : 'Nepoznata lokacija';
      marker.bindPopup(
        `<strong>${this.escapeHtml(recipe.name)}</strong><br/><span>${label}</span>`
      );
      marker.addTo(this.markersLayer);
      bounds.push([lat, lon]);
    }

    if (bounds.length > 0) {
      this.mapInstance.fitBounds(L.latLngBounds(bounds), { padding: [45, 45], maxZoom: 7 });
    }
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