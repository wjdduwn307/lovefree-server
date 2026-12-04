-- 댓글 답글 + 삭제된 댓글 표시 + 댓글 수정 기능 제거
-- Supabase > SQL Editor에서 한 번 실행하세요.

-- 1. 답글은 parent_id에 원래 댓글 id를 넣음 (답글의 답글은 없이 한 단계만)
--    deleted = 답글이 달린 댓글을 지우면 내용만 숨기고 "삭제된 댓글입니다"로 남김
alter table public.comments
  add column if not exists parent_id bigint references public.comments (id) on delete cascade,
  add column if not exists deleted boolean not null default false;

create index if not exists comments_parent_id_idx on public.comments (parent_id);

-- 2. 댓글 수정 기능 없앰
revoke update on public.comments from authenticated;
drop policy if exists "내 댓글 수정" on public.comments;

-- 3. 댓글 삭제: 답글이 있으면 '삭제된 댓글'로 남기고, 없으면 진짜로 지움.
--    답글을 지워서 '삭제된 댓글'에 남은 답글이 없어지면 그 댓글도 함께 지움.
create or replace function public.delete_comment(comment_id bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  target public.comments;
begin
  select * into target from public.comments where id = comment_id;
  if target.id is null or target.user_id is distinct from auth.uid() then
    raise exception 'not allowed';
  end if;

  if exists (select 1 from public.comments r where r.parent_id = target.id) then
    update public.comments set deleted = true where id = target.id;
  else
    delete from public.comments where id = target.id;
    if target.parent_id is not null then
      delete from public.comments p
      where p.id = target.parent_id
        and p.deleted
        and not exists (select 1 from public.comments r where r.parent_id = p.id);
    end if;
  end if;
end;
$$;

revoke all on function public.delete_comment(bigint) from public;
grant execute on function public.delete_comment(bigint) to authenticated;

-- 4. 공개 댓글: 삭제된 댓글은 내용·작성자 정보를 숨김. parent_id, deleted를 뒤에 추가
create or replace view public.comments_public as
select
  c.id,
  c.post_id,
  case when c.deleted then null else c.relationship end as relationship,
  case when c.deleted then '' else c.body end as body,
  c.created_at,
  coalesce(c.user_id = auth.uid(), false) and not c.deleted as is_mine,
  coalesce(c.user_id = p.user_id, false) and not c.deleted as is_author,
  exists (select 1 from public.admins a where a.user_id = c.user_id) and not c.deleted as is_admin_author,
  c.parent_id,
  c.deleted
from public.comments c
join public.posts p on p.id = c.post_id;

-- 5. 글의 댓글 수에서 삭제된 댓글은 뺌 (나머지는 005_post_likes.sql과 같음)
create or replace view public.posts_public as
select
  p.id,
  p.category,
  p.title,
  p.body,
  p.relationship,
  p.author_gender,
  p.partner_gender,
  (select count(*)::int from public.post_likes l where l.post_id = p.id) as likes,
  p.created_at,
  coalesce(p.user_id = auth.uid(), false) as is_mine,
  (select count(*)::int from public.comments c where c.post_id = p.id and not c.deleted) as comment_count,
  r.title as resolution_title,
  r.body as resolution_body,
  r.changed as resolution_changed,
  r.created_at as resolution_created_at,
  exists (select 1 from public.admins a where a.user_id = p.user_id) as is_admin_author,
  (
    select s.created_at from public.saved_posts s
    where s.post_id = p.id and s.user_id = auth.uid()
  ) as saved_at,
  exists (
    select 1 from public.post_likes l
    where l.post_id = p.id and l.user_id = auth.uid()
  ) as is_liked
from public.posts p
left join public.resolutions r on r.post_id = p.id;
