-- ============================================================================
-- 0004 — أزرار التواصل لكل رقم: واتساب / اتصال (بيحددهم صاحب المطعم لكل رقم).
-- الرقم اللي مفيش عليه أي زرار بيتعرض كنص عادي في «اتصل بينا».
-- ============================================================================

alter table public.restaurant_phones add column if not exists has_call     boolean not null default true;
alter table public.restaurant_phones add column if not exists has_whatsapp boolean not null default false;

-- الأرقام القديمة: نفترض إن الاتصال متاح دايمًا، والواتساب بيتفعّل من الإعدادات.
