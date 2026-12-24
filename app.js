(() => {
  const $ = (id) => document.getElementById(id);
  const el = (tag, props = {}, ...kids) => {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids);
    return n;
  };

  const state = { q: '', cat: '', tag: '' };
  let data = { categories: [], items: [] };

  const readHash = () => {
    const p = new URLSearchParams(location.hash.slice(1));
    state.q = p.get('q') || '';
    state.cat = p.get('cat') || '';
    state.tag = p.get('tag') || '';
  };
  const writeHash = () => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(state)) if (v) p.set(k, v);
    const s = p.toString();
    history.replaceState(null, '', s ? `#${s}` : location.pathname + location.search);
  };

  const safeUrl = (u) => {
    try {
      const url = new URL(u);
      return ['http:', 'https:'].includes(url.protocol) ? url : null;
    } catch { return null; }
  };

  const matches = (it) => {
    if (state.cat && it.category !== state.cat) return false;
    if (state.tag && !(it.tags || []).includes(state.tag)) return false;
    const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return true;
    const hay = [it.title, it.summary, it.url, it.category, ...(it.tags || [])].join(' ').toLowerCase();
    return words.every((w) => hay.includes(w));
  };

  const set = (patch) => { Object.assign(state, patch); writeHash(); render(); };

  const renderCats = () => {
    const mk = (label, value) => el('button', {
      type: 'button', textContent: label,
      ariaPressed: String(state.cat === value),
      onclick: () => set({ cat: value }),
    });
    $('cats').replaceChildren(mk('전체', ''), ...data.categories.map((c) => mk(c, c)));
  };

  const renderItem = (it) => {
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

  const render = () => {
    renderCats();
    const shown = data.items.filter(matches);
    $('list').replaceChildren(...shown.map(renderItem));
    $('empty').hidden = shown.length > 0 || !data.items.length;
    $('count').textContent = shown.length === data.items.length
      ? `자료 ${data.items.length}건`
      : `${data.items.length}건 중 ${shown.length}건`;
    const at = $('active-tag');
    at.hidden = !state.tag;
    if (state.tag) {
      at.replaceChildren(`태그: #${state.tag}`,
        el('button', { type: 'button', textContent: '해제', onclick: () => set({ tag: '' }) }));
    }
  };

  const q = $('q');
  q.addEventListener('input', () => set({ q: q.value }));
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== q) { e.preventDefault(); q.focus(); }
  });
  window.addEventListener('hashchange', () => { readHash(); q.value = state.q; render(); });

  readHash();
  q.value = state.q;
  fetch('data/references.json', { cache: 'no-cache' })
    .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
    .then((d) => {
      data = { categories: d.categories || [], items: d.items || [] };
      data.items.sort((a, b) => (b.updated || b.added || '').localeCompare(a.updated || a.added || '') || a.title.localeCompare(b.title, 'ko'));
      render();
    })
    .catch((e) => {
      const box = $('error');
      box.hidden = false;
      box.textContent = `데이터를 불러오지 못했습니다 (${e.message}). 로컬에서는 파일을 직접 열지 말고 정적 서버로 실행하세요.`;
    });
})();
