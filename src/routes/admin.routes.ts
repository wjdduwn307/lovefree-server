import { Router } from "express";
import { requireAdmin } from "../middleware/auth.middleware";
import * as search from "../controllers/search.controller";

// /api/admin 아래는 전부 관리자만
const router = Router();
router.use(requireAdmin);
router.get("/search-terms", search.adminList);
router.put("/search-terms/:term", search.adminSave);
router.delete("/search-terms/:term", search.adminRestore);
export default router;
