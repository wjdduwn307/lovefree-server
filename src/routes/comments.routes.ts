import { Router } from "express";
import { isAuthenticated } from "../middleware/auth.middleware";
import * as controller from "../controllers/comments.controller";

const router = Router();
router.delete("/:id", isAuthenticated, controller.remove);
router.post("/:id/like", isAuthenticated, controller.like);
router.delete("/:id/like", isAuthenticated, controller.unlike);
export default router;
