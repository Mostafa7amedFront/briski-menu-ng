import { Routes, Router, CanActivateFn, createUrlTreeFromSnapshot } from '@angular/router';
import { inject } from '@angular/core';
import { AdminAuth } from './app/admin/admin-auth';

/** الحساب لازم يكون من الدور ده؛ غير كده بنوديه شاشة واضحة بدل ما الصفحة تلف */
const onlyRole: CanActivateFn = async () => {
  const auth = inject(AdminAuth);
  const router = inject(Router);
  await auth.init();
  // صفحة الدخول جوه نفس المسار (/cashier/login) — أي خروج عن /cashier بيكسر وضع التطبيق المستقل
  if (!auth.in()) return router.createUrlTree(['/cashier/login']);
  const role = auth.role();
  if (role === 'cashier') return true;
  // دور تاني: تنقّل كامل لتطبيقه هو، مش شاشة «حساب غلط»
  if (role === 'admin' || role === 'courier') {
    location.replace(role === 'admin' ? '/admin' : '/courier');
    return false;
  }
  return router.createUrlTree(['/wrong']);
};

export const routes: Routes = [
  {
    path: 'cashier',
    canActivate: [onlyRole],
    loadComponent: () => import('./app/staff/cashier-page').then((m) => m.CashierPage),
  },
  {
    path: 'wrong',
    loadComponent: () => import('./app/wrong-app').then((m) => m.WrongApp),
  },
  {
    path: 'cashier/delivery',
    canActivate: [onlyRole],
    loadComponent: () => import('./app/role-delivery').then((m) => m.RoleDelivery),
  },
  {
    path: 'cashier/profile',
    canActivate: [onlyRole],
    loadComponent: () => import('./app/role-profile').then((m) => m.RoleProfile),
  },
  {
    path: 'cashier/login',
    loadComponent: () => import('./app/admin/login').then((m) => m.AdminLogin),
  },
  {
    path: 'admin/login',
    loadComponent: () => import('./app/admin/login').then((m) => m.AdminLogin),
  },
  { path: '', pathMatch: 'full', redirectTo: 'cashier' },
  {
    path: '**',
    loadComponent: () => import('./app/role-redirect').then((m) => m.RoleRedirect),
  },
];
