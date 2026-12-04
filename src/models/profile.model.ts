export const RELATIONSHIP_STATUSES = ["솔로", "커플", "부부"] as const;
export type RelationshipStatus = (typeof RELATIONSHIP_STATUSES)[number];

export type ProfileRow = {
  id: string;
  relationship_status: RelationshipStatus | null;
  relationship: string | null;
  my_gender: string | null;
  partner_gender: string | null;
  user_type: "user" | "admin";
};

export type Profile = {
  status: RelationshipStatus | null;
  relationship: string | null;
  myGender: string | null;
  partnerGender: string | null;
};

export function toProfile(row: ProfileRow): Profile {
  return {
    status: row.relationship_status ?? null,
    relationship: row.relationship,
    myGender: row.my_gender,
    partnerGender: row.partner_gender,
  };
}

// 글·댓글에 함께 저장할 글자: 관계 상태 + 관계 기간 → "솔로 · 2년", "커플", "8개월". 둘 다 없으면 null
export function relationshipLabel(profile: Profile | null): string | null {
  return [profile?.status, profile?.relationship].filter(Boolean).join(" · ") || null;
}
