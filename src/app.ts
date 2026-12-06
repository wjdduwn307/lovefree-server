import express, { type Express } from "express";
import cors from "cors";
import { readAuth } from "./middleware/auth.middleware";
import { inquiryLimiter } from "./middleware/rateLimit.middleware";
import authRouter from "./routes/auth.routes";
import usersRouter from "./routes/users.routes";
import postsRouter from "./routes/posts.routes";
import commentsRouter from "./routes/comments.routes";
import searchRouter from "./routes/search.routes";
import inquiriesRouter from "./routes/inquiries.routes";
import placesRouter from "./routes/places.routes";
import adminRouter from "./routes/admin.routes";
import notFound from "./middleware/notFound.middleware";
import errorHandler from "./middleware/error.middleware";

export default function createApp(): Express {
  const app = express();
  // Render는 앞단 프록시를 한 번 거쳐서 들어와요. 이걸 켜야 req.ip가 프록시 주소가 아니라
  // 실제 방문자 IP가 되고, 요청 횟수 제한이 사람마다 따로 적용돼요.
  app.set("trust proxy", 1);
  const origins = (process.env.CLIENT_URL ?? "http://localhost:5173,http://127.0.0.1:5173")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  app.use(
    cors({
      origin: origins,
      allowedHeaders: ["Content-Type", "Authorization"],
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
      credentials: false, // 쿠키가 아니라 Authorization 헤더의 토큰으로 인증
    }),
  );
  app.use(express.json({ limit: "100kb" }));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // 로그인 없이 쓸 수 있는 문의 보내기는 횟수 제한을 먼저 검사 (토큰 검증보다 앞)
  app.post("/api/inquiries", inquiryLimiter());

  // 모든 API 요청: 토큰이 있으면 검증하고 req.auth, req.db를 준비
  app.use("/api", readAuth);
  app.use("/api/auth", authRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/posts", postsRouter);
  app.use("/api/comments", commentsRouter);
  app.use("/api/search", searchRouter);
  app.use("/api/inquiries", inquiriesRouter);
  app.use("/api/places", placesRouter);
  app.use("/api/admin", adminRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
