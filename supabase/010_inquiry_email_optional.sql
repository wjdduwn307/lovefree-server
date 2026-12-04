-- 문의 답장 이메일을 선택 항목으로 (비워 두면 답장 없이 문의만 전달)
-- 009_inquiries.sql을 실행한 뒤 SQL Editor에서 한 번 실행하세요.
-- 기존 형식 검사(check)는 그대로 두고, 값이 없을 때(null)는 통과합니다.

alter table public.inquiries alter column reply_email drop not null;
