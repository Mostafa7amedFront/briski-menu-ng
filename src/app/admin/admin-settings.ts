import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminConfig, Branch } from './admin-config';
import { LocationPicker } from './location-picker';
import { n } from '../core/format';

@Component({
  selector: 'app-admin-settings',
  imports: [RouterLink, LocationPicker],
  template: `
    <div class="adm-page">
      <div class="adm-head">
        <div>
          <h1>الإعدادات</h1>
          <p class="adm-sub">كل حاجة هنا بتظهر على الموقع فورًا: طرق الدفع، الفروع، رسوم التوصيل، الأرقام والسوشيال.</p>
        </div>
      </div>

      @if (cfg.error()) { <div class="adm-err">{{ cfg.error() }}</div> }

      <div class="ds-stack">
        <!-- طباعة المنيو -->
        <section class="ds-card">
          <div class="ds-card-h"><h2>طباعة المنيو</h2></div>
          <p class="adm-muted" style="margin:0 0 10px">منيو A4 جاهز للطباعة، فيه كود QR بيوصل للموقع. بيتصدّر PDF أو صورة PNG.</p>
          <div class="ds-acts" style="padding:0">
            <a class="ds-btn primary sm" routerLink="/admin/menu-print">طباعة المنيو</a>
          </div>
        </section>

        <!-- بيانات المطعم -->
        <section class="ds-card">
          <div class="ds-card-h"><h2>بيانات المطعم</h2></div>
          <div class="ds-grid2">
            <label class="ds-field"><span>الاسم</span>
              <input class="ds-in" [value]="name()" (input)="name.set(val($event))" />
            </label>
            <label class="ds-field"><span>رسوم التوصيل (ج.م)</span>
              <input class="ds-in" inputmode="decimal" dir="ltr" [value]="fee()" (input)="fee.set(val($event))" />
            </label>
            <label class="ds-field"><span>مواعيد العمل</span>
              <input class="ds-in" [value]="hours()" (input)="hours.set(val($event))" placeholder="يوميًا 12 ظهرًا - 3 فجرًا" />
            </label>
          </div>
          <div class="ds-acts" style="padding:0">
            <button class="ds-btn primary sm" type="button" (click)="saveInfo()" [disabled]="busy()">حفظ البيانات</button>
            @if (msg()) { <span class="ds-hint" [class.ds-err]="msgErr()">{{ msg() }}</span> }
          </div>
        </section>

        <!-- الفروع -->
        <section class="ds-card">
          <div class="ds-card-h">
            <h2>الفروع</h2>
            <button class="ds-btn sm" type="button" (click)="newBranch.set(!newBranch())">+ فرع جديد</button>
          </div>

          @if (newBranch()) {
            <div class="ds-form">
              <div class="ds-grid2">
                <label class="ds-field"><span>اسم الفرع</span>
                  <input class="ds-in" [value]="bLabel()" (input)="bLabel.set(val($event))" placeholder="الفرع الرئيسي" />
                </label>
                <label class="ds-field"><span>رقم التليفون</span>
                  <input class="ds-in" dir="ltr" [value]="bPhone()" (input)="bPhone.set(val($event))" placeholder="01031900138" />
                </label>
                <label class="ds-field"><span>العنوان (اللوكيشن)</span>
                  <input class="ds-in" [value]="bAddr()" (input)="bAddr.set(val($event))" placeholder="المنوفية - تلا، أمام الساحة الشعبية" />
                </label>
              </div>
              <app-loc-picker [lat]="bLat()" [lng]="bLng()" (picked)="setNewPoint($event)" />
              <div class="ds-acts" style="padding:0">
                <button class="ds-btn primary sm" type="button" (click)="addBranch()">إضافة الفرع</button>
                <button class="ds-btn sm" type="button" (click)="newBranch.set(false)">إلغاء</button>
                @if (bMsg()) { <span class="ds-err">{{ bMsg() }}</span> }
              </div>
            </div>
          }

          @for (b of cfg.branches(); track b.id) {
            <article class="ds-item" style="margin-bottom:8px">
              @if (editId() === b.id) {
                <div style="padding:12px">
                  <div class="ds-grid2">
                    <label class="ds-field"><span>اسم الفرع</span>
                      <input class="ds-in" [value]="eLabel()" (input)="eLabel.set(val($event))" />
                    </label>
                    <label class="ds-field"><span>رقم التليفون</span>
                      <input class="ds-in" dir="ltr" [value]="ePhone()" (input)="ePhone.set(val($event))" />
                    </label>
                    <label class="ds-field"><span>العنوان</span>
                      <input class="ds-in" [value]="eAddr()" (input)="eAddr.set(val($event))" />
                    </label>
                  </div>
                  <app-loc-picker [lat]="eLat()" [lng]="eLng()" (picked)="setEditPoint($event)" />
                  <div class="ds-acts" style="padding:0">
                    <button class="ds-btn primary sm" type="button" (click)="saveBranch(b)">حفظ</button>
                    <button class="ds-btn sm" type="button" (click)="editId.set('')">إلغاء</button>
                  </div>
                </div>
              } @else {
                <div class="ds-row" style="cursor:default">
                  <span class="ds-av"><img src="img/icons/site.svg" alt="" /></span>
                  <span class="ds-row-t">
                    <b>{{ b.label }}@if (b.is_primary) { · الأساسي }</b>
                    <small>{{ b.address }}</small>
                    @if (b.phone) { <small dir="ltr">{{ b.phone }}</small> }
                    @if (b.lat && b.lng) {
                      <small class="ds-geo" dir="ltr">{{ b.lat }}, {{ b.lng }}</small>
                    } @else {
                      <small class="ds-geo off">مفيش موقع على الخريطة</small>
                    }
                  </span>
                  <span class="ds-row-s"></span>
                </div>
                <div class="ds-acts">
                  <a class="ds-btn sm" target="_blank" rel="noopener" [href]="b.lat && b.lng ? 'https://www.google.com/maps/search/?api=1&query=' + b.lat + ',' + b.lng : 'https://maps.google.com/?q=' + enc(b.address)">الخريطة</a>
                  <button class="ds-btn sm" type="button" (click)="edit(b)">تعديل</button>
                  @if (!b.is_primary) {
                    <button class="ds-btn sm" type="button" (click)="makePrimary(b)">خليه الأساسي</button>
                  }
                  @if (confirmId() === b.id) {
                    <button class="ds-btn sm danger" type="button" (click)="delBranch(b)">تأكيد الحذف</button>
                    <button class="ds-btn sm" type="button" (click)="confirmId.set('')">إلغاء</button>
                  } @else {
                    <button class="ds-btn sm danger" type="button" (click)="confirmId.set(b.id)">حذف</button>
                  }
                </div>
              }
            </article>
          }
          @if (!cfg.branches().length) {
            <div class="ds-empty"><b>مفيش فروع لسه</b>ضيف فرع عشان يظهر على الموقع.</div>
          }
        </section>

        <!-- الأرقام -->
        <section class="ds-card">
          <div class="ds-card-h"><h2>أرقام التليفون</h2></div>
          <div class="ds-form">
            <div class="ds-grid2">
              <label class="ds-field"><span>الرقم</span>
                <input class="ds-in" dir="ltr" [value]="pNum()" (input)="pNum.set(val($event))" placeholder="01XXXXXXXXX" />
              </label>
              <label class="ds-field"><span>الوصف</span>
                <input class="ds-in" [value]="pLabel()" (input)="pLabel.set(val($event))" placeholder="دليفري" />
              </label>
            </div>
            <div class="ds-acts" style="padding:0">
              <button class="ds-btn primary sm" type="button" (click)="addPhone()">إضافة رقم</button>
              @if (pMsg()) { <span class="ds-err">{{ pMsg() }}</span> }
            </div>
          </div>
          @for (p of cfg.phones(); track p.id) {
            <div class="ph-row">
              <div class="ph-top">
                <b class="ph-num" dir="ltr">{{ p.phone }}</b>
                <button class="ds-btn sm danger" type="button" (click)="delPhone(p.id)">حذف</button>
              </div>
              <input
                class="adm-input ph-label"
                placeholder="اسم الرقم (مثال: رقم الاستفسار)"
                [value]="p.label || ''"
                (change)="savePhone(p.id, { label: val($event) })"
              />
              <div class="ph-sw">
                <button
                  type="button"
                  class="ph-tg"
                  [class.on]="p.has_call"
                  [attr.aria-pressed]="p.has_call"
                  (click)="savePhone(p.id, { has_call: !p.has_call })"
                >
                  <span class="ph-tg-k"></span> اتصال
                </button>
                <button
                  type="button"
                  class="ph-tg wa"
                  [class.on]="p.has_whatsapp"
                  [attr.aria-pressed]="p.has_whatsapp"
                  (click)="savePhone(p.id, { has_whatsapp: !p.has_whatsapp })"
                >
                  <span class="ph-tg-k"></span> واتساب
                </button>
              </div>
            </div>
          }
          @if (!cfg.phones().length) {
            <div class="ds-empty"><b>مفيش أرقام لسه</b>ضيف رقم تواصل عشان يظهر في اتصل بينا.</div>
          }
        </section>

        <!-- السوشيال -->
        <section class="ds-card">
          <div class="ds-card-h"><h2>السوشيال ميديا</h2></div>
          @for (s of socialRows; track s.key) {
            <label class="ds-field"><span>{{ s.label }}</span>
              <input class="ds-in" dir="ltr" [value]="socialValue(s.key)" (input)="setSocial(s.key, val($event))" [placeholder]="s.ph" />
            </label>
          }
          <div class="ds-acts" style="padding:0">
            <button class="ds-btn primary sm" type="button" (click)="saveSocials()">حفظ السوشيال</button>
            @if (soMsg()) { <span class="ds-ok">{{ soMsg() }}</span> }
          </div>
        </section>
      </div>
    </div>
  `,
})
export class AdminSettings {
  readonly cfg = inject(AdminConfig);

