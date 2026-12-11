-- ============================================================================
-- 0006 — موقع الفرع: إحداثيات على الفرع نفسه، وتُعرض على الموقع كخريطة/لينك ملاحة.
-- ============================================================================

alter table public.restaurant_addresses add column if not exists lat double precision;
alter table public.restaurant_addresses add column if not exists lng double precision;
