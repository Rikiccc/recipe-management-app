export type MapDisplayMode = 'ORIGIN' | 'AUTHOR';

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
}