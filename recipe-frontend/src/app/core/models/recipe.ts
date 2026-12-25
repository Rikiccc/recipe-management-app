import { PreparationMethod } from './preparation-method';

/** RecipeSummaryDto. */
export interface RecipeSummary {
  id: number;
  name: string;
  authorId: number;
  authorUsername: string;
  mealType: string | null;
  dishType: string | null;
  dietType: string | null;
  allergens: string[];
  servings: number;
  preparationTimeMinutes: number;
  mainImageUrl: string | null;
  averageRating: number | null;
  ratingCount: number;
  createdAt: string;
}

/** One ingredient line of a recipe (RecipeIngredientDto). Quantity and unit are null for "to taste". */
export interface RecipeIngredient {
  ingredientId: number;
  name: string;
  category: string | null;
  quantity: number | null;
  unit: string | null;
  branded: boolean;
}

/** Preparation step (PreparationStepDto), the backend sends steps sorted by stepNumber. */
export interface PreparationStep {
  stepNumber: number;
  title: string | null;
  description: string;
  preparationMethod: PreparationMethod | null;
  durationMinutes: number | null;
  /** Full URLs of the step photographs, in display order. */
  photoUrls: string[];
}

/** Full recipe for the details page (RecipeDetailDto). */
export interface RecipeDetail extends RecipeSummary {
  description: string | null;
  ingredients: RecipeIngredient[];
  steps: PreparationStep[];
  mealTypeId: number | null;
  dishTypeId: number | null;
  dietTypeId: number | null;
  story: string | null;
  videoUrl: string | null;
  originCountry: string | null;
  originRegion: string | null;
  originCity: string | null;
}

export interface RecipeIngredientRequest {
  ingredientId: number;
  quantity: number | null;
  unit: string | null;
}

export interface PreparationStepRequest {
  title: string | null;
  description: string;
  preparationMethod: PreparationMethod;
  durationMinutes: number | null;
  /** Already uploaded photographs of this step that stay on it. New files are uploaded after saving. */
  photoUrls: string[];
}

export interface RecipeRequest {
  name: string;
  description: string | null;
  mealTypeId: number;
  dishTypeId: number;
  dietTypeId: number | null;
  servings: number;
  preparationTimeMinutes: number;
  ingredients: RecipeIngredientRequest[];
  steps: PreparationStepRequest[];
  story: string | null;
  videoUrl: string | null;
  originCountry: string | null;
  originRegion: string | null;
  originCity: string | null;
}

/** Recipes that User can prepare along with missing ingredients */
export interface PreparableRecipe {
  recipe: RecipeSummary;
  missingIngredients: string[];
  totalIngredients: number;
}