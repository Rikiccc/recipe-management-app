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
  preparationMethod: string | null;
  durationMinutes: number | null;
}

/** Full recipe for the details page (RecipeDetailDto). */
export interface RecipeDetail extends RecipeSummary {
  description: string | null;
  ingredients: RecipeIngredient[];
  steps: PreparationStep[];
}

/** Recipes that User can prepare along with missing ingredients */
export interface PreparableRecipe {
  recipe: RecipeSummary;
  missingIngredients: string[];
}