import type { SupabaseClient } from "@supabase/supabase-js";
import { getAdminClient, throwDatabaseError } from "../config/supabase";
import HttpError from "../utils/httpError";
import { toProfile, type Profile, type ProfileRow } from "../models/profile.model";

// 아직 프로필을 저장한 적 없으면 null
export async function getProfile(db: SupabaseClient, userId: string): Promise<Profile | null> {
  const { data, error } = await db.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (error) throwDatabaseError(error);
  return data ? toProfile(data as ProfileRow) : null;
}

// user_type은 여기서 바꾸지 않아요. (DB 권한상 사용자는 바꿀 수 없음, 015 마이그레이션)
export async function saveProfile(db: SupabaseClient, userId: string, profile: Profile) {
  const { error } = await db.from("profiles").upsert({
    id: userId,
    relationship_status: profile.status,
    relationship: profile.relationship,
    my_gender: profile.myGender,
    partner_gender: profile.partnerGender,
  });
  if (error) throwDatabaseError(error);
}

// 회원 탈퇴: Auth 계정을 지우면 DB(016_account_withdrawal.sql)가 나머지를 한 번에 처리해요.
//   글·댓글·장소 후기 → "떠난 해방이"의 글로 남음 (작성자 연결만 끊김)
//   프로필·공감·저장 목록 → 함께 삭제
export async function deleteAccount(userId: string) {
  const { error } = await getAdminClient().auth.admin.deleteUser(userId);
  if (error) {
    console.error("[auth] 계정 삭제 실패", error.status, error.message);
    if (error.status === 404) throw new HttpError(404, "이미 탈퇴한 계정입니다.");
    throw new HttpError(503, "탈퇴를 처리하지 못했습니다. 잠시 후 다시 시도해주세요.");
  }
}
