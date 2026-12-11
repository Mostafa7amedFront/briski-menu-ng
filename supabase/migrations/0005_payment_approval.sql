-- ============================================================================
-- 0005 — تأكيد الدفع للتحويلات: الطلب بيفضل «بانتظار تأكيد الدفع» لحد ما الأدمن
-- يوافق أو يرفض، ورفضه بيوصل للعميل بسبب قصير. الدفع عند الاستلام بيتخطى الحالة.
-- ============================================================================

alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('pending_payment', 'new', 'confirmed', 'preparing', 'on_the_way', 'done', 'canceled'));

alter table public.orders add column if not exists reject_reason text;

create index if not exists orders_pending_pay_idx on public.orders (created_at desc)
  where status = 'pending_payment';

-- أسباب الرفض للعميل (orders_by_phone القديمة مش بترجّع reject_reason، فبنقراها لوحدها)
create or replace function public.reject_reasons(p_phone text)
returns table (order_id uuid, reason text)
language sql stable security definer set search_path = public as $$
  select o.id, o.reject_reason
    from public.orders o
   where o.phone = p_phone and o.reject_reason is not null
   order by o.created_at desc
   limit 30;
$$;

grant execute on function public.reject_reasons(text) to anon, authenticated;
