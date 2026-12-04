-- 해방 장소 저장(북마크). 007_places.sql을 실행한 뒤 Supabase의 SQL Editor에서 한 번 실행하세요.

create table public.saved_places (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  place_id   text not null references public.places (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, place_id)
);

alter table public.saved_places enable row level security;

revoke all on public.saved_places from anon, authenticated;
grant select, insert, delete on public.saved_places to authenticated;

create policy "내 장소 저장 목록 조회" on public.saved_places
  for select to authenticated using (user_id = auth.uid());
create policy "내 장소 저장 목록에 추가" on public.saved_places
  for insert to authenticated with check (user_id = auth.uid());
create policy "내 장소 저장 목록에서 삭제" on public.saved_places
  for delete to authenticated using (user_id = auth.uid());
