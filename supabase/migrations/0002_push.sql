-- إشعارات Web Push للوحة التحكم.
-- السر المشترك (send_secret) موجود في جدول push_secrets ومتكرر في
-- متغير البيئة PUSH_SECRET على فيرسل. مش مكتوب هنا.
-- المفتاح العام لـ VAPID في src/app/core/push.ts، والخاص في فيرسل.

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  ua text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;

drop policy if exists push_sub_admin_all on public.push_subscriptions;
create policy push_sub_admin_all on public.push_subscriptions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create table if not exists public.push_secrets (
  id boolean primary key default true,
  send_secret text not null
);
alter table public.push_secrets enable row level security;

create or replace function public.push_subs_for(p_secret text)
returns table (endpoint text, p256dh text, auth text)
language sql security definer set search_path = public as $$
  select s.endpoint, s.p256dh, s.auth
  from public.push_subscriptions s
  where exists (select 1 from public.push_secrets c where c.id and c.send_secret = p_secret);
$$;
revoke all on function public.push_subs_for(text) from public;
grant execute on function public.push_subs_for(text) to anon, authenticated;

create or replace function public.push_prune(p_secret text, p_endpoints text[])
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not exists (select 1 from public.push_secrets c where c.id and c.send_secret = p_secret) then
    return 0;
  end if;
  delete from public.push_subscriptions where endpoint = any(p_endpoints);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.push_prune(text, text[]) from public;
grant execute on function public.push_prune(text, text[]) to anon, authenticated;

create extension if not exists pg_net;

create or replace function public.notify_new_order()
returns trigger language plpgsql security definer set search_path = public, net as $$
declare s text;
begin
  select send_secret into s from public.push_secrets where id limit 1;
  if s is null then return new; end if;
  perform net.http_post(
    url := 'https://briski-eg.vercel.app/api/push',
    body := jsonb_build_object('type','INSERT','table','orders','record', to_jsonb(new)),
    headers := jsonb_build_object('Content-Type','application/json','x-push-secret', s),
    timeout_milliseconds := 15000
  );
  return new;
end $$;

drop trigger if exists orders_push_notify on public.orders;
create trigger orders_push_notify after insert on public.orders
for each row execute function public.notify_new_order();

-- الريأل تايم: الجداول دي لازم تكون في الـ publication
alter publication supabase_realtime add table public.orders, public.products, public.categories, public.offers;
alter table public.orders replica identity full;
alter table public.products replica identity full;
alter table public.categories replica identity full;
alter table public.offers replica identity full;
