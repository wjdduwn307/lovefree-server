import * as search from "../services/search.service";
import asyncHandler from "../utils/asyncHandler";
import HttpError from "../utils/httpError";
import { integerIn, objectBody, optionalText, textField } from "../utils/input";

export const hot = asyncHandler(async (req, res) => {
  res.json({ topics: await search.hotTopics(req.db) });
});

export const log = asyncHandler(async (req, res) => {
  const term = textField(objectBody(req.body).term, "term", { required: true, max: 100 });
  // 인기 검색어는 로그인한 사용자의 검색만 집계 (020). 비로그인은 DB를 부르지 않고 그냥 끝냄
  // → 검색 화면은 로그인 여부와 상관없이 그대로 동작하고, 집계만 빠짐
  if (req.auth) await search.recordSearch(req.db, term);
  res.status(204).end();
});

// ---------- 관리자 ----------

export const adminList = asyncHandler(async (req, res) => {
  res.json({ terms: await search.adminTerms(req.db) });
});

// PUT /api/admin/search-terms/:term  { label, pinnedRank } 또는 { hidden: true }
export const adminSave = asyncHandler(async (req, res) => {
  const term = String(req.params.term).trim();
  if (!term || term.length > 50) throw new HttpError(400, "검색어가 올바르지 않습니다.");
  const body = objectBody(req.body);
  if (body.hidden === true) {
    await search.hideTerm(req.db, term);
  } else {
    const label = optionalText(body.label, "label", 20);
    const pinnedRank =
      body.pinnedRank === undefined || body.pinnedRank === null ? null : integerIn(body.pinnedRank, "pinnedRank", 1, 5);
    await search.saveTerm(req.db, term, label, pinnedRank);
  }
  res.status(204).end();
});

export const adminRestore = asyncHandler(async (req, res) => {
  await search.restoreTerm(req.db, String(req.params.term));
  res.status(204).end();
});
