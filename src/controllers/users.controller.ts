import { RELATIONSHIP_STATUSES } from "../models/profile.model";
import * as users from "../services/users.service";
import asyncHandler from "../utils/asyncHandler";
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
