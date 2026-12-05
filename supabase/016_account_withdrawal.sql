-- 회원 탈퇴: 계정을 지워도 글·댓글·장소 후기는 "떠난 해방이"의 글로 남겨요.
-- 015_profile_user_type.sql을 실행한 Supabase의 SQL Editor에서 한 번 실행하세요.
--
-- 동작: 서버가 시크릿 키로 Auth 계정을 지우면(auth.admin.deleteUser)
--   ① 아래 트리거가 그 사람의 글·댓글·후기에 author_left = true 표시
--   ② 외래키(on delete set null)가 작성자 연결(user_id)을 끊음
--   ③ 프로필·공감·저장 목록·카페 기록은 원래대로(on delete cascade) 지워짐
-- 한 번의 삭제 안에서 전부 처리되므로, 중간에 실패하면 아무것도 바뀌지 않아요.
-- 처음에 넣은 샘플 글은 user_id가 비어 있어도 author_left = false라서 "떠난 해방이"로 보이지 않아요.

begin;

-- 1. "탈퇴한 사람이 쓴 글" 표시
alter table public.posts add column if not exists author_left boolean not null default false;
alter table public.comments add column if not exists author_left boolean not null default false;
alter table public.place_reviews add column if not exists author_left boolean not null default false;

alter table public.place_reviews alter column user_id drop not null;

-- 2. 작성자 계정이 지워지면 글을 지우지 않고 연결만 끊도록 외래키를 바꿈 (cascade → set null)
do $$
declare
  t text;
  c record;
begin
  foreach t in array array['posts', 'comments', 'place_reviews'] loop
    for c in
      select con.conname
      from pg_constraint con
      join pg_attribute att on att.attrelid = con.conrelid and att.attnum = any (con.conkey)
      where con.conrelid = format('public.%I', t)::regclass
        and con.contype = 'f'
        and con.confrelid = 'auth.users'::regclass
        and att.attname = 'user_id'
    loop
      execute format('alter table public.%I drop constraint %I', t, c.conname);
    end loop;
    execute format(
      'alter table public.%I add constraint %I foreign key (user_id) references auth.users (id) on delete set null',
      t, t || '_user_id_fkey'
    );
  end loop;
end $$;

-- 3. 계정이 지워지기 직전에 그 사람의 글에 표시를 남김
create or replace function public.mark_author_left()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.posts set author_left = true where user_id = old.id;
  update public.comments set author_left = true where user_id = old.id;
  update public.place_reviews set author_left = true where user_id = old.id;
  return old;
end;
$$;

revoke all on function public.mark_author_left() from public, anon, authenticated;

drop trigger if exists mark_author_left on auth.users;
create trigger mark_author_left
  before delete on auth.users
  for each row execute function public.mark_author_left();

-- 4. 공개 뷰 맨 뒤에 author_left 추가 (나머지는 015와 같음)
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
  exists (select 1 from public.profiles a where a.id = p.user_id and a.user_type = 'admin') as is_admin_author,
  (
    select s.created_at from public.saved_posts s
    where s.post_id = p.id and s.user_id = auth.uid()
  ) as saved_at,
  exists (
    select 1 from public.post_likes l
    where l.post_id = p.id and l.user_id = auth.uid()
  ) as is_liked,
  p.author_left
from public.posts p
left join public.resolutions r on r.post_id = p.id;

create or replace view public.comments_public as
select
  c.id,
  c.post_id,
  case when c.deleted then null else c.relationship end as relationship,
  case when c.deleted then '' else c.body end as body,
  c.created_at,
  coalesce(c.user_id = auth.uid(), false) and not c.deleted as is_mine,
  coalesce(c.user_id = p.user_id, false) and not c.deleted as is_author,
  exists (select 1 from public.profiles a where a.id = c.user_id and a.user_type = 'admin') and not c.deleted as is_admin_author,
  c.parent_id,
  c.deleted,
  (select count(*)::int from public.comment_likes l where l.comment_id = c.id) as likes,
  exists (
    select 1 from public.comment_likes l
    where l.comment_id = c.id and l.user_id = auth.uid()
  ) as is_liked,
  c.author_left and not c.deleted as author_left
from public.comments c
join public.posts p on p.id = c.post_id;

create or replace view public.place_reviews_public as
select
  r.id,
  r.place_id,
  p.name as place_name,
  p.address as place_address,
  p.category as place_category,
  p.lat,
  p.lng,
  p.kakao_url,
  r.rating,
  r.body,
  r.image_path,
  r.created_at,
  coalesce(r.user_id = auth.uid(), false) as is_mine,
  exists (select 1 from public.profiles a where a.id = r.user_id and a.user_type = 'admin') as is_admin_author,
  coalesce(abs(hashtext(r.user_id::text)) % 8, 0) as author_tone,
  (select count(*)::int from public.place_review_likes l where l.review_id = r.id) as likes,
  exists (
    select 1 from public.place_review_likes l
    where l.review_id = r.id and l.user_id = auth.uid()
  ) as is_liked,
  r.author_left
from public.place_reviews r
join public.places p on p.id = r.place_id;

commit;
