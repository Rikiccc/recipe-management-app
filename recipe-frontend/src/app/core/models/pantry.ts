export interface PantryItem {
  id: number;
  ingredientId: number;
  ingredientName: string;
  category: string | null;
  brand: string | null;
  quantity: number | null;
  unit: string | null;
  expiryDate: string | null;
  expiringSoon: boolean;
  expired: boolean;
}

export interface PantryItemRequest {
  ingredientId: number;
  brand: string | null;
  quantity: number | null;
  unit: string | null;
  expiryDate: string | null;
}

export const MEASUREMENT_UNITS: string[] = [
  'g',
  'kg',
  'ml',
  'l',
  'kom',
  'kašika',
  'kašičica',
  'šolja',
  'prstohvat',
];
