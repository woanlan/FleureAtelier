import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../components/shared/icon/icon';
import { AdminProductPayload, ApiProduct } from '../../models/atelier.models';
import { AtelierService } from '../../services/atelier.service';
import { AuthService } from '../../services/auth.service';

const PRESET_BOUQUET_IMAGES = [
  { label: 'Hồng Pastel', url: 'assets/hasfarm/bo-hoa-diu-ngot-597.jpg' },
  { label: 'Tulip Hồng', url: 'assets/hasfarm/bo-hoa-tulip-806.jpg' },
  { label: 'Hộp Hoa', url: 'assets/hasfarm/hop-hoa-hanh-phuc-721.jpg' },
  { label: 'Lan Hồ Điệp', url: 'assets/hasfarm/lan-ho-diep-hong-phat-144.jpg' },
] as const;

/**
 * // [LAB 7+8 - CRUD SAN PHAM]
 * Trang Quản trị Sản phẩm CRUD dành riêng cho Quản trị viên (`route: '/admin/products'`, bảo vệ bởi `adminGuard`).
 * - Create: Thêm bó hoa mới (`POST /api/products`)
 * - Read: Tìm kiếm & lọc danh mục trực tiếp
 * - Update: Chỉnh sửa thông tin/giá bó hoa (`PUT /api/products/:slugOrId`)
 * - Delete: Xóa sản phẩm kèm xác nhận 2 bước (`DELETE /api/products/:slugOrId`)
 */
