import { Routes } from '@angular/router';
import { adminGuard, cashierGuard, courierGuard, loginGuard } from './admin/admin-auth';
import { CourierPage } from './admin/courier';
import { RoleProfile } from './role-profile';
import { AdminDelivery } from './admin/delivery';
import { AdminCourierProfile } from './admin/courier-profile';
import { CashierPage } from './staff/cashier-page';
import { AdminCashiers } from './admin/cashiers';
import { AdminCashierProfile } from './admin/cashier-profile';
import { AdminCategories } from './admin/categories';
import { AdminOffers } from './admin/offers';
import { AdminOrderDetail } from './admin/order-detail';
import { AdminReports } from './admin/reports';
import { AdminCoupons } from './admin/coupons';
import { AdminCustomers } from './admin/customers';
import { AdminPoster } from './admin/customer-poster';
import { AdminCustomer } from './admin/customer-detail';
import { AdminMenuPrint } from './admin/menu-print';
import { AdminCouponCards } from './admin/coupon-cards';
import { AdminOfferCards } from './admin/offer-cards';
import { AdminInstallPage } from './admin/admin-install';
import { AdminMore } from './admin/more';
import { AdminProfile } from './admin/admin-profile';
import { AdminNotifications } from './admin/notifications';
import { AdminPayments } from './admin/payments';
import { AdminSettings } from './admin/admin-settings';
import { AdminDashboard } from './admin/dashboard';
import { AdminLogin } from './admin/login';
import { AdminOrders } from './admin/orders';
import { AdminProductForm } from './admin/product-form';
import { AdminProducts } from './admin/products';
import { AdminShell } from './admin/shell';
import { CartPage } from './pages/cart-page';
import { CategoryPage } from './pages/category';
import { CheckoutPage } from './pages/checkout';
import { ContactPage } from './pages/contact';
import { DonePage } from './pages/done';
import { HomePage } from './pages/home';
import { InstallPage } from './pages/install';
import { MenuPage } from './pages/menu-page';
import { MyOrdersPage } from './pages/my-orders';
import { OffersPage } from './pages/offers';

export const routes: Routes = [
  { path: '', component: HomePage },
  { path: 'menu', component: MenuPage },
  { path: 'c/:id', component: CategoryPage },
  { path: 'cart', component: CartPage },
  { path: 'checkout', component: CheckoutPage },
  { path: 'done/:id', component: DonePage },
  { path: 'done', component: DonePage },
  { path: 'my-orders', component: MyOrdersPage },
  { path: 'offers', component: OffersPage },
  { path: 'contact', component: ContactPage },
  { path: 'install', component: InstallPage },
  { path: 'admin/login', component: AdminLogin, canActivate: [loginGuard] },
  { path: 'courier', component: CourierPage, canActivate: [courierGuard] },
  { path: 'courier/profile', component: RoleProfile, canActivate: [courierGuard] },
  { path: 'cashier', component: CashierPage, canActivate: [cashierGuard] },
  { path: 'cashier/profile', component: RoleProfile, canActivate: [cashierGuard] },
  {
    path: 'admin',
    component: AdminShell,
    canActivate: [adminGuard],
    children: [
      { path: '', component: AdminDashboard },
      { path: 'products', component: AdminProducts },
      { path: 'products/new', component: AdminProductForm },
      { path: 'products/:id', component: AdminProductForm },
      { path: 'categories', component: AdminCategories },
      { path: 'offers', component: AdminOffers },
      { path: 'orders', component: AdminOrders },
      { path: 'orders/:id', component: AdminOrderDetail },
      { path: 'settings', component: AdminSettings },
      { path: 'coupons', component: AdminCoupons },
      { path: 'customers', component: AdminCustomers },
      { path: 'poster/:phone', component: AdminPoster },
      { path: 'delivery', component: AdminDelivery },
      { path: 'delivery/:id', component: AdminCourierProfile },
      { path: 'cashier', redirectTo: '/cashier' },
      { path: 'cashiers', component: AdminCashiers },
      { path: 'cashiers/:id', component: AdminCashierProfile },
      { path: 'customers/:phone', component: AdminCustomer },
      { path: 'profile', component: AdminProfile },
      { path: 'more', component: AdminMore },
      { path: 'notifications', component: AdminNotifications },
      { path: 'payments', component: AdminPayments },
      { path: 'reports', component: AdminReports },
      { path: 'menu-print', component: AdminMenuPrint },
      { path: 'coupon-cards', component: AdminCouponCards },
      { path: 'offer-cards', component: AdminOfferCards },
      { path: 'install', component: AdminInstallPage },
    ],
  },
  { path: '**', redirectTo: '' },
];
