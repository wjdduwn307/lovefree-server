-- 댓글 공감("도움됐어요"). 013_comment_replies.sql을 실행한 뒤 SQL Editor에서 한 번 실행하세요.

create table public.comment_likes (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  comment_id bigint not null references public.comments (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, comment_id)
);

create index comment_likes_comment_id_idx on public.comment_likes (comment_id);

alter table public.comment_likes enable row level security;

revoke all on public.comment_likes from anon, authenticated;
grant select, insert, delete on public.comment_likes to authenticated;

create policy "내 댓글 공감 조회" on public.comment_likes
  for select to authenticated using (user_id = auth.uid());
create policy "내 댓글 공감 추가" on public.comment_likes
  for insert to authenticated with check (user_id = auth.uid());
create policy "내 댓글 공감 취소" on public.comment_likes
  for delete to authenticated using (user_id = auth.uid());

-- 공개 댓글: 013과 같고 likes(공감 수), is_liked(내가 공감했는지)를 뒤에 추가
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
  c.deleted,
  (select count(*)::int from public.comment_likes l where l.comment_id = c.id) as likes,
  exists (
    select 1 from public.comment_likes l
    where l.comment_id = c.id and l.user_id = auth.uid()
  ) as is_liked
from public.comments c
join public.posts p on p.id = c.post_id;
