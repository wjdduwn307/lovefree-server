import { Router } from "express";
import { isAuthenticated } from "../middleware/auth.middleware";
import * as controller from "../controllers/places.controller";

const router = Router();
router.get("/reviews", controller.listReviews);
router.get("/reviews/mine", isAuthenticated, controller.myReviews);
router.post("/reviews", isAuthenticated, controller.createReview);
router.delete("/reviews/:id", isAuthenticated, controller.removeReview);
router.post("/reviews/:id/like", isAuthenticated, controller.likeReview);
router.delete("/reviews/:id/like", isAuthenticated, controller.unlikeReview);

router.get("/saved", isAuthenticated, controller.listSaved);
router.post("/saved", isAuthenticated, controller.save);
router.delete("/saved/:placeId", isAuthenticated, controller.unsave);
export default router;
