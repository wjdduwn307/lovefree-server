-- 프로필 '00 관계 상태' (솔로 · 커플 · 부부). 선택 안 함이면 null로 저장해요.
-- Supabase > SQL Editor에서 한 번 실행하세요.

alter table public.profiles
  add column if not exists relationship_status text
  check (relationship_status in ('솔로', '커플', '부부'));
