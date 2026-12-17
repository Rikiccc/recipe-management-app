export interface Ingredient {
  id: number;
  name: string;
  category: string | null;
  defaultUnit: string;
  branded: boolean;
  allergens: string[];
}