  readonly busy = signal(false);
  readonly msg = signal('');
  readonly msgErr = signal(false);
  readonly bMsg = signal('');
  readonly pMsg = signal('');
  readonly soMsg = signal('');

  readonly name = signal('');
  readonly fee = signal('');
  readonly hours = signal('');

  readonly newBranch = signal(false);
  readonly bLat = signal<number | null>(null);
  readonly bLng = signal<number | null>(null);
  readonly eLat = signal<number | null>(null);
  readonly eLng = signal<number | null>(null);
  readonly bLabel = signal('');
  readonly bAddr = signal('');
  readonly bPhone = signal('');

  readonly editId = signal('');
  readonly confirmId = signal('');
  readonly eLabel = signal('');
  readonly eAddr = signal('');
  readonly ePhone = signal('');

  readonly pNum = signal('');
  readonly pLabel = signal('');

  readonly socialRows = [
    { key: 'instagram', label: 'إنستجرام', ph: 'https://instagram.com/…' },
    { key: 'tiktok', label: 'تيك توك', ph: 'https://tiktok.com/@…' },
    { key: 'whatsapp', label: 'واتساب', ph: 'https://wa.me/2010…' },
    { key: 'facebook', label: 'فيسبوك', ph: 'https://facebook.com/…' },
  ];

