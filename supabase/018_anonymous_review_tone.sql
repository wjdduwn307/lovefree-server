-- 작성자가 없는 장소 후기(예시 데이터 등)도 후기마다 프로필 색이 다르게 보이도록.
-- 016_account_withdrawal.sql을 실행한 뒤 Supabase SQL Editor에서 한 번 실행하세요. (016의 뷰와 같고 author_tone 한 줄만 다름)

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
  (select count(*)::int from public.place_review_likes l where l.review_id = r.id) as likes,
  exists (
    select 1 from public.place_review_likes l
    where l.review_id = r.id and l.user_id = auth.uid()
  ) as is_liked,
  r.author_left
from public.place_reviews r
join public.places p on p.id = r.place_id;
