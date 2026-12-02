import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { Observable, catchError, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AuthResponse,
  AvailabilityResponse,
  ChangePasswordRequest,
  LoginRequest,
  MessageResponse,
  RegisterRequest,
  ResetPasswordRequest,
  Role,
  User,
} from '../models';

const STORAGE_KEY = 'recipes.session';

interface Session {
  token: string;
  expiresAt: number;
  user: User;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly baseUrl = `${environment.apiUrl}/auth`;

  private readonly session = signal<Session | null>(this.restore());

  readonly user = computed(() => this.session()?.user ?? null);
  readonly token = computed(() => this.session()?.token ?? null);
  readonly isAdmin = computed(() => this.session()?.user.role === Role.Admin);

  constructor() {
    if (this.isBrowser) {
      window.addEventListener('storage', (event) => {
        if (event.key === STORAGE_KEY) {
          this.session.set(this.restore());
        }
      });
    }
  }

  isLoggedIn(): boolean {
    const session = this.session();
    if (!session) {
      return false;
    }
    if (session.expiresAt <= Date.now()) {
      this.clearSession();
      return false;
    }
    return true;
  }

  hasSession(): boolean {
    return this.session() !== null;
  }

  register(request: RegisterRequest): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${this.baseUrl}/register`, request);
  }

  checkUsername(username: string): Observable<AvailabilityResponse> {
    return this.http.get<AvailabilityResponse>(`${this.baseUrl}/check-username`, { params: { username } });
  }

  checkEmail(email: string): Observable<AvailabilityResponse> {
    return this.http.get<AvailabilityResponse>(`${this.baseUrl}/check-email`, { params: { email } });
  }

  activate(token: string): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${this.baseUrl}/activate`, { token });
  }

  resendActivation(email: string): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${this.baseUrl}/resend-activation`, { email });
  }

  forgotPassword(email: string): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${this.baseUrl}/forgot-password`, { email });
  }

  resetPassword(request: ResetPasswordRequest): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${this.baseUrl}/reset-password`, request);
  }

  changePassword(request: ChangePasswordRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.baseUrl}/change-password`, request)
      .pipe(tap((response) => this.startSession(response)));
  }

  login(request: LoginRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.baseUrl}/login`, request)
      .pipe(tap((response) => this.startSession(response)));
  }

  logout(): void {
    const token = this.token();
    this.clearSession();
    if (token) {
      this.http
        .post<void>(`${this.baseUrl}/logout`, null, {
          headers: new HttpHeaders({ Authorization: `Bearer ${token}` }),
        })
        .pipe(catchError(() => of(null)))
        .subscribe();
    }
    void this.router.navigate(['/home']);
  }

  updateUser(user: User): void {
    const current = this.session();
    if (current) {
      this.save({ ...current, user });
    }
  }

  clearSession(): void {
    this.session.set(null);
    if (this.isBrowser) {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        return;
      }
    }
  }

  private startSession(response: AuthResponse): void {
    this.save({
      token: response.token,
      expiresAt: Date.parse(response.expiresAt),
      user: response.user,
    });
  }

  private save(session: Session): void {
    this.session.set(session);
    if (this.isBrowser) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
      } catch {
        return;
      }
    }
  }

  private restore(): Session | null {
    if (!this.isBrowser) {
      return null;
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw) as Partial<Session>;
      if (
        typeof parsed.token !== 'string' ||
        typeof parsed.expiresAt !== 'number' ||
        !parsed.user ||
        parsed.expiresAt <= Date.now()
      ) {
        localStorage.removeItem(STORAGE_KEY);
        return null;
      }
      return parsed as Session;
    } catch {
      return null;
    }
  }
}