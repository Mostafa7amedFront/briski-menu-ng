-- 0007 — ضمان إن كل مستخدم له صف واحد بس في admins (يمنع تكرار الحسابات)
create unique index if not exists admins_user_key on public.admins (user_id);
