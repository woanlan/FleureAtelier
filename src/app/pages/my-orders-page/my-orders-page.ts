import { DecimalPipe, isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../components/shared/icon/icon';
import { ApiSavedOrder } from '../../models/atelier.models';
import { AtelierService } from '../../services/atelier.service';
import { AuthService } from '../../services/auth.service';

const STATUS_FILTERS = [
  'Tất cả',
  'Đã tiếp nhận',
  'Đang chuẩn bị hoa',
  'Đang giao hỏa tốc',
  'Hoàn thành',
  'Đã hủy',
] as const;

/**
 * // [LAB 5+6 - QUAN LY DON HANG CUA TOI]
 * Trang quản lý đơn đặt hoa riêng của tài khoản đang đăng nhập (`route: '/my-orders'`).
 * - Gọi `GET /api/orders/my` (có Bearer JWT) để chỉ hiển thị đơn hàng thuộc về chính user.
 * - Hỗ trợ lọc theo trạng thái, xem chi tiết thông tin giao hoa, sao chép đơn gửi Zalo
 *   và hủy đơn trực tuyến (`PATCH /api/orders/:id/cancel`) khi trạng thái đang là "Đã tiếp nhận".
 */
@Component({
  selector: 'app-my-orders-page',
  standalone: true,
  imports: [DecimalPipe, RouterLink, IconComponent],
  templateUrl: './my-orders-page.html',
  styleUrl: './my-orders-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyOrdersPage {
  readonly atelier = inject(AtelierService);
  readonly auth = inject(AuthService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly statusFilters = STATUS_FILTERS;
  readonly selectedStatus = signal<string>('Tất cả');
  readonly expandedOrderCode = signal<string | null>(null);
  readonly confirmingCancelCode = signal<string | null>(null);
  readonly cancelingCode = signal<string | null>(null);
  readonly cancelError = signal<string | null>(null);

  /** Lọc danh sách đơn của tôi theo chip trạng thái đang chọn */
  readonly filteredOrders = computed<readonly ApiSavedOrder[]>(() => {
    const status = this.selectedStatus();
    const list = this.atelier.myOrders();
    if (status === 'Tất cả') {
      return list;
    }
    return list.filter((order) => (order.status || 'Đã tiếp nhận') === status);
  });

  constructor() {
    if (this.isBrowser) {
      this.atelier.loadMyOrders();
    }
  }

  refresh(): void {
    this.cancelError.set(null);
    this.atelier.loadMyOrders();
  }

  selectStatus(status: string): void {
    this.selectedStatus.set(status);
  }

  toggleExpand(orderCode: string): void {
    this.expandedOrderCode.update((curr) => (curr === orderCode ? null : orderCode));
  }

  startCancelConfirm(orderCode: string): void {
    this.cancelError.set(null);
    this.confirmingCancelCode.set(orderCode);
  }

  abortCancelConfirm(): void {
    this.confirmingCancelCode.set(null);
    this.cancelError.set(null);
  }

  /** [LAB 5+6 - QUAN LY DON HANG CUA TOI] Hủy đơn hàng của chính user trên MongoDB */
  confirmCancelOrder(order: ApiSavedOrder): void {
    const idOrCode = order._id || order.orderCode;
    if (!idOrCode || this.cancelingCode()) return;

    this.cancelingCode.set(order.orderCode);
    this.cancelError.set(null);

    this.atelier.cancelMyOrder(idOrCode).subscribe({
      next: () => {
        this.cancelingCode.set(null);
        this.confirmingCancelCode.set(null);
      },
      error: (err: unknown) => {
        this.cancelingCode.set(null);
        const msg =
          err instanceof HttpErrorResponse && typeof err.error?.message === 'string'
            ? err.error.message
            : 'Không thể hủy đơn hàng lúc này. Vui lòng thử lại.';
        this.cancelError.set(msg);
      },
    });
  }

  countQuantity(order: ApiSavedOrder): number {
    return order.items.reduce((sum, item) => sum + item.quantity, 0);
  }

  formatOrderDate(iso?: string): string {
    if (!iso) return 'Vừa đặt';
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return 'Vừa đặt';
    return dt.toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }

  copyOrderZalo(order: ApiSavedOrder): void {
    if (!this.isBrowser) return;
    const lines = [
      `[FLEURÉ — ĐƠN HÀNG #${order.orderCode}]`,
      `• Trạng thái: ${order.status || 'Đã tiếp nhận'}`,
      `• Người nhận: ${order.customer.fullName} · ${order.customer.phone}`,
      `• Địa chỉ: ${order.customer.address}`,
      ...order.items.map(
        (i) => `  - ${i.name} × ${i.quantity}: ${this.atelier.formatVnd(i.priceValue * i.quantity)}`
      ),
      `• Tổng thanh toán: ${this.atelier.formatVnd(order.grandTotal)}`,
    ];
    const text = lines.join('\n');
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text);
    }
    this.atelier.showToast(`Đã sao chép thông tin đơn #${order.orderCode} gửi Zalo.`);
  }
}
