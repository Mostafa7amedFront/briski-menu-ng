-- ============================================================================
-- بريسكي — الميجريشن الأول (سوبابيز)
-- شغّله مرة واحدة من Supabase SQL Editor أو بـ `supabase db push`.
-- بيعمل: الجداول + الفهارس + الحماية (RLS) + باكت الصور + الإيصالات.
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 0) دالة updated_at + المشرفين
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- المشرفون: أي مستخدم في auth.users يتضاف هنا يقدر يدخل اللوحة ويعدّل.
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  email      text,
  created_at timestamptz not null default now()
);

-- هل المستخدم الحالي مشرف؟
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------------
-- 1) الأقسام
-- ---------------------------------------------------------------------------
create table if not exists public.categories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  slug       text unique,
  note       text,
  cover_url  text,
  sort_order int  not null default 0,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists categories_touch on public.categories;
create trigger categories_touch before update on public.categories
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- 2) المنتجات
-- ---------------------------------------------------------------------------
create table if not exists public.products (
  id           uuid primary key default gen_random_uuid(),
  category_id  uuid references public.categories (id) on delete set null,
  name         text not null,
  description  text,
  price        numeric(10, 2) not null check (price >= 0),
  image_url    text,
  is_available boolean not null default true,
  sort_order   int not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists products_category_idx on public.products (category_id);
create index if not exists products_available_idx on public.products (is_available);

drop trigger if exists products_touch on public.products;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- 3) إعدادات المطعم (صف واحد) + عناوين + أرقام + سوشيال
-- ---------------------------------------------------------------------------
create table if not exists public.restaurant_settings (
  id             boolean primary key default true check (id),
  name           text not null default 'بريسكي',
  delivery_fee   numeric(10, 2) not null default 20,
  vodafone_cash  text,
  instapay_name  text,
  instapay_handle text,
  hours          text,
  updated_at     timestamptz not null default now()
);

insert into public.restaurant_settings (id) values (true) on conflict (id) do nothing;

drop trigger if exists settings_touch on public.restaurant_settings;
create trigger settings_touch before update on public.restaurant_settings
  for each row execute function public.touch_updated_at();

