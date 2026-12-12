-- 0013 — تسجيل مين استلم الطلب ومين سلّمه، عشان بروفايل الكاشير يعد صح.
create or replace function public.orders_set_actor() returns trigger
language plpgsql as $$
begin
  if new.confirmed_by is null and new.status in ('confirmed', 'preparing', 'on_the_way', 'done') then
    new.confirmed_by := auth.uid();
    new.confirmed_at := coalesce(new.confirmed_at, now());
  end if;
  if new.status = 'done' and new.delivered_at is null then
    new.delivered_at := now();
  end if;
  return new;
end $$;

drop trigger if exists orders_set_actor on public.orders;
create trigger orders_set_actor
before update on public.orders
for each row execute function public.orders_set_actor();
