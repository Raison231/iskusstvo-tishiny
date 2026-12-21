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
    async flush() {
      const q = LSg('ra-queue', []); if (!q.length) return { sent: 0, left: 0 }; let sent = 0, last = null;
      while (q.length) { try { last = await call('POST', '/api/results', q[0], null, 15000); q.shift(); sent++; LSs('ra-queue', q); } catch (e) { if (e.status && e.status < 500 && e.status !== 429) { q.shift(); LSs('ra-queue', q); continue; } break; } }
      return { sent, left: q.length, id: last && last.id };
    },
    follow(name, contact, source) { return call('POST', '/api/follow', { name, contact, source }); },
    stream(path, on) { try { const es = new EventSource(base + path); ['result', 'state', 'follower'].forEach(ev => es.addEventListener(ev, e => { try { on(ev, JSON.parse(e.data)); } catch (x) {} })); es.onopen = () => on('open'); es.onerror = () => on('error'); return es; } catch (e) { return null; } },
    me: () => LSg('ra-me', { name: '', contact: '' }), setMe: m => LSs('ra-me', m),
    /* пакеты: встроенные + из кабинета Ра (кабинет может переписать встроенный) */
    packs(pub) {
      const P = (window.RA_PACKS || []).map(p => ({ ...p, builtin: true }));
      ((pub && pub.packs) || []).forEach(c => { const i = P.findIndex(p => p.id === c.id); const x = { ...(i >= 0 ? P[i] : {}), ...c, custom: true }; if (i >= 0) P[i] = x; else P.push(x); });
      return P.filter(p => !p.hidden);
    }
  };
  setTimeout(() => RA.flush().catch(() => {}), 1500);
})();
