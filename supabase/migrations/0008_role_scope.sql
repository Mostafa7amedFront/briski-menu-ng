-- ============================================================================
-- 0008 — تحديد نطاق الكاشير بدقة: يشوف الطلبات الجاية بس، ويقدر يأكد استلامها
-- (تحويل الحالة لـ confirmed فقط). مفيش وصول لأي حاجة تانية.
-- ============================================================================

drop policy if exists orders_cashier_read on public.orders;
create policy orders_cashier_read on public.orders
  for select using (
    exists (select 1 from public.admins a where a.user_id = auth.uid() and a.role = 'cashier')
    and status in ('new', 'confirmed')
  );

drop policy if exists orders_cashier_update on public.orders;
create policy orders_cashier_update on public.orders
  for update
  using (
    exists (select 1 from public.admins a where a.user_id = auth.uid() and a.role = 'cashier')
    and status = 'new'
  )
  with check (status = 'confirmed');
