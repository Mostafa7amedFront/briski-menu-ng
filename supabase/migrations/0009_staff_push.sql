-- ============================================================================
-- 0009 — إشعارات الأدوار: كل اشتراك بوش مربوط بصاحبه ودوره، والإشعار بيروح
-- للشاشة الصح ويفتح على الطلب نفسه.
-- ============================================================================

alter table public.push_subscriptions
  add column if not exists role text not null default 'admin'
  check (role in ('admin', 'cashier', 'courier'));

alter table public.push_subscriptions
  add column if not exists user_id uuid references auth.users (id) on delete set null;

create index if not exists push_subs_role_idx on public.push_subscriptions (role, user_id);

-- الاشتراك بيتكتب من صاحبه (كاشير/كورير) مش من الأدمن بس
drop policy if exists push_sub_self_write on public.push_subscriptions;
create policy push_sub_self_write on public.push_subscriptions
  for insert to authenticated with check (auth.uid() is not null);

drop policy if exists push_sub_self_update on public.push_subscriptions;
create policy push_sub_self_update on public.push_subscriptions
  for update to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);

drop policy if exists push_sub_self_delete on public.push_subscriptions;
create policy push_sub_self_delete on public.push_subscriptions
  for delete to authenticated using (auth.uid() is not null);

-- الاشتراكات المستهدفة: بالأدوار، أو لشخص معيّن (الكورير صاحب الطلب)
create or replace function public.push_targets(p_secret text, p_roles text[], p_user uuid default null)
returns table (endpoint text, p256dh text, auth text, role text)
language sql security definer set search_path = public as $$
  select s.endpoint, s.p256dh, s.auth, s.role
  from public.push_subscriptions s
  where exists (select 1 from public.push_secrets c where c.id and c.send_secret = p_secret)
    and (
      s.role = any (p_roles)
      or (p_user is not null and s.user_id = p_user)
    );
$$;
revoke all on function public.push_targets(text, text[], uuid) from public;
grant execute on function public.push_targets(text, text[], uuid) to anon, authenticated;

-- إسناد طلب لكورير: إشعار لصاحب الطلب بس
create or replace function public.notify_order_assigned()
returns trigger language plpgsql security definer set search_path = public, net as $$
declare s text; u uuid;
begin
  if new.courier_id is null then return new; end if;
  if old.courier_id is not distinct from new.courier_id then return new; end if;

  select send_secret into s from public.push_secrets where id limit 1;
  if s is null then return new; end if;
  select c.user_id into u from public.couriers c where c.id = new.courier_id;

  perform net.http_post(
    url := 'https://briski-eg.vercel.app/api/push',
    body := jsonb_build_object('type', 'ASSIGN', 'table', 'orders', 'record', to_jsonb(new), 'courier_user', u),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', s),
    timeout_milliseconds := 15000
  );
  return new;
end $$;

drop trigger if exists orders_push_assigned on public.orders;
create trigger orders_push_assigned after update on public.orders
for each row execute function public.notify_order_assigned();
