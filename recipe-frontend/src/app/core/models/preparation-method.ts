/** Preparation type of one recipe step. Values are sent to and stored by the backend as-is. */
export enum PreparationMethod {
  Cooking = 'Kuvanje',
  Baking = 'Pečenje',
  Frying = 'Prženje',
  Stewing = 'Dinstanje',
  Grilling = 'Grilovanje',
  Breading = 'Pohovanje',
  Steaming = 'Kuvanje na pari',
  NoHeatTreatment = 'Bez termičke obrade',
  Other = 'Ostalo',
}

export const PREPARATION_METHODS: PreparationMethod[] = Object.values(PreparationMethod);

/** Types for which the duration of a step is optional (conditional validator). */
export const METHODS_WITHOUT_REQUIRED_DURATION: PreparationMethod[] = [
  PreparationMethod.NoHeatTreatment,
  PreparationMethod.Other,
];

/** True when a step of this preparation type has to have a duration. */
export function isDurationRequired(method: string | null | undefined): boolean {
  return !!method && !(METHODS_WITHOUT_REQUIRED_DURATION as string[]).includes(method);
}

export const MAX_STEP_PHOTOS = 5;