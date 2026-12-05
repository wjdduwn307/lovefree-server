// 해방 장소(카카오 장소) + 장소 후기

export const PLACE_CATEGORIES = ["카페", "음식점", "공원", "놀거리", "기타"] as const;
export type PlaceCategory = (typeof PLACE_CATEGORIES)[number];

export type Place = {
  id: string;
  name: string;
  address: string;
  category: PlaceCategory;
  lat: number;
  lng: number;
  kakaoUrl: string | null;
};

export type PlaceRow = {
  id: string;
  name: string;
  address: string;
  category: string;
  lat: number;
  lng: number;
  kakao_url: string | null;
};

export type PlaceReviewRow = {
  id: number;
  place_id: string;
  place_name: string;
  place_address: string;
  place_category: string;
  lat: number;
  lng: number;
  kakao_url: string | null;
  rating: number;
  body: string;
  image_path: string | null;
  created_at: string;
  is_mine: boolean;
  is_admin_author: boolean;
  author_tone: number;
  likes: number;
  is_liked: boolean;
  author_left: boolean | null;
};

export type PlaceReview = {
  id: number;
  place: Place;
  rating: number;
  body: string;
  imagePath: string | null;
  imageUrl: string | null;
  createdAt: string;
  isMine: boolean;
  isAdminAuthor: boolean;
  authorTone: number;
  likes: number;
  isLiked: boolean;
  authorLeft: boolean;
};

export const toCategory = (value: string): PlaceCategory =>
  (PLACE_CATEGORIES as readonly string[]).includes(value) ? (value as PlaceCategory) : "기타";

export function toPlace(row: PlaceRow): Place {
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    category: toCategory(row.category),
    lat: row.lat,
    lng: row.lng,
    kakaoUrl: row.kakao_url,
  };
}

export function toPlaceReview(row: PlaceReviewRow, imageUrl: (path: string) => string): PlaceReview {
  return {
    id: row.id,
    place: toPlace({
      id: row.place_id,
      name: row.place_name,
      address: row.place_address,
      category: row.place_category,
      lat: row.lat,
      lng: row.lng,
      kakao_url: row.kakao_url,
    }),
    rating: row.rating,
    body: row.body,
    imagePath: row.image_path,
    imageUrl: row.image_path ? imageUrl(row.image_path) : null,
    createdAt: row.created_at,
    isMine: row.is_mine,
    isAdminAuthor: row.is_admin_author,
    authorTone: row.author_tone,
    likes: row.likes,
    isLiked: row.is_liked,
    authorLeft: row.author_left ?? false,
  };
}
