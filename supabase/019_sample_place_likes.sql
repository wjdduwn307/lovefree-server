-- 샘플 데이터용 장소 후기 공감(하트) 수. 018_anonymous_review_tone.sql을 실행한 뒤 Supabase SQL Editor에서 한 번 실행하세요.
-- 게시글(017)과 같은 방식: 화면에 보이는 하트 수 = 실제 공감 수 + 샘플 공감 수
-- 되돌리기: update public.place_reviews set sample_likes = 0;

alter table public.place_reviews add column if not exists sample_likes integer not null default 0;

-- 후기마다 다양하게 (대부분 0~20, 가끔 50 가까이)
update public.place_reviews set sample_likes = floor(power(random(), 2.2) * 50)::int;

-- 018의 뷰와 같고 likes 한 줄만 다름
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
  -- 작성자가 있으면 사람마다, 작성자가 없는 후기(예시 데이터 등)는 후기마다 다른 색
  coalesce(abs(hashtext(r.user_id::text)) % 8, abs(hashtext(r.id::text)) % 8) as author_tone,
  (select count(*)::int from public.place_review_likes l where l.review_id = r.id) + r.sample_likes as likes,
  exists (
    select 1 from public.place_review_likes l
    where l.review_id = r.id and l.user_id = auth.uid()
  ) as is_liked,
  r.author_left
from public.place_reviews r
join public.places p on p.id = r.place_id;
