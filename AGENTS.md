# 연애해방 API 서버 (lovefree-server) 작업 지침

연애해방 서비스의 Express API 서버. 클라이언트는 별도 저장소 `lovefree-client`(로컬 경로 `../lovefree`)에 있다.
배포: https://lovefree-server.onrender.com (Render 무료 플랜이라 한동안 요청이 없으면 잠든다).
서비스 요구사항 문서(PRD)는 클라이언트 저장소의 `docs/PRD.md`(로컬 `../lovefree/docs/PRD.md`)에 있다. 업무 규칙·권한을 바꾸면 PRD도 함께 고친다.

## 기술 스택과 폴더 구조
- Express 5, TypeScript 5.9 (`"type": "commonjs"`), `@supabase/supabase-js`, Node 24.x (`.node-version`).
- 패키지 매니저는 `npm`만 사용 (`package-lock.json` 커밋됨).
- `server.ts`: `dotenv` 로드 후 `createApp()`을 `PORT`(기본 3000)로 실행.
- `src/app.ts`: CORS 허용 목록(`CLIENT_URL`), `express.json({ limit: "100kb" })`, `/health`, `/api` 전체에 `readAuth`, 라우터, 마지막에 `notFound` → `errorHandler`.
- `src/routes/`: `auth`, `users`, `posts`, `comments`, `search`, `inquiries`, `places`, `admin`.
- `src/middleware/auth.middleware.ts`: `readAuth`(토큰 검증), `isAuthenticated`, `requireAdmin`.
- `src/controllers/` → `src/services/` → `src/models/`(타입): 요청 처리 / DB 접근 / 데이터 형태.
- `src/config/supabase.ts`: `getAnonClient`, `createUserClient(token)`, `getAdminClient`(secret 키), `throwDatabaseError`.
- `src/utils/`: `HttpError`, `asyncHandler`.
- `supabase/`: 번호 붙은 마이그레이션 SQL(`002_...`부터 순서대로), `setup.sql`, 시드 SQL.
- `tests/api.test.ts`: Jest + Supertest API 테스트.

## 검증 명령
- TypeScript 변경: `npm run typecheck`
- 라우트·미들웨어·컨트롤러 변경: `npm test` (전체가 짧게 끝남)
- 빌드 설정 변경: `npm run build`
- SQL 파일은 로컬에서 실행할 방법이 없다. 문법과 기존 마이그레이션과의 관계를 직접 검토하고, 실행은 사용자에게 맡긴다.

## 코드만 봐서는 알 수 없는 규칙
### 인증과 DB 접근
- `readAuth`는 Authorization 헤더가 없으면 비로그인으로 통과하고, 있으면 반드시 `auth.getUser(token)`으로 검증한다. 형식 오류·만료는 `401`, Auth 서버 장애는 `503`.
- 요청한 사용자의 ID와 역할은 항상 `req.auth`에서 가져온다. 요청 body·query의 사용자 ID를 믿지 않는다.
- DB 조회는 `req.db`를 쓴다. 로그인 요청이면 사용자 토큰을 실은 클라이언트라서 DB의 RLS와 `auth.uid()` 기반 뷰가 한 번 더 막아 준다. 이것이 실습 서버(secret 키 사용)와 다른 핵심 설계다.
- `getAdminClient()`(SUPABASE_SECRET_KEY, RLS 무시)는 회원 탈퇴(Auth 계정 삭제)에만 쓴다. 다른 곳에 새로 쓰려면 사용자에게 먼저 확인받는다.
- 서버용 Supabase 클라이언트는 `persistSession: false`, `autoRefreshToken: false`, `detectSessionInUrl: false`를 유지한다.
- 미들웨어 순서: `isAuthenticated`/`requireAdmin`은 `readAuth` 뒤에서 동작한다. `/api/admin`은 라우터 전체에 `requireAdmin`.
- 관리자 = `profiles.user_type = 'admin'` (015 마이그레이션). 관리자는 탈퇴할 수 없다.
- 탈퇴(016)는 글·댓글·장소 후기를 지우지 않고 `author_left`로 표시하고 FK를 `set null` 한다.

### 응답과 에러 형식 (클라이언트가 이 형식에 의존함)
- 목록: 이름 붙은 키 (`{ posts }`, `{ reviews }`, `{ places }`, `{ inquiries }` 등). `GET /api/auth/me`는 `{ id, email, userType, isAdmin }`.
- 생성: `201 { success: true }`. 삭제·공감 취소 등: 빈 `204`.
- 에러: `HttpError`를 던지고, `errorHandler`가 `{ success: false, message, code }`로 응답한다. 500은 메시지를 숨긴다.
- DB 에러는 `throwDatabaseError()`로 HTTP 상태로 바꾼다 (`23505` → 409, 제약 위반 → 400, RLS → 403, 스키마 불일치 → 503).
- 응답 형태를 바꾸면 `../lovefree/src/data/`의 호출 코드도 함께 바꾼다.

### CORS
- `CLIENT_URL`은 쉼표로 구분한 허용 목록. `credentials: false`(쿠키가 아니라 Bearer 토큰), `allowedHeaders: ["Content-Type", "Authorization"]`, JSON 100kb 제한을 유지한다.
- 운영 허용 출처는 `https://lovefree.vercel.app`뿐이다.

### 요청 횟수 제한
- 로그인 없이 쓸 수 있는 `POST /api/inquiries`는 `src/middleware/rateLimit.middleware.ts`로 IP당 10분에 5건까지만 받는다(초과 시 `429`, `code: "RATE_LIMITED"`). `readAuth`보다 먼저 검사한다.
- `app.set("trust proxy", 1)`은 Render 프록시 뒤에서 실제 방문자 IP를 쓰기 위한 설정이다. 지우면 모든 방문자가 같은 IP로 묶인다.
- 로그인 없이 쓰는 API를 새로 만들면 횟수 제한이 필요한지 함께 검토한다.

### DB 마이그레이션
- 작성 절차와 검사는 `.claude/skills/migration-sql/SKILL.md`를 따른다. 검사: `node .claude/skills/migration-sql/scripts/check-sql.mjs supabase/<파일>.sql`
- 새 변경은 `supabase/`의 가장 큰 번호 다음 번호 파일(`NNN_<내용>.sql`)로 추가한다. 이미 운영에 실행된 번호의 파일은 고치지 않는다.
- 화면용 숫자를 부풀리는 샘플 값은 실제 값과 별도 칸에 두고 화면에서 더한다 (`posts.likes`, `place_reviews.sample_likes`, `search_term_overrides.base_score`). 실제 기록 테이블에 가짜 행을 넣지 않는다.
- 가능하면 다시 실행해도 안전하게 쓴다 (`if not exists`, `create or replace`, `drop policy if exists`).
- 사용자가 Supabase SQL Editor에서 직접 실행한다. 에이전트가 운영 DB에 직접 실행하지 않는다.
- 카페용 SQL은 이 저장소가 아니라 `../lovefree/cafe/supabase/`에 있다.

## 비밀값
- `SUPABASE_SECRET_KEY`는 서버에만 둔다. API 응답·로그·테스트·클라이언트 env에 절대 넣지 않는다.
- `.env`는 읽거나 수정하지 않는다. 변수 이름과 용도는 `.env.example`로 확인하고, `.env.example`에는 placeholder만 둔다.

## 작성 규칙
- 에러 메시지는 한국어 존댓말("~합니다").
- 커밋 메시지는 `feat: ...`, `fix: ...`, `chore: ...` 형식.
