import { Injectable, signal } from '@angular/core';
import { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from './supabase';

/**
 * اللايف في لوحة التحكم: قناة واحدة على Supabase Realtime بتسمع أي تغيير في
 * الطلبات والمنتجات والأقسام والعروض، وأي شاشة بتسجل نفسها تتنادى أول ما
 * يحصل تغيير. لو الريالتايم مش متفعّل في المشروع، الحالة بتبقى error والشل
 * بيسحب كل شوية كخطة بديلة.
 */
export type LiveStatus = 'off' | 'connecting' | 'live' | 'error';
export type LiveEvent = { table: string; type: string };

const TABLES = ['orders', 'products', 'categories', 'offers'] as const;

@Injectable({ providedIn: 'root' })
export class AdminLive {
  readonly status = signal<LiveStatus>('off');
  readonly lastEvent = signal<LiveEvent | null>(null);

  private channel: RealtimeChannel | null = null;
  private readonly listeners = new Set<(e: LiveEvent) => void>();

  get active(): boolean {
    return this.status() === 'live';
  }

  on(fn: (e: LiveEvent) => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  start() {
    if (!supabase || this.channel) return;
    this.status.set('connecting');
    const channel = supabase.channel('briski-admin-live');
    for (const table of TABLES) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, (payload: any) => {
        const evt: LiveEvent = { table: payload?.table ?? table, type: payload?.eventType ?? '*' };
        this.lastEvent.set(evt);
        for (const fn of [...this.listeners]) fn(evt);
      });
    }
    channel.subscribe((state: string) => {
      if (state === 'SUBSCRIBED') this.status.set('live');
      else if (state === 'CHANNEL_ERROR' || state === 'TIMED_OUT' || state === 'CLOSED') this.status.set('error');
    });
    this.channel = channel;
  }

  stop() {
    const channel = this.channel;
    this.channel = null;
    this.status.set('off');
    this.listeners.clear();
    if (channel && supabase) supabase.removeChannel(channel);
  }
}
