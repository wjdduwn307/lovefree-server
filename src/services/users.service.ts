import type { SupabaseClient } from "@supabase/supabase-js";
import { throwDatabaseError } from "../config/supabase";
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
