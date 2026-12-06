-- 관리자 게시글 관리: 숨기기(되돌리기 가능) → 관리자 페이지에서 되돌리기 또는 삭제(이유와 함께 기록)
-- 020_search_members_only.sql까지 실행한 뒤 Supabase SQL Editor에서 한 번 실행하세요.
--
--  - 숨긴 글은 피드·검색·홈 어디에도 안 보이고, 글쓴이 본인과 관리자만 볼 수 있어요.
--  - 글쓴이에게는 "관리자가 숨긴 글이에요 · 이유"가 보여요.
--  - 삭제하면 글은 완전히 지워지고, 제목·본문 앞부분·숨김 이유·삭제 이유가 기록으로 남아요(관리자만 조회).

begin;

-- 1. 숨김 정보
alter table public.posts add column if not exists hidden_at timestamptz;
alter table public.posts add column if not exists hidden_reason text;

-- 2. 삭제 기록 (관리자만 조회)
create table if not exists public.post_deletion_logs (
  id            bigint generated always as identity primary key,
  post_id       bigint not null,
  category      text,
  title         text not null,
  body_excerpt  text not null,
  hidden_reason text,
  reason        text not null,
  deleted_at    timestamptz not null default now()
);
create index if not exists post_deletion_logs_deleted_at_idx on public.post_deletion_logs (deleted_at desc);

alter table public.post_deletion_logs enable row level security;
revoke all on public.post_deletion_logs from anon, authenticated;
grant select on public.post_deletion_logs to authenticated;
drop policy if exists "관리자만 삭제 기록 조회" on public.post_deletion_logs;
create policy "관리자만 삭제 기록 조회" on public.post_deletion_logs
  for select to authenticated using (public.is_admin());

-- 3. 관리자 전용 함수 (남의 글은 RLS로 못 바꾸므로 함수 안에서 관리자인지 확인하고 처리)
--    반환값: 처리한 글이 있으면 true, 없는 글이면 false
create or replace function public.admin_hide_post(p_post bigint, p_reason text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.posts
     set hidden_at = now(), hidden_reason = left(btrim(p_reason), 200)
   where id = p_post;
  return found;
end $$;

create or replace function public.admin_unhide_post(p_post bigint)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.posts set hidden_at = null, hidden_reason = null where id = p_post;
  return found;
end $$;

create or replace function public.admin_delete_post(p_post bigint, p_reason text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare target public.posts;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into target from public.posts where id = p_post;
  if not found then return false; end if;
  insert into public.post_deletion_logs (post_id, category, title, body_excerpt, hidden_reason, reason)
  values (target.id, target.category, target.title, left(target.body, 120), target.hidden_reason, left(btrim(p_reason), 200));
  delete from public.posts where id = p_post;  -- 댓글·후기·공감·저장은 함께 지워짐
  return true;
end $$;

revoke execute on function public.admin_hide_post(bigint, text)   from public, anon;
revoke execute on function public.admin_unhide_post(bigint)       from public, anon;
revoke execute on function public.admin_delete_post(bigint, text) from public, anon;
grant  execute on function public.admin_hide_post(bigint, text)   to authenticated;
grant  execute on function public.admin_unhide_post(bigint)       to authenticated;
grant  execute on function public.admin_delete_post(bigint, text) to authenticated;

-- 4. 화면용 뷰: 숨김 칸 추가 + 숨긴 글은 글쓴이·관리자만 (017의 뷰에 칸 두 개와 where만 추가)
create or replace view public.posts_public as
select
  p.id,
  p.category,
  p.title,
  p.body,
  p.relationship,
  p.author_gender,
  p.partner_gender,
  (select count(*)::int from public.post_likes l where l.post_id = p.id) + coalesce(p.likes, 0) as likes,
  p.created_at,
  coalesce(p.user_id = auth.uid(), false) as is_mine,
  (select count(*)::int from public.comments c where c.post_id = p.id and not c.deleted) as comment_count,
  r.title as resolution_title,
  r.body as resolution_body,
  r.changed as resolution_changed,
  r.created_at as resolution_created_at,
  exists (select 1 from public.profiles a where a.id = p.user_id and a.user_type = 'admin') as is_admin_author,
  (
    select s.created_at from public.saved_posts s
    where s.post_id = p.id and s.user_id = auth.uid()
  ) as saved_at,
  exists (
    select 1 from public.post_likes l
    where l.post_id = p.id and l.user_id = auth.uid()
  ) as is_liked,
  p.author_left,
  p.hidden_at,
  p.hidden_reason
from public.posts p
left join public.resolutions r on r.post_id = p.id
-- 숨긴 글은 글쓴이 본인과 관리자에게만 보임
where p.hidden_at is null or p.user_id = auth.uid() or public.is_admin();

commit;
