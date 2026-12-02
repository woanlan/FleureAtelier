import { Routes } from '@angular/router';
import { adminGuard, authGuard } from './guards/auth.guard';

/**
 * Bảng định tuyến đa trang chuẩn SEO (Angular 22 Lazy Loading với `loadComponent`) cho
 * "FLEURÉ — Flower Boutique" (Khung Mobile-First 430px căn giữa kể cả trên Desktop).
 * - Lab 1–4 & ASM 1: `/`, `/products`, `/category/:slug`, `/product/:slug`, `/promotions`, `/bai_viet`, `/experience`, `/cart`.
 * - Lab 5–8: `/login` ([LAB 5+6 - LOGIN]), `/my-orders` ([LAB 5+6 - QUAN LY DON HANG CUA TOI]), `/admin/products` ([LAB 7+8 - CRUD SAN PHAM]).
 */
export const routes: Routes = [
  {
    // Trang chủ editorial 5 phân khu FLEURÉ + cầu nối khám phá danh mục MongoDB
    path: '',
    loadComponent: () => import('./pages/home-page/home-page').then((m) => m.HomePage),
  },
  {
    // Danh sách toàn bộ mẫu hoa (hỗ trợ ?search=, lọc danh mục, 5 kiểu sắp xếp, phân trang)
    path: 'products',
    loadComponent: () =>
      import('./pages/products-page/products-page').then((m) => m.ProductsPage),
  },
  {
    // Đường dẫn SEO lọc sản phẩm theo slug danh mục (VD: /category/hoa-sinh-nhat)
    path: 'category/:slug',
    loadComponent: () =>
      import('./pages/products-page/products-page').then((m) => m.ProductsPage),
  },
  {
    // Đường dẫn SEO chi tiết 1 bó hoa theo slug (tự reset số lượng bằng linkedSignal)
    path: 'product/:slug',
    loadComponent: () =>
      import('./pages/product-detail-page/product-detail-page').then((m) => m.ProductDetailPage),
  },
  {
    // Trang Flash Sale, đồng hồ đếm ngược, 3 mã ưu đãi FLEURÉ & sản phẩm giảm giá
    path: 'promotions',
    loadComponent: () =>
      import('./pages/promotions-page/promotions-page').then((m) => m.PromotionsPage),
  },
  {
    // Đường dẫn SEO tiếng Việt cho trang Góc Cẩm Nang / Bài viết chăm sóc hoa
    path: 'bai_viet',
    loadComponent: () => import('./pages/posts-page/posts-page').then((m) => m.PostsPage),
  },
  {
    // Chuyển hướng đường dẫn tiếng Anh `/posts` sang `/bai_viet` để đồng nhất URL SEO
    path: 'posts',
    redirectTo: 'bai_viet',
    pathMatch: 'full',
  },
  {
    // Trang Video trải nghiệm nghệ thuật bó hoa & workshop tại Atelier FLEURÉ
    path: 'experience',
    loadComponent: () =>
      import('./pages/experience-page/experience-page').then((m) => m.ExperiencePage),
  },
  {
    // [LAB 5+6 - TAO DON HANG] Trang Giỏ hàng đa món lưu localStorage + Voucher + Đặt đơn lưu MongoDB (POST /api/orders)
    path: 'cart',
    loadComponent: () => import('./pages/cart-page/cart-page').then((m) => m.CartPage),
  },
  {
    // [LAB 5+6 - LOGIN] Trang Đăng nhập / Đăng ký / Hồ sơ tài khoản FLEURÉ
    path: 'login',
    loadComponent: () => import('./pages/login-page/login-page').then((m) => m.LoginPage),
  },
  {
    // [LAB 5+6 - QUAN LY DON HANG CUA TOI] Danh sách & tự hủy đơn hàng riêng của người dùng đang đăng nhập
    path: 'my-orders',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./pages/my-orders-page/my-orders-page').then((m) => m.MyOrdersPage),
  },
  {
    // [LAB 7+8 - CRUD SAN PHAM] Trang Quản trị Sản phẩm CRUD dành riêng cho Admin
    path: 'admin/products',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./pages/admin-products-page/admin-products-page').then((m) => m.AdminProductsPage),
  },
  {
    // Wildcard route: mọi đường dẫn lạ đều quay về Trang chủ an toàn
    path: '**',
    redirectTo: '',
  },
];
