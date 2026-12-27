#!/usr/bin/env node
// 번호로 레퍼런스를 찾는다.  node scripts/find.mjs 1-23 [5-4 ...]   /   탭 목록: node scripts/find.mjs
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (f) => JSON.parse(readFileSync(new URL(f, root), 'utf8'));
const { tabs } = read('data/tabs.json');
const codes = process.argv.slice(2);
if (!codes.length) {
  for (const t of tabs) {
    const n = read(t.file).items.filter((it) => (it.section || 'links') === t.view).length;
    console.log(`${t.no}  ${t.title}  (${t.view}, ${n}건, ${t.file})`);
  }
  process.exit(0);
}
let miss = 0;
for (const code of codes) {
  const m = /^(\d+)-(\d+)$/.exec(code);
  const tab = m && tabs.find((t) => t.no === Number(m[1]));
  if (!tab) { console.error(`${code}: 탭 번호를 알 수 없음 (형식: <탭>-<번호>, 예 1-23)`); miss += 1; continue; }
  const it = read(tab.file).items.find((x) => (x.section || 'links') === tab.view && x.no === Number(m[2]));
  if (!it) { console.error(`${code}: ${tab.title} 탭에 ${m[2]}번이 없음 (지워졌거나 아직 등록 전)`); miss += 1; continue; }
  console.log(`# ${code}  ${tab.title}  https://kwonyujin119.github.io/eh/#view=${tab.view}&q=${code}`);
  console.log(JSON.stringify(it, null, 2));
}
process.exit(miss ? 1 : 0);
