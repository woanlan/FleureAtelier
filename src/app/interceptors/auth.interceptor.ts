import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { AuthService } from '../services/auth.service';

/**
 * // [LAB 5+6 - LOGIN]
 * Angular Functional Interceptor tự động gắn header `Authorization: Bearer <JWT>`
 * cho mọi request gọi tới Backend API khi người dùng đã đăng nhập, đồng thời dọn phiên khi gặp HTTP 401.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const apiBase = inject(API_BASE_URL);
  const token = auth.token();

  const isApiRequest =
    req.url.startsWith(apiBase) || req.url.startsWith('/api') || req.url.includes('/api/');

  const outboundReq =
    token && isApiRequest
      ? req.clone({
          setHeaders: {
            Authorization: `Bearer ${token}`,
          },
        })
      : req;

  return next(outboundReq).pipe(
    catchError((err: unknown) => {
      if (
        err instanceof HttpErrorResponse &&
        err.status === 401 &&
        isApiRequest &&
        !req.url.includes('/auth/login') &&
        !req.url.includes('/auth/register')
      ) {
        auth.clearSession();
      }
      return throwError(() => err);
    })
  );
};
