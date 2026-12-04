import type { Request } from "express";
import { PLACE_CATEGORIES, type Place } from "../models/place.model";
import * as places from "../services/places.service";
import asyncHandler from "../utils/asyncHandler";
import { integerIn, numberField, numericId, objectBody, oneOf, optionalText, textField } from "../utils/input";

function placeInput(value: unknown): Place {
  const place = objectBody(value);
  return {
    id: textField(place.id, "place.id", { required: true, max: 50 }),
    name: textField(place.name, "place.name", { required: true, max: 200 }),
    address: textField(place.address, "place.address", { max: 300 }),
    category: oneOf(place.category, "place.category", PLACE_CATEGORIES),
    lat: numberField(place.lat, "place.lat"),
    lng: numberField(place.lng, "place.lng"),
    kakaoUrl: optionalText(place.kakaoUrl, "place.kakaoUrl", 500),
  };
}

const reviewId = (req: Request) => numericId(req.params.id, "후기 ID");

export const listReviews = asyncHandler(async (req, res) => {
  res.json({ reviews: await places.listReviews(req.db) });
});

export const myReviews = asyncHandler(async (req, res) => {
  res.json({ reviews: await places.listMyReviews(req.db) });
});

export const createReview = asyncHandler(async (req, res) => {
  const body = objectBody(req.body);
  await places.createReview(req.db, req.auth!.id, {
    place: placeInput(body.place),
    rating: integerIn(body.rating, "rating", 1, 5),
    body: textField(body.body, "body", { required: true, min: 10, max: 1000 }),
    imagePath: optionalText(body.imagePath, "imagePath", 200),
  });
  res.status(201).json({ success: true });
});

export const removeReview = asyncHandler(async (req, res) => {
  await places.deleteReview(req.db, reviewId(req));
  res.status(204).end();
});

export const likeReview = asyncHandler(async (req, res) => {
  await places.likeReview(req.db, reviewId(req));
  res.status(204).end();
});

export const unlikeReview = asyncHandler(async (req, res) => {
  await places.unlikeReview(req.db, reviewId(req));
  res.status(204).end();
});

export const listSaved = asyncHandler(async (req, res) => {
  res.json({ places: await places.listSavedPlaces(req.db) });
});

export const save = asyncHandler(async (req, res) => {
  await places.savePlace(req.db, placeInput(objectBody(req.body).place));
  res.status(204).end();
});

export const unsave = asyncHandler(async (req, res) => {
  await places.unsavePlace(req.db, textField(req.params.placeId, "placeId", { required: true, max: 50 }));
  res.status(204).end();
});
