import type { SupabaseClient } from "@supabase/supabase-js";
import { throwDatabaseError } from "../config/supabase";
import { toPost, type PostRow } from "../models/post.model";
import { relationshipLabel } from "../models/profile.model";
import HttpError from "../utils/httpError";
import { getProfile } from "./users.service";

export type PostInput = { category: string; title: string; body: string };
export type ResolutionInput = { title: string; body: string; changed: string[] };

const VIEW = "posts_public";

function rows(data: unknown) {
  return (data as PostRow[]).map(toPost);
}

export async function listPosts(db: SupabaseClient) {
  const { data, error } = await db.from(VIEW).select("*").order("created_at", { ascending: false });
  if (error) throwDatabaseError(error);
  return rows(data);
}

// 검색어를 PostgREST 필터에 안전하게 넣을 수 있는 패턴으로 변환
function searchPattern(word: string) {
  const literal = word.replace(/[\\%_]/g, "\\$&");
  return `"%${literal.replace(/["\\]/g, "\\$&")}%"`;
}

const SEARCH_COLUMNS = ["category", "title", "body", "resolution_title", "resolution_body"];

// 띄어쓰기로 나눈 단어가 모두 들어 있는 글
export async function searchPosts(db: SupabaseClient, query: string) {
  // *는 DB 필터에서 "아무 글자"로 해석되므로 검색어에서 제외
  const words = query.replace(/\*/g, " ").split(/\s+/).filter(Boolean).slice(0, 10);
  if (words.length === 0) return [];
  let request = db.from(VIEW).select("*");
  for (const word of words) {
    const pattern = searchPattern(word);
    request = request.or(SEARCH_COLUMNS.map((column) => `${column}.ilike.${pattern}`).join(","));
  }
  const { data, error } = await request.order("created_at", { ascending: false });
  if (error) throwDatabaseError(error);
  return rows(data);
}

export async function listSavedPosts(db: SupabaseClient) {
  const { data, error } = await db
    .from(VIEW)
    .select("*")
    .not("saved_at", "is", null)
    .order("saved_at", { ascending: false });
  if (error) throwDatabaseError(error);
  return rows(data);
}

export async function listMyPosts(db: SupabaseClient) {
  const { data, error } = await db
    .from(VIEW)
    .select("*")
    .eq("is_mine", true)
    .order("created_at", { ascending: false });
  if (error) throwDatabaseError(error);
  return rows(data);
}

export async function getPost(db: SupabaseClient, id: number) {
  const { data, error } = await db.from(VIEW).select("*").eq("id", id).maybeSingle();
  if (error) throwDatabaseError(error);
  if (!data) throw new HttpError(404, "글을 찾을 수 없습니다.");
  return toPost(data as PostRow);
}

// 글쓴이 프로필의 관계 상태·기간·성별을 글 쓸 때 기준으로 함께 저장
export async function createPost(db: SupabaseClient, userId: string, input: PostInput) {
  const profile = await getProfile(db, userId);
  const { data, error } = await db
    .from("posts")
    .insert({
      ...input,
      relationship: relationshipLabel(profile),
      author_gender: profile?.myGender ?? null,
      partner_gender: profile?.partnerGender ?? null,
    })
    .select("id")
    .single();
  if (error) throwDatabaseError(error);
  return (data as { id: number }).id;
}

// RLS 때문에 남의 글은 0행이 바뀌어요 → 404로 알려줌
function expectRow(data: unknown[] | null, message: string) {
  if (!data || data.length === 0) throw new HttpError(404, message);
}

export async function updatePost(db: SupabaseClient, id: number, input: PostInput) {
  const { data, error } = await db.from("posts").update(input).eq("id", id).select("id");
  if (error) throwDatabaseError(error);
  expectRow(data, "수정할 수 있는 글이 없습니다.");
}

export async function deletePost(db: SupabaseClient, id: number) {
  const { data, error } = await db.from("posts").delete().eq("id", id).select("id");
  if (error) throwDatabaseError(error);
  expectRow(data, "삭제할 수 있는 글이 없습니다.");
}

export async function createResolution(db: SupabaseClient, postId: number, input: ResolutionInput) {
  const { error } = await db.from("resolutions").insert({ post_id: postId, ...input });
  if (error) throwDatabaseError(error);
}

export async function updateResolution(db: SupabaseClient, postId: number, input: ResolutionInput) {
  const { data, error } = await db.from("resolutions").update(input).eq("post_id", postId).select("post_id");
  if (error) throwDatabaseError(error);
  expectRow(data, "수정할 수 있는 해결 후기가 없습니다.");
}

export async function deleteResolution(db: SupabaseClient, postId: number) {
  const { error } = await db.from("resolutions").delete().eq("post_id", postId);
  if (error) throwDatabaseError(error);
}

// 공감·저장은 여러 번 눌러도 결과가 같게(이미 있으면 그대로) 처리
async function insertIgnoringDuplicate(db: SupabaseClient, table: string, row: Record<string, unknown>) {
  const { error } = await db.from(table).insert(row);
  if (error && error.code !== "23505") throwDatabaseError(error);
}

async function remove(db: SupabaseClient, table: string, column: string, value: number | string) {
  const { error } = await db.from(table).delete().eq(column, value);
  if (error) throwDatabaseError(error);
}

export const likePost = (db: SupabaseClient, id: number) => insertIgnoringDuplicate(db, "post_likes", { post_id: id });
export const unlikePost = (db: SupabaseClient, id: number) => remove(db, "post_likes", "post_id", id);
export const savePost = (db: SupabaseClient, id: number) => insertIgnoringDuplicate(db, "saved_posts", { post_id: id });
export const unsavePost = (db: SupabaseClient, id: number) => remove(db, "saved_posts", "post_id", id);
export const likeComment = (db: SupabaseClient, id: number) =>
  insertIgnoringDuplicate(db, "comment_likes", { comment_id: id });
export const unlikeComment = (db: SupabaseClient, id: number) => remove(db, "comment_likes", "comment_id", id);
