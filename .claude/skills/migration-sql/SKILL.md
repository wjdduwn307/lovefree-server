---
name: migration-sql
description: >
  연애해방 Supabase DB 구조를 바꾸는 마이그레이션 SQL(supabase/NNN_*.sql)을 새로 쓰거나 검토할 때 사용.
  테이블·칸·뷰·함수·RLS 정책·권한(grant/revoke)·시드 데이터를 추가하거나 바꾸는 모든 작업,
  "DB에 ~ 저장하게 해줘", "테이블 추가", "정책 수정" 같은 요청에 쓴다.
---

# 마이그레이션 SQL 작성 절차

이 프로젝트의 DB 변경은 `supabase/` 폴더의 번호 붙은 SQL 파일로 남기고, **사용자가 Supabase SQL Editor에서 직접 실행**한다.
에이전트는 운영 DB에 SQL을 실행하지 않는다.

## 1. 파일 정하기
- `supabase/`에서 가장 큰 번호를 확인하고 **다음 번호**로 새 파일을 만든다. 예: `016_...` 다음은 `017_<영어_소문자_설명>.sql`.
- 이미 커밋된(운영에 실행됐을 수 있는) 파일은 고치지 않는다. 바꿀 게 있으면 다음 번호 파일에서 `create or replace`·`alter`로 덮어쓴다.
  아직 실행 전인 파일인지 확실하지 않으면 사용자에게 묻는다.
- 파일 맨 위에 주석으로 적는다: 무엇이 바뀌는지, "NNN까지 실행한 SQL Editor에서 한 번 실행하세요", 다시 실행해도 되는지.

## 2. 작성 규칙
- 여러 문장을 `begin;` … `commit;`으로 묶어서, 중간에 실패하면 전부 취소되게 한다.
- **새 테이블에는 반드시** 같은 파일 안에서:
  1. `alter table public.<이름> enable row level security;`
  2. `revoke all on public.<이름> from anon, authenticated;` 후 필요한 권한만 `grant`
  3. 역할별 정책(`create policy`). 본인 데이터는 `user_id = auth.uid()`, 관리자는 `public.is_admin()`.
- 서버는 **사용자 토큰으로 DB를 부르기 때문에** RLS 정책이 실제 권한 검사의 2차 방어선이다. 서버 미들웨어가 막아 준다고 정책을 느슨하게 쓰지 않는다.
- `security definer` 함수는 RLS를 건너뛰므로:
  - `set search_path = ''`를 붙이고 테이블은 `public.<이름>`으로 쓴다.
  - 함수 안에서 `auth.uid()`로 본인·로그인 여부를 직접 검사한다.
  - `revoke ... from public` 후 필요한 역할에만 `grant execute`. `anon`에 열 때는 비로그인 사용자가 공개 키로 **서버를 거치지 않고 직접 호출할 수 있다**는 걸 전제로 검토한다.
  - 트리거 전용 함수는 아무 역할에도 `grant execute` 하지 않는다.
- 다시 실행해도 에러가 나지 않게 쓴다: `create table if not exists`, `add column if not exists`, `create or replace function/view`,
  정책은 `drop policy if exists "<이름>" on <테이블>;` 다음에 `create policy`.
- 함수·뷰를 바꿨으면 `commit` 앞에 `notify pgrst, 'reload schema';`.
- 비밀번호·토큰·이메일 원문 같은 민감 정보는 공개 테이블·뷰에 넣지 않는다. 사용자를 구분해야 하면 `auth.uid()` 또는 일방향 해시를 쓴다.
- 기존 함수를 `create or replace`로 바꿀 때는 원래 함수 전체를 가져와 필요한 부분만 고치고, 주석에 무엇이 바뀌었는지 적는다.
- 반환 형태(칸 이름·타입)가 바뀌는 함수·뷰는 `create or replace`가 실패한다. 이 경우 `drop ... ; create ...`로 쓰고, 서버의 `src/services/`, `src/models/`도 함께 고친다.

## 3. 검사
1. 자동 검사 실행 (저장소 루트에서):
   ```bash
   node .claude/skills/migration-sql/scripts/check-sql.mjs supabase/<새 파일>.sql
   ```
   인자를 빼면 가장 큰 번호의 파일을 검사한다. `오류`가 있으면 고치고, `확인`은 의도한 것인지 판단해 사용자에게 설명한다.
2. 서버 코드가 바뀐 칸·함수를 쓰는지 확인한다 (`grep -rn "<테이블이나 함수 이름>" src`). 바꿨으면 `npm run typecheck`, `npm test`.
3. 기존 데이터에 미치는 영향(삭제·초기화되는 데이터, 바뀌는 순위·화면)을 정리한다.

## 4. 사용자에게 안내
마지막에 아래를 짧게 알린다.
- 실행할 파일 이름과 "Supabase → SQL Editor에 붙여 넣고 Run"
- 실행하면 바뀌는 점, 사라지거나 초기화되는 데이터
- 서버·클라이언트 배포와의 순서 (먼저 실행해야 하는지, 아무 순서나 되는지)
