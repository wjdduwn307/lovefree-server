import type { SupabaseClient } from "@supabase/supabase-js";
import { throwDatabaseError } from "../config/supabase";
import { toComment, type CommentRow } from "../models/comment.model";
import { relationshipLabel } from "../models/profile.model";
import { getProfile } from "./users.service";

export async function listComments(db: SupabaseClient, postId: number) {
  const { data, error } = await db
    .from("comments_public")
    .select("*")
    .eq("post_id", postId)
    .order("created_at", { ascending: true });
  if (error) throwDatabaseError(error);
  return (data as CommentRow[]).map(toComment);
}

// parentId를 주면 그 댓글의 답글로 달림
export async function createComment(
  db: SupabaseClient,
  userId: string,
  postId: number,
  body: string,
  parentId: number | null,
) {
  const profile = await getProfile(db, userId);
  const { error } = await db.from("comments").insert({
    post_id: postId,
    ...(parentId ? { parent_id: parentId } : {}),
    body,
    relationship: relationshipLabel(profile),
  });
  if (error) throwDatabaseError(error);
}

// 답글이 달린 댓글은 "삭제된 댓글입니다"로 남고, 아니면 완전히 지워짐 (013_comment_replies.sql)
export async function deleteComment(db: SupabaseClient, id: number) {
  const { error } = await db.rpc("delete_comment", { comment_id: id });
  if (error) throwDatabaseError(error);
}
