import { Router } from "express";
import { isAuthenticated } from "../middleware/auth.middleware";
import * as controller from "../controllers/users.controller";

const router = Router();
router.get("/profile", isAuthenticated, controller.getProfile);
router.put("/profile", isAuthenticated, controller.saveProfile);
router.delete("/account", isAuthenticated, controller.deleteAccount);
export default router;
