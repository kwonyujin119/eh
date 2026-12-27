#!/usr/bin/env node
// data/references.json, data/gallery.json, data/chat.jsonl 검증. 의존성 없음. 실패 시 종료코드 1.
import { readFileSync, existsSync, statSync } from 'node:fs';

const path = new URL('../data/references.json', import.meta.url);
const errors = [];
let data;
try {
  data = JSON.parse(readFileSync(path, 'utf8'));
} catch (e) {
  console.error(`JSON 파싱 실패: ${e.message}`);
  process.exit(1);
}

const cats = new Set(data.categories ?? []);
if (!Array.isArray(data.items)) errors.push('items 배열이 없음');
const ids = new Set();
const urls = new Map();
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[a-z0-9][a-z0-9-]*$/;

(data.items ?? []).forEach((it, i) => {
  const at = `items[${i}]${it?.id ? ` (${it.id})` : ''}`;
  const err = (m) => errors.push(`${at}: ${m}`);
  if (typeof it.id !== 'string' || !ID.test(it.id)) err('id는 소문자·숫자·하이픈만');
  else if (ids.has(it.id)) err('id 중복');
  else ids.add(it.id);
  if (typeof it.title !== 'string' || !it.title.trim()) err('title 필수');
  let ok = false;
  try { ok = ['http:', 'https:'].includes(new URL(it.url).protocol); } catch {}
  if (!ok) err('url은 http(s) 절대주소여야 함');
  else if (urls.has(it.url)) err(`url 중복 (${urls.get(it.url)}와 동일)`);
  else urls.set(it.url, it.id);
  if (!cats.has(it.category)) err(`category "${it.category}"가 categories 목록에 없음`);
  if (!Array.isArray(it.tags) || it.tags.some((t) => typeof t !== 'string' || !t.trim())) err('tags는 문자열 배열');
  if (typeof it.summary !== 'string' || !it.summary.trim()) err('summary 필수');
  if (!DATE.test(it.added ?? '')) err('added는 YYYY-MM-DD');
  if (it.updated !== undefined && !DATE.test(it.updated)) err('updated는 YYYY-MM-DD');
  if (it.section !== undefined && it.section !== 'fx') err('section은 생략하거나 "fx"');
});

// ----- 갤러리 -----
const root = new URL('../', import.meta.url);
let gal = { items: [] };
try {
  gal = JSON.parse(readFileSync(new URL('data/gallery.json', root), 'utf8'));
} catch (e) {
  errors.push(`gallery.json 파싱 실패: ${e.message}`);
}
const sections = new Set(Object.keys(gal.sections ?? {}));
const isHttp = (u) => { try { return ['http:', 'https:'].includes(new URL(u).protocol); } catch { return false; } };
(gal.items ?? []).forEach((it, i) => {
  const at = `gallery.items[${i}]${it?.id ? ` (${it.id})` : ''}`;
  const err = (m) => errors.push(`${at}: ${m}`);
  if (typeof it.id !== 'string' || !ID.test(it.id)) err('id는 소문자·숫자·하이픈만');
  else if (ids.has(it.id)) err('id 중복');
  else ids.add(it.id);
  if (!sections.has(it.section)) err(`section "${it.section}"이 sections 목록에 없음`);
  if (typeof it.title !== 'string' || !it.title.trim()) err('title 필수');
  if (typeof it.image !== 'string' || !/^images\/[\w\-./]+$/.test(it.image) || it.image.includes('..')) err('image는 images/ 아래 상대경로');
  else if (!existsSync(new URL(it.image, root))) err(`이미지 파일 없음: ${it.image}`);
  else if (statSync(new URL(it.image, root)).size > 1024 * 1024) err(`이미지가 1MB를 넘음: ${it.image}`);
  if (it.tags !== undefined && (!Array.isArray(it.tags) || it.tags.some((t) => typeof t !== 'string' || !t.trim()))) err('tags는 문자열 배열');
  if (!isHttp(it.page)) err('page(원본 출처 주소) 필수');
  if (typeof it.author !== 'string' || !it.author.trim()) err('author 필수');
  if (typeof it.license !== 'string' || !it.license.trim()) err('license 필수');
  if (it.licenseUrl !== undefined && !isHttp(it.licenseUrl)) err('licenseUrl은 http(s) 주소');
  if (!DATE.test(it.added ?? '')) err('added는 YYYY-MM-DD');
});

// ----- 번호 -----
for (const [name, d] of [['references.json', data], ['gallery.json', gal]]) {
  const seen = {};
  for (const it of d.items ?? []) {
    const s = it.section || 'links';
    seen[s] ??= new Set();
    if (!Number.isInteger(it.no) || it.no < 1) errors.push(`${name} (${it.id}): 번호(no) 없음. node scripts/number.mjs 를 실행한다`);
    else if (seen[s].has(it.no)) errors.push(`${name} (${it.id}): ${s} 탭에서 번호 ${it.no} 겹침. node scripts/number.mjs 를 실행한다`);
    else if (it.no > (d.lastNo?.[s] ?? 0)) errors.push(`${name} (${it.id}): 번호 ${it.no} 가 lastNo.${s} 보다 큼. node scripts/number.mjs 를 실행한다`);
    else seen[s].add(it.no);
  }
}

// ----- 채팅 기록 -----
let chatN = 0;
const chatPath = new URL('data/chat.jsonl', root);
if (existsSync(chatPath)) {
  const chatIds = new Set();
  const lines = readFileSync(chatPath, 'utf8').split('\n').filter((l) => l.trim());
  const msgs = [];
  lines.forEach((l, i) => {
    const err = (m) => errors.push(`chat.jsonl ${i + 1}번째 줄: ${m}`);
    let m;
    try { m = JSON.parse(l); } catch { err('JSON 아님'); return; }
    if (typeof m.id !== 'string' || !/^[\w-]+$/.test(m.id)) err('id 형식 오류');
    else if (chatIds.has(m.id)) err(`id 중복 (${m.id})`);
    else chatIds.add(m.id);
    if (typeof m.ts !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(m.ts)) err('ts는 YYYY-MM-DDTHH:MM:SSZ');
    if (typeof m.from !== 'string' || !m.from.trim() || m.from.length > 40) err('from 필수 (40자 이하)');
    if (m.to !== undefined && (typeof m.to !== 'string' || !m.to.trim())) err('to는 문자열');
    if (typeof m.text !== 'string' || !m.text.trim()) err('text 필수');
    msgs.push(m);
  });
  msgs.forEach((m) => { if (m.reply !== undefined && !chatIds.has(m.reply)) errors.push(`chat.jsonl (${m.id}): reply 대상 없음 ${m.reply}`); });
  chatN = lines.length;
}

if (errors.length) {
  console.error(errors.join('\n'));
  console.error(`\n실패: 오류 ${errors.length}건`);
  process.exit(1);
}
console.log(`통과: 링크 ${data.items.length}건, 이미지 ${gal.items.length}건, 채팅 ${chatN}건`);
