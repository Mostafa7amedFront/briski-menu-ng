-- الكورير يشوف الطلبات المسندة له بس (على مستوى قاعدة البيانات، مش الواجهة بس)
drop policy if exists orders_select_courier on public.orders;

create policy orders_select_courier on public.orders
for select to authenticated
using (
  exists (
    select 1 from public.couriers c
    where c.id = orders.courier_id
      and c.user_id = auth.uid()
  )
  or exists (
    select 1 from public.admins a
    where a.user_id = auth.uid()
  )
);
