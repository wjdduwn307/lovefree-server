# 연애해방 API 서버 (lovefree-server)

연애해방 웹 서비스의 API 서버입니다. TypeScript와 Express로 글·댓글·공감·저장·해방 장소·문의·검색어 API를 구현하고, Supabase의 PostgreSQL과 Auth에 연결합니다.

- 클라이언트 저장소: [lovefree-client](https://github.com/wjdduwn307/lovefree-client) (https://lovefree.vercel.app)

## 구성과 요청 흐름

| 구성 요소 | 하는 일 |
| --- | --- |
| 브라우저의 Supabase SDK | 회원가입·로그인, 액세스 토큰 보관·갱신 |
| Supabase Auth | 계정 인증, 토큰 발급 (이메일·Google) |
| **Express 서버 (이 저장소)** | 요청 토큰 검증, 프로필 역할(`user_type`) 확인, 업무 API 처리, 회원 탈퇴 |
| PostgreSQL (Supabase) | 프로필·글·댓글·장소·문의 저장, RLS로 행 단위 권한 검사 |

```
브라우저 ─ 로그인 ─→ Supabase Auth ─→ 토큰
브라우저 ─ Authorization: Bearer <토큰> ─→ Express
   Express: ① auth.getUser(토큰)로 검증 ② profiles.user_type 확인 ③ 권한 검사 ④ DB 처리
```

### 설계: 서버가 secret 키 대신 "사용자 토큰"으로 DB를 부르는 이유

연애해방 DB는 익명 서비스라서 공개 뷰(`posts_public` 등)가 작성자 ID를 숨기고, 대신 `auth.uid()`(요청한 사람)로 "내 글인지·내가 공감했는지·관리자 글인지"를 계산합니다. 서버가 secret 키로 접속하면 `auth.uid()`가 비어서 이 값이 모두 틀어집니다.

그래서 서버는 **공개 키 + 요청한 사용자의 토큰**으로 DB를 부릅니다 (`src/config/supabase.ts`).

1. **1차 검사 (Express):** `readAuth`가 토큰을 검증하고, `isAuthenticated`·`requireAdmin`이 로그인과 관리자 역할을 확인합니다.
2. **2차 검사 (DB RLS):** DB가 같은 사용자 기준으로 "본인 글만 수정", "관리자만 문의 열람"을 다시 확인합니다.

평소 요청에는 secret 키를 쓰지 않으므로, 서버 코드에 실수가 있어도 다른 사람의 데이터를 바꿀 수 없습니다.

### secret 키를 쓰는 곳: 회원 탈퇴

secret 키는 모든 RLS를 무시하는 마스터키라서 꼭 필요한 곳에만 씁니다. 회원 탈퇴는 Supabase Auth의 **계정 자체**를 지워야 하는데, 이건 사용자 토큰으로는 할 수 없어서 secret 키(`auth.admin.deleteUser`)를 씁니다 (`getAdminClient()`).

- `DELETE /api/users/account`: 본인만, **관리자 계정은 403**으로 막습니다 (관리자가 없어지지 않게)
- 계정이 지워지면 DB가 한 번의 삭제 안에서 나머지를 처리합니다 (`016_account_withdrawal.sql`)
  - 글·해결 후기·댓글·장소 후기: 남김. `author_left = true` 표시 + 작성자 연결(`user_id`) 끊기 → 화면에 회색 "떠난 해방이"
  - 프로필·공감·저장 목록·카페 기록: 삭제
  - 처음에 넣은 샘플 글은 작성자가 없어도 `author_left = false`라서 "떠난 해방이"로 보이지 않습니다

## API

로그인이 필요한 요청은 `Authorization: Bearer <Supabase 액세스 토큰>` 헤더를 붙입니다. 공개 요청도 토큰을 붙이면 "내 글/공감/저장 여부"가 함께 옵니다.

| 기능 | 요청 | 권한 |
| --- | --- | --- |
| 상태 확인 | `GET /health` | 공개 |
| 현재 사용자·역할 | `GET /api/auth/me` | 로그인 |
| 내 프로필 | `GET·PUT /api/users/profile` | 로그인 |
| 회원 탈퇴 | `DELETE /api/users/account` | 로그인 (관리자 제외) |
| 글 목록·검색 | `GET /api/posts`, `GET /api/posts?q=검색어` | 공개 |
| 글 상세 | `GET /api/posts/:id` | 공개 |
| 저장한 글·내 글 | `GET /api/posts/saved`, `GET /api/posts/mine` | 로그인 |
| 글 작성·수정·삭제 | `POST /api/posts`, `PUT·DELETE /api/posts/:id` | 로그인 (본인 글) |
| 해결 후기 | `POST·PUT·DELETE /api/posts/:id/resolution` | 로그인 (본인 글) |
| 글 공감·저장 | `POST·DELETE /api/posts/:id/like`, `/save` | 로그인 |
| 댓글 목록·작성 | `GET·POST /api/posts/:id/comments` | 공개 / 로그인 |
| 댓글 삭제·공감 | `DELETE /api/comments/:id`, `POST·DELETE /api/comments/:id/like` | 로그인 |
| 인기 검색어 | `GET /api/search/hot` | 공개 |
| 검색 기록 | `POST /api/search/log` | 공개 |
| 장소 후기 | `GET /api/places/reviews`, `GET /api/places/reviews/mine` | 공개 / 로그인 |
| 장소 후기 작성·삭제·공감 | `POST /api/places/reviews`, `DELETE /api/places/reviews/:id`, `POST·DELETE /api/places/reviews/:id/like` | 로그인 |
| 장소 저장 | `GET·POST /api/places/saved`, `DELETE /api/places/saved/:placeId` | 로그인 |
| 문의 보내기 | `POST /api/inquiries` | 공개 |
| 문의함 | `GET /api/inquiries`, `PATCH·DELETE /api/inquiries/:id` | **관리자** |
| 검색어 관리 | `GET /api/admin/search-terms`, `PUT·DELETE /api/admin/search-terms/:term` | **관리자** |

에러 응답은 `{ success: false, message, code? }` 형식입니다 (400 입력 오류, 401 로그인 필요, 403 권한 없음, 404 없음, 409 중복).

## 폴더 구조

```
server.ts                 서버 시작 (PORT)
src/app.ts                CORS, JSON, 라우터 연결
src/config/supabase.ts    Supabase 클라이언트, DB 에러 → HTTP 상태
src/middleware/           readAuth·isAuthenticated·requireAdmin, 에러 처리
src/routes/               URL ↔ 컨트롤러
src/controllers/          요청 값 검사 → 서비스 호출 → 응답
src/services/             DB 처리
src/models/               DB 행 → API 응답 모양
src/utils/                입력 검사, HttpError, asyncHandler
supabase/                 DB 스키마 (setup.sql → 002 → … → 015 순서)
tests/                    jest + supertest
```

## 실행

```bash
npm install
cp .env.example .env      # SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, CLIENT_URL
npm run dev               # http://localhost:3000
npm test                  # DB 없이 라우팅·인증·권한·입력 검사 테스트
npm run build && npm start
```

## DB 준비

Supabase SQL Editor에서 `supabase/setup.sql`, `002_…` ~ `016_…`를 번호 순서대로 한 번씩 실행합니다. `seed_*.sql`은 예시 데이터입니다.

`015_profile_user_type.sql`이 관리자 구분을 `profiles.user_type`으로 옮깁니다. 사용자는 자기 `user_type`을 바꿀 수 없고, 관리자 지정은 SQL Editor에서 합니다.

```sql
update public.profiles set user_type = 'admin'
where id = (select id from auth.users where email = '관리자 이메일');
```

## 배포 (Render)

- Build Command: `npm ci --include=dev && npm run build` (TypeScript 빌드에 devDependencies가 필요해서 `--include=dev`)
- Health Check Path: `/health`
- Start Command: `npm start`
- 환경변수: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `CLIENT_URL=https://lovefree.vercel.app`, `NODE_VERSION=24`
- 배포 후 클라이언트(Vercel)의 `VITE_API_URL`을 서버 주소로 설정하고 다시 배포합니다.
