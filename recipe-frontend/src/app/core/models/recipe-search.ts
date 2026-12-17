export type RecipeSort = 'NEWEST' | 'NAME' | 'FASTEST';

export interface RecipeSearchCriteria {
  query?: string;
  mealTypeIds?: number[];
  dishTypeIds?: number[];
  dietTypeIds?: number[];
  preparationMethods?: string[];
  excludedAllergenIds?: number[];
  minTime?: number | null;
  maxTime?: number | null;
  sort?: RecipeSort;
}

export const METHODS_WITHOUT_REQUIRED_DURATION: string[] = ['Bez termičke obrade', 'Ostalo'];

export const PREPARATION_METHODS: string[] = [
  'Kuvanje',
  'Pečenje',
  'Prženje',
  'Dinstanje',
  'Grilovanje',
  'Pohovanje',
  'Kuvanje na pari',
  'Bez termičke obrade',
  'Ostalo',
];