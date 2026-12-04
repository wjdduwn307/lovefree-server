import type { SupabaseClient } from "@supabase/supabase-js";
import { throwDatabaseError } from "../config/supabase";
import { toAdminTerm, type AdminTermRow, type HotTopic } from "../models/search.model";

export async function hotTopics(db: SupabaseClient) {
  const { data, error } = await db.rpc("hot_topics");
  if (error) throwDatabaseError(error);
  return data as HotTopic[];
}

// 결과가 있고 금칙어가 아닌 검색어만 DB 함수가 저장함. 같은 사람·같은 날·같은 검색어는 한 번만
export async function recordSearch(db: SupabaseClient, term: string) {
  const normalized = term.replace(/[*\s]+/g, " ").trim().toLowerCase();
  const { error } = await db.rpc("record_search", { search_term: normalized });
  if (error) throwDatabaseError(error);
}

export async function adminTerms(db: SupabaseClient) {
  const { data, error } = await db.rpc("admin_search_terms");
  if (error) throwDatabaseError(error);
  return (data as AdminTermRow[]).map(toAdminTerm);
}

export async function restoreTerm(db: SupabaseClient, term: string) {
  const { error } = await db.from("search_term_overrides").delete().eq("term", term);
  if (error) throwDatabaseError(error);
}

// 이름 바꾸기·순위 고정. 둘 다 비우면 원래대로 되돌림
export async function saveTerm(db: SupabaseClient, term: string, label: string | null, pinnedRank: number | null) {
  if (!label && pinnedRank === null) return restoreTerm(db, term);
  const { error } = await db
    .from("search_term_overrides")
    .upsert({ term, label, pinned_rank: pinnedRank, hidden: false }, { onConflict: "term" });
  if (error) throwDatabaseError(error);
}

export async function hideTerm(db: SupabaseClient, term: string) {
  const { error } = await db
    .from("search_term_overrides")
    .upsert({ term, label: null, pinned_rank: null, hidden: true }, { onConflict: "term" });
  if (error) throwDatabaseError(error);
}
