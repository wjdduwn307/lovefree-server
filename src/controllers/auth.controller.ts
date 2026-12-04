import asyncHandler from "../utils/asyncHandler";

// 현재 로그인한 사용자와 역할. 클라이언트는 이걸로 관리자 메뉴를 보여줄지 정해요.
export const me = asyncHandler(async (req, res) => {
  const user = req.auth!;
  res.json({ id: user.id, email: user.email, userType: user.userType, isAdmin: user.userType === "admin" });
});
