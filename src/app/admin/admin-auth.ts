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
    let session = (await supabase.auth.getSession()).data.session as {
      user?: { email?: string };
    } | null;
    if (!session) {
      // الجلسة ممكن تكون لسه بتتحمّل من التخزين بعد الريفريش: بنستناها بدل ما نطرد المستخدم
      session = await new Promise<{ user?: { email?: string } } | null>((done) => {
        const t = setTimeout(() => done(null), 1200);
        const sub = supabase!.auth.onAuthStateChange((_e, s) => {
          clearTimeout(t);
          sub.data.subscription.unsubscribe();
          done(s);
        });
      });
    }
    if (!session) {
      // محاولة أخيرة: نجدّد التوكن المحفوظ قبل ما نعتبره خرج
      try {
        const r = await supabase.auth.refreshSession();
        if (r.data.session) session = r.data.session as { user?: { email?: string } };
      } catch {
        /* ignore */
      }
    }
    this.in.set(!!session);
    this.email.set((session as { user?: { email?: string } } | null)?.user?.email ?? null);
    if (session) {
      // الدور المحفوظ من آخر مرة: بيخلي التطبيق يفتح على طول من غير ما يستنى الشبكة
      const cached = readRole(this.email());
      if (cached) this.role.set(cached);
      await this.resolveRole();
    }
    this.ready.set(true);
  }

  /** بيحدد الدور: أدمن/كاشير من public.admins، أو كورير من public.couriers.
   *  لو الشبكة فشلت أو الرد مش واضح، بنسيب الدور المحفوظ بدل ما نطرد المستخدم لصفحة الدخول. */
  async resolveRole(): Promise<void> {
    if (!supabase) return;
    const user = (await supabase.auth.getUser()).data.user;
    if (!user?.id) return;
    const detected = await this.detectRole(user.id, user.email || '');
    if (detected) {
      this.role.set(detected);
      writeRole(user.email || '', detected);
    }
  }

  private async detectRole(
    uid: string,
    mail: string,
  ): Promise<'admin' | 'cashier' | 'courier' | null> {
    if (!supabase) return null;
    for (let attempt = 0; attempt < 2; attempt++) {
      const c = await supabase.from('couriers').select('id').eq('user_id', uid).maybeSingle();
      if (c.data) return 'courier';
      if (c.error) {
        await new Promise((r) => setTimeout(r, 400));
        continue;
      }
      if (mail) {
        const byMail = await supabase
          .from('couriers')
          .select('id')
          .ilike('email', mail)
          .maybeSingle();
        if (byMail.data) return 'courier';
      }
      const a = await supabase.from('admins').select('role').eq('user_id', uid).maybeSingle();
      if (a.error) {
        await new Promise((r) => setTimeout(r, 400));
        continue;
      }
      const r = (a.data as { role?: string } | null)?.role;
      if (r === 'cashier') return 'cashier';
      if (r === 'admin' || a.data) return 'admin';
      return null;
    }
    return null;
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
    if (!u) {
      // من غير نت: بنستخدم الإيميل المحفوظ في الجلسة بدل ما الاسم يفضل فاضي
      const mail = this.email() || '';
      return mail ? mail.split('@')[0] : '';
    }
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
      if (m.includes('email not confirmed'))
        return 'الإيميل لسه مش متأكد. فعّله من السوبابيز الأول.';
      return error.message;
    }
    this.in.set(true);
    this.email.set(data.user?.email ?? null);
    await this.resolveRole();
    const r = this.role();
    if (r) writeRole(data.user?.email ?? '', r);
    return null;
  }

  async logout() {
    if (supabase) await supabase.auth.signOut();
    else writeDemo(false);
    clearRole(this.email());
    this.role.set(null);
    this.in.set(false);
  }
}

const ROLE_KEY = 'briski-role';

/** الدور المحفوظ لآخر دخول — بيخلي فتح التطبيق فوري من غير ما يروح لصفحة الدخول. */
function readRole(email: string | null): 'admin' | 'cashier' | 'courier' | null {
  try {
    const raw = localStorage.getItem(ROLE_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { email?: string; role?: string };
    if (email && v.email && v.email !== email) return null;
    const r = v.role;
    return r === 'admin' || r === 'cashier' || r === 'courier' ? r : null;
  } catch {
    return null;
  }
}

function writeRole(email: string, role: 'admin' | 'cashier' | 'courier') {
  try {
    localStorage.setItem(ROLE_KEY, JSON.stringify({ email, role }));
  } catch {
    /* ignore */
  }
}

function clearRole(email: string | null) {
  try {
    const raw = localStorage.getItem(ROLE_KEY);
    if (!raw) return;
    const v = JSON.parse(raw) as { email?: string };
    if (!email || !v.email || v.email === email) localStorage.removeItem(ROLE_KEY);
  } catch {
    localStorage.removeItem(ROLE_KEY);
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
  // الكاشير ليه شاشته بس، والدليفري ليه شاشته — أي حاجة تانية بترجعهم لمكانهم
  const role = auth.role();
  if (role === 'courier') {
    location.replace('/courier');
    return false;
  }
  // حساب من غير أي صف دور: يروح للوجين بدل ما يفضل يلف بين /admin و /courier
  if (!role) return router.createUrlTree(['/admin/login']);
  if (role === 'cashier') {
    location.replace('/cashier');
    return false;
  }
  return true;
};

/** شاشة الدخول نفسها: لو فيه جلسة شغالة، متعرضهاش تاني - رجّع صاحبها لمكانه. */
export const loginGuard: CanActivateFn = async () => {
  const auth = inject(AdminAuth);
  const router = inject(Router);
  await auth.init();
  if (auth.in() && auth.role()) return router.createUrlTree([auth.homeFor(auth.role())]);
  return true;
};

/** حماية شاشة الكاشير: لازم داخل بحساب كاشير. */
export const cashierGuard: CanActivateFn = async () => {
  const auth = inject(AdminAuth);
  const router = inject(Router);
  await auth.init();
  if (!auth.in()) return router.createUrlTree(['/admin/login']);
  if (auth.role() !== 'cashier') {
    location.replace(auth.homeFor(auth.role()));
    return false;
  }
  return true;
};

/** حماية شاشة الدليفري: لازم داخل بحساب دليفري. */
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
