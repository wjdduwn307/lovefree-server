-- 관리자 문의함 예시 데이터: 문의 종류별로 6개 (안 읽음 4 · 읽음 2)
-- 009_inquiries.sql을 실행한 뒤 SQL Editor에서 한 번 실행하세요. 여러 번 실행하면 중복으로 들어갑니다.
-- 답장 메일은 모두 @example.com(실제로 없는 주소)이라 답장하기를 눌러도 아무에게도 가지 않아요.
-- 맨 아래 주석의 delete 문으로 예시 문의만 지울 수 있습니다.

insert into public.inquiries (category, reply_email, body, is_read, created_at) values
  ('신고', 'haebang.user1@example.com',
   '고민 피드에 올라온 "연락 문제" 글 댓글 중에 특정인을 비하하는 표현이 계속 달려요. 같은 사람이 여러 글에 비슷한 댓글을 남기는 것 같은데 확인 부탁드려요.',
   false, now() - interval '25 minutes'),
  ('버그 제보', 'iphone.tester@example.com',
   '아이폰 사파리에서 해방 장소 지도를 열면 "내 위치" 버튼을 눌러도 계속 "위치 찾는 중…"으로 멈춰 있어요. 위치 권한은 허용해 둔 상태입니다.',
   false, now() - interval '3 hours'),
  ('제안', 'date.lover@example.com',
   '장소 후기에 "다녀온 시간대(낮/밤)"나 "예산" 같은 태그가 있으면 데이트 코스 짤 때 훨씬 편할 것 같아요! 저장한 장소끼리 코스로 묶는 기능도 있으면 좋겠습니다.',
   false, now() - interval '1 day'),
  ('일반 문의', 'curious.member@example.com',
   '예전에 쓴 고민 글을 지우고 싶은데, 글을 삭제하면 달린 댓글이랑 후기도 같이 사라지나요? 댓글 써주신 분들께 미안해서 여쭤봐요.',
   false, now() - interval '2 days'),
  ('버그 제보', 'night.owl@example.com',
   '저장 목록에서 장소 필터를 누르고 장소를 봤다가 뒤로 가기 하면 필터가 유지되는데, 새로고침하면 가끔 "불러오지 못했어요"가 떠요.',
   true, now() - interval '5 days'),
  ('일반 문의', 'cafe.visitor@example.com',
   '연애해방 cafe에서 쓰는 닉네임이랑 사이트 프로필 닉네임이 따로인가요? 바꾸는 방법이 궁금합니다.',
   true, now() - interval '9 days');

-- 예시 문의만 지우기:
-- delete from public.inquiries where reply_email like '%@example.com';
