import { Routes, Router, CanActivateFn, createUrlTreeFromSnapshot } from '@angular/router';
import { inject } from '@angular/core';
import { AdminAuth } from './app/admin/admin-auth';

/** الحساب لازم يكون من الدور ده؛ غير كده بنوديه شاشة واضحة بدل ما الصفحة تلف */
const onlyRole: CanActivateFn = async () => {
  const auth = inject(AdminAuth);
  const router = inject(Router);
  await auth.init();
  // صفحة الدخول جوه نفس المسار (/courier/login) — أي خروج عن /courier بيكسر وضع التطبيق المستقل
  if (!auth.in()) return router.createUrlTree(['/courier/login']);
  const role = auth.role();
  if (role === 'courier') return true;
  if (role === 'admin' || role === 'cashier') {
    location.replace(role === 'admin' ? '/admin' : '/cashier');
    return false;
  }
  return router.createUrlTree(['/wrong']);
};

export const routes: Routes = [
  {
    path: 'courier',
    canActivate: [onlyRole],
    loadComponent: () => import('./app/admin/courier').then((m) => m.CourierPage),
  },
  {
    path: 'wrong',
    loadComponent: () => import('./app/wrong-app').then((m) => m.WrongApp),
  },
  {
    path: 'courier/profile',
    canActivate: [onlyRole],
    loadComponent: () => import('./app/role-profile').then((m) => m.RoleProfile),
  },
  {
    path: 'courier/login',
    loadComponent: () => import('./app/admin/login').then((m) => m.AdminLogin),
  },
  {
    path: 'admin/login',
    loadComponent: () => import('./app/admin/login').then((m) => m.AdminLogin),
  },
  { path: '', pathMatch: 'full', redirectTo: 'courier' },
  {
    path: '**',
    loadComponent: () => import('./app/role-redirect').then((m) => m.RoleRedirect),
  },
];
