import { Injectable, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { supabase } from '../core/supabase';

/**
 * دخول اللوحة.
 * - مع مفاتيح Supabase: إيميل + باسورد من Supabase Auth، والجلسة محفوظة في المتصفح.
 * - من غير مفاتيح: وضع تجريبي محلي عشان الشاشات تتفتح (بيانات تحت).
 *
 * أي مستخدم في جدول public.admins بس هو اللي هيقدر يعدّل (RLS في الداتابيز).
 */
const DEMO_KEY = 'briski-admin-demo-session';

/** ⚠️ بيانات الوضع التجريبي فقط (لما مفاتيح Supabase فاضية) */
export const DEMO_LOGIN = { email: 'admin@briski.eg', pass: 'briski' };

@Injectable({ providedIn: 'root' })
export class AdminAuth {
  readonly live = !!supabase;
  readonly in = signal(false);
  readonly ready = signal(false);
  readonly email = signal<string | null>(null);
  readonly role = signal<'admin' | 'cashier' | 'courier' | null>(null);

  async init() {
    if (this.ready()) return;
    if (!supabase) {
      this.in.set(readDemo());
      this.ready.set(true);
      return;
    }
    const { data } = await supabase.auth.getSession();
    this.in.set(!!data.session);
    this.email.set(data.session?.user?.email ?? null);
    if (data.session) await this.resolveRole();
    this.ready.set(true);
  }

  /** بيحدد الدور: أدمن/كاشير من public.admins، أو كورير من public.couriers. */
  async resolveRole(): Promise<void> {
    if (!supabase) return;
    const uid = (await supabase.auth.getUser()).data.user?.id;
    if (!uid) return;
    const c = await supabase.from('couriers').select('id').eq('user_id', uid).maybeSingle();
    if (c.data) {
      this.role.set('courier');
      return;
    }
    // لو صف الكوريير مش مربوط بـ user_id، بنطابقه بالإيميل
    const mail = (await supabase.auth.getUser()).data.user?.email || '';
    if (mail) {
      const byMail = await supabase.from('couriers').select('id').ilike('email', mail).maybeSingle();
      if (byMail.data) {
        this.role.set('courier');
        return;
      }
    }
    const a = await supabase.from('admins').select('role').eq('user_id', uid).maybeSingle();
    const r = (a.data as { role?: string } | null)?.role;
    this.role.set(r === 'cashier' ? 'cashier' : r === 'admin' || a.data ? 'admin' : null);
  }

  /** المسار اللي الدور بيروحه بعد الدخول. */
  homeFor(role: 'admin' | 'cashier' | 'courier' | null): string {
    if (role === 'courier') return '/courier';
    if (role === 'cashier') return '/cashier';
    return '/admin';
  }

  /** اسم صاحب الحساب لعرضه في هيدر شاشات الموظفين. */
  async displayName(): Promise<string> {
    if (!supabase) return 'أدمن';
    const u = (await supabase.auth.getUser()).data.user;
    if (!u) return '';
    if (this.role() === 'courier') {
      const c = await supabase.from('couriers').select('name').eq('user_id', u.id).maybeSingle();
      if (c.data?.name) return c.data.name as string;
    }
    const mail = u.email || '';
    return mail ? mail.split('@')[0] : '';
  }

  /** بياخد موبايل أو إيميل: لو أرقام بيكوّن الإيميل جوه التطبيق. */
  static composeEmail(input: string): string {
    const v = input.trim();
    const digits = v.replace(/\D/g, '');
    if (v.includes('@')) return v.toLowerCase();
    if (digits.length >= 10) return digits.replace(/^0+/, '0') + '@briski.eg';
    return v.toLowerCase();
  }

  async login(email: string, pass: string): Promise<string | null> {
    if (!supabase) {
      const ok = email.trim().toLowerCase() === DEMO_LOGIN.email && pass === DEMO_LOGIN.pass;
      if (!ok) return 'الإيميل أو كلمة المرور غلط.';
      this.in.set(true);
      writeDemo(true);
      return null;
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: AdminAuth.composeEmail(email),
      password: pass,
    });
    if (error) {
      const m = error.message.toLowerCase();
      if (m.includes('invalid login')) return 'الإيميل أو كلمة المرور غلط.';
      if (m.includes('email not confirmed')) return 'الإيميل لسه مش متأكد. فعّله من السوبابيز الأول.';
      return error.message;
    }
    this.in.set(true);
    this.email.set(data.user?.email ?? null);
    await this.resolveRole();
    return null;
  }

  async logout() {
    if (supabase) await supabase.auth.signOut();
    else writeDemo(false);
    this.in.set(false);
  }
}

function readDemo(): boolean {
  try {
    return localStorage.getItem(DEMO_KEY) === '1';
  } catch {
    return false;
  }
}

function writeDemo(v: boolean) {
  try {
    if (v) localStorage.setItem(DEMO_KEY, '1');
    else localStorage.removeItem(DEMO_KEY);
  } catch {
    /* ignore */
  }
}

export const adminGuard: CanActivateFn = async (route) => {
  const auth = inject(AdminAuth);
  const router = inject(Router);
  await auth.init();
  if (!auth.in()) return router.createUrlTree(['/admin/login']);
  // الكاشير ليه شاشته بس، والكوريير ليه شاشته — أي حاجة تانية بترجعهم لمكانهم
  const role = auth.role();
  if (role === 'courier') return router.createUrlTree(['/courier']);
  if (!role) return router.createUrlTree(['/courier']);
  if (role === 'cashier') return router.createUrlTree(['/cashier']);
  return true;
};

/** حماية شاشة الكاشير: لازم داخل بحساب كاشير. */
export const cashierGuard: CanActivateFn = async () => {
  const auth = inject(AdminAuth);
  const router = inject(Router);
  await auth.init();
  if (!auth.in()) return router.createUrlTree(['/admin/login']);
  if (auth.role() !== 'cashier') return router.createUrlTree([auth.homeFor(auth.role())]);
  return true;
};

/** حماية شاشة الكوريير: لازم داخل بحساب كورير. */
export const courierGuard: CanActivateFn = async () => {
  const auth = inject(AdminAuth);
  const router = inject(Router);
  await auth.init();
  if (!auth.in()) {
    router.navigateByUrl('/admin/login');
    return false;
  }
  if (auth.role() !== 'courier') {
    router.navigateByUrl(auth.homeFor(auth.role()));
    return false;
  }
  return true;
};
