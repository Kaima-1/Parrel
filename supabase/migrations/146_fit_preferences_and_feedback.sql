/*
  Parrel Fit — shopper fit preference "oversized" and customer fit feedback.
  Additive migration. Widens the stored fit preference values and adds an owner-private feedback table
  used as unverified calibration evidence for future rule review and physical validation.
*/

alter table public.fit_profiles drop constraint if exists fit_profiles_fit_preference_check;
alter table public.fit_profiles add constraint fit_profiles_fit_preference_check
  check (fit_preference in ('slim', 'regular', 'relaxed', 'oversized'));

create table if not exists public.fit_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  size_label text not null,
  recommended_size_label text,
  result text not null,
  notes text,
  algorithm_version text,
  definitions_version text,
  rules_version text,
  created_at timestamptz not null default now(),
  constraint fit_feedback_result_check
    check (result in ('fits_well', 'too_tight', 'too_loose', 'too_short', 'too_long', 'too_small', 'too_large', 'returned')),
  constraint fit_feedback_size_label_length_check
    check (char_length(size_label) between 1 and 40),
  constraint fit_feedback_recommended_size_label_length_check
    check (recommended_size_label is null or char_length(recommended_size_label) between 1 and 40),
  constraint fit_feedback_notes_length_check
    check (notes is null or char_length(notes) <= 1000)
);

alter table public.fit_feedback enable row level security;
revoke all on public.fit_feedback from public, anon;
grant select, insert, update, delete on public.fit_feedback to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'fit_feedback' and policyname = 'fit_feedback_own'
  ) then
    create policy fit_feedback_own on public.fit_feedback
      for all to authenticated
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end $$;

create index if not exists fit_feedback_user_idx
  on public.fit_feedback (user_id, created_at desc);
create index if not exists fit_feedback_product_idx
  on public.fit_feedback (product_id, created_at desc) where product_id is not null;

comment on table public.fit_feedback is
  'Customer-reported fit outcomes. Unverified calibration evidence; never treated as physical try-on validation without a separate independent check.';
