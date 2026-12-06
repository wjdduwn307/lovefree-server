import request from "supertest";
import createApp from "../src/app";
import { INQUIRY_LIMIT } from "../src/middleware/rateLimit.middleware";

// DB에 연결하지 않고 확인할 수 있는 부분: 라우팅, 인증·권한 검사, 입력 검사, CORS
process.env.SUPABASE_URL = "https://example.supabase.co";
process.env.SUPABASE_PUBLISHABLE_KEY = "test-publishable-key";
process.env.CLIENT_URL = "http://localhost:5173";

const app = createApp();

describe("기본", () => {
  it("GET /health", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("없는 주소는 404", async () => {
    const res = await request(app).get("/api/nope");
    expect(res.status).toBe(404);
  });

  it("허용한 클라이언트 주소에만 CORS 허용", async () => {
    const ok = await request(app).get("/health").set("Origin", "http://localhost:5173");
    expect(ok.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
    const other = await request(app).get("/health").set("Origin", "https://evil.example");
    expect(other.headers["access-control-allow-origin"]).toBeUndefined();
  });
});

describe("인증", () => {
  it.each([
    ["get", "/api/auth/me"],
    ["get", "/api/users/profile"],
    ["get", "/api/posts/saved"],
    ["post", "/api/posts"],
    ["delete", "/api/posts/1"],
    ["post", "/api/posts/1/like"],
    ["delete", "/api/comments/1"],
    ["post", "/api/places/reviews"],
    ["get", "/api/places/saved"],
    ["delete", "/api/users/account"],
  ] as const)("로그인 없이 %s %s → 401", async (method, path) => {
    const res = await request(app)[method](path);
    expect(res.status).toBe(401);
  });

  it("Bearer 형식이 아니면 401", async () => {
    const res = await request(app).get("/api/posts").set("Authorization", "Token abc");
    expect(res.status).toBe(401);
  });
});

describe("관리자 권한", () => {
  it.each([
    ["get", "/api/inquiries"],
    ["patch", "/api/inquiries/1"],
    ["delete", "/api/inquiries/1"],
    ["get", "/api/admin/search-terms"],
    ["put", "/api/admin/search-terms/연락"],
  ] as const)("로그인 없이 %s %s → 401", async (method, path) => {
    const res = await request(app)[method](path);
    expect(res.status).toBe(401);
  });
});

describe("입력 검사", () => {
  it("문의 종류가 목록에 없으면 400", async () => {
    const res = await request(app)
      .post("/api/inquiries")
      .send({ category: "아무거나", body: "다섯 글자 이상" });
    expect(res.status).toBe(400);
  });

  it("문의 이메일 형식이 틀리면 400", async () => {
    const res = await request(app)
      .post("/api/inquiries")
      .send({ category: "일반 문의", replyEmail: "not-an-email", body: "다섯 글자 이상" });
    expect(res.status).toBe(400);
  });

  it("검색 기록에 검색어가 없으면 400", async () => {
    const res = await request(app).post("/api/search/log").send({});
    expect(res.status).toBe(400);
  });

  it("로그인 없이 보낸 검색 기록은 DB를 부르지 않고 204", async () => {
    // 테스트용 Supabase 주소는 가짜라서 DB를 불렀다면 503이 나옴
    const res = await request(app).post("/api/search/log").send({ term: "연락 문제" });
    expect(res.status).toBe(204);
  });

  it("깨진 JSON은 400", async () => {
    const res = await request(app)
      .post("/api/search/log")
      .set("Content-Type", "application/json")
      .send("{bad json");
    expect(res.status).toBe(400);
  });

  it("글 ID가 숫자가 아니면 400", async () => {
    const res = await request(app).get("/api/posts/abc");
    expect(res.status).toBe(400);
  });
});

describe("요청 횟수 제한", () => {
  it(`같은 IP의 문의는 ${INQUIRY_LIMIT}건까지 받고 그다음은 429`, async () => {
    // 횟수를 따로 세도록 새 앱을 만듦. 입력이 틀린 요청(400)도 횟수에 포함돼서 DB 없이 확인 가능
    const limitedApp = createApp();
    const send = () =>
      request(limitedApp).post("/api/inquiries").send({ category: "아무거나", body: "다섯 글자 이상" });
    for (let i = 0; i < INQUIRY_LIMIT; i++) {
      expect((await send()).status).toBe(400);
    }
    const blocked = await send();
    expect(blocked.status).toBe(429);
    expect(blocked.body).toMatchObject({ success: false, code: "RATE_LIMITED" });
  });

  it("문의 제한은 다른 API에 영향 없음", async () => {
    const limitedApp = createApp();
    for (let i = 0; i <= INQUIRY_LIMIT; i++) {
      await request(limitedApp).post("/api/inquiries").send({});
    }
    const res = await request(limitedApp).post("/api/search/log").send({});
    expect(res.status).toBe(400);
  });
});
