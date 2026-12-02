import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { LookupService } from '../../../core/services/lookup.service';
import { environment } from '../../../../environments/environment';

export type CategoryRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'REASSIGNED';

export interface CategoryRequestItem {
  id: number;
  itemName: string;
  proposedCategoryName: string;
  explanation?: string;
  status: CategoryRequestStatus;
  adminComment?: string;
  assignedCategoryName?: string;
  requestedByUsername: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface CreateCategoryRequestPayload {
  itemName: string;
  proposedCategoryName: string;
  explanation?: string;
}

export interface ResolveCategoryRequestPayload {
  action: 'APPROVE' | 'REJECT' | 'REASSIGN';
  existingCategoryId?: number;
  adminComment?: string;
}

@Injectable({
  providedIn: 'root'
})
export class CategoryRequestService {
  private readonly http = inject(HttpClient);
  private readonly lookupService = inject(LookupService);
  private readonly baseUrl = environment.apiUrl;

  create(payload: CreateCategoryRequestPayload): Observable<CategoryRequestItem> {
    return this.http.post<CategoryRequestItem>(`${this.baseUrl}/category-requests`, payload);
  }

  getMyRequests(): Observable<CategoryRequestItem[]> {
    return this.http.get<CategoryRequestItem[]>(`${this.baseUrl}/category-requests/my`);
  }

  getAllForAdmin(): Observable<CategoryRequestItem[]> {
    return this.http.get<CategoryRequestItem[]>(`${this.baseUrl}/admin/category-requests`);
  }

  resolve(id: number, payload: ResolveCategoryRequestPayload): Observable<CategoryRequestItem> {
    return this.http
      .put<CategoryRequestItem>(`${this.baseUrl}/admin/category-requests/${id}/resolve`, payload)
      .pipe(tap(() => this.lookupService.clearCache()));
  }
}