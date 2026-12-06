// posts_public 뷰의 한 행 → API 응답. 작성자 ID는 뷰에서부터 빠져 있어서 익명성이 지켜져요.

export type PostRow = {
  id: number;
  category: string;
  title: string;
  body: string;
  relationship: string | null;
  author_gender: string | null;
  partner_gender: string | null;
  likes: number;
  created_at: string;
  is_mine: boolean;
  is_admin_author: boolean | null;
  saved_at: string | null;
  is_liked: boolean | null;
  comment_count: number;
  resolution_title: string | null;
  resolution_body: string | null;
  resolution_changed: string[] | null;
  resolution_created_at: string | null;
  author_left: boolean | null;
  // 관리자가 숨긴 글 (글쓴이·관리자만 받음, 021)
  hidden_at?: string | null;
  hidden_reason?: string | null;
};

export type Post = {
  id: number;
  category: string;
  title: string;
  body: string;
  relationship: string | null;
  authorGender: string | null;
  partnerGender: string | null;
  likes: number;
  commentCount: number;
  createdAt: string;
  savedAt: string | null;
  isMine: boolean;
  isAdminAuthor: boolean;
  isLiked: boolean;
  // 탈퇴한 사람이 쓴 글 ("떠난 해방이")
  authorLeft: boolean;
  // 관리자가 숨긴 글이면 숨긴 시각과 이유
  hiddenAt: string | null;
  hiddenReason: string | null;
  resolution: { title: string; body: string; changed: string[]; createdAt: string } | null;
};

export function toPost(row: PostRow): Post {
  return {
    id: row.id,
    category: row.category,
    title: row.title,
    body: row.body,
    relationship: row.relationship,
    authorGender: row.author_gender,
    partnerGender: row.partner_gender,
    likes: row.likes,
    commentCount: row.comment_count,
    createdAt: row.created_at,
    savedAt: row.saved_at ?? null,
    isMine: row.is_mine,
    isAdminAuthor: row.is_admin_author ?? false,
    isLiked: row.is_liked ?? false,
    authorLeft: row.author_left ?? false,
    hiddenAt: row.hidden_at ?? null,
    hiddenReason: row.hidden_reason ?? null,
    resolution:
      row.resolution_title && row.resolution_created_at
        ? {
            title: row.resolution_title,
            body: row.resolution_body ?? "",
            changed: row.resolution_changed ?? [],
            createdAt: row.resolution_created_at,
          }
        : null,
  };
}
