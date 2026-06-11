import { Routes } from '@angular/router';
import { adminGuard } from './guards/admin.guard';
import { customerGuard } from './guards/customer.guard';

export const routes: Routes = [
  // Storefront — wrapped in the shared shell (header + cart badge + nav).
  {
    path: '',
    loadComponent: () =>
      import('./shell/storefront-shell.component').then((m) => m.StorefrontShellComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () =>
          import('./pages/storefront/landing/landing.page').then((m) => m.StorefrontLandingPage),
      },
      {
        path: 'products',
        loadComponent: () =>
          import('./pages/storefront/products/products.page').then((m) => m.ProductsPage),
      },
      {
        path: 'category/:slug',
        loadComponent: () =>
          import('./pages/storefront/products/products.page').then((m) => m.ProductsPage),
      },
      {
        path: 'products/:slug',
        loadComponent: () =>
          import('./pages/storefront/pdp/pdp.page').then((m) => m.PdpPage),
      },
      {
        path: 'cart',
        loadComponent: () =>
          import('./pages/storefront/cart/cart.page').then((m) => m.CartPage),
      },
      {
        path: 'checkout',
        loadComponent: () =>
          import('./pages/storefront/checkout/checkout.page').then((m) => m.CheckoutPage),
      },
      {
        path: 'order/:token',
        loadComponent: () =>
          import('./pages/storefront/order-success/order-success.page').then((m) => m.OrderSuccessPage),
      },
    ],
  },

  // Login + admin + account: outside the storefront shell — they own their own chrome.
  {
    path: 'login',
    loadComponent: () =>
      import('./pages/login/login.page').then((m) => m.LoginPage),
  },
  {
    // Dashboard is intentionally NOT guarded so that hitting /admin while
    // logged out lands here (with a "Sign in" CTA) rather than bouncing to
    // /login. Every /admin/* sub-page below still requires auth via adminGuard.
    path: 'admin',
    loadComponent: () =>
      import('./pages/admin/dashboard/dashboard.page').then((m) => m.DashboardPage),
  },
  {
    path: 'admin/products',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./pages/admin/products-list/products-list.page').then((m) => m.ProductsListPage),
  },
  {
    path: 'admin/products/:id',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./pages/admin/product-edit/product-edit.page').then((m) => m.ProductEditPage),
  },
  {
    path: 'admin/categories',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./pages/admin/categories/categories.page').then((m) => m.CategoriesPage),
  },
  {
    path: 'admin/orders',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./pages/admin/orders-list/orders-list.page').then((m) => m.AdminOrdersListPage),
  },
  {
    path: 'admin/discount-codes',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./pages/admin/discount-codes/discount-codes.page').then((m) => m.AdminDiscountCodesPage),
  },
  {
    path: 'admin/shipping-methods',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./pages/admin/shipping-methods/shipping-methods.page').then((m) => m.AdminShippingMethodsPage),
  },
  {
    path: 'admin/shop-settings',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./pages/admin/shop-settings/shop-settings.page').then((m) => m.AdminShopSettingsPage),
  },
  {
    path: 'admin/orders/:id',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./pages/admin/order-detail/order-detail.page').then((m) => m.AdminOrderDetailPage),
  },
  {
    path: 'account',
    canActivate: [customerGuard],
    loadComponent: () =>
      import('./pages/account/landing/landing.page').then((m) => m.AccountLandingPage),
  },
  {
    path: 'account/orders',
    canActivate: [customerGuard],
    loadComponent: () =>
      import('./pages/account/orders/orders.page').then((m) => m.AccountOrdersPage),
  },
  {
    path: 'account/orders/:id',
    canActivate: [customerGuard],
    loadComponent: () =>
      import('./pages/account/order-detail/order-detail.page').then((m) => m.AccountOrderDetailPage),
  },
  {
    path: 'account/addresses',
    canActivate: [customerGuard],
    loadComponent: () =>
      import('./pages/account/addresses/addresses.page').then((m) => m.AccountAddressesPage),
  },
  { path: '**', redirectTo: '' },
];
