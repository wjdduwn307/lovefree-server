import type { Request } from "express";
import * as posts from "../services/posts.service";
import * as comments from "../services/comments.service";
import asyncHandler from "../utils/asyncHandler";
import { numericId, objectBody, stringList, textField } from "../utils/input";

function postInput(req: Request): posts.PostInput {
  const body = objectBody(req.body);
  return {
    category: textField(body.category, "category", { required: true, max: 30 }),
    title: textField(body.title, "title", { required: true, min: 5, max: 60 }),
    body: textField(body.body, "body", { required: true, min: 10, max: 2000 }),
  };
}

function resolutionInput(req: Request): posts.ResolutionInput {
  const body = objectBody(req.body);
  return {
    title: textField(body.title, "title", { required: true, min: 5, max: 60 }),
    body: textField(body.body, "body", { required: true, min: 10, max: 2000 }),
    changed: stringList(body.changed, "changed"),
  };
}

const postId = (req: Request) => numericId(req.params.id, "글 ID");

// GET /api/posts?q=검색어
export const list = asyncHandler(async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.slice(0, 100) : "";
  res.json({ posts: q.trim() ? await posts.searchPosts(req.db, q) : await posts.listPosts(req.db) });
});

export const saved = asyncHandler(async (req, res) => {
  res.json({ posts: await posts.listSavedPosts(req.db) });
});

export const mine = asyncHandler(async (req, res) => {
  res.json({ posts: await posts.listMyPosts(req.db) });
});

export const get = asyncHandler(async (req, res) => {
  res.json({ post: await posts.getPost(req.db, postId(req)) });
});

export const create = asyncHandler(async (req, res) => {
  const id = await posts.createPost(req.db, req.auth!.id, postInput(req));
  res.status(201).json({ id });
});

export const update = asyncHandler(async (req, res) => {
  await posts.updatePost(req.db, postId(req), postInput(req));
  res.json({ success: true });
});

export const remove = asyncHandler(async (req, res) => {
  await posts.deletePost(req.db, postId(req));
  res.status(204).end();
});

export const createResolution = asyncHandler(async (req, res) => {
  await posts.createResolution(req.db, postId(req), resolutionInput(req));
  res.status(201).json({ success: true });
});

export const updateResolution = asyncHandler(async (req, res) => {
  await posts.updateResolution(req.db, postId(req), resolutionInput(req));
  res.json({ success: true });
});

export const removeResolution = asyncHandler(async (req, res) => {
  await posts.deleteResolution(req.db, postId(req));
  res.status(204).end();
});

export const like = asyncHandler(async (req, res) => {
  await posts.likePost(req.db, postId(req));
  res.status(204).end();
});

export const unlike = asyncHandler(async (req, res) => {
  await posts.unlikePost(req.db, postId(req));
  res.status(204).end();
});

export const save = asyncHandler(async (req, res) => {
  await posts.savePost(req.db, postId(req));
  res.status(204).end();
});

export const unsave = asyncHandler(async (req, res) => {
  await posts.unsavePost(req.db, postId(req));
  res.status(204).end();
});

export const listComments = asyncHandler(async (req, res) => {
  // 볼 수 없는 글(관리자가 숨긴 글 등)의 댓글은 주지 않음 → 글이 없으면 404
  await posts.getPost(req.db, postId(req));
  res.json({ comments: await comments.listComments(req.db, postId(req)) });
});

export const createComment = asyncHandler(async (req, res) => {
  const body = objectBody(req.body);
  const text = textField(body.body, "body", { required: true, min: 1, max: 500 });
  const parentId = body.parentId === undefined || body.parentId === null ? null : numericId(body.parentId, "parentId");
  await comments.createComment(req.db, req.auth!.id, postId(req), text, parentId);
  res.status(201).json({ success: true });
});

// ---------- 관리자 (/api/admin/posts) ----------

const reasonField = (req: Request, field = "reason") =>
  textField(objectBody(req.body)[field], field, { required: true, min: 2, max: 200 });

export const adminHidden = asyncHandler(async (req, res) => {
  res.json({ posts: await posts.listHiddenPosts(req.db) });
});

export const adminDeleted = asyncHandler(async (req, res) => {
  res.json({ logs: await posts.listDeletionLogs(req.db) });
});

// POST /api/admin/posts/:id/hide  { reason }
export const adminHide = asyncHandler(async (req, res) => {
  await posts.hidePost(req.db, postId(req), reasonField(req));
  res.status(204).end();
});

// DELETE /api/admin/posts/:id/hide  → 다시 공개
export const adminUnhide = asyncHandler(async (req, res) => {
  await posts.unhidePost(req.db, postId(req));
  res.status(204).end();
});

// POST /api/admin/posts/:id/delete  { reason }  → 완전히 삭제하고 기록을 남김
export const adminDelete = asyncHandler(async (req, res) => {
  await posts.adminDeletePost(req.db, postId(req), reasonField(req));
  res.status(204).end();
});