@Component({
  selector: 'app-admin-products-page',
  standalone: true,
  imports: [DecimalPipe, RouterLink, IconComponent],
  templateUrl: './admin-products-page.html',
  styleUrl: './admin-products-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminProductsPage {
  readonly atelier = inject(AtelierService);
  readonly auth = inject(AuthService);

  readonly presetImages = PRESET_BOUQUET_IMAGES;

  readonly searchTerm = signal<string>('');
  readonly selectedCategorySlug = signal<string>('tat-ca');

  // Trạng thái biểu mẫu Thêm / Sửa
  readonly formOpen = signal<boolean>(false);
  readonly editingProduct = signal<ApiProduct | null>(null);
  readonly nameInput = signal<string>('');
  readonly categorySlugInput = signal<string>('hoa-sinh-nhat');
  readonly priceInput = signal<string>('390000');
  readonly oldPriceInput = signal<string>('');
  readonly imageInput = signal<string>('assets/hasfarm/bo-hoa-diu-ngot-597.jpg');
  readonly badgeInput = signal<string>('NEW');
  readonly descriptionInput = signal<string>('');
  readonly meaningInput = signal<string>('');

  readonly formError = signal<string | null>(null);
  readonly saving = signal<boolean>(false);

  // Xác nhận xóa nội tuyến
  readonly confirmingDeleteId = signal<number | null>(null);
  readonly deletingId = signal<number | null>(null);
  readonly actionError = signal<string | null>(null);

  readonly saleCount = computed<number>(
    () => this.atelier.apiProducts().filter((p) => p.discount > 0).length
  );

  readonly filteredProducts = computed<readonly ApiProduct[]>(() => {
    const q = this.searchTerm().trim().toLowerCase();
    const cat = this.selectedCategorySlug();

    return this.atelier.apiProducts().filter((item) => {
      const matchCat = cat === 'tat-ca' || item.categorySlug === cat;
      const matchSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  });

  onSearchInput(event: Event): void {
    this.searchTerm.set((event.target as HTMLInputElement | null)?.value ?? '');
  }

  selectCategoryFilter(slug: string): void {
    this.selectedCategorySlug.set(slug);
  }

  openCreateForm(): void {
    this.editingProduct.set(null);
    this.nameInput.set('');
    this.categorySlugInput.set('hoa-sinh-nhat');
    this.priceInput.set('390000');
    this.oldPriceInput.set('');
    this.imageInput.set('assets/hasfarm/bo-hoa-diu-ngot-597.jpg');
    this.badgeInput.set('NEW');
    this.descriptionInput.set('');
    this.meaningInput.set('');
    this.formError.set(null);
    this.actionError.set(null);
    this.formOpen.set(true);
  }

  openEditForm(product: ApiProduct): void {
    this.editingProduct.set(product);
    this.nameInput.set(product.name);
    this.categorySlugInput.set(product.categorySlug || 'hoa-sinh-nhat');
    this.priceInput.set(String(product.priceValue));
    this.oldPriceInput.set(
      product.oldPriceValue > product.priceValue ? String(product.oldPriceValue) : ''
    );
    this.imageInput.set(product.image);
    this.badgeInput.set(product.badge || '');
    this.descriptionInput.set(product.description);
    this.meaningInput.set(product.meaning);
    this.formError.set(null);
    this.actionError.set(null);
    this.confirmingDeleteId.set(null);
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.editingProduct.set(null);
    this.formError.set(null);
  }

  selectPresetImage(url: string): void {
    this.imageInput.set(url);
  }

  onFieldInput(
    field: 'name' | 'categorySlug' | 'price' | 'oldPrice' | 'image' | 'badge' | 'description' | 'meaning',
    event: Event
  ): void {
    const val = (event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null)?.value ?? '';
    switch (field) {
      case 'name':
        this.nameInput.set(val);
        break;
      case 'categorySlug':
        this.categorySlugInput.set(val);
        break;
      case 'price':
        this.priceInput.set(val);
        break;
      case 'oldPrice':
        this.oldPriceInput.set(val);
        break;
      case 'image':
        this.imageInput.set(val);
        break;
      case 'badge':
        this.badgeInput.set(val);
        break;
      case 'description':
        this.descriptionInput.set(val);
        break;
      case 'meaning':
        this.meaningInput.set(val);
        break;
    }
    if (this.formError()) {
      this.formError.set(null);
    }
  }

  /** [LAB 7+8 - CRUD SAN PHAM] Gửi biểu mẫu Tạo mới (`POST`) hoặc Cập nhật (`PUT`) bó hoa */
  onSaveProduct(event: Event): void {
    event.preventDefault();
    if (this.saving()) return;

    const name = this.nameInput().trim();
    const description = this.descriptionInput().trim();
    const meaning = this.meaningInput().trim() || description;
    const priceValue = Math.round(Number(this.priceInput()));
    const rawOld = this.oldPriceInput().trim();
    const oldPriceValue = rawOld ? Math.round(Number(rawOld)) : priceValue;

    if (name.length < 2) {
      this.formError.set('Tên bó hoa phải có ít nhất 2 ký tự.');
      return;
    }
    if (!Number.isFinite(priceValue) || priceValue <= 0) {
      this.formError.set('Giá bán phải là số dương hợp lệ (VNĐ).');
      return;
    }
    if (rawOld && (!Number.isFinite(oldPriceValue) || oldPriceValue < 0)) {
      this.formError.set('Giá gốc không hợp lệ.');
      return;
    }
    if (description.length < 5) {
      this.formError.set('Mô tả chi tiết bó hoa phải có ít nhất 5 ký tự.');
      return;
    }

    const payload: AdminProductPayload = {
      name,
      categorySlug: this.categorySlugInput(),
      priceValue,
      oldPriceValue: oldPriceValue > priceValue ? oldPriceValue : priceValue,
      image: this.imageInput().trim() || 'assets/hasfarm/bo-hoa-diu-ngot-597.jpg',
      badge: this.badgeInput().trim(),
      description,
      meaning,
    };

    this.saving.set(true);
    this.formError.set(null);

    const editing = this.editingProduct();
    const request$ = editing
      ? this.atelier.updateProduct(editing.id, payload)
      : this.atelier.createProduct(payload);

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.closeForm();
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.formError.set(this.extractMessage(err, 'Không thể lưu sản phẩm lên MongoDB lúc này.'));
      },
    });
  }

  askDelete(productId: number): void {
    this.actionError.set(null);
    this.confirmingDeleteId.set(productId);
  }

  cancelDelete(): void {
    this.confirmingDeleteId.set(null);
  }

  /** [LAB 7+8 - CRUD SAN PHAM] Xóa bó hoa khỏi MongoDB (`DELETE /api/products/:slugOrId`) */
  confirmDelete(product: ApiProduct): void {
    if (this.deletingId()) return;
    this.deletingId.set(product.id);
    this.actionError.set(null);

    this.atelier.deleteProduct(product.id).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.confirmingDeleteId.set(null);
      },
      error: (err: unknown) => {
        this.deletingId.set(null);
        this.actionError.set(this.extractMessage(err, 'Không thể xóa sản phẩm lúc này.'));
      },
    });
  }

  private extractMessage(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse && typeof err.error?.message === 'string') {
      return err.error.message;
    }
    return fallback;
  }
}
