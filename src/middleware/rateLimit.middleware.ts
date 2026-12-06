import { rateLimit } from "express-rate-limit";
import HttpError from "../utils/httpError";

// [요청 횟수 제한] 문의 보내기는 로그인 없이도 쓸 수 있어서, 스크립트로 수천 건을 보내면
// 관리자 문의함이 스팸으로 가득 찰 수 있어요. 같은 IP에서 10분에 5건까지만 받아요.
// createApp()을 부를 때마다 새로 만들어서, 테스트마다 횟수가 따로 세어지게 해요.
export const INQUIRY_LIMIT = 5;
export const INQUIRY_WINDOW_MS = 10 * 60 * 1000;

export function inquiryLimiter() {
  return rateLimit({
    windowMs: INQUIRY_WINDOW_MS,
    limit: INQUIRY_LIMIT,
    standardHeaders: "draft-8", // 남은 횟수를 RateLimit 헤더로 알려 줌
    legacyHeaders: false,
    // 다른 에러와 같은 형식({ success: false, message, code })으로 응답하도록 errorHandler에 넘김
    handler: (_req, _res, next) => {
      next(new HttpError(429, "문의를 너무 많이 보냈습니다. 10분 뒤에 다시 시도해 주세요.", "RATE_LIMITED"));
    },
  });
}
