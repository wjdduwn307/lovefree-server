#!/usr/bin/env node
// 마이그레이션 SQL 정적 검사 (DB에 연결하지 않음)
// 사용법: node .claude/skills/migration-sql/scripts/check-sql.mjs [supabase/NNN_이름.sql ...]
// 인자가 없으면 supabase/에서 번호가 가장 큰 파일을 검사한다.
// 오류가 하나라도 있으면 종료 코드 1.

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

const NUMBERED = /^(\d{3})_[a-z0-9_]+\.sql$/;

function numberedFiles(dir) {
  return readdirSync(dir).filter((f) => NUMBERED.test(f)).sort();
}

function targets() {
  const args = process.argv.slice(2);
  if (args.length) return args;
  const dir = "supabase";
  if (!existsSync(dir)) {
    console.error("supabase/ 폴더가 없습니다. 저장소 루트에서 실행하거나 파일 경로를 넘기세요.");
    process.exit(2);
  }
  const files = numberedFiles(dir);
  if (!files.length) {
    console.error("supabase/에 번호 붙은 SQL 파일이 없습니다.");
    process.exit(2);
  }
  return [join(dir, files.at(-1))];
}

// 주석과 작은따옴표 문자열을 지워서 검사가 주석 속 단어에 속지 않게 함 (줄 수는 유지)
function stripComments(sql) {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/--[^\n]*/g, "");
}

function lineOf(text, index) {
  return text.slice(0, index).split("\n").length;
}

