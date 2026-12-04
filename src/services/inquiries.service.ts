import type { SupabaseClient } from "@supabase/supabase-js";
import { throwDatabaseError } from "../config/supabase";
import { toInquiry, type InquiryCategory, type InquiryRow } from "../models/inquiry.model";
import HttpError from "../utils/httpError";

// 보낸 사람은 문의를 다시 읽을 권한이 없어서 결과를 돌려받지 않아요.
export async function createInquiry(
  db: SupabaseClient,
  input: { category: InquiryCategory; replyEmail: string | null; body: string },
) {
  const { error } = await db.from("inquiries").insert({
    category: input.category,
    reply_email: input.replyEmail,
    body: input.body,
  });
  if (error) throwDatabaseError(error);
}

export async function listInquiries(db: SupabaseClient) {
  const { data, error } = await db
    .from("inquiries")
    .select("id, category, reply_email, body, is_read, created_at, user_id")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throwDatabaseError(error);
  return (data as InquiryRow[]).map(toInquiry);
}

export async function setInquiryRead(db: SupabaseClient, id: number, isRead: boolean) {
  const { data, error } = await db.from("inquiries").update({ is_read: isRead }).eq("id", id).select("id");
  if (error) throwDatabaseError(error);
  if (!data || data.length === 0) throw new HttpError(404, "문의를 찾을 수 없습니다.");
}

export async function deleteInquiry(db: SupabaseClient, id: number) {
  const { error } = await db.from("inquiries").delete().eq("id", id);
  if (error) throwDatabaseError(error);
}
