import type { ErrorRequestHandler } from "express";

const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  // express.json()이 깨진 JSON을 받았을 때
  if (err && typeof err === "object" && "type" in err && err.type === "entity.parse.failed") {
    res.status(400).json({ success: false, message: "JSON 형식이 올바르지 않습니다." });
    return;
  }
  const error = err instanceof Error ? err : new Error("서버 오류가 발생했습니다.");
  const status =
    "statusCode" in error && typeof error.statusCode === "number" ? error.statusCode : 500;
  if (status >= 500 && !("statusCode" in error)) console.error(error);
  res.status(status).json({
    success: false,
    message: status === 500 ? "서버 오류가 발생했습니다." : error.message,
    code: "code" in error && typeof error.code === "string" ? error.code : undefined,
  });
};

export default errorHandler;
