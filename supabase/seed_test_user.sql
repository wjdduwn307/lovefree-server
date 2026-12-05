-- 테스트 계정 만들기 (메일 인증 없이 바로 로그인 가능한 일반 사용자)
-- Supabase SQL Editor에서 실행하세요. 같은 이메일로 두 번 실행하면 오류가 납니다.
-- 이메일·비밀번호를 바꾸려면 아래 'test1@lovefree.test'(두 군데)와 'test1234!'만 고치면 됩니다.
-- 사이트 로그인 창 → 이메일로 로그인 → 위 이메일/비밀번호 입력
--
-- crypt 함수가 없다는 오류가 나면 crypt → extensions.crypt, gen_salt → extensions.gen_salt 로 바꿔 실행하세요.
-- 지우기: Authentication → Users에서 삭제 (또는 delete from auth.users where email = 'test1@lovefree.test';)

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
) values (
  '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
  'test1@lovefree.test', crypt('test1234!', gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{}', now(), now(),
  '', '', '', ''
);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), id, id::text,
       jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users where email = 'test1@lovefree.test';
