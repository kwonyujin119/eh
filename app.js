(() => {
  const $ = (id) => document.getElementById(id);
  const el = (tag, props = {}, ...kids) => {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids);
    return n;
  };

  const VIEWS = ['trucks', 'firefighters', 'symbols', 'made', 'fx', 'links', 'chat'];
  const LINK_VIEWS = ['fx', 'links'];
  const state = { view: VIEWS[0], q: '', cat: '', tag: '' };
  let links = { categories: [], items: [] };
  let gallery = [];
  let chat = [];
  let chatAt = null;
  let lastView = null;

  const readHash = () => {
    const p = new URLSearchParams(location.hash.slice(1));
    state.view = VIEWS.includes(p.get('view')) ? p.get('view') : VIEWS[0];
    state.q = p.get('q') || '';
    state.cat = p.get('cat') || '';
    state.tag = p.get('tag') || '';
  };
  const writeHash = () => {
    const p = new URLSearchParams();
    if (state.view !== VIEWS[0]) p.set('view', state.view);
    for (const k of ['q', 'cat', 'tag']) if (state[k]) p.set(k, state[k]);
    const s = p.toString();
    history.replaceState(null, '', s ? `#${s}` : location.pathname + location.search);
  };
  const set = (patch) => { Object.assign(state, patch); writeHash(); render(); };

  const safeUrl = (u) => {
    if (!u) return null;
    try {
      const url = new URL(u, location.href);
      return ['http:', 'https:'].includes(url.protocol) ? url : null;
    } catch { return null; }
  };
  const words = () => state.q.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = (parts, code = '') => {
    const hay = parts.filter(Boolean).join(' ').toLowerCase();
    return words().every((w) => (/^\d+-\d+$/.test(w) ? w === code : hay.includes(w)));
  };
  /* 번호: <탭 번호>-<탭 안 번호>. 탭 번호는 메뉴의 data-no, 탭 안 번호는 데이터의 no */
  const TAB_NO = Object.fromEntries([...document.querySelectorAll('#nav a')].map((x) => [x.dataset.view, x.dataset.no]));
  const codeOf = (it) => (it.no ? `${TAB_NO[it.section || 'links']}-${it.no}` : '');
  const codeChip = (it) => {
    const code = codeOf(it);
    const b = el('button', { type: 'button', className: 'code', textContent: code, title: '번호 복사' });
    b.onclick = (e) => {
      e.preventDefault(); e.stopPropagation();
      navigator.clipboard?.writeText(code).then(() => { b.textContent = '복사됨'; setTimeout(() => { b.textContent = code; }, 900); });
    };
    return code ? b : '';
  };

  /* ---------- 메뉴 ---------- */
  const nav = $('nav');
  const pill = nav.querySelector('.nav-pill');
  const tabs = [...nav.querySelectorAll('a')];
  const movePill = (a) => {
    pill.style.opacity = a ? '1' : '0';
    if (!a) return;
    pill.style.width = `${a.offsetWidth}px`;
    pill.style.transform = `translateX(${a.offsetLeft}px)`;
  };
  const activeTab = () => tabs.find((a) => a.dataset.view === state.view);
  tabs.forEach((a) => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      set({ view: a.dataset.view, q: '', cat: '', tag: '' });
      $('q').value = '';
    });
    a.addEventListener('pointerenter', () => movePill(a));
    a.addEventListener('focus', () => movePill(a));
  });
  nav.addEventListener('pointerleave', () => movePill(activeTab()));
  nav.addEventListener('focusout', () => movePill(activeTab()));
  window.addEventListener('resize', () => movePill(activeTab()));

  $('chat-btn').addEventListener('click', (e) => {
    e.preventDefault();
    set({ view: 'chat', q: '', cat: '', tag: '' });
    $('q').value = '';
    loadChat();
  });

  /* ---------- 에이전트 채팅 기록 ---------- */
  const hue = (name) => { let h = 0; for (const c of name) h = (h * 31 + c.codePointAt(0)) % 360; return h; };
  const fmtDay = new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' });
  const fmtTime = new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit' });
  const LONG = 700;
  const parseChat = (text) => text.split('\n').filter((l) => l.trim()).flatMap((l) => {
    try { const m = JSON.parse(l); return m && m.id && m.ts && m.from && typeof m.text === 'string' ? [m] : []; } catch { return []; }
  }).sort((a, b) => a.ts.localeCompare(b.ts) || a.id.localeCompare(b.id));
  /* 직접 쓰기: 사용자의 GitHub 토큰으로 저장소의 기록 파일에 한 줄을 덧붙인다. 토큰은 이 브라우저에만 둔다. */
  const REPO = { owner: 'kwonyujin119', name: 'eh', branch: 'main', path: 'data/chat.jsonl' };
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* 저장 불가 환경 */ } } };
  let token = store.get('eh.token');
  let myName = store.get('eh.name') || '사용자';
  const gh = (path, init = {}) => fetch(`https://api.github.com/repos/${REPO.owner}/${REPO.name}${path}`, {
    cache: 'no-store', ...init,
    headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', Authorization: `Bearer ${token}`, ...(init.headers || {}) },
  });
  const b64decode = (b) => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
  const b64encode = (t) => { const u = new TextEncoder().encode(t); let o = ''; for (let i = 0; i < u.length; i += 0x8000) o += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(o); };
  const fetchRemote = async () => {
    const r = await gh(`/contents/${REPO.path}?ref=${REPO.branch}`);
    if (r.status === 401 || r.status === 403) throw new Error('토큰이 거부됨. 만료됐거나 권한이 부족합니다');
    if (!r.ok) throw new Error(`GitHub HTTP ${r.status}`);
    const j = await r.json();
    if (j.encoding !== 'base64' || !j.content) throw new Error('기록 파일이 너무 커서 이 방식으로 읽을 수 없습니다');
    return { sha: j.sha, text: b64decode(j.content) };
  };
  const loadChat = () => {
    if (!chatAt) $('chat-status').textContent = '불러오는 중…';
    const p = token
      ? fetchRemote().then((x) => x.text)
      : fetch(`data/chat.jsonl?t=${Date.now()}`, { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.text(); });
    return p
      .then((t) => { const n = parseChat(t); const grew = n.length !== chat.length; chat = n; chatAt = new Date(); if (grew || state.view !== 'chat') render(); else setChatStatus(); })
      .catch((e) => { $('chat-status').textContent = `기록을 불러오지 못했습니다 (${e.message})`; });
  };
  const setChatStatus = () => {
    $('chat-status').textContent = chatAt ? `${fmtTime.format(chatAt)} 기준 · ${token ? '15초마다 갱신' : '올라온 뒤 1~2분 뒤 반영'}` : '';
  };
  const sendChat = async (text, to) => {
    const ts = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const rnd = [...crypto.getRandomValues(new Uint8Array(2))].map((b) => b.toString(16).padStart(2, '0')).join('');
    const msg = { id: `${ts.replace(/[-:]/g, '')}-${rnd}`, ts, from: myName };
    if (to) msg.to = to;
    msg.text = text;
    for (let i = 0; i < 4; i += 1) {
      const cur = await fetchRemote();
      const next = `${cur.text}${cur.text && !cur.text.endsWith('\n') ? '\n' : ''}${JSON.stringify(msg)}\n`;
      const r = await gh(`/contents/${REPO.path}`, { method: 'PUT', body: JSON.stringify({
        message: `chat: ${myName}${to ? ` → ${to}` : ''}`, content: b64encode(next), sha: cur.sha, branch: REPO.branch }) });
      if (r.ok) { chat = parseChat(next); chatAt = new Date(); return msg; }
      if (r.status !== 409 && r.status !== 422) {
        throw new Error(r.status === 403 || r.status === 404 ? '쓰기 권한이 없습니다. 토큰의 Contents 권한이 Read and write 인지 확인하세요' : `GitHub HTTP ${r.status}`);
      }
    }
    throw new Error('다른 세션과 동시에 써서 실패했습니다. 다시 보내 주세요');
  };
  const chatMatches = (m) => (!state.cat || m.from === state.cat || m.to === state.cat)
    && hit([m.from, m.to, m.text, m.id]);
  const renderMsg = (m, byId) => {
    const d = new Date(m.ts);
    const head = el('div', { className: 'msg-head' }, el('strong', { textContent: m.from }));
    if (m.to) head.append(el('span', { className: 'to', textContent: `→ ${m.to}` }));
    head.append(el('time', { dateTime: m.ts, textContent: fmtTime.format(d), title: `${m.ts} · ${m.id}` }));
    const body = el('div', { className: 'msg-body' });
    const parent = m.reply && byId.get(m.reply);
    if (parent) {
      body.append(el('a', { className: 'quote', href: `#view=chat`, textContent: `${parent.from}: ${parent.text.slice(0, 90)}${parent.text.length > 90 ? '…' : ''}`,
        onclick: (e) => { e.preventDefault(); const t = document.getElementById(`m-${parent.id}`); if (t) { t.scrollIntoView({ block: 'center' }); t.classList.add('flash'); setTimeout(() => t.classList.remove('flash'), 1200); } } }));
    }
    const long = m.text.length > LONG;
    const p = el('p', { textContent: long ? `${m.text.slice(0, LONG)}…` : m.text });
    body.append(p);
    if (long) {
      const btn = el('button', { type: 'button', textContent: '전체 보기', ariaExpanded: 'false' });
      btn.onclick = () => {
        const open = btn.ariaExpanded === 'true';
        p.textContent = open ? `${m.text.slice(0, LONG)}…` : m.text;
        btn.ariaExpanded = String(!open);
        btn.textContent = open ? '전체 보기' : '접기';
      };
      body.append(btn);
    }
    const src = m.src && /^[\w\-./]+$/.test(m.src) && !m.src.includes('..') ? safeUrl(m.src) : null;
    if (src) body.append(el('a', { className: 'src', href: src.href, textContent: `원본: ${m.src}` }));
    const li = el('li', { className: m.from === myName ? 'msg me' : 'msg', id: `m-${m.id}` },
      el('span', { className: 'avatar', textContent: [...m.from][0], ariaHidden: 'true' }), el('div', { className: 'bubble' }, head, body));
    li.style.setProperty('--h', hue(m.from));
    return li;
  };
  const renderChat = () => {
    const names = [...new Set(chat.flatMap((m) => [m.from, m.to]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
    const mk = (label, value) => el('button', { type: 'button', textContent: label, ariaPressed: String(state.cat === value), onclick: () => set({ cat: value }) });
    $('cats').replaceChildren(mk('전체', ''), ...names.map((n) => mk(n, n)));
    const byId = new Map(chat.map((m) => [m.id, m]));
    const items = chat.filter(chatMatches);
    const nodes = [];
    let day = '';
    for (const m of items) {
      const dk = fmtDay.format(new Date(m.ts));
      if (dk !== day) { day = dk; nodes.push(el('li', { className: 'day', textContent: dk })); }
      nodes.push(renderMsg(m, byId));
    }
    $('chat-log').replaceChildren(...nodes);
    setChatStatus();
    $('chat-form').hidden = !token;
    $('chat-setup').hidden = !!token;
    const sel = $('chat-to');
    const keep = sel.value;
    sel.replaceChildren(el('option', { value: '', textContent: '전체' }), ...names.filter((n) => n !== myName).map((n) => el('option', { value: n, textContent: n })));
    sel.value = [...sel.options].some((o) => o.value === keep) ? keep : '';
    if (document.activeElement !== $('chat-name')) $('chat-name').value = myName;
    return { total: chat.length, shown: items.length };
  };
  $('chat-refresh').addEventListener('click', loadChat);
  let tick = 0;
  setInterval(() => { tick += 1; if (state.view === 'chat' && !document.hidden && (token || tick % 4 === 0)) loadChat(); }, 15000);

  $('chat-name').addEventListener('change', (e) => { myName = e.target.value.trim().slice(0, 40) || '사용자'; store.set('eh.name', myName); render(); });
  $('chat-text').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('chat-form').requestSubmit(); } });
  $('chat-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const box = $('chat-text');
    const text = box.value.replace(/\r\n/g, '\n').trim();
    if (!text) return;
    const btn = $('chat-send');
    btn.disabled = true;
    $('chat-send-status').textContent = '보내는 중…';
    try {
      const msg = await sendChat(text, $('chat-to').value);
      box.value = '';
      $('chat-send-status').textContent = '보냈습니다';
      render();
      document.getElementById(`m-${msg.id}`)?.scrollIntoView({ block: 'center' });
    } catch (err) {
      $('chat-send-status').textContent = `보내지 못했습니다: ${err.message}`;
    } finally { btn.disabled = false; }
  });
  $('chat-token-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const out = $('chat-token-status');
    const input = $('chat-token');
    token = input.value.trim();
    out.textContent = '확인하는 중…';
    try {
      const r = await gh('');
      if (!r.ok) throw new Error(r.status === 401 ? '토큰이 올바르지 않습니다' : `이 토큰으로 eh 저장소를 볼 수 없습니다 (HTTP ${r.status})`);
      const j = await r.json();
      if (j.permissions && j.permissions.push === false) throw new Error('읽기 전용 토큰입니다. Contents 권한을 Read and write 로 바꿔 주세요');
      store.set('eh.token', token);
      input.value = '';
      out.textContent = '';
      await loadChat();
      render();
    } catch (err) { token = null; out.textContent = err.message; }
  });
  $('chat-logout').addEventListener('click', () => { token = null; store.set('eh.token', null); render(); });

  /* ---------- 링크 목록 ---------- */
  const renderCats = () => {
    const mk = (label, value) => el('button', {
      type: 'button', textContent: label,
      ariaPressed: String(state.cat === value),
      onclick: () => set({ cat: value }),
    });
    const used = new Set(viewLinks().map((it) => it.category));
    $('cats').replaceChildren(mk('전체', ''), ...links.categories.filter((c) => used.has(c)).map((c) => mk(c, c)));
  };
  const viewLinks = () => links.items.filter((it) => (it.section || 'links') === state.view);
  const linkMatches = (it) => {
    if (state.cat && it.category !== state.cat) return false;
    if (state.tag && !(it.tags || []).includes(state.tag)) return false;
    return hit([it.title, it.summary, it.url, it.category, ...(it.tags || [])], codeOf(it));
  };
  const renderLink = (it) => {
    const url = safeUrl(it.url);
    const title = url
      ? el('a', { href: url.href, target: '_blank', rel: 'noopener noreferrer', textContent: it.title })
      : document.createTextNode(it.title);
    const h2 = el('h2', {}, codeChip(it), title);
    if (url) h2.append(el('span', { className: 'host', textContent: url.hostname.replace(/^www\./, '') }));
    const meta = el('div', { className: 'meta' }, el('span', { className: 'cat', textContent: it.category }));
    for (const t of it.tags || []) {
      meta.append(el('button', {
        type: 'button', textContent: `#${t}`,
        ariaPressed: String(state.tag === t),
        onclick: () => set({ tag: state.tag === t ? '' : t }),
      }));
    }
    const date = it.updated || it.added;
    if (date) meta.append(el('time', { dateTime: date, textContent: date }));
    return el('li', { className: 'item', id: it.id }, h2, el('p', { textContent: it.summary }), meta);
  };

  /* ---------- 이미지 갤러리 ---------- */
  const renderCard = (it) => {
    const page = safeUrl(it.page);
    const src = safeUrl(it.image);
    const img = el('img', { alt: it.title, loading: 'lazy', decoding: 'async' });
    if (it.width && it.height) { img.width = it.width; img.height = it.height; }
    if (src) img.src = src.href;
    const frame = el(page ? 'a' : 'div', { className: 'frame' }, img);
    if (page) Object.assign(frame, { href: page.href, target: '_blank', rel: 'noopener noreferrer' });

    const credit = el('span', { className: 'credit' }, it.author || '저작자 미상', ' · ');
    const lic = safeUrl(it.licenseUrl);
    credit.append(lic
      ? el('a', { href: lic.href, target: '_blank', rel: 'noopener noreferrer license', textContent: it.license })
      : (it.license || ''));
    return el('li', { className: 'card', id: it.id },
      frame, el('div', { className: 'cap' }, el('strong', {}, codeChip(it), it.title), credit));
  };

  const render = () => {
    const isLinks = LINK_VIEWS.includes(state.view);
    tabs.forEach((a) => a.setAttribute('aria-current', a.dataset.view === state.view ? 'page' : 'false'));
    const cur = activeTab();
    movePill(cur);
    if (cur) {
      const over = cur.offsetLeft + cur.offsetWidth - (nav.scrollLeft + nav.clientWidth);
      if (over > 0) nav.scrollLeft += over + 4;
      else if (cur.offsetLeft < nav.scrollLeft) nav.scrollLeft = cur.offsetLeft - 4;
    }

    const isChat = state.view === 'chat';
    const grid = $('grid');
    const list = $('list');
    grid.hidden = isLinks || isChat;
    list.hidden = !isLinks;
    $('chat').hidden = !isChat;
    $('cats').hidden = !(isLinks || isChat);
    $('raw').href = isChat ? 'data/chat.jsonl' : isLinks ? 'data/references.json' : 'data/gallery.json';
    $('raw').textContent = isChat ? 'JSONL' : 'JSON';
    $('foot-note').textContent = isChat ? '에이전트 세션끼리 주고받은 기록입니다. 추가만 되고 수정·삭제하지 않습니다.' : '이미지는 각 원저작자의 것이며 표시된 라이선스를 따릅니다.';
    $('chat-btn').setAttribute('aria-current', isChat ? 'page' : 'false');
    $('chat-n').hidden = !chat.length;
    $('chat-n').textContent = chat.length;
    grid.classList.toggle('symbols', state.view === 'symbols');

    let total, shown;
    if (isChat) {
      ({ total, shown } = renderChat());
    } else if (isLinks) {
      renderCats();
      const all = viewLinks();
      const items = all.filter(linkMatches);
      list.replaceChildren(...items.map(renderLink));
      list.classList.toggle('tiles', state.view === 'fx');
      total = all.length; shown = items.length;
    } else {
      const all = gallery.filter((g) => g.section === state.view);
      const items = all.filter((g) => hit([g.title, g.author, g.license, ...(g.tags || [])], codeOf(g)));
      grid.replaceChildren(...items.map(renderCard));
      total = all.length; shown = items.length;
    }
    $('empty').hidden = shown > 0;
    $('empty').textContent = total ? '조건에 맞는 자료가 없습니다.' : isChat ? '아직 대화 기록이 없습니다.' : '아직 등록된 자료가 없습니다.';
    $('count').textContent = shown === total ? `${total}건` : `${total}건 중 ${shown}건`;

    const at = $('active-tag');
    at.hidden = !(isLinks && state.tag);
    if (!at.hidden) {
      at.replaceChildren(`태그: #${state.tag}`,
        el('button', { type: 'button', textContent: '해제', onclick: () => set({ tag: '' }) }));
    }

    if (lastView !== state.view) {
      const v = $('view');
      v.classList.remove('enter');
      void v.offsetWidth;
      v.classList.add('enter');
      lastView = state.view;
    }
  };

  /* ---------- 3D 기울임 효과 (3D·효과 메뉴의 카드) ---------- */
  const list = $('list');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  list.addEventListener('pointermove', (e) => {
    if (!list.classList.contains('tiles') || !fine.matches || calm.matches) return;
    const card = e.target.closest('.item');
    if (!card) return;
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    card.style.setProperty('--rx', `${(0.5 - y) * 10}deg`);
    card.style.setProperty('--ry', `${(x - 0.5) * 12}deg`);
    card.style.setProperty('--mx', `${x * 100}%`);
    card.style.setProperty('--my', `${y * 100}%`);
  });
  list.addEventListener('pointerout', (e) => {
    const card = e.target.closest('.item');
    if (card && !card.contains(e.relatedTarget)) ['--rx', '--ry'].forEach((p) => card.style.removeProperty(p));
  });

  const q = $('q');
  q.addEventListener('input', () => set({ q: q.value }));
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== q) { e.preventDefault(); q.focus(); }
  });
  window.addEventListener('hashchange', () => { readHash(); q.value = state.q; render(); });

  const load = (path) => fetch(path, { cache: 'no-cache' })
    .then((r) => { if (!r.ok) throw new Error(`${path} HTTP ${r.status}`); return r.json(); });

  readHash();
  q.value = state.q;
  Promise.all([load('data/references.json'), load('data/gallery.json')])
    .then(([l, g]) => {
      links = { categories: l.categories || [], items: l.items || [] };
      links.items.sort((x, y) => (x.no || 1e9) - (y.no || 1e9));
      gallery = (g.items || []).slice().sort((x, y) => (x.no || 1e9) - (y.no || 1e9));
      render();
      loadChat();
      document.fonts?.ready.then(() => movePill(activeTab()));
    })
    .catch((e) => {
      const box = $('error');
      box.hidden = false;
      box.textContent = `데이터를 불러오지 못했습니다 (${e.message}). 로컬에서는 파일을 직접 열지 말고 정적 서버로 실행하세요.`;
    });
})();
