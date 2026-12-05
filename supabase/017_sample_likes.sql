-- 샘플 데이터용 "도움됐어요(공감)" 수. 016_account_withdrawal.sql을 실행한 뒤 Supabase SQL Editor에서 한 번 실행하세요.
--
-- 공감 수는 원래 post_likes 행 개수(= 실제 공감한 계정 수)라서, 계정 없이 숫자만 늘릴 수 없어요.
-- 그래서 예전에 쓰던 posts.likes 칸을 "미리 넣어 둔 샘플 공감 수"로 다시 써서
-- 화면에 보이는 공감 수 = 실제 공감 수 + 샘플 공감 수 가 되게 합니다.
-- 실제로 누가 공감을 누르면 그 위에 1씩 더해지고, 취소하면 다시 빠져요.
--
-- 되돌리기: update public.posts set likes = 0;   (뷰는 그대로 둬도 실제 공감 수만 보임)

-- 1. 글마다 다양한 샘플 공감 수 (대부분 0~30, 가끔 100 가까이) / 해결된 글은 조금 더 많게
update public.posts p
set likes = floor(power(random(), 2.2) * 90)::int
          + case when exists (select 1 from public.resolutions r where r.post_id = p.id)
                 then 8 + floor(random() * 25)::int else 0 end;

-- 2. 화면용 공감 수에 샘플 공감 수를 더함 (016의 뷰와 같고 likes 한 줄만 다름)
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
  p.author_left
from public.posts p
left join public.resolutions r on r.post_id = p.id;
