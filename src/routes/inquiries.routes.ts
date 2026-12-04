import { Router } from "express";
import { requireAdmin } from "../middleware/auth.middleware";
import * as controller from "../controllers/inquiries.controller";

const router = Router();
router.post("/", controller.create);
// 관리자만
router.get("/", requireAdmin, controller.list);
router.patch("/:id", requireAdmin, controller.setRead);
router.delete("/:id", requireAdmin, controller.remove);
export default router;
