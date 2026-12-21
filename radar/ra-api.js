/* РаДар · клиент API. Без сервера всё работает локально, результаты ждут в очереди и отправляются, когда сервер появится. */
(function () {
  const qs = new URLSearchParams(location.search);
  if (qs.get('api')) try { localStorage.setItem('ra-api', qs.get('api')); } catch (e) {}
  let base = ''; try { base = localStorage.getItem('ra-api') || ''; } catch (e) {}
  if (!base) base = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://127.0.0.1:8787' : 'https://api.ra-dar.club';
  const LSg = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, LSs = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  async function call(method, path, data, token, timeout = 9000) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeout);
    try {
      const r = await fetch(base + path, { method, signal: ctl.signal, headers: { ...(data ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: data ? JSON.stringify(data) : undefined });
      const j = r.headers.get('content-type') && r.headers.get('content-type').includes('json') ? await r.json() : await r.text();
      if (!r.ok) throw Object.assign(new Error((j && j.error) || ('HTTP ' + r.status)), { status: r.status });
      return j;
    } finally { clearTimeout(t); }
  }
  const RA = window.RA = {
    base, call,
    online: null,
    async ping() { try { await call('GET', '/api/health', null, null, 4000); RA.online = true; } catch (e) { RA.online = false; } return RA.online; },
    async pub() { try { const p = await call('GET', '/api/public', null, null, 6000); LSs('ra-pub', p); RA.online = true; return p; } catch (e) { RA.online = false; return LSg('ra-pub', null); } },
    /* очередь результатов: не теряем ни одной карточки */
    async send(result) {
      const q = LSg('ra-queue', []); q.push({ ...result, _at: Date.now() }); LSs('ra-queue', q.slice(-20)); return RA.flush();
    },
    /* аккаунт пользователя */
    session: () => LSg('ra-user', null), tok: () => (LSg('ra-user', null) || {}).token || '',
    mine: () => LSg('ra-mine', []),
    async auth(kind, data) { const r = await call('POST', '/api/auth/' + kind, { ...data, claim: RA.mine() }); LSs('ra-user', r); LSs('rc-token', r.token); return r.user; },
    async profile() { if (!RA.tok()) return null; try { const m = await call('GET', '/api/me', null, RA.tok()); LSs('ra-user', { token: RA.tok(), user: m }); return m; } catch (e) { if (e.status === 401) { LSs('ra-user', null); try { localStorage.removeItem('rc-token'); } catch (x) {} } return (LSg('ra-user', null) || {}).user || null; } },
    u: (m, p, d) => call(m, p, d, RA.tok()),
    logout() { RA.u('POST', '/api/me/logout').catch(() => {}); LSs('ra-user', null); try { localStorage.removeItem('rc-token'); } catch (e) {} },
    async news() { try { const n = await call('GET', '/api/news', null, null, 6000); LSs('ra-news', n); return n; } catch (e) { return LSg('ra-news', []); } },
    newsSeen: () => LSg('ra-news-seen', 0), markNews: id => LSs('ra-news-seen', id),
    isNew: p => !!p && (p.st === 'new' || (p.created && Date.now() - p.created < 14 * 864e5)),
    async flush() {
      const q = LSg('ra-queue', []); if (!q.length) return { sent: 0, left: 0 }; let sent = 0, last = null;
      while (q.length) { try { last = await call('POST', '/api/results', q[0], RA.tok(), 15000); q.shift(); sent++; LSs('ra-queue', q); if (last && last.id) LSs('ra-mine', [...LSg('ra-mine', []), last.id].slice(-50)); } catch (e) { if (e.status && e.status < 500 && e.status !== 429) { q.shift(); LSs('ra-queue', q); continue; } break; } }
      return { sent, left: q.length, id: last && last.id };
    },
    follow(name, contact, source) { return call('POST', '/api/follow', { name, contact, source }); },
    stream(path, on) { try { const es = new EventSource(base + path); ['result', 'state', 'follower', 'user', 'news'].forEach(ev => es.addEventListener(ev, e => { try { on(ev, JSON.parse(e.data)); } catch (x) {} })); es.onopen = () => on('open'); es.onerror = () => on('error'); return es; } catch (e) { return null; } },
    me: () => LSg('ra-me', { name: '', contact: '' }), setMe: m => LSs('ra-me', m),
    /* пакеты: встроенные + из кабинета Ра (кабинет может переписать встроенный) */
    packs(pub) {
      const P = (window.RA_PACKS || []).map(p => ({ created: 1798833600000 - 13 * 864e5, au: true, ...p, builtin: true }));
      ((pub && pub.packs) || []).forEach(c => { const i = P.findIndex(p => p.id === c.id); const x = { ...(i >= 0 ? P[i] : {}), ...c, custom: true }; if (i >= 0) P[i] = x; else P.push(x); });
      return P.filter(p => !p.hidden);
    }
  };
  RA.STATUS = { author: ['Автор системы', '✦', '#E8C27A'], cofounder: ['Сооснователь', '◆', '#CDBBFF'], moderator: ['Модератор', '⛨', '#8FD3FF'], expert: ['Эксперт РаДар', '◎', '#8EE3B4'], mentor: ['Наставник', '✧', '#F3D9A4'], vip: ['VIP', '★', '#FFB21A'], partner: ['Партнёр', '⬡', '#F2A6C9'], student: ['Ученик', '•', '#C8C3B8'] };
  RA.PST = { new: ['NEW', '#FF6A55'], hit: ['Хит', '#FFB21A'], live: ['В эфире', '#FF4B3E'], premium: ['Премиум', '#E8C27A'], soon: ['Скоро', '#8A8F98'], author: ['Авторский', '#CDBBFF'] };
  RA.badge = st => { const x = RA.STATUS[st]; return x ? `<span class="ra-st" style="--sc:${x[2]}">${x[1]} ${x[0]}</span>` : ''; };
  /* колокольчик уведомлений */
  RA.bell = async el => {
    if (!el) return; const draw = list => { const seen = RA.newsSeen(), n = list.filter(x => x.id > seen).length; el.innerHTML = `<button class="ra-bell" aria-label="Уведомления">🔔${n ? `<b>${n}</b>` : ''}</button>`; el.querySelector('button').onclick = () => open(list); };
    const open = list => { const d = document.createElement('div'); d.className = 'ra-sheet'; const seen = RA.newsSeen(); const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      d.innerHTML = `<div class="ra-sp"><div class="ra-sh"><b>Новое на РаДаре</b><button aria-label="Закрыть">✕</button></div>${list.length ? list.map(x => `<a class="ra-nw" href="${esc(x.link || '#')}">${x.id > seen ? '<i>NEW</i>' : ''}<b>${esc(x.title)}</b><span>${esc(x.text || '')}</span><small>${new Date(x.at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}</small></a>`).join('') : '<p style="opacity:.6">Пока тихо. Здесь появятся новые тесты и функции.</p>'}</div>`;
      document.body.append(d); d.onclick = e => { if (e.target === d || e.target.closest('.ra-sh button')) d.remove(); }; if (list[0]) RA.markNews(list[0].id); draw(list); };
    draw(LSg('ra-news', [])); draw(await RA.news());
  };
  if (!document.getElementById('ra-css')) { const st = document.createElement('style'); st.id = 'ra-css'; st.textContent = `.ra-st{display:inline-flex;align-items:center;gap:5px;font:800 11px/1 system-ui,sans-serif;letter-spacing:.02em;padding:5px 9px;border-radius:999px;color:var(--sc);background:color-mix(in srgb,var(--sc) 14%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--sc) 45%,transparent);white-space:nowrap;vertical-align:middle}
.ra-bell{position:relative;width:40px;height:40px;border-radius:50%;border:1px solid rgba(128,128,128,.3);background:none;cursor:pointer;font-size:16px;color:inherit}.ra-bell b{position:absolute;top:-3px;right:-3px;min-width:18px;height:18px;border-radius:9px;background:#FF4B3E;color:#fff;font:800 11px/18px system-ui;padding:0 5px}
.ra-sheet{position:fixed;inset:0;z-index:99;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center}.ra-sp{width:min(520px,100%);max-height:80vh;overflow:auto;background:#111013;color:#F3F0EA;border-radius:24px 24px 0 0;padding:18px 16px calc(20px + env(safe-area-inset-bottom));font-family:Manrope,system-ui,sans-serif}
@media(min-width:700px){.ra-sheet{align-items:center}.ra-sp{border-radius:24px}}.ra-sh{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:20px}.ra-sh button{background:none;border:1px solid rgba(255,255,255,.15);color:inherit;width:36px;height:36px;border-radius:50%;cursor:pointer}
.ra-nw{display:block;padding:12px 14px;border-radius:16px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);margin:8px 0;text-decoration:none;color:inherit}.ra-nw i{font-style:normal;font:800 10px system-ui;background:#FF4B3E;color:#fff;padding:2px 6px;border-radius:6px;margin-right:6px}.ra-nw span,.ra-nw small{display:block;opacity:.65;font-size:13px;margin-top:2px}`; document.head.append(st); }
  /* единый аккаунт: один токен на сайт и кабинет. Источник правды — ra-user; кабинетный rc-token всегда равен ему. */
  (function syncToken() {
    const s = LSg('ra-user', null), c = LSg('rc-token', '');
    if (s && s.token) { if (c !== s.token) LSs('rc-token', s.token); }
    else if (c) LSs('ra-user', { token: c, user: { login: '', name: '' } });
  })();
  /* перенос кабинета, сохранённого только в браузере (старый локальный режим), в аккаунт на сервере */
  RA.migrateLocalCab = async () => {
    try {
      const sess = LSg('rc-session', ''), users = LSg('rc-users', {}), loc = sess && users[sess]; if (!RA.tok() || !loc || !loc.data) return false;
      const me = await call('GET', '/api/cab/me', null, RA.tok()), srv = (me && me.user) || {}, sp = srv.profile || {}, lp = loc.data.profile || {};
      const has = v => v != null && v !== '' && !(Array.isArray(v) && !v.length) && !(typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length);
      const merged = { ...srv }; Object.entries(loc.data).forEach(([k, v]) => { if (k !== 'profile' && k !== 'login' && !has(merged[k]) && has(v)) merged[k] = v; });
      merged.profile = { ...sp }; Object.entries(lp).forEach(([k, v]) => { if (!has(merged.profile[k]) && has(v)) merged.profile[k] = v; });
      if (JSON.stringify(merged) !== JSON.stringify(srv)) await call('PUT', '/api/cab/me', { data: merged }, RA.tok());
      try { localStorage.removeItem('rc-session'); localStorage.setItem('rc-users-backup', JSON.stringify(users)); } catch (e) {}
      return true;
    } catch (e) { return false; }
  };
  setTimeout(() => { if (RA.tok() && LSg('rc-session', '')) RA.migrateLocalCab().then(ok => { if (ok && /cabinet/.test(location.pathname)) location.reload(); }); }, 600);
  setTimeout(() => RA.flush().catch(() => {}), 1500);
})();
