import { Component, computed, input } from '@angular/core';
import { PreparationStep } from '../../../core/models';
import { formatDuration } from '../../../shared/utils/duration';

@Component({
  selector: 'app-recipe-steps',
  standalone: false,
  styleUrl: './recipe-steps.scss',
  templateUrl: './recipe-steps.html',
})
export class RecipeSteps {
  readonly steps = input.required<PreparationStep[]>();

  /** Steps in the defined order, regardless of the order they arrive in. */
  readonly ordered = computed(() =>
    [...this.steps()]
      .sort((a, b) => a.stepNumber - b.stepNumber)
      .map((step) => ({
        ...step,
        photoUrls: step.photoUrls ?? [],
        duration: step.durationMinutes ? formatDuration(step.durationMinutes) : null,
      })),
  );
}