function norm(name) {
  return name.replace(/"/g, "").toLowerCase();
}

function check(file) {
  const errors = [];
  const warnings = [];
  const err = (line, msg) => errors.push(`  오류 ${line ? `(${line}줄) ` : ""}${msg}`);
  const warn = (line, msg) => warnings.push(`  확인 ${line ? `(${line}줄) ` : ""}${msg}`);

  const raw = readFileSync(file, "utf8");
  const sql = stripComments(raw);
  const lower = sql.toLowerCase();
  const name = basename(file);

  // 1. 파일 이름과 번호
  const m = name.match(NUMBERED);
  if (!m) {
    if (!/^(seed_|setup)/.test(name)) err(0, `파일 이름이 'NNN_영어_소문자.sql' 형식이 아닙니다: ${name}`);
  } else {
    const same = numberedFiles(dirname(file)).filter((f) => f.startsWith(m[1] + "_"));
    if (same.length > 1) err(0, `같은 번호(${m[1]})의 파일이 여러 개입니다: ${same.join(", ")}`);
  }

  // 이미 커밋된 파일을 고쳤는지 (운영에 실행됐을 수 있음)
  try {
    const tracked = execFileSync("git", ["ls-files", "--error-unmatch", file], { stdio: "pipe" }).toString().trim();
    const diff = execFileSync("git", ["diff", "--name-only", "HEAD", "--", file], { stdio: "pipe" }).toString().trim();
    if (tracked && diff)
      warn(0, "이미 커밋된 마이그레이션을 수정했습니다. 운영에 실행된 파일이면 다음 번호 파일로 옮기세요.");
  } catch {
    // git이 없거나 아직 커밋 안 한 새 파일
  }

  // 2. 새 테이블은 RLS + 권한 정리
  for (const t of sql.matchAll(/create\s+table\s+(if\s+not\s+exists\s+)?([\w."]+)/gi)) {
    const table = norm(t[2]);
    const line = lineOf(sql, t.index);
    const short = table.replace(/^public\./, "");
    const rls = new RegExp(`alter\\s+table\\s+(public\\.)?"?${short}"?\\s+enable\\s+row\\s+level\\s+security`, "i");
    if (!rls.test(sql)) err(line, `테이블 ${table}에 RLS를 켜지 않았습니다 (alter table ... enable row level security).`);
    const revoke = new RegExp(`revoke\\s+all\\s+on\\s+[^;]*\\b${short}\\b[^;]*from[^;]*\\banon\\b`, "i");
    if (!revoke.test(sql)) warn(line, `테이블 ${table}: anon·authenticated의 기본 권한을 revoke 하지 않았습니다.`);
    const policy = new RegExp(`create\\s+policy\\s+[^;]*\\son\\s+(public\\.)?"?${short}"?\\b`, "i");
    if (!policy.test(sql)) warn(line, `테이블 ${table}에 정책(create policy)이 없습니다. 서버 외에는 아무도 못 쓰는 의도인지 확인하세요.`);
    if (!t[1]) warn(line, `create table ${table}: 다시 실행하면 에러가 납니다 (if not exists).`);
  }

  // 3. 함수: security definer면 search_path 고정, anon 공개 여부
  for (const f of sql.matchAll(/create\s+(or\s+replace\s+)?function\s+([\w."]+)\s*\(/gi)) {
    const fn = norm(f[2]);
    const line = lineOf(sql, f.index);
    const bodyStart = sql.indexOf("$$", f.index);
    const bodyEnd = bodyStart >= 0 ? sql.indexOf("$$", bodyStart + 2) : -1;
    const header = sql.slice(f.index, bodyStart >= 0 ? bodyStart : undefined).toLowerCase();
    const trailerEnd = bodyEnd >= 0 ? sql.indexOf(";", bodyEnd) : -1;
    const trailer = bodyEnd >= 0 ? sql.slice(bodyEnd, trailerEnd >= 0 ? trailerEnd : undefined).toLowerCase() : "";
    const attrs = header + trailer;
    if (attrs.includes("security definer") && !attrs.includes("search_path"))
      err(line, `${fn}: security definer 함수에 set search_path = '' 가 없습니다.`);
    if (!f[1]) warn(line, `create function ${fn}: 다시 실행하면 에러가 납니다 (create or replace).`);
  }
  for (const g of sql.matchAll(/grant\s+execute\s+on\s+function\s+([^;]*?)\s+to\s+([^;]*);/gi)) {
    if (/\banon\b/i.test(g[2]))
      warn(lineOf(sql, g.index), `비로그인(anon)에게 함수 실행을 허용합니다: ${g[1].replace(/\s+/g, " ").trim()} — 공개 키로 서버를 거치지 않고 직접 호출할 수 있습니다.`);
  }
  for (const g of sql.matchAll(/grant\s+(?!execute)([^;]*?)\s+on\s+(table\s+)?([^;]*?)\s+to\s+([^;]*);/gi)) {
    if (/\banon\b/i.test(g[4]) && /\b(insert|update|delete|all)\b/i.test(g[1]))
      warn(lineOf(sql, g.index), `비로그인(anon)에게 쓰기 권한을 줍니다: ${g[3].trim()} — 정책이 충분히 좁은지 확인하세요.`);
  }

  // 4. 다시 실행해도 안전한지
  for (const p of sql.matchAll(/create\s+policy\s+("[^"]+"|\w+)\s+on\s+([\w."]+)/gi)) {
    const drop = new RegExp(`drop\\s+policy\\s+if\\s+exists\\s+${p[1].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i");
    if (!drop.test(sql)) warn(lineOf(sql, p.index), `정책 ${p[1]}: 다시 실행하면 에러가 납니다 (앞에 drop policy if exists).`);
  }
  for (const c of sql.matchAll(/add\s+column\s+(?!if\s+not\s+exists)(\w+)/gi)) {
    warn(lineOf(sql, c.index), `add column ${c[1]}: 다시 실행하면 에러가 납니다 (add column if not exists).`);
  }

  // 5. 트랜잭션, 스키마 새로고침
  const changesApi = /create\s+(or\s+replace\s+)?(function|view)|drop\s+(function|view)|alter\s+table/i.test(sql);
  if (changesApi && !lower.includes("notify pgrst")) warn(0, "함수·뷰·테이블을 바꿨는데 notify pgrst, 'reload schema'; 가 없습니다.");
  if (!/^\s*begin\s*;/im.test(sql) || !/^\s*commit\s*;/im.test(sql))
    warn(0, "begin; … commit; 으로 묶지 않았습니다. 중간에 실패하면 일부만 반영될 수 있습니다.");

  // 6. 비밀값
  if (/sb_secret_|service_role_key|eyJhbGciOi/i.test(raw)) err(0, "비밀 키나 토큰으로 보이는 값이 들어 있습니다.");

  return { errors, warnings };
}

let failed = false;
for (const file of targets()) {
  if (!existsSync(file)) {
    console.error(`파일이 없습니다: ${file}`);
    failed = true;
    continue;
  }
  const { errors, warnings } = check(file);
  console.log(`\n${file}`);
  if (!errors.length && !warnings.length) console.log("  통과");
  for (const e of errors) console.log(e);
  for (const w of warnings) console.log(w);
  if (errors.length) failed = true;
}
process.exit(failed ? 1 : 0);
