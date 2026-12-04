-- 관리자 문의함
-- 홈 하단 "관리자에게 문의하기"로 보낸 문의를 저장하고, 관리자 화면에서만 볼 수 있어요.
-- Supabase > SQL Editor에서 한 번 실행하세요. (003_search_admin.sql의 is_admin()이 먼저 있어야 해요)

create table public.inquiries (
  id bigint generated always as identity primary key,
  -- 로그인하고 보냈으면 그 계정, 로그인 없이 보냈으면 비어 있음
  user_id uuid default auth.uid() references auth.users (id) on delete set null,
  category text not null default '일반 문의'
    check (category in ('일반 문의', '신고', '버그 제보', '제안')),
  reply_email text not null
    check (char_length(reply_email) <= 254 and reply_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  body text not null check (char_length(trim(body)) between 5 and 2000),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index inquiries_created_at_idx on public.inquiries (created_at desc);

alter table public.inquiries enable row level security;

revoke all on public.inquiries from anon, authenticated;
grant insert (category, reply_email, body) on public.inquiries to anon, authenticated;
grant select, update (is_read), delete on public.inquiries to authenticated;
grant usage on sequence public.inquiries_id_seq to anon, authenticated;

-- 누구나 보낼 수 있지만, 다른 사람 이름(user_id)으로는 못 보내요
create policy "누구나 문의 보내기" on public.inquiries
  for insert to anon, authenticated
  with check (user_id is not distinct from auth.uid() and is_read = false);

-- 보는 것·읽음 표시·삭제는 관리자만
create policy "관리자만 문의 보기" on public.inquiries
  for select to authenticated using (public.is_admin());

create policy "관리자만 읽음 표시" on public.inquiries
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "관리자만 문의 삭제" on public.inquiries
  for delete to authenticated using (public.is_admin());
