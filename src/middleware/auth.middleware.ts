import type { RequestHandler } from "express";
import { createUserClient, getAnonClient, throwDatabaseError } from "../config/supabase";
import HttpError from "../utils/httpError";
import asyncHandler from "../utils/asyncHandler";

// 모든 /api 요청에 먼저 붙는 미들웨어.
// Authorization 헤더가 없으면 비로그인 요청으로 통과, 있으면 반드시 검증해요.
export const readAuth = asyncHandler(async (req, _res, next) => {
  req.db = getAnonClient();
  const header = req.get("authorization");
  if (!header) return next();

  // [HTTP 무상태성·토큰] 서버는 세션을 기억하지 않고, 매 요청의 토큰으로 사용자를 확인해요.
  const match = header.match(/^Bearer\s+(\S+)$/i);
  if (!match) throw new HttpError(401, "Authorization 헤더 형식이 올바르지 않습니다.");
  const token = match[1];

  // [JWT 검증] 토큰을 직접 해석해서 믿지 않고, Supabase Auth에 검증을 맡겨요.
  const { data, error } = await getAnonClient().auth.getUser(token);
  if (error) {
    if (!error.status || error.status >= 500) throw new HttpError(503, "인증 서버에 연결할 수 없습니다.");
    throw new HttpError(401, "로그인이 만료되었거나 유효하지 않습니다.");
  }
  if (!data.user) throw new HttpError(401, "로그인이 필요합니다.");

  // [계정과 역할] 같은 UUID의 앱 프로필에서 역할(user_type)을 읽어요. 프로필이 아직 없으면 일반 사용자
  const db = createUserClient(token);
  const profile = await db.from("profiles").select("user_type").eq("id", data.user.id).maybeSingle();
  if (profile.error) throwDatabaseError(profile.error);

  req.db = db;
  req.auth = {
    id: data.user.id,
    email: data.user.email ?? "",
    userType: profile.data?.user_type === "admin" ? "admin" : "user",
  };
  next();
});

export const isAuthenticated: RequestHandler = (req, _res, next) => {
  if (!req.auth) return next(new HttpError(401, "로그인이 필요합니다."));
  next();
};

// [식별과 권한] 로그인했다고 관리자 작업을 할 수 있는 건 아니에요. 역할을 따로 확인해요.
export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!req.auth) return next(new HttpError(401, "로그인이 필요합니다."));
  if (req.auth.userType !== "admin") return next(new HttpError(403, "관리자 권한이 필요합니다."));
  next();
};
