-- push_subscriptions كان ناقصه role و user_id اللي التطبيق بيبعتهم،
-- فكل محاولة اشتراك كانت بترجع خطأ والتنبيه بيقول «الاشتراك مش ظاهر على السيرفر».
alter table public.push_subscriptions add column if not exists role text not null default 'admin';
alter table public.push_subscriptions add column if not exists user_id uuid references auth.users(id) on delete cascade;
create index if not exists push_subscriptions_user_idx on public.push_subscriptions(user_id);

-- الكاشير والدليفري بيسجلوا اشتراكهم بنفسهم، مش الأدمن بس
drop policy if exists push_sub_own on public.push_subscriptions;
create policy push_sub_own on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
