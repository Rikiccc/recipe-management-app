import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth';
import { fakeAuthResponse } from '../auth/auth.testing';
import { FavoritesService } from './favorites.service';

describe('FavoritesService', () => {
  let http: HttpTestingController;
  let auth: AuthService;
  let favorites: FavoritesService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    favorites = TestBed.inject(FavoritesService);
  });

  function login(): void {
    auth.login({ usernameOrEmail: 'pera', password: 'x' }).subscribe();
    http.expectOne(`${environment.apiUrl}/auth/login`).flush(fakeAuthResponse());
    TestBed.tick();
  }

  it('loads favorite ids after login', () => {
    TestBed.tick();
    http.expectNone(`${environment.apiUrl}/users/me/favorites/ids`);

    login();
    http.expectOne(`${environment.apiUrl}/users/me/favorites/ids`).flush([3, 5]);

    expect(favorites.isFavorite(3)).toBe(true);
    expect(favorites.isFavorite(4)).toBe(false);
  });

  it('adds and removes a favorite through the backend', () => {
    login();
    http.expectOne(`${environment.apiUrl}/users/me/favorites/ids`).flush([]);

    let state: boolean | undefined;
    favorites.toggle(7).subscribe((value) => (state = value));
    const add = http.expectOne(`${environment.apiUrl}/recipes/7/favorite`);
    expect(add.request.method).toBe('PUT');
    add.flush(null);
    expect(state).toBe(true);
    expect(favorites.isFavorite(7)).toBe(true);

    favorites.toggle(7).subscribe((value) => (state = value));
    const remove = http.expectOne(`${environment.apiUrl}/recipes/7/favorite`);
    expect(remove.request.method).toBe('DELETE');
    remove.flush(null);
    expect(state).toBe(false);
    expect(favorites.isFavorite(7)).toBe(false);
  });

  it('keeps the old state when the backend fails', () => {
    login();
    http.expectOne(`${environment.apiUrl}/users/me/favorites/ids`).flush([]);

    favorites.toggle(7).subscribe({ error: () => undefined });
    http
      .expectOne(`${environment.apiUrl}/recipes/7/favorite`)
      .flush({ message: 'x' }, { status: 500, statusText: 'Server Error' });

    expect(favorites.isFavorite(7)).toBe(false);
  });

  it('forgets favorites after logout', () => {
    login();
    http.expectOne(`${environment.apiUrl}/users/me/favorites/ids`).flush([3]);
    expect(favorites.isFavorite(3)).toBe(true);

    auth.clearSession();
    TestBed.tick();
    expect(favorites.isFavorite(3)).toBe(false);
  });
});