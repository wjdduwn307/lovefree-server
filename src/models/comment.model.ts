// comments_public 뷰의 한 행 → API 응답

export type CommentRow = {
  id: number;
  post_id: number;
  relationship: string | null;
  body: string;
  created_at: string;
  is_mine: boolean;
  is_author: boolean | null;
  is_admin_author: boolean | null;
  parent_id: number | null;
  deleted: boolean | null;
  likes: number | null;
  is_liked: boolean | null;
  author_left: boolean | null;
};

export type Comment = {
  id: number;
  relationship: string | null;
  body: string;
  createdAt: string;
  isMine: boolean;
  isAuthor: boolean;
  isAdminAuthor: boolean;
  parentId: number | null;
  deleted: boolean;
  likes: number;
  isLiked: boolean;
  authorLeft: boolean;
};

export function toComment(row: CommentRow): Comment {
  return {
    id: row.id,
    relationship: row.relationship,
    body: row.body,
    createdAt: row.created_at,
    isMine: row.is_mine,
    isAuthor: row.is_author ?? false,
    isAdminAuthor: row.is_admin_author ?? false,
    parentId: row.parent_id ?? null,
    deleted: row.deleted ?? false,
    likes: row.likes ?? 0,
    isLiked: row.is_liked ?? false,
    authorLeft: row.author_left ?? false,
  };
}
