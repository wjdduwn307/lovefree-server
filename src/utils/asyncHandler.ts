import type { NextFunction, Request, RequestHandler, Response } from "express";

// async 핸들러에서 난 에러를 Express 에러 처리기(error.middleware)로 넘겨요.
export default function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<void>,
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}
