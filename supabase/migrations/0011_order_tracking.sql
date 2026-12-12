-- 0011 — تتبع الطلب: مين استلمه، إمتى اتسلّم، مين ألغى، وتاريخ كامل للأحداث.
-- بيخلي بروفايل الكاشير والكوري يقدر يقول «الطلب وصل فين» بدل الحالة الحالية بس.

alter table public.orders add column if not exists confirmed_by uuid references auth.users (id) on delete set null;
alter table public.orders add column if not exists confirmed_at timestamptz;
alter table public.orders add column if not exists delivered_at timestamptz;
alter table public.orders add column if not exists canceled_by  uuid references auth.users (id) on delete set null;
alter table public.orders add column if not exists canceled_at  timestamptz;

create index if not exists orders_confirmed_by_idx on public.orders (confirmed_by, created_at desc);

create table if not exists public.order_events (
  id            bigserial primary key,
  order_id      uuid not null references public.orders (id) on delete cascade,
  at            timestamptz not null default now(),
  actor_user_id uuid,
  actor_role    text,          -- customer | cashier | admin | courier
  kind          text not null, -- created | status | assigned
  from_status   text,
  to_status     text,
  courier_id    uuid,
  note          text
);

create index if not exists order_events_order_idx on public.order_events (order_id, at desc);

alter table public.order_events enable row level security;

-- الأدمن والكاشير يقرأوا الأحداث. الكوري يقرأ أحداث طلباته هو بس.
drop policy if exists order_events_staff_read on public.order_events;
create policy order_events_staff_read on public.order_events
  for select to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.admins a where a.user_id = auth.uid() and a.role = 'cashier')
    or exists (
      select 1 from public.orders o
      join public.couriers c on c.id = o.courier_id
      where o.id = order_events.order_id and c.user_id = auth.uid()
    )
  );

-- كل تغيير حالة أو إسناد بيتكتب لوحده، ومين عمله بيتسجل من التوكن.
create or replace function public.log_order_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  v_role := coalesce(
    (select 'courier' from public.couriers c where c.user_id = auth.uid() limit 1),
    (select case when a.role = 'cashier' then 'cashier' else 'admin' end
       from public.admins a where a.user_id = auth.uid() limit 1)
  );

  if tg_op = 'INSERT' then
    insert into public.order_events (order_id, actor_user_id, actor_role, kind, to_status, courier_id)
    values (new.id, auth.uid(), coalesce(v_role, 'customer'), 'created', new.status, new.courier_id);
    return new;
  end if;

  if new.status is distinct from old.status then
    if new.status = 'confirmed' then
      new.confirmed_at := coalesce(new.confirmed_at, now());
      new.confirmed_by := coalesce(new.confirmed_by, auth.uid());
    elsif new.status = 'done' then
      new.delivered_at := coalesce(new.delivered_at, now());
    elsif new.status = 'canceled' then
      new.canceled_at := coalesce(new.canceled_at, now());
      new.canceled_by := coalesce(new.canceled_by, auth.uid());
    end if;

    insert into public.order_events (order_id, actor_user_id, actor_role, kind, from_status, to_status, courier_id)
    values (new.id, auth.uid(), v_role, 'status', old.status, new.status, new.courier_id);
  end if;

  if new.courier_id is distinct from old.courier_id then
    insert into public.order_events (order_id, actor_user_id, actor_role, kind, courier_id, note)
    values (new.id, auth.uid(), v_role, 'assigned', new.courier_id,
            case when new.courier_id is null then 'شيل الإسناد' else 'إسناد' end);
    if new.status = 'on_the_way' then
      new.status := 'confirmed';   -- تحويل وسط المشوار: الكوري الجديد يبدأ من الاستلام
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists orders_log_event on public.orders;
create trigger orders_log_event after insert or update on public.orders
  for each row execute function public.log_order_event();

-- عدّاد سريع لكل كاشير (بيتقرا في بروفايله وفي قايمة الموظفين)
create or replace view public.cashier_stats as
select
  o.confirmed_by as user_id,
  count(*) filter (where o.status <> 'canceled')                                  as confirmed_total,
  count(*) filter (where o.status in ('confirmed', 'preparing', 'on_the_way'))     as live_now,
  count(*) filter (where o.status = 'done')                                       as delivered,
  coalesce(sum(o.total) filter (where o.status = 'done' and o.payment_method = 'cod'), 0) as cash_collected
from public.orders o
where o.confirmed_by is not null
group by o.confirmed_by;
