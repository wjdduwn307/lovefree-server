-- 연애 기간을 "_년 _개월" 형식으로 바꾸면서, 예전 형식으로 저장된 데이터를 정리해요.
-- Supabase > SQL Editor에서 한 번 실행하세요.

-- 1. 샘플 게시글: 예전 구간("1년 이상 3년 미만" 등)을 구간 안의 예시 값으로 바꿈
update public.posts set relationship = '1년 6개월' where id = 1 and user_id is null;
update public.posts set relationship = '4년'       where id = 2 and user_id is null;
update public.posts set relationship = '7개월'     where id = 3 and user_id is null;
update public.posts set relationship = '2년 3개월' where id = 4 and user_id is null;
update public.posts set relationship = '10개월'    where id = 5 and user_id is null;
update public.posts set relationship = '3년 5개월' where id = 6 and user_id is null;

-- 2. 댓글: "2년째 연애 중" -> "2년"
update public.comments
set relationship = trim(regexp_replace(relationship, '째\s*연애\s*중$', ''))
where relationship ~ '째\s*연애\s*중$';

-- 3. 프로필: 예전 구간으로 저장된 연애 기간은 비움 (프로필 화면에서 다시 입력)
update public.profiles
set relationship = null
where relationship ~ '(이상|미만)' and relationship <> '1개월 미만';
