import { Injectable, signal } from '@angular/core';
import { supabase } from './supabase';

/** المفتاح العام لـ VAPID — آمن إنه يبقى في المتصفح، والسري في سوبابيز و فيرسل بس. */
export const VAPID_PUBLIC_KEY =
  'BM3p7-MYwR4tWlvQ63uYlLAHCwPHC7lbUZxDblhTJTZqlWrmAJ4slSGWboDWZx6ePFHEv3NBxj_1ixPgZWt1Lrs';

export type PushState = 'unknown' | 'unsupported' | 'off' | 'on' | 'denied' | 'busy';

function toBytes(b64: string): ArrayBuffer {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const buf = new ArrayBuffer(raw.length);
  const out = new Uint8Array(buf);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return buf;
}

function toB64(buf: ArrayBuffer | null): string {
  if (!buf) return '';
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * إشعارات المتصفح للوحة التحكم.
 * الاشتراك بيتسجل في push_subscriptions، والسيرفر بيبعت منه على كل طلب جديد.
 */
@Injectable({ providedIn: 'root' })
export class Push {
  readonly state = signal<PushState>('unknown');
  readonly error = signal<string | null>(null);
  readonly ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  readonly standalone =
    (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches) ||
    (navigator as unknown as { standalone?: boolean }).standalone === true;
  readonly supported =
    'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!supabase;

  private saving = false;

  /** بيرفع الاشتراك على السيرفر. بيرجّع true لو السطر اتحفظ. */
  /** دور صاحب الاشتراك: الأدمن/الكاشير/الدليفري — السيرفر بيوجّه الإشعار على أساسه */
  role: 'admin' | 'cashier' | 'courier' = 'admin';

  private async save(sub: PushSubscription): Promise<boolean> {
    if (!supabase) return false;
    const uid = (await supabase.auth.getUser()).data.user?.id ?? null;
    const { error } = await supabase.from('push_subscriptions').upsert(
      {
        endpoint: sub.endpoint,
        p256dh: toB64(sub.getKey('p256dh')),
        auth: toB64(sub.getKey('auth')),
        ua: navigator.userAgent.slice(0, 200),
        last_seen_at: new Date().toISOString(),
        role: this.role,
        user_id: uid,
      },
      { onConflict: 'endpoint' }
    );
    return !error;
  }

  /**
   * بيضمن إن فيه اشتراك حقيقي في المتصفح ومحفوظ على السيرفر.
   * لو الصلاحية ممنوحة والاشتراك ضاع (تحديث sw أو المتصفح شاله) بيعيد التسجيل بهدوء.
   */
  private async ensure(): Promise<PushState> {
    if (!this.supported || !supabase) return 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    if (Notification.permission !== 'granted') return 'off';
    try {
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: toBytes(VAPID_PUBLIC_KEY),
        });
      }
      const ok = await this.save(sub);
      if (!ok) {
        this.error.set('الاشتراك مش متسجل على السيرفر. جرّب تقفل التوجل وتفتحه تاني.');
        return 'off';
      }
      return 'on';
    } catch {
      // فشل مؤقت (شبكة/متصفح) — مش بنمسح أي سطر ومش بنقفل التوجل لمجرد الخطأ ده
      return 'off';
    }
  }

  async init(role?: 'admin' | 'cashier' | 'courier') {
    if (role) this.role = role;
    if (!this.supported) {
      this.state.set('unsupported');
      return;
    }
    if (Notification.permission === 'denied') {
      this.state.set('denied');
      return;
    }
    if (this.saving) return;
    this.saving = true;
    try {
      this.state.set(await this.ensure());
    } finally {
      this.saving = false;
    }
  }

  /** لما service worker جديد ياخد السيطرة، بنعيد تسجيل الاشتراك عشان البوش مايبوظش. */
  watchSwUpdates() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (Notification.permission === 'granted') void this.init();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && Notification.permission === 'granted') void this.init();
    });
  }

  async enable(role?: 'admin' | 'cashier' | 'courier'): Promise<void> {
    if (role) this.role = role;
    this.error.set(null);
    if (!this.supported || !supabase) {
      this.state.set('unsupported');
      return;
    }
    this.state.set('busy');
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        this.state.set(perm === 'denied' ? 'denied' : 'off');
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: toBytes(VAPID_PUBLIC_KEY),
        }));

      const ok = await this.save(sub);
      if (!ok) {
        this.error.set('الاشتراك مظهرش على السيرفر، جرّب تاني.');
        this.state.set('off');
        return;
      }
      this.state.set('on');
    } catch {
      this.error.set('المتصفح مرداش يفعّل الإشعارات.');
      this.state.set('off');
    }
  }

  async disable(): Promise<void> {
    if (!supabase) return;
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
        await sub.unsubscribe();
      }
    } catch {
      /* ignore */
    }
    this.state.set('off');
  }
}
