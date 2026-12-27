#!/usr/bin/env node
// 번호가 없는 레퍼런스에 탭별 번호(no)를 붙인다. 이미 붙은 번호는 건드리지 않는다.
//   node scripts/number.mjs          번호를 붙이고 파일을 고친다
//   node scripts/number.mjs --check  고칠 것이 있으면 종료코드 1 (파일은 그대로)
// 같은 탭에서 번호가 겹치면(두 세션이 동시에 등록) 파일에서 뒤에 있는 항목에 새 번호를 준다.
// 지운 항목의 번호는 lastNo 가 기억하므로 다시 쓰이지 않는다.
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const check = process.argv.includes('--check');
const { tabs } = JSON.parse(readFileSync(new URL('data/tabs.json', root), 'utf8'));
const tabNo = Object.fromEntries(tabs.map((t) => [t.view, t.no]));
let changed = 0;

for (const file of [...new Set(tabs.map((t) => t.file))]) {
  const url = new URL(file, root);
  const data = JSON.parse(readFileSync(url, 'utf8'));
  const sectionOf = (it) => it.section || 'links';
  const last = { ...(data.lastNo || {}) };
  const seen = {};
  const todo = [];
  for (const it of data.items) {
    const s = sectionOf(it);
    seen[s] ??= new Set();
    const ok = Number.isInteger(it.no) && it.no >= 1 && !seen[s].has(it.no);
    if (ok) { seen[s].add(it.no); last[s] = Math.max(last[s] || 0, it.no); } else todo.push(it);
  }
  for (const it of todo) {
    const s = sectionOf(it);
    last[s] = (last[s] || 0) + 1;
    it.no = last[s];
    console.log(`${tabNo[s] ?? '?'}-${it.no}  ${it.id}  ${it.title}`);
  }
  const lastChanged = JSON.stringify(last) !== JSON.stringify(data.lastNo || {});
  if (!todo.length && !lastChanged) continue;
  changed += todo.length || 1;
  if (check) continue;
  // no 를 id 바로 뒤에, lastNo 를 items 앞에 둔다
  const items = data.items.map(({ id, no, ...rest }) => ({ id, no, ...rest }));
  const { items: _i, lastNo: _l, ...head } = data;
  writeFileSync(url, `${JSON.stringify({ ...head, lastNo: last, items }, null, 2)}\n`);
}

if (check && changed) { console.error('번호가 없거나 겹치는 항목이 있음. node scripts/number.mjs 를 실행한다'); process.exit(1); }
console.log(changed ? (check ? '' : '번호를 붙였다') : '붙일 번호 없음');
