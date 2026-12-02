import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, DestroyRef, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { catchError, finalize, Observable, tap, throwError, timeout } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import {
  AuthResponse,
  AuthUser,
  LoginPayload,
  RegisterPayload,
} from '../models/atelier.models';

const STORAGE_KEY_AUTH_TOKEN = 'fleure-boutique:auth-token:v1';
const STORAGE_KEY_AUTH_USER = 'fleure-boutique:auth-user:v1';
const AUTH_TIMEOUT_MS = 20000;

/**
 * // [LAB 5+6 - LOGIN]
 * Dịch vụ quản lý Xác thực người dùng (Đăng ký, Đăng nhập, Đăng xuất, JWT Token & Vai trò Admin/Customer).
 * Lưu phiên an toàn trên `localStorage` (tương thích SSR & Vitest/jsdom).
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = inject(API_BASE_URL);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly destroyRef = inject(DestroyRef);
  private disposed = false;

  readonly token = signal<string | null>(this.loadInitialToken());
  readonly currentUser = signal<AuthUser | null>(this.loadInitialUser());
  readonly authLoading = signal<boolean>(false);
  readonly authError = signal<string | null>(null);

  /** [LAB 5+6 - LOGIN] Trạng thái đã đăng nhập (có JWT token & hồ sơ User) */
  readonly isLoggedIn = computed<boolean>(
    () => Boolean(this.token()) && Boolean(this.currentUser())
  );

  /** [LAB 7+8 - CRUD SAN PHAM] Kiểm tra nhanh quyền Quản trị viên (`role === 'admin'`) */
  readonly isAdmin = computed<boolean>(
    () => this.isLoggedIn() && this.currentUser()?.role === 'admin'
  );

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.disposed = true;
    });
  }

  /**
   * [LAB 5+6 - LOGIN] Đăng nhập bằng Email & Mật khẩu qua `POST /api/auth/login`.
   */
  login(payload: LoginPayload): Observable<AuthResponse> {
    this.authLoading.set(true);
    this.authError.set(null);

    return this.http.post<AuthResponse>(`${this.apiBase}/auth/login`, payload).pipe(
      timeout(AUTH_TIMEOUT_MS),
      tap((res) => this.persistSession(res.token, res.user)),
      catchError((err: unknown) => {
        if (!this.disposed) {
          this.authError.set(this.extractErrorMessage(err, 'Không thể đăng nhập lúc này.'));
        }
        return throwError(() => err);
      }),
      finalize(() => {
        if (!this.disposed) {
          this.authLoading.set(false);
        }
      })
    );
  }

  /**
   * [LAB 5+6 - LOGIN] Đăng ký tài khoản mới qua `POST /api/auth/register`.
   */
  register(payload: RegisterPayload): Observable<AuthResponse> {
    this.authLoading.set(true);
    this.authError.set(null);

    return this.http.post<AuthResponse>(`${this.apiBase}/auth/register`, payload).pipe(
      timeout(AUTH_TIMEOUT_MS),
      tap((res) => this.persistSession(res.token, res.user)),
      catchError((err: unknown) => {
        if (!this.disposed) {
          this.authError.set(this.extractErrorMessage(err, 'Không thể đăng ký tài khoản lúc này.'));
        }
        return throwError(() => err);
      }),
      finalize(() => {
        if (!this.disposed) {
          this.authLoading.set(false);
        }
      })
    );
  }

  /**
   * [LAB 5+6 - LOGIN] Làm mới thông tin tài khoản hiện tại từ `GET /api/auth/me`.
   */
  refreshProfile(): Observable<{ user: AuthUser }> {
    return this.http.get<{ user: AuthUser }>(`${this.apiBase}/auth/me`).pipe(
      timeout(AUTH_TIMEOUT_MS),
      tap((res) => {
        const activeToken = this.token();
        if (activeToken && res?.user) {
          this.persistSession(activeToken, res.user);
        }
      })
    );
  }

  /**
   * [LAB 5+6 - LOGIN] Đăng xuất và xóa sạch token/phiên khỏi `localStorage`.
   */
  logout(): void {
    this.clearSession();
  }

  clearSession(): void {
    this.token.set(null);
    this.currentUser.set(null);
    this.authError.set(null);

    if (this.isBrowser) {
      try {
        window.localStorage.removeItem(STORAGE_KEY_AUTH_TOKEN);
        window.localStorage.removeItem(STORAGE_KEY_AUTH_USER);
      } catch {
        // Bỏ qua an toàn nếu bị chặn quyền truy cập localStorage
      }
    }
  }

  clearError(): void {
    this.authError.set(null);
  }

  private persistSession(token: string, user: AuthUser): void {
    this.token.set(token);
    this.currentUser.set(user);
    this.authError.set(null);

    if (this.isBrowser) {
      try {
        window.localStorage.setItem(STORAGE_KEY_AUTH_TOKEN, token);
        window.localStorage.setItem(STORAGE_KEY_AUTH_USER, JSON.stringify(user));
      } catch {
        // Bỏ qua an toàn nếu trình duyệt ở chế độ riêng tư hạn chế lưu trữ
      }
    }
  }

  private extractErrorMessage(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse && typeof err.error?.message === 'string') {
      return err.error.message;
    }
    return fallback;
  }

  private loadInitialToken(): string | null {
    if (!this.isBrowser) return null;
    try {
      const value = window.localStorage.getItem(STORAGE_KEY_AUTH_TOKEN)?.trim();
      return value || null;
    } catch {
      return null;
    }
  }

  private loadInitialUser(): AuthUser | null {
    if (!this.isBrowser) return null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY_AUTH_USER);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<AuthUser> | null;
      if (parsed && typeof parsed.email === 'string' && typeof parsed.fullName === 'string') {
        return {
          id: String(parsed.id ?? ''),
          fullName: parsed.fullName,
          email: parsed.email,
          phone: typeof parsed.phone === 'string' ? parsed.phone : '',
          address: typeof parsed.address === 'string' ? parsed.address : '',
          role: parsed.role === 'admin' ? 'admin' : 'customer',
          createdAt: parsed.createdAt,
        };
      }
      return null;
    } catch {
      return null;
    }
  }
}
