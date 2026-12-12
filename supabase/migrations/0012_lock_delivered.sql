-- 0012 — الطلب المتسلّم مقفول: مفيش تعديل ولا إعادة إسناد بعد التسليم.
create or replace function public.orders_lock_delivered() returns trigger
language plpgsql as $$
begin
  if old.status = 'done' and (to_jsonb(new) - 'updated_at') is distinct from (to_jsonb(old) - 'updated_at') then
    raise exception 'الطلب متسلّم ومقفول: مش مسموح بتعديله أو إعادة إسناده';
  end if;
  return new;
end $$;

drop trigger if exists orders_lock_delivered on public.orders;
create trigger orders_lock_delivered
before update on public.orders
for each row execute function public.orders_lock_delivered();
