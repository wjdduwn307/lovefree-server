import { Router } from "express";
import { requireAdmin } from "../middleware/auth.middleware";
import * as posts from "../controllers/posts.controller";
import * as search from "../controllers/search.controller";

// /api/admin 아래는 전부 관리자만
const router = Router();
router.use(requireAdmin);
router.get("/search-terms", search.adminList);
router.put("/search-terms/:term", search.adminSave);
router.delete("/search-terms/:term", search.adminRestore);

// 게시글 관리: 숨기기(되돌리기 가능) → 숨긴 글 목록에서 되돌리기 또는 이유를 적고 삭제
router.get("/posts/hidden", posts.adminHidden);
router.get("/posts/deleted", posts.adminDeleted);
router.post("/posts/:id/hide", posts.adminHide);
router.delete("/posts/:id/hide", posts.adminUnhide);
router.post("/posts/:id/delete", posts.adminDelete);
export default router;
