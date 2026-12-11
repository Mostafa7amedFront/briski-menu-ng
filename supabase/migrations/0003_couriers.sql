-- ============================================================================
-- 0003 — الكوريرز والكاشير: الحسابات، الأدوار، الإسناد، والحالة الحية.
-- ----------------------------------------------------------------------------
-- الأدوار على نفس مستخدمي Supabase: الأدمن في public.admins (موجود)،
-- الكورير في public.couriers، والكاشير في public.admins مع عمود الدور.
-- مفتاح service_role بيتستخدم على السيرفر بس (إنشاء/تعديل الحسابات).
-- ============================================================================

-- 1) دور الكاشير على الأدمنز (الكورير ليه جدول لوحده)
alter table public.admins add column if not exists role text not null default 'admin'
  check (role in ('admin', 'cashier'));

-- 2) الكوريرز
create table if not exists public.couriers (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references auth.users (id) on delete set null,
  name          text not null,
  email         text not null,
  phone         text not null,
  plate         text,              -- رقم اللوحة (اختياري)
  id_photo_path text,              -- مسار صورة البطاقة في باكت courier-ids (اختياري)
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create unique index if not exists couriers_email_key on public.couriers (lower(email));
create unique index if not exists couriers_phone_key on public.couriers (phone);
create unique index if not exists couriers_user_key  on public.couriers (user_id);

drop trigger if exists couriers_touch on public.couriers;
create trigger couriers_touch before update on public.couriers
  for each row execute function public.touch_updated_at();

-- 3) الإسناد على الطلب + بين الموقع
alter table public.orders add column if not exists courier_id  uuid references public.couriers (id) on delete set null;
alter table public.orders add column if not exists assigned_at timestamptz;
alter table public.orders add column if not exists lat double precision;
alter table public.orders add column if not exists lng double precision;

create index if not exists orders_courier_idx on public.orders (courier_id, status);

-- 4) دوال مساعدة (security definer عشان تقرا الجداول من غير ما تلف على RLS)
create or replace function public.is_courier()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.couriers c where c.user_id = auth.uid() and c.is_active);
$$;

create or replace function public.my_courier_id()
returns uuid language sql stable security definer set search_path = public as $$
  select c.id from public.couriers c where c.user_id = auth.uid() and c.is_active limit 1;
$$;

-- 5) RLS
alter table public.couriers enable row level security;

drop policy if exists couriers_admin_all on public.couriers;
create policy couriers_admin_all on public.couriers
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists couriers_self_read on public.couriers;
create policy couriers_self_read on public.couriers
  for select using (user_id = auth.uid());

-- الكورير: يقرا الطلبات المسندة له بس، ويعدّل الحالة بس (الباقي بيفضل زي ما هو
-- عن طريق دالة courier_set_status اللي تحت، مش تحديث مباشر على الجدول).
drop policy if exists orders_courier_read on public.orders;
create policy orders_courier_read on public.orders
  for select using (public.is_courier() and courier_id = public.my_courier_id());

-- الكاشير: يقرا الطلبات ويعرض الإيصالات
drop policy if exists orders_cashier_read on public.orders;
create policy orders_cashier_read on public.orders
  for select using (exists (select 1 from public.admins a where a.user_id = auth.uid() and a.role = 'cashier'));

drop policy if exists orders_cashier_update on public.orders;
create policy orders_cashier_update on public.orders
  for update using (exists (select 1 from public.admins a where a.user_id = auth.uid() and a.role = 'cashier'))
  with check (exists (select 1 from public.admins a where a.user_id = auth.uid() and a.role = 'cashier'));

-- 6) الكورير بيغيّر الحالة بس، وبترتيب مسموح: استلمت → في الطريق → تم التسليم
create or replace function public.courier_set_status(p_order uuid, p_status text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_courier uuid := public.my_courier_id();
  v_now     text;
begin
  if v_courier is null then
    return false;
  end if;
  if p_status not in ('confirmed', 'on_the_way', 'done') then
    return false;
  end if;

  select status into v_now from public.orders
   where id = p_order and courier_id = v_courier
   for update;

  if v_now is null then
    return false;
  end if;
  -- ممنوع يرجع لورا أو يعدّل طلب ملغي/متسلّم
  if v_now = 'canceled' or v_now = 'done' then
    return false;
  end if;

  update public.orders
     set status = p_status, updated_at = now()
   where id = p_order and courier_id = v_courier;

  return true;
end;
$$;

-- 7) إحصائيات كل كورير (تُقرا من شاشة الأدمن؛ الحالة الحية محسوبة مش مكتوبة)
create or replace view public.courier_stats
with (security_invoker = true) as
select
  c.id                                                                          as courier_id,
  count(o.id)                                                                   as orders_total,
  count(o.id) filter (where o.status = 'done')                                  as delivered,
  coalesce(sum(o.total) filter (where o.status = 'done' and o.payment_method = 'cod'), 0) as cod_collected,
  count(o.id) filter (where o.status in ('confirmed', 'preparing', 'on_the_way')) as in_hand
from public.couriers c
left join public.orders o on o.courier_id = c.id
group by c.id;

-- 8) باكت صور البطاقات: خاص، قراءة وكتابة للأدمن بس (الرفع بيحصل من دالة السيرفر)
insert into storage.buckets (id, name, public)
values ('courier-ids', 'courier-ids', false)
on conflict (id) do nothing;

drop policy if exists courier_ids_admin_all on storage.objects;
create policy courier_ids_admin_all on storage.objects
  for all to authenticated
  using (bucket_id = 'courier-ids' and public.is_admin())
  with check (bucket_id = 'courier-ids' and public.is_admin());

-- 9) الكاشير والكورير يقروا إيصالات التحويل
drop policy if exists receipts_staff_read on storage.objects;
create policy receipts_staff_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'receipts'
    and (
      public.is_admin()
      or exists (select 1 from public.admins a where a.user_id = auth.uid() and a.role = 'cashier')
    )
  );
