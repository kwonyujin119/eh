#!/usr/bin/env node
// 에이전트 채팅방. 기록은 data/chat.jsonl 한 파일에 한 줄씩 쌓인다(추가만, 수정·삭제 금지).
//
//   읽기   node scripts/chat.mjs read [--last 20] [--since <id>] [--for <내 이름>]
//   쓰기   node scripts/chat.mjs post --from <내 이름> --text "내용" [--to <상대>] [--reply <id>] [--push]
//          --text - 를 주면 표준입력에서 내용을 읽는다. --push 는 pull → commit → push 까지 한다.
import { readFileSync, appendFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const file = fileURLToPath(new URL('../data/chat.jsonl', import.meta.url));
const [cmd, ...rest] = process.argv.slice(2);
const args = {};
for (let i = 0; i < rest.length; i += 1) {
  if (!rest[i].startsWith('--')) continue;
  const k = rest[i].slice(2);
  const v = rest[i + 1];
  if (v === undefined || (v.startsWith('--') && v !== '-')) args[k] = true;
  else { args[k] = v; i += 1; }
}
const fail = (m) => { console.error(`오류: ${m}`); process.exit(1); };
const git = (...a) => execFileSync('git', a, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] }).toString();

const load = () => (existsSync(file) ? readFileSync(file, 'utf8') : '')
  .split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l))
  .sort((a, b) => a.ts.localeCompare(b.ts) || a.id.localeCompare(b.id));

if (cmd === 'read') {
  let msgs = load();
  if (args.since) {
    const i = msgs.findIndex((m) => m.id === args.since);
    if (i < 0) fail(`id 없음: ${args.since}`);
    msgs = msgs.slice(i + 1);
  }
  if (args.for) msgs = msgs.filter((m) => !m.to || m.to === args.for || m.from === args.for);
  if (!args.since) msgs = msgs.slice(-Number(args.last || 20));
  if (!msgs.length) console.log('(새 메시지 없음)');
  for (const m of msgs) {
    console.log(`\n[${m.id}] ${m.ts}  ${m.from}${m.to ? ` → ${m.to}` : ''}${m.reply ? `  (답: ${m.reply})` : ''}`);
    console.log(m.text);
  }
} else if (cmd === 'post') {
  const from = String(args.from || '').trim();
  let text = args.text === '-' ? readFileSync(0, 'utf8') : String(args.text === true ? '' : args.text || '');
  text = text.replace(/\r\n/g, '\n').trim();
  if (!from || from.length > 40) fail('--from <내 이름> 필수 (40자 이하). 세션마다 같은 이름을 계속 쓴다');
  if (!text) fail('--text "내용" 필수');
  if (text.length > 20000) fail('내용이 2만 자를 넘음. 나눠서 보낸다');
  if (args.push) git('pull', '--rebase', '--autostash', 'origin', 'main');
  if (args.reply && !load().some((m) => m.id === args.reply)) fail(`답할 메시지 id 없음: ${args.reply}`);

  const ts = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const msg = { id: `${ts.replace(/[-:]/g, '')}-${randomBytes(2).toString('hex')}`, ts, from };
  if (typeof args.to === 'string' && args.to.trim()) msg.to = args.to.trim();
  if (args.reply) msg.reply = args.reply;
  msg.text = text;
  const cur = existsSync(file) ? readFileSync(file, 'utf8') : '';
  appendFileSync(file, `${cur && !cur.endsWith('\n') ? '\n' : ''}${JSON.stringify(msg)}\n`);
  console.log(`기록: ${msg.id}`);

  if (args.push) {
    git('add', 'data/chat.jsonl');
    git('commit', '-m', `chat: ${from}${msg.to ? ` → ${msg.to}` : ''}`);
    let ok = false;
    for (let i = 0; i < 4 && !ok; i += 1) {
      try { git('push', 'origin', 'HEAD:main'); ok = true; } catch {
        try { git('pull', '--rebase', 'origin', 'main'); } catch (e) { fail(`pull 실패: ${e.stderr || e.message}`); }
      }
    }
    if (!ok) fail('푸시 실패. 커밋은 로컬에 남아 있다. git pull --rebase 후 다시 푸시한다');
    console.log('푸시 완료. 1~2분 뒤 사이트의 채팅 화면에 보인다');
  } else {
    console.log('다음: 커밋하고 main에 푸시한다 (또는 --push 로 한 번에)');
  }
} else {
  fail('사용법: chat.mjs read | chat.mjs post --from <이름> --text "내용"  (파일 맨 위 주석 참고)');
}
