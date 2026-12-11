
import { AfterViewInit, Component, ElementRef, OnDestroy, inject, input, output, signal, viewChild } from '@angular/core';
import type { Map as LMap, CircleMarker, LeafletMouseEvent } from 'leaflet';

/** ليفليت بيتحمّل عند الحاجة بس، عشان حجم الموقع للعميل مايكبرش */
type LeafletNS = typeof import('leaflet');
let L: LeafletNS | null = null;

/**
 * اختيار موقع الفرع بثلاث طرق:
 * 1) لصق لينك جوجل ماب واستخراج الإحداثيات منه
 * 2) الضغط على الخريطة
 * 3) الموقع الحالي من المتصفح
 */
@Component({
  selector: 'app-loc-picker',
  template: `
    <div class="lp">
      <div class="lp-tabs">
        <button type="button" [class.on]="mode() === 'link'" (click)="setMode('link')">لينك جوجل ماب</button>
        <button type="button" [class.on]="mode() === 'map'" (click)="setMode('map')">من الخريطة</button>
        <button type="button" [class.on]="mode() === 'geo'" (click)="pickGeo()">موقعي الحالي</button>
      </div>

      @if (mode() === 'link') {
        <div class="lp-link">
          <input
            dir="ltr"
            placeholder="https://maps.google.com/... أو 30.6106,30.9925"
            [value]="linkText()"
            (input)="linkText.set(val($event))"
          />
          <button type="button" class="lp-btn" (click)="fromLink()">استخراج</button>
        </div>
      }

      <div class="lp-map" #map></div>

      <div class="lp-foot">
        @if (pt()) {
          <span class="lp-ok">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5" /></svg>
            الموقع اتحدد
            <em dir="ltr">{{ pt()!.lat.toFixed(5) }}, {{ pt()!.lng.toFixed(5) }}</em>
          </span>
          <a class="lp-open" [href]="'https://www.google.com/maps/search/?api=1&query=' + pt()!.lat + ',' + pt()!.lng" target="_blank" rel="noopener">افتح في الخرائط</a>
        } @else {
          <span class="lp-hint">لسه مفيش موقع — الصق لينك، أو دوس على الخريطة، أو خُد موقعك الحالي.</span>
        }
      </div>

      @if (msg()) {
        <p class="lp-msg">{{ msg() }}</p>
      }
    </div>
  `,
})
export class LocationPicker implements AfterViewInit, OnDestroy {
  readonly lat = input<number | null>(null);
  readonly lng = input<number | null>(null);
  readonly picked = output<{ lat: number; lng: number }>();

  readonly mode = signal<'link' | 'map' | 'geo'>('map');
  readonly linkText = signal('');
  readonly pt = signal<{ lat: number; lng: number } | null>(null);
  readonly msg = signal('');

  private readonly mapEl = viewChild<ElementRef<HTMLDivElement>>('map');
  private map: LMap | null = null;
  private marker: CircleMarker | null = null;

  async ngAfterViewInit() {
    const start = this.startPoint();
    this.pt.set(start);
    const el = this.mapEl()?.nativeElement;
    if (!el) return;
    const mod = await import('leaflet');
    L = ((mod as unknown as { default?: LeafletNS }).default ?? mod) as LeafletNS;
    if (!L) return;
    this.map = L.map(el, { zoomControl: true, attributionControl: false }).setView([start.lat, start.lng], start.zoom);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(this.map);
    this.map.on('click', (e: LeafletMouseEvent) => this.set(e.latlng.lat, e.latlng.lng, false));
    this.draw(start.lat, start.lng);
    // الخريطة بتتحسب غلط لو اتعملت وهي مخفية
    setTimeout(() => this.map?.invalidateSize(), 250);
  }

  ngOnDestroy() {
    this.map?.remove();
    this.map = null;
  }

  private startPoint() {
    const la = this.lat();
    const ln = this.lng();
    if (typeof la === 'number' && typeof ln === 'number' && !isNaN(la) && !isNaN(ln)) {
      return { lat: la, lng: ln, zoom: 15 };
    }
    return { lat: 30.6106, lng: 30.9925, zoom: 11 };
  }

  private draw(lat: number, lng: number) {
    if (!this.map || !L) return;
    if (this.marker) {
      this.marker.setLatLng([lat, lng]);
      return;
    }
    this.marker = L.circleMarker([lat, lng], {
      radius: 9,
      color: '#F2A71B',
      weight: 3,
      fillColor: '#630716',
      fillOpacity: 1,
    }).addTo(this.map);
  }

  private set(lat: number, lng: number, recenter: boolean) {
    this.pt.set({ lat, lng });
    this.msg.set('');
    this.draw(lat, lng);
    if (recenter && this.map) this.map.setView([lat, lng], 16);
    this.picked.emit({ lat, lng });
  }

  val(e: Event) {
    return (e.target as HTMLInputElement).value;
  }

  setMode(m: 'link' | 'map' | 'geo') {
    this.mode.set(m);
    setTimeout(() => this.map?.invalidateSize(), 120);
  }

  /** استخراج الإحداثيات من أي شكل من أشكال لينكات جوجل ماب */
  fromLink() {
    const raw = this.linkText().trim();
    if (!raw) {
      this.msg.set('الصق لينك جوجل ماب الأول');
      return;
    }
    const found = parseCoords(raw);
    if (!found) {
      this.msg.set('مقدرتش أطلع الإحداثيات من اللينك ده. افتح اللينك في جوجل ماب وانسخ الجزء اللي فيه الأرقام زي 30.6106,30.9925');
      return;
    }
    this.set(found.lat, found.lng, true);
    this.mode.set('map');
  }

  pickGeo() {
    this.mode.set('geo');
    if (!navigator.geolocation) {
      this.msg.set('المتصفح ده مش بيدعم تحديد الموقع');
      return;
    }
    this.msg.set('بنجيب موقعك…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.set(pos.coords.latitude, pos.coords.longitude, true);
        this.mode.set('map');
      },
      () => this.msg.set('مقدرناش نجيب موقعك. اسمح للمتصفح بالوصول للموقع وجرّب تاني، أو دوس على الخريطة.'),
      { enableHighAccuracy: true, timeout: 12000 }
    );
  }
}

/** كل الأشكال الشائعة للينك جوجل ماب + الإحداثيات المكتوبة على طول */
export function parseCoords(text: string): { lat: number; lng: number } | null {
  const t = String(text || '');
  const patterns = [
    /@(-?\d{1,3}\.\d+),(-?\d{1,3}\.\d+)/, // .../@30.6106,30.9925,15z
    /[?&]q=(-?\d{1,3}\.\d+),(-?\d{1,3}\.\d+)/, // ?q=lat,lng
    /!3d(-?\d{1,3}\.\d+)!4d(-?\d{1,3}\.\d+)/, // data blob
    /[?&](?:ll|center|destination)=(-?\d{1,3}\.\d+),(-?\d{1,3}\.\d+)/,
    /^\s*(-?\d{1,3}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\s*$/, // 30.6,30.9
  ];
  for (const re of patterns) {
    const m = t.match(re);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
    }
  }
  return null;
}
