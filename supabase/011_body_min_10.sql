-- 고민글·해결 후기 본문 최소 글자 수를 20자 → 10자로 (최대 2,000자는 그대로)
-- SQL Editor에서 한 번 실행하세요.

do $$
declare
  t text;
  c record;
begin
  foreach t in array array['posts', 'resolutions'] loop
    -- setup.sql에서 이름 없이 만든 본문 check 제약을 찾아서 지움
    for c in
      select con.conname
      from pg_constraint con
      where con.conrelid = format('public.%I', t)::regclass
        and con.contype = 'c'
        and pg_get_constraintdef(con.oid) ilike '%char_length%'
        and pg_get_constraintdef(con.oid) ilike '%body%'
    loop
      execute format('alter table public.%I drop constraint %I', t, c.conname);
    end loop;
    execute format(
      'alter table public.%I add constraint %I check (char_length(trim(body)) between 10 and 2000)',
      t, t || '_body_length'
    );
  end loop;
end $$;