  private readonly socialDraft = signal<Record<string, string>>({});

  constructor() {
    this.cfg.load().then(() => this.fill());
  }

  private fill() {
    const s = this.cfg.settings();
    if (s) {
      this.name.set(s.name ?? '');
      this.fee.set(String(s.delivery_fee ?? 0));
      this.hours.set(s.hours ?? '');
    }
    const d: Record<string, string> = {};
    for (const r of this.socialRows) d[r.key] = this.cfg.socials().find((x) => x.platform === r.key)?.url ?? '';
    this.socialDraft.set(d);
  }

  val(e: Event) {
    return (e.target as HTMLInputElement).value;
  }

  chk(e: Event) {
    return (e.target as HTMLInputElement).checked;
  }

  enc(s: string) {
    return encodeURIComponent(s || '');
  }

  async saveInfo() {
    this.busy.set(true);
    const e = await this.cfg.saveSettings({
      name: this.name().trim() || 'بريسكي',
      delivery_fee: Number(this.fee() || 0),
      hours: this.hours().trim() || null,
    });
    this.busy.set(false);
    this.msgErr.set(!!e);
    this.msg.set(e || 'اتحفظ ✓');
    setTimeout(() => this.msg.set(''), 2500);
  }

  async addBranch() {
    if (this.bAddr().trim().length < 4) {
      this.bMsg.set('اكتب عنوان الفرع');
      return;
    }
    const e = await this.cfg.addBranch({
      label: this.bLabel().trim() || 'فرع',
      address: this.bAddr().trim(),
      phone: this.bPhone().trim() || null,
      lat: this.bLat(),
      lng: this.bLng(),
      is_primary: false,
    });
    if (e) {
      this.bMsg.set(e);
      return;
    }
    this.bMsg.set('');
    this.bLabel.set('');
    this.bAddr.set('');
    this.bPhone.set('');
    this.bLat.set(null);
    this.bLng.set(null);
    this.newBranch.set(false);
  }

