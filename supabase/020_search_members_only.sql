-- 인기 검색어(지금 Hot한 주제)를 로그인한 사용자의 검색으로만 집계하고, 검색어마다 기본 점수를 둠
-- 019_sample_place_likes.sql까지 실행한 Supabase의 SQL Editor에서 한 번 실행하세요.
-- 다시 실행해도 에러는 나지 않지만, 기본 점수는 아래 4번의 값으로 다시 맞춰집니다.
--
-- 바뀌는 점
--   1. 로그인하지 않은 검색은 집계하지 않음 (함수도 비로그인 역할에서는 호출 불가)
--   2. 1인 1표: 최근 7일 동안 같은 검색어를 여러 번 검색해도 1번으로 셈
--   3. 기본 점수: 관리자가 정한 점수를 실제 검색한 사람 수에 더해서 순위를 매김
--      → 점수 = 기본 점수 + 최근 7일 동안 검색한 서로 다른 사람 수
--   4. 점수가 2점 이상인 검색어만 순위에 오름 (기본 점수 없는 검색어는 2명 이상이 검색해야 함)
--      → 부족한 자리는 지금처럼 추천 주제로 채움
--   화면에는 순위만 보이고 점수는 보이지 않음. 점수는 관리자 화면의 검색 횟수와도 별개

begin;

-- 1. 기존 기록 정리
--   비로그인 검색 기록(dedupe_hash가 비어 있음)은 삭제
delete from public.search_logs where dedupe_hash is null;
--   예전 로그인 기록은 "사람+검색어+날짜"로 묶여 있어서 같은 사람이 날마다 따로 세어졌음.
--   "사람+검색어" 기준(v2)으로 바꾸면서 예전 형식은 비움 (빈 순위는 기본 점수와 추천 주제로 채워짐)
delete from public.search_logs where dedupe_hash not like 'v2:%';

-- 이제 모든 기록은 로그인한 사람의 것이므로 dedupe_hash가 반드시 있어야 함
alter table public.search_logs alter column dedupe_hash set not null;

-- 2. 기본 점수 칸 (관리자만 바꿀 수 있음: search_term_overrides의 기존 RLS 정책 "관리자만 순위 관리")
alter table public.search_term_overrides
  add column if not exists base_score integer not null default 0
  check (base_score between 0 and 1000);

-- 3. 검색어 집계 함수
--   dedupe_hash = 'v2:' + md5(사용자ID:검색어). 사용자 ID 자체는 저장하지 않는 일방향 값.
--   같은 사람이 같은 검색어를 다시 검색하면 새 행을 만들지 않고 시간만 지금으로 갱신
--   → 최근 7일 안에 한 번이라도 검색했으면 1표
create or replace function public.record_search(search_term text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  normalized text := lower(trim(regexp_replace(coalesce(search_term, ''), '[*[:space:]]+', ' ', 'g')));
  uid uuid := auth.uid();
begin
  -- 로그인하지 않은 검색은 세지 않음
  if uid is null then
    return;
  end if;

  if char_length(normalized) not between 2 and 20 then
    return;
  end if;

  if exists (
    select 1 from public.search_banned_words b
    where position(b.word in replace(normalized, ' ', '')) > 0
  ) then
    return;
  end if;

  -- 실제 글에 나오는 검색어만 집계 (아무 말이나 순위에 올리지 못하게)
  if not exists (
    select 1
    from public.posts p
    left join public.resolutions r on r.post_id = p.id
    where not exists (
      select 1
      from unnest(string_to_array(normalized, ' ')) as w(word)
      where concat_ws(' ', p.category, p.title, p.body, r.title, r.body)
        not ilike '%' || replace(replace(replace(w.word, '\', '\\'), '%', '\%'), '_', '\_') || '%'
    )
  ) then
    return;
  end if;

  delete from public.search_logs where created_at < now() - interval '14 days';

  insert into public.search_logs (term, dedupe_hash)
  values (normalized, 'v2:' || md5(uid::text || ':' || normalized))
  on conflict (dedupe_hash) do update set created_at = now();
end;
$$;

-- 비로그인 역할(anon)은 더 이상 이 함수를 부를 수 없음.
-- 브라우저의 공개 키로 Supabase에 직접 호출해도 거부됨
revoke execute on function public.record_search(text) from public, anon;
grant execute on function public.record_search(text) to authenticated;

-- 4. 처음 기본 점수 (지금의 추천 주제 순서대로). 바꾸고 싶으면 이 값을 고쳐서 이 부분만 다시 실행
--    hidden·pinned_rank 등 관리자가 이미 정한 설정은 그대로 두고 base_score만 바꿈
insert into public.search_term_overrides (term, base_score) values
  ('연락 문제', 5),
  ('권태기', 4),
  ('데이트', 3),
  ('가치관', 2),
  ('장거리', 1)
on conflict (term) do update set base_score = excluded.base_score;

-- 5. 지금 Hot한 주제
--   (003의 함수와 같고, counted만 "기본 점수 + 사람 수, 2점 이상"으로 바뀜)
create or replace function public.hot_topics()
returns table (rank integer, term text, label text)
language sql stable security definer set search_path = ''
as $$
  with searched as (
    select l.term, count(*) as people
    from public.search_logs l
    where l.created_at > now() - interval '7 days'
    group by l.term
  ),
  counted as (
    select t.term, coalesce(o.base_score, 0) + coalesce(s.people, 0) as n
    from (
      select s.term from searched s
      union
      select o.term from public.search_term_overrides o where o.base_score > 0
    ) t
    left join searched s on s.term = t.term
    left join public.search_term_overrides o on o.term = t.term
    where coalesce(o.base_score, 0) + coalesce(s.people, 0) >= 2
  ),
  pool as (
    select c.term, 0 as source, -c.n as sort from counted c
    union all
    select d.term, 1, d.ord
    from unnest(public.hot_topic_defaults()) with ordinality as d(term, ord)
    where not exists (select 1 from counted c where c.term = d.term)
  ),
  available as (
    select p.term, row_number() over (order by p.source, p.sort, p.term) as n
    from pool p
    where not exists (
      select 1 from public.search_term_overrides o
      where o.term = p.term and (o.hidden or o.pinned_rank is not null)
    )
  ),
  free_slots as (
    select s.slot, row_number() over (order by s.slot) as n
    from generate_series(1, 5) as s(slot)
    where not exists (
      select 1 from public.search_term_overrides o
      where o.pinned_rank = s.slot and not o.hidden
    )
  )
  select o.pinned_rank, o.term, coalesce(o.label, o.term)
  from public.search_term_overrides o
  where o.pinned_rank is not null and not o.hidden
  union all
  select f.slot, a.term, coalesce(o.label, a.term)
  from free_slots f
  join available a on a.n = f.n
  left join public.search_term_overrides o on o.term = a.term
  order by 1
$$;

notify pgrst, 'reload schema';

commit;
