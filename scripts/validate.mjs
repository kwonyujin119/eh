#!/usr/bin/env node
// data/references.json 검증. 의존성 없음. 실패 시 종료코드 1.
import { readFileSync } from 'node:fs';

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
});

if (errors.length) {
  console.error(errors.join('\n'));
  console.error(`\n실패: 오류 ${errors.length}건`);
  process.exit(1);
}
console.log(`통과: ${data.items.length}건`);