  edit(b: Branch) {
    this.editId.set(b.id);
    this.eLabel.set(b.label);
    this.eAddr.set(b.address);
    this.ePhone.set(b.phone ?? '');
    this.eLat.set(b.lat ?? null);
    this.eLng.set(b.lng ?? null);
  }

  setNewPoint(p: { lat: number; lng: number }) {
    this.bLat.set(p.lat);
    this.bLng.set(p.lng);
  }

  setEditPoint(p: { lat: number; lng: number }) {
    this.eLat.set(p.lat);
    this.eLng.set(p.lng);
  }

  async saveBranch(b: Branch) {
    const e = await this.cfg.updateBranch(b.id, {
      label: this.eLabel().trim() || b.label,
      address: this.eAddr().trim(),
      phone: this.ePhone().trim() || null,
      lat: this.eLat(),
      lng: this.eLng(),
    });
    if (e) {
      this.bMsg.set(e);
      return;
    }
    this.editId.set('');
  }

  async makePrimary(b: Branch) {
    await this.cfg.updateBranch(b.id, { is_primary: true });
  }

  async delBranch(b: Branch) {
    this.confirmId.set('');
    const e = await this.cfg.deleteBranch(b.id);
    if (e) this.bMsg.set(e);
  }

  async savePhone(id: string, patch: { label?: string; has_call?: boolean; has_whatsapp?: boolean }) {
    const clean: { label?: string | null; has_call?: boolean; has_whatsapp?: boolean } = { ...patch };
    if ('label' in clean) clean.label = (clean.label || '').trim() || null;
    const e = await this.cfg.updatePhone(id, clean);
    if (e) this.pMsg.set(e);
    else this.pMsg.set('');
  }

  async addPhone() {
    const p = this.pNum().trim();
    if (!/^01\d{9}$/.test(p)) {
      this.pMsg.set('اكتب رقم موبايل صحيح (11 رقم)');
      return;
    }
    const e = await this.cfg.addPhone(p, this.pLabel().trim());
    if (e) {
      this.pMsg.set(e);
      return;
    }
    this.pMsg.set('');
    this.pNum.set('');
    this.pLabel.set('');
  }

  async delPhone(id: string) {
    await this.cfg.deletePhone(id);
  }

  socialValue(k: string) {
    return this.socialDraft()[k] ?? '';
  }

  setSocial(k: string, v: string) {
    this.socialDraft.update((d) => ({ ...d, [k]: v }));
  }

  async saveSocials() {
    const d = this.socialDraft();
    for (const r of this.socialRows) {
      const e = await this.cfg.saveSocial(r.key, d[r.key] ?? '');
      if (e) {
        this.soMsg.set(e);
        return;
      }
    }
    this.soMsg.set('اتحفظ ✓');
    setTimeout(() => this.soMsg.set(''), 2500);
  }
}
