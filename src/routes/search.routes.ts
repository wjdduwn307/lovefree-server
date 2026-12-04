import { Router } from "express";
import * as controller from "../controllers/search.controller";

const router = Router();
router.get("/hot", controller.hot);
router.post("/log", controller.log);
export default router;
