import { INQUIRY_CATEGORIES } from "../models/inquiry.model";
import * as inquiries from "../services/inquiries.service";
import asyncHandler from "../utils/asyncHandler";
import HttpError from "../utils/httpError";
import { numericId, objectBody, oneOf, optionalText, textField } from "../utils/input";

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// 로그인 없이도 보낼 수 있어요. 로그인했으면 DB가 그 계정(user_id)을 같이 기록
export const create = asyncHandler(async (req, res) => {
  const body = objectBody(req.body);
  const replyEmail = optionalText(body.replyEmail, "replyEmail", 254);
  if (replyEmail && !EMAIL.test(replyEmail)) throw new HttpError(400, "이메일 형식이 올바르지 않습니다.");
  await inquiries.createInquiry(req.db, {
    category: oneOf(body.category, "category", INQUIRY_CATEGORIES),
    replyEmail,
    body: textField(body.body, "body", { required: true, min: 5, max: 2000 }),
  });
  res.status(201).json({ success: true });
});

export const list = asyncHandler(async (req, res) => {
  res.json({ inquiries: await inquiries.listInquiries(req.db) });
});

export const setRead = asyncHandler(async (req, res) => {
  const body = objectBody(req.body);
  if (typeof body.isRead !== "boolean") throw new HttpError(400, "'isRead'는 true/false여야 합니다.");
  await inquiries.setInquiryRead(req.db, numericId(req.params.id, "문의 ID"), body.isRead);
  res.status(204).end();
});

export const remove = asyncHandler(async (req, res) => {
  await inquiries.deleteInquiry(req.db, numericId(req.params.id, "문의 ID"));
  res.status(204).end();
});
