export const INQUIRY_CATEGORIES = ["일반 문의", "신고", "버그 제보", "제안"] as const;
export type InquiryCategory = (typeof INQUIRY_CATEGORIES)[number];

export type InquiryRow = {
  id: number;
  category: InquiryCategory;
  reply_email: string | null;
  body: string;
  is_read: boolean;
  created_at: string;
  user_id: string | null;
};

// 관리자에게도 보낸 사람 ID는 보여주지 않고 "회원이 보냈는지"만 알려줘요.
export type Inquiry = {
  id: number;
  category: InquiryCategory;
  replyEmail: string | null;
  body: string;
  isRead: boolean;
  createdAt: string;
  fromMember: boolean;
};

export function toInquiry(row: InquiryRow): Inquiry {
  return {
    id: row.id,
    category: row.category,
    replyEmail: row.reply_email,
    body: row.body,
    isRead: row.is_read,
    createdAt: row.created_at,
    fromMember: row.user_id !== null,
  };
}
