import { Router } from "express";
import { isAuthenticated } from "../middleware/auth.middleware";
import * as controller from "../controllers/posts.controller";

const router = Router();
// 공개 (로그인했으면 "내 글/공감/저장 여부"가 함께 옴)
router.get("/", controller.list);
router.get("/saved", isAuthenticated, controller.saved);
router.get("/mine", isAuthenticated, controller.mine);
router.get("/:id", controller.get);
router.get("/:id/comments", controller.listComments);

// 로그인 필요. 본인 글인지는 DB의 RLS가 확인함
router.post("/", isAuthenticated, controller.create);
router.put("/:id", isAuthenticated, controller.update);
router.delete("/:id", isAuthenticated, controller.remove);

router.post("/:id/resolution", isAuthenticated, controller.createResolution);
router.put("/:id/resolution", isAuthenticated, controller.updateResolution);
router.delete("/:id/resolution", isAuthenticated, controller.removeResolution);

router.post("/:id/like", isAuthenticated, controller.like);
router.delete("/:id/like", isAuthenticated, controller.unlike);
router.post("/:id/save", isAuthenticated, controller.save);
router.delete("/:id/save", isAuthenticated, controller.unsave);

router.post("/:id/comments", isAuthenticated, controller.createComment);
export default router;
