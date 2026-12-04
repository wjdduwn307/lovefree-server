import type { Request } from "express";
import * as comments from "../services/comments.service";
import * as posts from "../services/posts.service";
import asyncHandler from "../utils/asyncHandler";
import { numericId } from "../utils/input";

const commentId = (req: Request) => numericId(req.params.id, "댓글 ID");

export const remove = asyncHandler(async (req, res) => {
  await comments.deleteComment(req.db, commentId(req));
  res.status(204).end();
});

export const like = asyncHandler(async (req, res) => {
  await posts.likeComment(req.db, commentId(req));
  res.status(204).end();
});

export const unlike = asyncHandler(async (req, res) => {
  await posts.unlikeComment(req.db, commentId(req));
  res.status(204).end();
});
