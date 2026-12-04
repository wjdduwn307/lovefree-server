import { Router } from "express";
import { isAuthenticated } from "../middleware/auth.middleware";
import * as controller from "../controllers/auth.controller";

// 로그인·회원가입은 브라우저의 Supabase SDK가 Supabase Auth와 직접 처리해요.
// 서버는 그 결과로 받은 토큰을 검증하고, 앱 사용자 정보(역할)를 알려줘요.
const router = Router();
router.get("/me", isAuthenticated, controller.me);
export default router;
