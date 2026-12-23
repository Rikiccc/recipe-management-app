import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CommentSort, RecipeComment } from '../models';

@Injectable({ providedIn: 'root' })
export class CommentService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  list(recipeId: number, sort: CommentSort): Observable<RecipeComment[]> {
    return this.http.get<RecipeComment[]>(`${this.apiUrl}/recipes/${recipeId}/comments`, {
      params: new HttpParams().set('sort', sort),
    });
  }

  create(
    recipeId: number,
    text: string,
    parentId: number | null = null,
  ): Observable<RecipeComment> {
    return this.http.post<RecipeComment>(`${this.apiUrl}/recipes/${recipeId}/comments`, {
      text,
      parentId,
    });
  }

  update(commentId: number, text: string): Observable<RecipeComment> {
    return this.http.put<RecipeComment>(`${this.apiUrl}/comments/${commentId}`, { text });
  }

  delete(commentId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/comments/${commentId}`);
  }
}
