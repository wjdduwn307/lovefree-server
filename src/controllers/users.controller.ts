import { RELATIONSHIP_STATUSES } from "../models/profile.model";
import * as users from "../services/users.service";
import asyncHandler from "../utils/asyncHandler";
import HttpError from "../utils/httpError";
import { objectBody, optionalOneOf, optionalText } from "../utils/input";

export const getProfile = asyncHandler(async (req, res) => {
  res.json({ profile: await users.getProfile(req.db, req.auth!.id) });
});

export const saveProfile = asyncHandler(async (req, res) => {
  const body = objectBody(req.body);
  const profile = {
    status: optionalOneOf(body.status, "status", RELATIONSHIP_STATUSES),
    relationship: optionalText(body.relationship, "relationship", 30),
    myGender: optionalText(body.myGender, "myGender", 20),
    partnerGender: optionalText(body.partnerGender, "partnerGender", 20),
  };
  await users.saveProfile(req.db, req.auth!.id, profile);
  res.json({ profile });
});

// DELETE /api/users/account — 본인 탈퇴. 관리자 계정은 탈퇴할 수 없어요 (관리자가 사라지지 않게)
export const deleteAccount = asyncHandler(async (req, res) => {
  if (req.auth!.userType === "admin")
    throw new HttpError(403, "관리자 계정은 탈퇴할 수 없습니다. 먼저 관리자 권한을 해제하세요.");
  await users.deleteAccount(req.auth!.id);
  res.status(204).end();
});
