import { AbstractControl, AsyncValidatorFn, ValidationErrors } from '@angular/forms';
import { Observable, catchError, map, of, switchMap, timer } from 'rxjs';
import { AvailabilityResponse } from '../models';
import { AuthService } from './auth.service';

const DEBOUNCE_MS = 400;

function availability(
  control: AbstractControl,
  check: (value: string) => Observable<AvailabilityResponse>,
  errorKey: string,
): Observable<ValidationErrors | null> {
  const value = String(control.value ?? '').trim();
  if (!value) {
    return of(null);
  }
  return timer(DEBOUNCE_MS).pipe(
    switchMap(() => check(value)),
    map((response) => (response.available ? null : { [errorKey]: true })),
    catchError(() => of(null)),
  );
}

export function usernameAvailable(auth: AuthService): AsyncValidatorFn {
  return (control) => availability(control, (value) => auth.checkUsername(value), 'usernameTaken');
}

export function emailAvailable(auth: AuthService): AsyncValidatorFn {
  return (control) => availability(control, (value) => auth.checkEmail(value), 'emailTaken');
}