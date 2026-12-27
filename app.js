(() => {
  const $ = (id) => document.getElementById(id);
  const el = (tag, props = {}, ...kids) => {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids);
    return n;
  };

  const VIEWS = ['trucks', 'firefighters', 'symbols', 'made', 'fx', 'links'];
  const LINK_VIEWS = ['fx', 'links'];
  const state = { view: VIEWS[0], q: '', cat: '', tag: '' };
  let links = { categories: [], items: [] };
  let gallery = [];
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
  const hit = (parts) => {
    const hay = parts.filter(Boolean).join(' ').toLowerCase();
    return words().every((w) => hay.includes(w));
  };

  /* ---------- 메뉴 ---------- */
  const nav = $('nav');
  const pill = nav.querySelector('.nav-pill');
  const tabs = [...nav.querySelectorAll('a')];
  const movePill = (a) => {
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
    return hit([it.title, it.summary, it.url, it.category, ...(it.tags || [])]);
  };
  const renderLink = (it) => {
    const url = safeUrl(it.url);
    const title = url
      ? el('a', { href: url.href, target: '_blank', rel: 'noopener noreferrer', textContent: it.title })
      : document.createTextNode(it.title);
    const h2 = el('h2', {}, title);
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
      frame, el('div', { className: 'cap' }, el('strong', { textContent: it.title }), credit));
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

    const grid = $('grid');
    const list = $('list');
    grid.hidden = isLinks;
    list.hidden = !isLinks;
    $('cats').hidden = !isLinks;
    $('raw').href = isLinks ? 'data/references.json' : 'data/gallery.json';
    grid.classList.toggle('symbols', state.view === 'symbols');

    let total, shown;
    if (isLinks) {
      renderCats();
      const all = viewLinks();
      const items = all.filter(linkMatches);
      list.replaceChildren(...items.map(renderLink));
      list.classList.toggle('tiles', state.view === 'fx');
      total = all.length; shown = items.length;
    } else {
      const all = gallery.filter((g) => g.section === state.view);
      const items = all.filter((g) => hit([g.title, g.author, g.license, ...(g.tags || [])]));
      grid.replaceChildren(...items.map(renderCard));
      total = all.length; shown = items.length;
    }
    $('empty').hidden = shown > 0;
    $('empty').textContent = total ? '조건에 맞는 자료가 없습니다.' : '아직 등록된 자료가 없습니다.';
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
      links.items.sort((a, b) => (b.updated || b.added || '').localeCompare(a.updated || a.added || '') || a.title.localeCompare(b.title, 'ko'));
      gallery = g.items || [];
      render();
      document.fonts?.ready.then(() => movePill(activeTab()));
    })
    .catch((e) => {
      const box = $('error');
      box.hidden = false;
      box.textContent = `데이터를 불러오지 못했습니다 (${e.message}). 로컬에서는 파일을 직접 열지 말고 정적 서버로 실행하세요.`;
    });
})();
