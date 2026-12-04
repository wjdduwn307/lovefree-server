-- 관리자 구분을 admins 테이블 → profiles.user_type('user' | 'admin')으로 옮겨요. (API 서버 실습 방식)
-- 014_comment_likes.sql까지 실행한 Supabase의 SQL Editor에서 한 번 실행하세요.
-- 기존 화면(is_admin() 호출, 관리자 배지)은 그대로 동작해요.

begin;

-- 1. 역할 칸 추가. 새 프로필은 항상 일반 사용자
alter table public.profiles
  add column if not exists user_type text not null default 'user'
  check (user_type in ('user', 'admin'));

-- 2. 지금 관리자(admins)를 profiles로 옮김. 프로필이 아직 없는 관리자는 프로필을 만들어 줌
insert into public.profiles (id, user_type)
select a.user_id, 'admin' from public.admins a
on conflict (id) do update set user_type = 'admin';

-- 3. 사용자가 자기 역할을 바꾸지 못하게: 프로필은 정해진 칸만 쓰기 허용 (user_type 제외)
revoke insert, update on public.profiles from authenticated;
grant insert (id, relationship, relationship_status, my_gender, partner_gender) on public.profiles to authenticated;
grant update (id, relationship, relationship_status, my_gender, partner_gender) on public.profiles to authenticated;

-- 4. 관리자 확인 함수: 이제 profiles.user_type을 봄 (RLS 정책들이 이 함수를 그대로 사용)
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.user_type = 'admin'
  )
$$;

-- 5. 공개 뷰의 "관리자가 쓴 글" 표시도 profiles 기준으로 (칸 순서·이름은 014와 같음)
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
  ) as is_liked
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
  ) as is_liked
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
  abs(hashtext(r.user_id::text)) % 8 as author_tone,
  (select count(*)::int from public.place_review_likes l where l.review_id = r.id) as likes,
  exists (
    select 1 from public.place_review_likes l
    where l.review_id = r.id and l.user_id = auth.uid()
  ) as is_liked
from public.place_reviews r
join public.places p on p.id = r.place_id;

-- 6. 더 이상 쓰지 않는 admins 테이블 삭제
drop table public.admins;

commit;

-- 관리자 추가·해제는 SQL Editor에서:
--   update public.profiles set user_type = 'admin'
--   where id = (select id from auth.users where email = '관리자 이메일');
-- (프로필이 없는 계정이면 먼저 사이트에서 프로필을 한 번 저장하거나,
--  insert into public.profiles (id, user_type) select id, 'admin' from auth.users where email = '...';)
