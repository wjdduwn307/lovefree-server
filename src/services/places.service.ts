import type { SupabaseClient } from "@supabase/supabase-js";
import { throwDatabaseError } from "../config/supabase";
import { toPlace, toPlaceReview, type Place, type PlaceReviewRow, type PlaceRow } from "../models/place.model";
import HttpError from "../utils/httpError";

// 후기 사진은 브라우저가 Supabase Storage의 이 버킷(본인 폴더)에 직접 올리고, 경로만 서버로 보내요.
const BUCKET = "place-images";
const VIEW = "place_reviews_public";

function reviews(db: SupabaseClient, data: unknown) {
  const imageUrl = (path: string) => db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  return (data as PlaceReviewRow[]).map((row) => toPlaceReview(row, imageUrl));
}

export async function listReviews(db: SupabaseClient) {
  const { data, error } = await db.from(VIEW).select("*").order("created_at", { ascending: false });
  if (error) throwDatabaseError(error);
  return reviews(db, data);
}

export async function listMyReviews(db: SupabaseClient) {
  const { data, error } = await db
    .from(VIEW)
    .select("*")
    .eq("is_mine", true)
    .order("created_at", { ascending: false });
  if (error) throwDatabaseError(error);
  return reviews(db, data);
}

// 카카오에서 고른 장소를 places에 등록 (이미 있으면 그대로 둠)
async function ensurePlace(db: SupabaseClient, place: Place) {
  const { error } = await db.from("places").upsert(
    {
      id: place.id,
      name: place.name,
      address: place.address,
      category: place.category,
      lat: place.lat,
      lng: place.lng,
      kakao_url: place.kakaoUrl,
    },
    { onConflict: "id", ignoreDuplicates: true },
  );
  if (error) throwDatabaseError(error);
}

export async function createReview(
  db: SupabaseClient,
  userId: string,
  input: { place: Place; rating: number; body: string; imagePath: string | null },
) {
  // 남의 폴더에 있는 사진을 내 후기에 붙이지 못하게 경로를 확인
  if (input.imagePath && !input.imagePath.startsWith(`${userId}/`))
    throw new HttpError(400, "사진 경로가 올바르지 않습니다.");
  await ensurePlace(db, input.place);
  const { error } = await db.from("place_reviews").insert({
    place_id: input.place.id,
    rating: input.rating,
    body: input.body,
    image_path: input.imagePath,
  });
  if (error) throwDatabaseError(error);
}

// 후기를 지우고, 붙어 있던 사진도 저장소에서 지움
export async function deleteReview(db: SupabaseClient, id: number) {
  const found = await db.from(VIEW).select("image_path").eq("id", id).eq("is_mine", true).maybeSingle();
  if (found.error) throwDatabaseError(found.error);
  if (!found.data) throw new HttpError(404, "삭제할 수 있는 후기가 없습니다.");

  const { error } = await db.from("place_reviews").delete().eq("id", id);
  if (error) throwDatabaseError(error);

  const imagePath = (found.data as { image_path: string | null }).image_path;
  if (imagePath) {
    const removed = await db.storage.from(BUCKET).remove([imagePath]);
    if (removed.error) console.warn("[storage] 사진 삭제 실패", imagePath, removed.error.message);
  }
}

export async function likeReview(db: SupabaseClient, id: number) {
  const { error } = await db.from("place_review_likes").insert({ review_id: id });
  if (error && error.code !== "23505") throwDatabaseError(error);
}

export async function unlikeReview(db: SupabaseClient, id: number) {
  const { error } = await db.from("place_review_likes").delete().eq("review_id", id);
  if (error) throwDatabaseError(error);
}

type SavedPlaceRow = { created_at: string; places: PlaceRow | null };

export async function listSavedPlaces(db: SupabaseClient) {
  const { data, error } = await db
    .from("saved_places")
    .select("created_at, places(id, name, address, category, lat, lng, kakao_url)")
    .order("created_at", { ascending: false });
  if (error) throwDatabaseError(error);
  return (data as unknown as SavedPlaceRow[]).flatMap((row) =>
    row.places ? [{ ...toPlace(row.places), savedAt: row.created_at }] : [],
  );
}

// 후기가 없는 장소(카카오 검색 결과)도 저장할 수 있게 장소부터 등록
export async function savePlace(db: SupabaseClient, place: Place) {
  await ensurePlace(db, place);
  const { error } = await db.from("saved_places").insert({ place_id: place.id });
  if (error && error.code !== "23505") throwDatabaseError(error);
}

export async function unsavePlace(db: SupabaseClient, placeId: string) {
  const { error } = await db.from("saved_places").delete().eq("place_id", placeId);
  if (error) throwDatabaseError(error);
}
