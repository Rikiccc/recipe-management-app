import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { Page, PreparableRecipe } from '../models';
import { RecipeService } from './recipe.service';

/**
 * 
 * Test data of the logged in user
 * It will be changed with the real ingredients (functionality 10)
 * 
 */
const TEST_PANTRY: readonly string[] = [
  'brašno',
  'mleko',
  'jaja',
  'džem',
  'ulje',
  'so',
  'pirinač',
  'šampinjoni',
  'luk',
  'puter',
  'parmezan',
  'paradajz',
  'krastavac',
  'masline',
  'feta sir',
  'maslinovo ulje',
  'hleb',
  'piletina',
];

/**
 * 
 * Test Ingredients per recipe (by recipe names from test data on backend)
 * It will be changed by real recipe ingredients in funcionality 3
 */
const TEST_RECIPE_INGREDIENTS: Readonly<Record<string, readonly string[]>> = {
  'Palačinke sa džemom': ['brašno', 'mleko', 'jaja', 'džem', 'ulje'],
  'Grčka salata': ['paradajz', 'krastavac', 'masline', 'feta sir', 'maslinovo ulje'],
  'Rižoto sa pečurkama': ['pirinač', 'šampinjoni', 'luk', 'puter', 'parmezan', 'povrtni bujon'],
  'Sendvič sa piletinom': ['hleb', 'piletina', 'zelena salata', 'majonez'],
  'Čokoladna torta': ['brašno', 'jaja', 'mleko', 'puter', 'šećer', 'čokolada'],
  'Domaća pileća supa': ['piletina', 'šargarepa', 'peršun', 'luk', 'rezanci', 'so'],
  'Pica margarita': ['brašno', 'kvasac', 'paradajz sos', 'mocarela', 'maslinovo ulje'],
  'Posni pasulj': ['pasulj', 'luk', 'paprika', 'ulje', 'aleva paprika'],
  'Tuna sa grilovanim povrćem': ['tuna', 'tikvice', 'paprika', 'maslinovo ulje', 'limun'],
  'Veganski burger od leblebija': ['leblebije', 'zemičke', 'avokado', 'luk', 'kim'],
};

/** Max missing ingredients number */
export const MAX_MISSING_INGREDIENTS = 2;

/** How many recipes are taken from backend to check */
const RECIPES_TO_CHECK = 50;

/**
 * Recipes that user can prepare with their ingredients.
 * 
 * Recipes come from backend, but ingredients inventory and recipe ingredients are
 * test data for now. They need functionalities 3 and 10 to work properly.
 * And then checking them will be transfered to backend, and then only HTTP request is left here.
 * 
 */
@Injectable({ providedIn: 'root' })
export class PreparableRecipeService {
  private readonly recipeService = inject(RecipeService);

  /** Ingredients that user currently has */

  getPantry(): readonly string[] {
    return TEST_PANTRY;
  }

  /**
   * 
   * Recipes that need at least MAX_MISSING_INGREDIENTS ingredients,
   * sorted by number of ingredients missing, first those that miss 0
   */
  getPreparable(page = 0, size = 12): Observable<Page<PreparableRecipe>> {
    const pantry = new Set(TEST_PANTRY);

    return this.recipeService.getNewest(0, RECIPES_TO_CHECK).pipe(
      map((result) => {
        const matches = result.content
          .filter((recipe) => TEST_RECIPE_INGREDIENTS[recipe.name] !== undefined)
          .map((recipe) => ({
            recipe,
            missingIngredients: TEST_RECIPE_INGREDIENTS[recipe.name].filter(
              (ingredient) => !pantry.has(ingredient),
            ),
          }))
          .filter((item) => item.missingIngredients.length <= MAX_MISSING_INGREDIENTS)
          .sort(
            (a, b) =>
              a.missingIngredients.length - b.missingIngredients.length ||
              a.recipe.name.localeCompare(b.recipe.name, 'sr'),
          );

        const start = page * size;
        return {
          content: matches.slice(start, start + size),
          page,
          size,
          totalElements: matches.length,
          totalPages: Math.ceil(matches.length / size),
        };
      }),
    );
  }
}
