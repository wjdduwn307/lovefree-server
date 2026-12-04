import type { SupabaseClient } from "@supabase/supabase-js";

export type UserType = "user" | "admin";

export type AppUser = {
  id: string;
  email: string;
  userType: UserType;
};

declare global {
  namespace Express {
    interface Request {
      // 로그인한 요청이면 검증된 사용자 정보, 아니면 undefined
      auth?: AppUser;
      // 이 요청에서 DB를 부를 때 쓰는 클라이언트 (로그인했으면 그 사용자 자격)
      db: SupabaseClient;
    }
  }
}

export {};
