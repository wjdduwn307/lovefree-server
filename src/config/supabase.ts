import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import HttpError from "../utils/httpError";

// [설계] 실습 서버는 secret 키로 DB에 접속하지만, 연애해방 DB는 뷰와 RLS 규칙이
// auth.uid()(= 요청한 사람)로 "내 글인지", "내가 공감했는지", "관리자인지"를 계산해요.
// 그래서 서버는 공개(anon/publishable) 키에 "요청한 사용자의 토큰"을 실어서 DB를 불러요.
//   1차: Express 미들웨어가 토큰 검증 + 관리자 역할 검사
//   2차: DB의 RLS가 같은 사용자 기준으로 한 번 더 검사
// secret 키를 서버에 두지 않으니, 서버 코드에 실수가 있어도 남의 데이터를 바꿀 수 없어요.

function settings() {
  const url = process.env.SUPABASE_URL?.trim();
  const key = (process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY)?.trim();
  if (!url || !key || url.includes("your-project-ref") || key.includes("replace_with"))
    throw new Error("서버의 SUPABASE_URL과 SUPABASE_PUBLISHABLE_KEY를 설정하세요.");
  return { url, key };
}

const serverAuth = {
  persistSession: false,
  autoRefreshToken: false,
  detectSessionInUrl: false,
};

let anonClient: SupabaseClient | undefined;

// 로그인하지 않은 요청용 (공개 데이터만 읽을 수 있음). 토큰 검증(auth.getUser)에도 사용
export function getAnonClient(): SupabaseClient {
  if (anonClient) return anonClient;
  const { url, key } = settings();
  anonClient = createClient(url, key, { auth: serverAuth });
  return anonClient;
}

// 로그인한 사용자 본인 자격으로 DB를 부르는 클라이언트. 요청마다 새로 만듦
export function createUserClient(accessToken: string): SupabaseClient {
  const { url, key } = settings();
  return createClient(url, key, {
    auth: serverAuth,
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}

// Supabase(PostgREST) 에러를 HTTP 상태 코드로 바꿔요. code는 응답에 같이 실어 보냄
export function throwDatabaseError(error: { code?: string; message: string }): never {
  const code = error.code ?? "";
  if (code === "23505") throw new HttpError(409, "이미 등록되었거나 처리된 데이터입니다.", code);
  if (["23502", "23503", "23514", "22P02", "22001"].includes(code))
    throw new HttpError(400, "입력값 또는 참조한 데이터가 올바르지 않습니다.", code);
  if (code === "42501" || error.message.includes("not allowed") || error.message.includes("row-level security"))
    throw new HttpError(403, "권한이 없습니다.", code || "42501");
  if (code === "42703" || code === "PGRST204")
    throw new HttpError(503, "DB 구조가 서버와 맞지 않습니다. supabase/ 폴더의 마이그레이션을 실행했는지 확인하세요.", code);
  console.error("[Supabase]", code || "request", error.message);
  throw new HttpError(503, "Supabase 요청에 실패했습니다.", code || undefined);
}