-- العناوين: ممكن أكتر من عنوان (الفرع الأساسي + فرع تاني)
create table if not exists public.restaurant_addresses (
  id         uuid primary key default gen_random_uuid(),
  label      text,
  address    text not null,
  is_primary boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create unique index if not exists one_primary_address
  on public.restaurant_addresses (is_primary) where is_primary;

create table if not exists public.restaurant_phones (
  id         uuid primary key default gen_random_uuid(),
  phone      text not null,
  label      text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.social_links (
  id         uuid primary key default gen_random_uuid(),
  platform   text not null,
  url        text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 4) الطلبات
-- ---------------------------------------------------------------------------
create table if not exists public.orders (
  id             uuid primary key default gen_random_uuid(),
  order_no       text unique not null,
  customer_name  text not null,
  phone          text not null,
  address        text not null,
  notes          text,
  -- items: صورة ثابتة من المنيو وقت الطلب [{ name, q, price }]
  items          jsonb not null default '[]'::jsonb,
  subtotal       numeric(10, 2) not null default 0,
  delivery_fee   numeric(10, 2) not null default 0,
  total          numeric(10, 2) not null default 0,
  payment_method text not null check (payment_method in ('cod', 'vodafone', 'instapay')),
  status         text not null default 'new'
                 check (status in ('new', 'confirmed', 'preparing', 'on_the_way', 'done', 'canceled')),
  -- صورة إيصال التحويل + المبلغ اللي العميل بيقول إنه حوّله
  receipt_url    text,
  receipt_amount numeric(10, 2),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_status_idx  on public.orders (status);

drop trigger if exists orders_touch on public.orders;
create trigger orders_touch before update on public.orders
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- 5) الحماية (RLS)
--    المنيو: قراءة عامة للأصناف المتاحة، كتابة للمشرفين.
--    الطلبات: إضافة من أي حد (العميل)، قراءة وتعديل للمشرفين بس.
-- ---------------------------------------------------------------------------
alter table public.admins                enable row level security;
alter table public.categories            enable row level security;
alter table public.products              enable row level security;
alter table public.restaurant_settings   enable row level security;
alter table public.restaurant_addresses  enable row level security;
alter table public.restaurant_phones     enable row level security;
alter table public.social_links          enable row level security;
alter table public.orders                enable row level security;

-- المشرفين: كل واحد يشوف صفه
drop policy if exists admins_self_read on public.admins;
create policy admins_self_read on public.admins
  for select using (user_id = auth.uid());

-- الأقسام
drop policy if exists categories_public_read on public.categories;
create policy categories_public_read on public.categories
  for select using (is_active or public.is_admin());

drop policy if exists categories_admin_write on public.categories;
create policy categories_admin_write on public.categories
  for all using (public.is_admin()) with check (public.is_admin());

-- المنتجات
drop policy if exists products_public_read on public.products;
create policy products_public_read on public.products
  for select using (is_available or public.is_admin());

drop policy if exists products_admin_write on public.products;
create policy products_admin_write on public.products
  for all using (public.is_admin()) with check (public.is_admin());

-- الإعدادات (قراءة عامة، كتابة للمشرفين)
drop policy if exists settings_public_read on public.restaurant_settings;
create policy settings_public_read on public.restaurant_settings for select using (true);
drop policy if exists settings_admin_write on public.restaurant_settings;
create policy settings_admin_write on public.restaurant_settings
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists addresses_public_read on public.restaurant_addresses;
create policy addresses_public_read on public.restaurant_addresses for select using (true);
drop policy if exists addresses_admin_write on public.restaurant_addresses;
create policy addresses_admin_write on public.restaurant_addresses
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists phones_public_read on public.restaurant_phones;
create policy phones_public_read on public.restaurant_phones for select using (true);
drop policy if exists phones_admin_write on public.restaurant_phones;
create policy phones_admin_write on public.restaurant_phones
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists socials_public_read on public.social_links;
create policy socials_public_read on public.social_links for select using (true);
drop policy if exists socials_admin_write on public.social_links;
create policy socials_admin_write on public.social_links
  for all using (public.is_admin()) with check (public.is_admin());

-- الطلبات: العميل يقدر يضيف بس، والمشرف يقرا ويعدّل
drop policy if exists orders_public_insert on public.orders;
create policy orders_public_insert on public.orders
  for insert to anon, authenticated with check (true);

drop policy if exists orders_admin_read on public.orders;
create policy orders_admin_read on public.orders
  for select using (public.is_admin());

drop policy if exists orders_admin_update on public.orders;
create policy orders_admin_update on public.orders
  for update using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- 6) التخزين (Storage)
--    product-images: عام للقراءة (صور المنيو)، كتابة للمشرفين.
--    receipts:       خاص، العميل يقدر يرفع بس، والقراءة للمشرفين.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true),
       ('receipts', 'receipts', false)
on conflict (id) do nothing;

-- صور المنتجات
drop policy if exists product_images_read on storage.objects;
create policy product_images_read on storage.objects
  for select using (bucket_id = 'product-images');

drop policy if exists product_images_write on storage.objects;
create policy product_images_write on storage.objects
  for insert to authenticated with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists product_images_update on storage.objects;
create policy product_images_update on storage.objects
  for update to authenticated using (bucket_id = 'product-images' and public.is_admin());

drop policy if exists product_images_delete on storage.objects;
create policy product_images_delete on storage.objects
  for delete to authenticated using (bucket_id = 'product-images' and public.is_admin());

-- إيصالات التحويل: رفع من غير تسجيل دخول، قراءة للمشرفين فقط
drop policy if exists receipts_insert on storage.objects;
create policy receipts_insert on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'receipts');

drop policy if exists receipts_admin_read on storage.objects;
create policy receipts_admin_read on storage.objects
  for select to authenticated using (bucket_id = 'receipts' and public.is_admin());

-- ---------------------------------------------------------------------------
-- 7) أول مشرف: بعد ما تعمل مستخدم في Authentication > Users، شغّل:
--    insert into public.admins (user_id, email)
--    select id, email from auth.users where email = 'YOUR-EMAIL-HERE';
-- ---------------------------------------------------------------------------
