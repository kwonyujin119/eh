#!/usr/bin/env node
// 이미지 1장을 갤러리에 등록한다. 파일을 images/<section>/ 로 복사하고 data/gallery.json 에 항목을 추가한다.
// 사용법:
//   node scripts/add-image.mjs --section trucks --file /경로/사진.jpg --title "제목" \
//     --page https://출처페이지 --author "저작자" --license "공공누리 제1유형" \
//     [--license-url https://...] [--source "출처 기관"] [--tags "펌프차,2026"]
import { readFileSync, writeFileSync, copyFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { extname } from 'node:path';

const root = new URL('../', import.meta.url);
const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const fail = (m) => { console.error(`오류: ${m}`); process.exit(1); };

const galleryPath = new URL('data/gallery.json', root);
const gallery = JSON.parse(readFileSync(galleryPath, 'utf8'));
const sections = Object.keys(gallery.sections);

for (const k of ['section', 'file', 'title', 'page', 'author', 'license']) if (!args[k]) fail(`--${k} 필수`);
if (!sections.includes(args.section)) fail(`section은 ${sections.join(', ')} 중 하나`);
if (!existsSync(args.file)) fail(`파일 없음: ${args.file}`);
const ext = extname(args.file).toLowerCase().replace('.jpeg', '.jpg');
if (!['.jpg', '.png', '.webp', '.svg'].includes(ext)) fail('확장자는 jpg, png, webp, svg만');
if (statSync(args.file).size > 1024 * 1024) fail('파일이 1MB를 넘음. 긴 변 1200px 이하로 줄여서 다시 시도');
if (gallery.items.some((it) => it.page === args.page && it.title === args.title)) fail('같은 출처·제목의 항목이 이미 있음');

let n = 1;
const taken = new Set(gallery.items.map((it) => it.id));
while (taken.has(`${args.section}-${String(n).padStart(3, '0')}`)) n += 1;
const id = `${args.section}-${String(n).padStart(3, '0')}`;
const rel = `images/${args.section}/${id}${ext}`;
mkdirSync(new URL(`images/${args.section}/`, root), { recursive: true });
copyFileSync(args.file, new URL(rel, root));

gallery.lastNo ??= {};
const no = Math.max(gallery.lastNo[args.section] || 0, ...gallery.items.filter((it) => it.section === args.section).map((it) => it.no || 0)) + 1;
gallery.lastNo[args.section] = no;
const tabs = JSON.parse(readFileSync(new URL('data/tabs.json', root), 'utf8')).tabs;
const code = `${tabs.find((t) => t.view === args.section)?.no ?? '?'}-${no}`;

const item = {
  id, no, section: args.section, title: args.title, image: rel,
  page: args.page, author: args.author, license: args.license,
};
if (args['license-url']) item.licenseUrl = args['license-url'];
if (args.source) item.source = args.source;
if (args.tags) item.tags = args.tags.split(',').map((t) => t.trim()).filter(Boolean);
item.added = new Date().toISOString().slice(0, 10);
gallery.items.push(item);
const { items, ...head } = gallery;
writeFileSync(galleryPath, `${JSON.stringify({ ...head, items }, null, 2)}\n`);
console.log(`등록: ${code}번  ${id} → ${rel}`);
console.log('다음: node scripts/validate.mjs 실행 후 커밋');
