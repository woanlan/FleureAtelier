import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AtelierService } from '../services/atelier.service';
import { AuthService } from '../services/auth.service';

/**
 * // [LAB 5+6 - LOGIN] & // [LAB 5+6 - QUAN LY DON HANG CUA TOI]
 * Route Guard bảo vệ các trang yêu cầu đăng nhập (ví dụ `/my-orders`).
 */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.isLoggedIn()) {
    return true;
  }

  return router.createUrlTree(['/login'], {
    queryParams: { returnUrl: state.url },
  });
};

/**
 * // [LAB 7+8 - CRUD SAN PHAM]
 * Route Guard chỉ cho phép tài khoản Quản trị viên (`role === 'admin'`) truy cập `/admin/products`.
 */
export const adminGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const atelier = inject(AtelierService);

  if (auth.isAdmin()) {
    return true;
  }

  if (!auth.isLoggedIn()) {
    return router.createUrlTree(['/login'], {
      queryParams: { returnUrl: state.url },
    });
  }

  atelier.showToast('Chỉ tài khoản Admin mới có quyền quản trị sản phẩm.');
  return router.createUrlTree(['/my-orders']);
};
