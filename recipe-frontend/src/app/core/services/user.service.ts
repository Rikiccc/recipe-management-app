import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Page, RecipeSummary, UpdateProfileRequest, User, UserProfile } from '../models';

@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/users`;

  getProfile(id: number): Observable<UserProfile> {
    return this.http.get<UserProfile>(`${this.baseUrl}/${id}/profile`);
  }

  /** Recipes published on the profile of the given user, newest first. */
  getRecipes(userId: number, page = 0, size = 12): Observable<Page<RecipeSummary>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<Page<RecipeSummary>>(`${this.baseUrl}/${userId}/recipes`, { params });
  }

  /** Private collection of the logged-in user: favorite recipes, most recently added first. */
  getFavorites(page = 0, size = 12): Observable<Page<RecipeSummary>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<Page<RecipeSummary>>(`${this.baseUrl}/me/favorites`, { params });
  }

  /** Ids of all favorite recipes of the logged-in user. */
  getFavoriteIds(): Observable<number[]> {
    return this.http.get<number[]>(`${this.baseUrl}/me/favorites/ids`);
  }

  updateProfile(request: UpdateProfileRequest): Observable<User> {
    return this.http.put<User>(`${this.baseUrl}/me/profile`, request);
  }

  uploadProfileImage(file: File): Observable<User> {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<User>(`${this.baseUrl}/me/profile-image`, body);
  }
}