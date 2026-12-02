import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IconComponent } from '../../components/shared/icon/icon';
import { AtelierService } from '../../services/atelier.service';
import { AuthService } from '../../services/auth.service';

type AuthMode = 'login' | 'register';

/**
 * // [LAB 5+6 - LOGIN]
 * Trang Đăng nhập / Đăng ký tài khoản FLEURÉ (`route: '/login'`).
 * - Hỗ trợ chuyển tab Đăng nhập / Đăng ký, hiển thị/ẩn mật khẩu, nút điền nhanh tài khoản Khách & Admin.
 * - Khi đã đăng nhập, hiển thị Trung tâm tài khoản dẫn sang `/my-orders` và `/admin/products` (chỉ Admin).
 */
@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [RouterLink, IconComponent],
  templateUrl: './login-page.html',
  styleUrl: './login-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPage {
  readonly auth = inject(AuthService);
  readonly atelier = inject(AtelierService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly mode = signal<AuthMode>('login');
  readonly showPassword = signal<boolean>(false);

  // Trường nhập biểu mẫu
  readonly fullName = signal<string>('');
  readonly email = signal<string>('');
  readonly password = signal<string>('');
  readonly phone = signal<string>('');
  readonly address = signal<string>('');
  readonly validationError = signal<string | null>(null);

  /** Chỉ cho phép điều hướng về đường dẫn nội bộ hợp lệ */
  readonly safeReturnUrl = computed<string | null>(() => {
    const raw = this.route.snapshot.queryParamMap.get('returnUrl')?.trim() ?? '';
    if (raw.startsWith('/') && !raw.startsWith('//') && raw !== '/login') {
      return raw;
    }
    return null;
  });

  switchMode(nextMode: AuthMode): void {
    this.mode.set(nextMode);
    this.validationError.set(null);
    this.auth.clearError();
  }

  toggleShowPassword(): void {
    this.showPassword.update((v) => !v);
  }

  /** Điền nhanh thông tin tài khoản mẫu Khách hoặc Admin để tiện kiểm thử & vấn đáp */
  fillDemoAccount(preset: 'customer' | 'admin'): void {
    this.mode.set('login');
    this.validationError.set(null);
    this.auth.clearError();

    if (preset === 'admin') {
      this.email.set('admin@fleure.vn');
      this.password.set('Admin@123');
      return;
    }

    this.email.set('khach@fleure.vn');
    this.password.set('Khach@123');
  }

  onInputChange(field: 'fullName' | 'email' | 'password' | 'phone' | 'address', event: Event): void {
    const val = (event.target as HTMLInputElement | null)?.value ?? '';
    switch (field) {
      case 'fullName':
        this.fullName.set(val);
        break;
      case 'email':
        this.email.set(val);
        break;
      case 'password':
        this.password.set(val);
        break;
      case 'phone':
        this.phone.set(val);
        break;
      case 'address':
        this.address.set(val);
        break;
    }
    if (this.validationError()) {
      this.validationError.set(null);
    }
    if (this.auth.authError()) {
      this.auth.clearError();
    }
  }

  /** [LAB 5+6 - LOGIN] Xác thực dữ liệu đầu vào và gửi yêu cầu Đăng nhập / Đăng ký */
  onSubmit(event: Event): void {
    event.preventDefault();
    if (this.auth.authLoading()) return;

    const cleanEmail = this.email().trim().toLowerCase();
    const rawPassword = this.password();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      this.validationError.set('Vui lòng nhập địa chỉ email hợp lệ (VD: khach@fleure.vn).');
      return;
    }

    if (rawPassword.length < 6) {
      this.validationError.set('Mật khẩu phải có tối thiểu 6 ký tự.');
      return;
    }

    if (this.mode() === 'register') {
      const cleanName = this.fullName().trim();
      if (cleanName.length < 2) {
        this.validationError.set('Vui lòng nhập họ và tên (tối thiểu 2 ký tự).');
        return;
      }

      this.auth
        .register({
          fullName: cleanName,
          email: cleanEmail,
          password: rawPassword,
          phone: this.phone().trim(),
          address: this.address().trim(),
        })
        .subscribe({
          next: (res) => {
            this.atelier.showToast(`Chào mừng ${res.user.fullName} đến với FLEURÉ!`);
            void this.navigateAfterAuth(res.user.role);
          },
          error: () => {
            // Thông báo lỗi đã hiển thị qua auth.authError()
          },
        });
      return;
    }

    this.auth.login({ email: cleanEmail, password: rawPassword }).subscribe({
      next: (res) => {
        this.atelier.showToast(`Đăng nhập thành công (${res.user.fullName}).`);
        void this.navigateAfterAuth(res.user.role);
      },
      error: () => {
        // Thông báo lỗi đã hiển thị qua auth.authError()
      },
    });
  }

  onLogout(): void {
    this.auth.logout();
    this.atelier.myOrders.set([]);
    this.atelier.showToast('Đã đăng xuất khỏi tài khoản FLEURÉ.');
    if (this.isBrowser) {
      this.password.set('');
    }
  }

  private navigateAfterAuth(role: 'customer' | 'admin'): Promise<boolean> {
    const target = this.safeReturnUrl();
    if (target) {
      return this.router.navigateByUrl(target);
    }
    return this.router.navigate([role === 'admin' ? '/admin/products' : '/my-orders']);
  }
}
