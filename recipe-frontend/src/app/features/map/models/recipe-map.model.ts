export type MapDisplayMode = 'ORIGIN' | 'AUTHOR';

export type ClusterTier = 'single' | 'small' | 'medium' | 'large';

export interface RecipeMapItem {
  id: number;
  name: string;
  authorId: number | null;
  authorUsername: string | null;
  dishType: string | null;
  originCountry: string | null;
  originRegion: string | null;
  originCity: string | null;
  authorRegion: string | null;
  locationLabel: string | null;
  latitude: number;
  longitude: number;
  mainImageUrl: string | null;
  averageRating: number | null;
  ratingCount: number;
  mealType: string | null;
  preparationTimeMinutes: number | null;
}

export interface RecipeMapFilters {
  dishType?: string;
  mealType?: string;
  country?: string;
  region?: string;
  maxPrepTime?: number | null;
  minRating?: number | null;
}

export interface RecipeMapFilterOptions {
  dishTypes: string[];
  mealTypes: string[];
  countries: string[];
  regions: string[];
}

export interface MapRecipeCluster {
  id: string;
  recipes: RecipeMapItem[];
  latitude: number;
  longitude: number;
  tier: ClusterTier;
}

export interface MapLocationSuggestion {
  label: string;
  type: 'Država' | 'Region';
  latitude: number;
  longitude: number;
  zoom: number;
  recipeCount: number;
}

export interface MapCoordinates {
  latitude: number;
  longitude: number;
}