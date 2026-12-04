-- 해방 장소: 장소 후기(장소 추천글) + 공감 + 사진 1장
-- 006_relationship_period.sql까지 실행한 Supabase의 SQL Editor에서 한 번 실행하세요.
-- 작성자 ID는 공개되지 않고, 작성자마다 고정된 아바타 색 번호(author_tone)만 보입니다.

-- ---------- 장소 (카카오 장소 검색 결과를 저장) ----------
create table public.places (
  id         text primary key,                 -- 카카오 장소 id
  name       text not null,
  address    text not null,
  category   text not null default '기타',     -- 카페 / 음식점 / 공원 / 놀거리 / 기타
  lat        double precision not null,
  lng        double precision not null,
  kakao_url  text,
  created_at timestamptz not null default now()
);

-- ---------- 장소 후기 ----------
create table public.place_reviews (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  place_id   text not null references public.places (id),
  rating     smallint not null check (rating between 1 and 5),
  body       text not null check (char_length(btrim(body)) between 10 and 1000),
  image_path text,                             -- storage 'place-images' 버킷 안의 경로
  created_at timestamptz not null default now()
);
create index place_reviews_place_id_idx on public.place_reviews (place_id);
create index place_reviews_created_at_idx on public.place_reviews (created_at desc);

-- ---------- 장소 후기 공감 ----------
create table public.place_review_likes (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  review_id  bigint not null references public.place_reviews (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, review_id)
);
create index place_review_likes_review_id_idx on public.place_review_likes (review_id);

-- ---------- 권한 ----------
revoke all on public.places, public.place_reviews, public.place_review_likes from anon, authenticated;
grant select on public.places to anon, authenticated;
grant insert on public.places to authenticated;
grant select, insert, delete on public.place_reviews to authenticated;
grant update (rating, body, image_path) on public.place_reviews to authenticated;
grant select, insert, delete on public.place_review_likes to authenticated;

alter table public.places enable row level security;
alter table public.place_reviews enable row level security;
alter table public.place_review_likes enable row level security;

create policy "장소는 누구나 조회" on public.places for select using (true);
create policy "로그인하면 장소 등록" on public.places for insert to authenticated with check (true);

create policy "내 장소 후기 조회" on public.place_reviews
  for select to authenticated using (user_id = auth.uid());
create policy "내 장소 후기 작성" on public.place_reviews
  for insert to authenticated with check (user_id = auth.uid());
create policy "내 장소 후기 수정" on public.place_reviews
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "내 장소 후기 삭제" on public.place_reviews
  for delete to authenticated using (user_id = auth.uid());

create policy "내 장소 공감 조회" on public.place_review_likes
  for select to authenticated using (user_id = auth.uid());
create policy "내 장소 공감 추가" on public.place_review_likes
  for insert to authenticated with check (user_id = auth.uid());
create policy "내 장소 공감 취소" on public.place_review_likes
  for delete to authenticated using (user_id = auth.uid());

-- ---------- 공개용 뷰 (user_id 없음) ----------
create view public.place_reviews_public as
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
  exists (select 1 from public.admins a where a.user_id = r.user_id) as is_admin_author,
  abs(hashtext(r.user_id::text)) % 8 as author_tone,
  (select count(*)::int from public.place_review_likes l where l.review_id = r.id) as likes,
  exists (
    select 1 from public.place_review_likes l
    where l.review_id = r.id and l.user_id = auth.uid()
  ) as is_liked
from public.place_reviews r
join public.places p on p.id = r.place_id;

grant select on public.place_reviews_public to anon, authenticated;

-- ---------- 사진 저장소 ----------
-- 누구나 볼 수 있고, 로그인한 사람은 자기 폴더(<user_id>/...)에만 올리고 지울 수 있음. 한 장 최대 5MB
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('place-images', 'place-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "장소 사진 올리기" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'place-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "내 장소 사진 지우기" on storage.objects
  for delete to authenticated
  using (bucket_id = 'place-images' and (storage.foldername(name))[1] = auth.uid()::text);
