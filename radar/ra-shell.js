/* РаДар · единая оболочка платформы.
   Одна шапка и одна нижняя панель на всех страницах, один аккаунт (ra-user), вход/регистрация из любого места.
   RAShell(active, {bar}) — рисует шапку в #nav (или вставляет сама), active: home|tests|people|cab|me|ra|matrix.
   RAShell.auth(mode, done) — окно входа/регистрации. RAShell.need(fn) — выполнить fn, если вошёл, иначе попросить войти. */
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  try { const t = localStorage.getItem('ra-theme') || localStorage.getItem('radar-theme'); if (t) document.documentElement.dataset.theme = JSON.parse(t); } catch (e) {}
  const MIRROR = /github\.io$/.test(location.hostname);
  const HREF = { home: './', tests: 'tests', people: 'people', cab: MIRROR ? 'https://ra-dar.club/cabinet' : 'cabinet', me: 'account', ra: 'ra', matrix: './#calc' };
  const LOGO = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" stroke-opacity=".3"/><circle cx="20" cy="20" r="11" fill="none" stroke="currentColor" stroke-opacity=".3"/><g><animateTransform attributeName="transform" type="rotate" from="0 20 20" to="360 20 20" dur="6s" repeatCount="indefinite"/><path d="M20 20L20 2A18 18 0 0 1 35.6 11z" fill="currentColor" opacity=".9"/></g><circle cx="20" cy="20" r="3" fill="currentColor"/></svg>';
  const I = {
    home: '<path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/>',
    tests: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><circle cx="16.5" cy="16.5" r="3.5"/>',
    people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.6c2.6.1 4.6 1.8 5.3 4.6"/>',
    cab: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12l5.5-5.5"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>'
  };
  const ico = (k, s = 22) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;
  const CSS = `
.rs-h{position:sticky;top:0;z-index:40;font-family:Manrope,system-ui,-apple-system,sans-serif;color:#F4F1EB;background:rgba(14,13,17,.82);backdrop-filter:blur(18px) saturate(1.4);-webkit-backdrop-filter:blur(18px) saturate(1.4);border-bottom:1px solid rgba(244,241,235,.08)}
:root[data-theme=light] .rs-h{color:#121116;background:rgba(245,242,236,.85);border-color:rgba(18,17,22,.1)}
.rs-w{max-width:1120px;margin:0 auto;padding:env(safe-area-inset-top) 16px 0;display:flex;align-items:center;gap:6px;min-height:60px}
.rs-lg{display:flex;align-items:center;gap:9px;font:800 18px/1 Manrope,system-ui;letter-spacing:-.03em;color:inherit;text-decoration:none;margin-right:10px}.rs-lg svg{width:26px;height:26px}
.rs-l{font:700 14px/1 Manrope,system-ui;color:inherit;opacity:.6;text-decoration:none;padding:10px 11px;border-radius:999px;transition:opacity .2s,background .2s}.rs-l:hover{opacity:1}.rs-l.on{opacity:1;background:rgba(128,128,128,.14)}
.rs-sp{flex:1}#rsTools{display:flex;gap:6px}#rsTools .ib{width:40px;height:40px;border-radius:50%;border:1px solid rgba(128,128,128,.28);background:none;color:inherit;display:grid;place-items:center;cursor:pointer}
.rs-ib{position:relative;width:40px;height:40px;border-radius:50%;border:1px solid rgba(128,128,128,.28);background:none;color:inherit;display:grid;place-items:center;cursor:pointer;padding:0}.rs-ib b{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;border-radius:9px;background:#FF4B3E;color:#fff;font:800 11px/18px system-ui;padding:0 5px;text-align:center}
.rs-av{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;overflow:hidden;font:800 15px Manrope,system-ui;color:#0E0D11;background:linear-gradient(140deg,#F4F1EB,#C9C2B6);border:0;cursor:pointer;padding:0;flex:none}.rs-av img{width:100%;height:100%;object-fit:cover}
.rs-in{font:800 14px Manrope,system-ui;min-height:40px;padding:0 16px;border-radius:999px;border:0;background:#F4F1EB;color:#0E0D11;cursor:pointer;white-space:nowrap}:root[data-theme=light] .rs-in{background:#121116;color:#F5F2EC}
.rs-in.g{background:none;color:inherit;border:1px solid rgba(128,128,128,.3)}
.rs-b{display:none}
@media(max-width:760px){.rs-l{display:none}.rs-in.g{display:none}
 .rs-b{display:grid;grid-template-columns:repeat(5,1fr);position:fixed;left:0;right:0;bottom:0;z-index:40;font-family:Manrope,system-ui,sans-serif;color:#F4F1EB;background:rgba(14,13,17,.9);backdrop-filter:blur(18px) saturate(1.4);-webkit-backdrop-filter:blur(18px) saturate(1.4);border-top:1px solid rgba(244,241,235,.08);padding:6px 4px calc(6px + env(safe-area-inset-bottom))}
 :root[data-theme=light] .rs-b{color:#121116;background:rgba(245,242,236,.92);border-color:rgba(18,17,22,.1)}
 .rs-b a{display:flex;flex-direction:column;align-items:center;gap:3px;font:700 10.5px/1 Manrope,system-ui;color:inherit;opacity:.5;text-decoration:none;padding:5px 0}.rs-b a.on{opacity:1}.rs-b a.on svg{transform:translateY(-1px)}
 .rs-b .rs-av{width:24px;height:24px;font-size:11px}.rs-b a.on .rs-av{box-shadow:0 0 0 2px currentColor}
 body.rs-pad{padding-bottom:calc(70px + env(safe-area-inset-bottom))}}
.rs-sh{position:fixed;inset:0;z-index:120;background:rgba(0,0,0,.6);backdrop-filter:blur(5px);display:flex;align-items:flex-end;justify-content:center;font-family:Manrope,system-ui,sans-serif;animation:rsF .2s}
.rs-p{width:min(460px,100%);max-height:92vh;overflow:auto;background:#141217;color:#F4F1EB;border:1px solid rgba(244,241,235,.1);border-bottom:0;border-radius:28px 28px 0 0;padding:22px 20px calc(24px + env(safe-area-inset-bottom));animation:rsU .32s cubic-bezier(.2,.8,.2,1)}
@media(min-width:720px){.rs-sh{align-items:center}.rs-p{border-radius:28px;border-bottom:1px solid rgba(244,241,235,.1)}}
@keyframes rsU{from{transform:translateY(40px);opacity:0}}@keyframes rsF{from{opacity:0}}
.rs-p h2{font:800 30px/1.05 Manrope,system-ui;letter-spacing:-.04em;margin:6px 0 6px}.rs-p p{margin:0 0 12px;color:rgba(244,241,235,.6);font-size:14.5px}
.rs-k{font:800 11px/1 Manrope,system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:rgba(244,241,235,.55)}
.rs-x{float:right;width:36px;height:36px;border-radius:50%;border:1px solid rgba(244,241,235,.15);background:none;color:inherit;cursor:pointer;font-size:15px}
.rs-seg{display:grid;grid-template-columns:1fr 1fr;padding:4px;border-radius:16px;background:rgba(244,241,235,.05);margin:14px 0 6px}.rs-seg button{min-height:42px;border:0;border-radius:12px;background:none;color:rgba(244,241,235,.6);font:800 14px Manrope,system-ui,sans-serif;cursor:pointer}.rs-seg button.on{background:#F4F1EB;color:#0E0D11}
.rs-f{display:block;margin:10px 0}.rs-f span{display:block;font:700 12.5px Manrope,system-ui,sans-serif;color:rgba(244,241,235,.55);margin-bottom:5px}.rs-f input{width:100%;box-sizing:border-box;min-height:52px;border-radius:16px;border:1px solid rgba(244,241,235,.12);background:rgba(244,241,235,.04);color:#F4F1EB;font:600 16px Manrope,system-ui;padding:0 16px;outline:0}.rs-f input:focus{border-color:rgba(244,241,235,.45)}
.rs-ck{display:flex;gap:10px;align-items:center;font-size:14px;margin:12px 0;color:rgba(244,241,235,.8)}.rs-ck input{width:20px;height:20px;accent-color:#E8C27A}
.rs-go{width:100%;min-height:54px;border-radius:999px;border:0;background:#F4F1EB;color:#0E0D11;font:800 16px Manrope,system-ui,sans-serif;cursor:pointer;margin-top:6px}.rs-go:disabled{opacity:.5}
.rs-lnk{display:block;margin:12px auto 0;background:none;border:0;color:rgba(244,241,235,.6);font:700 14px Manrope,system-ui,sans-serif;text-decoration:underline;cursor:pointer}
.rs-er{color:#FF6A55;font:700 13.5px Manrope,system-ui,sans-serif;min-height:1.3em;margin-top:4px}
.rs-m{position:absolute;right:12px;top:calc(62px + env(safe-area-inset-top));width:260px;background:#141217;color:#F4F1EB;border:1px solid rgba(244,241,235,.1);border-radius:20px;padding:8px;box-shadow:0 20px 60px rgba(0,0,0,.5);animation:rsU .22s;z-index:121}
.rs-m a,.rs-m button{display:flex;align-items:center;gap:10px;width:100%;padding:11px 12px;border-radius:12px;border:0;background:none;color:inherit;font:700 14.5px Manrope,system-ui,sans-serif;text-decoration:none;cursor:pointer;text-align:left}.rs-m a:hover,.rs-m button:hover{background:rgba(244,241,235,.06)}.rs-m hr{border:0;border-top:1px solid rgba(244,241,235,.08);margin:6px 4px}
.rs-mh{display:flex;gap:10px;align-items:center;padding:8px 10px 10px}.rs-mh b{display:block;font-size:15px}.rs-mh small{color:rgba(244,241,235,.55)}
.rs-n{display:block;padding:12px 14px;border-radius:16px;background:rgba(244,241,235,.04);border:1px solid rgba(244,241,235,.07);margin:8px 0;color:inherit;text-decoration:none}.rs-n i{font-style:normal;font:800 10px system-ui;background:#FF4B3E;color:#fff;padding:2px 6px;border-radius:6px;margin-right:6px}.rs-n span,.rs-n small{display:block;opacity:.62;font-size:13px;margin-top:2px}
.rs-st{display:inline-flex;align-items:center;gap:5px;font:800 11px/1 system-ui,sans-serif;padding:5px 9px;border-radius:999px;color:var(--sc);background:color-mix(in srgb,var(--sc) 14%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--sc) 45%,transparent);white-space:nowrap}`;
  const css = () => { if (document.getElementById('rs-css')) return; const s = document.createElement('style'); s.id = 'rs-css'; s.textContent = CSS; document.head.append(s); };
  const avIn = u => u && u.avatar && u.avatar !== 'cab' ? `<img src="${esc(u.avatar)}" alt="">` : esc(((u && (u.name || u.login)) || '?')[0].toUpperCase());
  const ava = (u, s) => `<span class="rs-av" style="${s ? `width:${s}px;height:${s}px;font-size:${s * .38}px` : ''}">${u && u.avatar && u.avatar !== 'cab' ? `<img src="${esc(u.avatar)}" alt="">` : esc(((u && (u.name || u.login)) || '?')[0].toUpperCase())}</span>`;
  const sheet = html => { css(); const d = document.createElement('div'); d.className = 'rs-sh'; d.innerHTML = `<div class="rs-p">${html}</div>`; document.body.append(d); d.addEventListener('click', e => { if (e.target === d || e.target.closest('.rs-x')) d.remove(); }); return d; };

  /* чистый адрес без .html в строке браузера */
  try { if (/\.html$/.test(location.pathname) && !/\/index\.html$/.test(location.pathname)) history.replaceState(history.state, '', location.pathname.replace(/\.html$/, '') + location.search + location.hash); else if (/\/index\.html$/.test(location.pathname)) history.replaceState(history.state, '', location.pathname.replace(/index\.html$/, '') + location.search + location.hash); } catch (e) {}
  let ACTIVE = '', OPTS = {};
  function RAShell(active, opts) {
    css(); ACTIVE = active || ''; OPTS = opts || {};
    let el = document.getElementById('nav'); if (!el) { el = document.createElement('header'); el.id = 'nav'; document.body.prepend(el); }
    const s = RA.session(), u = s && s.user, A = k => ACTIVE === k ? 'on' : '';
    el.className = 'rs-h'; el.innerHTML = `<div class="rs-w"><a class="rs-lg" href="${HREF.home}">${LOGO}РаДар</a>
      <a class="rs-l ${A('tests')}" href="${HREF.tests}">Тесты</a><a class="rs-l ${A('people')}" href="${HREF.people}">Люди</a><a class="rs-l ${A('cab')}" href="${HREF.cab}">Кабинет</a><a class="rs-l ${A('ra')}" href="${HREF.ra}">Александр Ра</a><a class="rs-l ${A('matrix')}" href="${HREF.matrix}">Матрица</a>
      <span class="rs-sp"></span><button class="rs-ib" id="rsBell" aria-label="Уведомления">${ico('bell', 19)}</button>
      ${u ? `<button class="rs-av" id="rsMe" aria-label="Меню профиля">${avIn(u)}</button>` : `<button class="rs-in g" data-auth="login">Войти</button><button class="rs-in" data-auth="reg">Регистрация</button>`}</div>`;
    el.querySelectorAll('[data-auth]').forEach(b => b.onclick = () => RAShell.auth(b.dataset.auth));
    const me = el.querySelector('#rsMe'); if (me) me.onclick = menu;
    el.querySelector('#rsBell').onclick = openBell;
    const tools = document.getElementById('rsTools'); if (tools) el.querySelector('.rs-w').insertBefore(tools, el.querySelector('#rsBell'));
    if (OPTS.bar !== false) {
      let b = document.getElementById('rsBar'); if (!b) { b = document.createElement('nav'); b.id = 'rsBar'; b.className = 'rs-b'; document.body.append(b); }
      b.innerHTML = `<a class="${A('home')}" href="${HREF.home}">${ico('home')}Главная</a><a class="${A('tests')}" href="${HREF.tests}">${ico('tests')}Тесты</a><a class="${A('people')}" href="${HREF.people}">${ico('people')}Люди</a><a class="${A('cab')}" href="${HREF.cab}">${ico('cab')}Кабинет</a>
        <a class="${A('me')}" href="${HREF.me}">${u ? ava(u) : ico('people')}${u ? 'Профиль' : 'Войти'}</a>`;
      document.body.classList.add('rs-pad');
    }
    countBell();
    if (u && !u.login && !RAShell._fix) { RAShell._fix = 1; RA.profile().then(() => RAShell(ACTIVE, OPTS)); }
  }
  RAShell.href = HREF; RAShell.ava = ava; RAShell.ico = ico;

  /* меню профиля */
  function menu(e) {
    e.stopPropagation(); const old = document.querySelector('.rs-m'); if (old) return old.remove();
    const u = RA.session().user, m = document.createElement('div'); m.className = 'rs-m';
    m.innerHTML = `<div class="rs-mh">${ava(u, 44)}<div><b>${esc(u.name || u.login)}</b><small>@${esc(u.login)}</small></div></div><hr>
      <a href="${HREF.me}">◉ Мой профиль</a><a href="${HREF.cab}">◎ Личный кабинет</a><a href="${HREF.me}#tests">▦ Мои тесты</a><a href="${HREF.people}">☍ Люди и подписки</a><a href="${HREF.me}#set">⚙ Настройки</a><hr>
      <button id="rsTh">◐ Сменить тему</button><button id="rsOut">↩ Выйти</button>`;
    document.body.append(m);
    m.querySelector('#rsTh').onclick = () => { const r = document.documentElement; r.dataset.theme = r.dataset.theme === 'light' ? 'dark' : 'light'; try { localStorage.setItem('ra-theme', JSON.stringify(r.dataset.theme)); localStorage.setItem('radar-theme', JSON.stringify(r.dataset.theme)); } catch (x) {} };
    m.querySelector('#rsOut').onclick = () => { RA.logout(); location.reload(); };
    setTimeout(() => document.addEventListener('click', function f(ev) { if (!m.contains(ev.target)) { m.remove(); document.removeEventListener('click', f); } }), 0);
  }

  /* уведомления: личные (лайки, подписки) + новое на платформе */
  let NOTES = { unread: 0, items: [] }, NEWS = [], CABN = { unread: 0, items: [] };
  async function countBell() {
    const b = document.getElementById('rsBell'); if (!b) return;
    try { NEWS = JSON.parse(localStorage.getItem('ra-news') || '[]'); } catch (e) {}
    const draw = () => { const n = NEWS.filter(x => x.id > RA.newsSeen()).length + (NOTES.unread || 0) + (CABN.unread || 0); b.innerHTML = ico('bell', 19) + (n ? `<b>${n > 99 ? '99+' : n}</b>` : ''); };
    draw(); NEWS = await RA.news(); if (RA.tok()) { try { NOTES = await RA.u('GET', '/api/me/notes'); } catch (e) {} try { CABN = await RA.u('GET', '/api/cab/notifs'); } catch (e) {} } draw();
  }
  function openBell() {
    const seen = RA.newsSeen(), d = (t) => new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
    const mine = RA.tok() ? `<div class="rs-k" style="margin-top:6px">Тебе</div>${NOTES.items.length ? NOTES.items.slice(0, 20).map(x => `<a class="rs-n" href="${esc(x.link || '#')}">${x.read ? '' : '<i>NEW</i>'}<b>${esc(x.text)}</b><small>${d(x.at)}</small></a>`).join('') : '<p>Здесь появятся лайки, подписки и ответы.</p>'}` : '';
    const cab = RA.tok() && CABN.items.length ? `<div class="rs-k" style="margin-top:14px">Сообщения и заявки</div>${CABN.items.slice(0, 10).map(x => `<a class="rs-n" href="${HREF.cab}">${x.read ? '' : '<i>NEW</i>'}<b>${esc(x.name || x.from || 'Сообщение')}</b><span>${esc(x.text || '')}</span><small>${d(x.at)}</small></a>`).join('')}` : '';
    sheet(`<button class="rs-x" aria-label="Закрыть">✕</button><h2>Уведомления</h2>${mine}${cab}<div class="rs-k" style="margin-top:14px">Новое на РаДаре</div>${NEWS.length ? NEWS.map(x => `<a class="rs-n" href="${esc(x.link || '#')}">${x.id > seen ? '<i>NEW</i>' : ''}<b>${esc(x.title)}</b><span>${esc(x.text || '')}</span><small>${d(x.at)}</small></a>`).join('') : '<p>Пока тихо. Здесь появятся новые тесты и функции.</p>'}`);
    if (NEWS[0]) RA.markNews(NEWS[0].id); if (NOTES.unread) { RA.u('POST', '/api/me/notes/read').catch(() => {}); NOTES.unread = 0; NOTES.items.forEach(x => x.read = true); }
    countBell();
  }

  /* вход и регистрация — одно окно для всей платформы */
  RAShell.auth = function (mode = 'login', done) {
    const me0 = RA.me() || {}, mine = RA.mine().length;
    const d = sheet(''), p = d.querySelector('.rs-p');
    const draw = () => {
      const reg = mode === 'reg';
      p.innerHTML = `<button class="rs-x" aria-label="Закрыть">✕</button><div class="rs-k">Единый аккаунт РаДар</div><h2>${reg ? 'Создай профиль' : 'С возвращением'}</h2>
       <p>${reg ? (mine ? `Твои пройденные тесты (${mine}) сразу привяжутся к профилю.` : 'Один вход — тесты, кабинет, люди и подписки.') : 'Войди по логину или почте.'}</p>
       <div class="rs-seg"><button type="button" class="${reg ? 'on' : ''}" data-m="reg">Регистрация</button><button type="button" class="${reg ? '' : 'on'}" data-m="login">Вход</button></div>
       <form id="rsF">${reg ? `<label class="rs-f"><span>Имя</span><input id="rsN" autocomplete="name" value="${esc(me0.name || '')}" placeholder="Как тебя зовут" required></label>` : ''}
        <label class="rs-f"><span>${reg ? 'Логин (латиница, цифры, _ .)' : 'Логин или почта'}</span><input id="rsL" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${reg ? 'например, maks_ra' : 'логин'}" required></label>
        <label class="rs-f"><span>Пароль</span><input id="rsP" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" placeholder="минимум 6 символов" required minlength="6"></label>
        ${reg ? `<label class="rs-f"><span>Почта (необязательно)</span><input id="rsE" type="email" autocomplete="email" placeholder="you@mail.com"></label><label class="rs-f"><span>Контрольное слово — чтобы восстановить пароль самому</span><input id="rsW" autocomplete="off" placeholder="например, кличка первого питомца"></label><label class="rs-ck"><input type="checkbox" id="rsFo" checked> Подписаться на Александра Ра</label>` : ''}
        <div class="rs-er" id="rsEr"></div><button class="rs-go" id="rsGo">${reg ? 'Создать профиль' : 'Войти'}</button>${reg ? '' : '<button type="button" class="rs-lnk" id="rsFg">Забыли пароль?</button>'}</form>`;
      const fg = p.querySelector('#rsFg'); if (fg) fg.onclick = () => { d.remove(); RAShell.recover(p.querySelector('#rsL').value.trim()); };
      p.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; draw(); });
      p.querySelector('#rsF').onsubmit = async e => {
        e.preventDefault(); const go = p.querySelector('#rsGo'), er = p.querySelector('#rsEr'); go.disabled = true; er.textContent = '';
        try {
          const data = { login: p.querySelector('#rsL').value.trim(), password: p.querySelector('#rsP').value };
          if (reg) Object.assign(data, { name: p.querySelector('#rsN').value.trim(), email: p.querySelector('#rsE').value.trim(), contact: me0.contact || '', followRa: p.querySelector('#rsFo').checked });
          const u = await RA.auth(reg ? 'register' : 'login', data);
          const w = reg && p.querySelector('#rsW').value.trim(); if (w) await RA.u('PUT', '/api/me/secret', { password: data.password, word: w }).catch(() => {});
          d.remove();
          if (done) done(u); else location.reload();
        } catch (x) { er.textContent = x.status ? x.message : 'Сервер недоступен, попробуй чуть позже'; go.disabled = false; }
      };
      setTimeout(() => { const f = p.querySelector('input'); if (f && matchMedia('(min-width:720px)').matches) f.focus(); }, 50);
    };
    draw();
  };
  /* восстановление доступа: сам по контрольному слову или заявкой Александру */
  RAShell.recover = function (login0 = '') {
    const d = sheet(''), p = d.querySelector('.rs-p'); let mode = 'word';
    const draw = () => {
      p.innerHTML = `<button class="rs-x" aria-label="Закрыть">✕</button><div class="rs-k">Восстановление доступа</div><h2>Забыли пароль?</h2>
       <p>Пароли хранятся только в зашифрованном виде — их нельзя «прислать». Задай новый по контрольному слову или попроси Александра выдать временный.</p>
       <div class="rs-seg"><button type="button" class="${mode === 'word' ? 'on' : ''}" data-m="word">Контрольное слово</button><button type="button" class="${mode === 'ask' ? 'on' : ''}" data-m="ask">Через Александра</button></div>
       <form id="rsR"><label class="rs-f"><span>Логин или почта</span><input id="rL" value="${esc(login0)}" autocapitalize="off" autocomplete="username" required></label>
       ${mode === 'word' ? `<label class="rs-f"><span>Контрольное слово</span><input id="rW" autocomplete="off" required></label><label class="rs-f"><span>Новый пароль</span><input id="rP" type="password" autocomplete="new-password" minlength="6" required></label>`
        : `<label class="rs-f"><span>Куда прислать новый пароль: Telegram, WhatsApp или почта</span><input id="rC" placeholder="@username, +995… или почта" required></label>`}
       <div class="rs-er" id="rEr"></div><button class="rs-go" id="rGo">${mode === 'word' ? 'Задать новый пароль' : 'Отправить заявку'}</button></form>`;
      p.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { login0 = p.querySelector('#rL').value; mode = b.dataset.m; draw(); });
      p.querySelector('#rsR').onsubmit = async e => { e.preventDefault(); const er = p.querySelector('#rEr'), go = p.querySelector('#rGo'); er.textContent = ''; go.disabled = true; const login = p.querySelector('#rL').value.trim();
        try {
          if (mode === 'word') { const pw = p.querySelector('#rP').value; await RA.call('POST', '/api/auth/recover', { login, word: p.querySelector('#rW').value, password: pw }); await RA.auth('login', { login, password: pw }); d.remove(); raToast('Пароль изменён, ты вошёл'); setTimeout(() => location.reload(), 700); }
          else { await RA.call('POST', '/api/auth/recover-request', { login, contact: p.querySelector('#rC').value.trim() }); p.innerHTML = `<button class="rs-x" aria-label="Закрыть">✕</button><h2>Заявка отправлена</h2><p>Александр выдаст временный пароль и пришлёт его туда, куда ты указал. После входа смени пароль и задай контрольное слово в настройках профиля.</p><button class="rs-go rs-x" style="float:none">Понятно</button>`; }
        } catch (x) { er.textContent = x.status ? x.message : 'Сервер недоступен, попробуй позже'; go.disabled = false; } };
    };
    draw();
  };
  RAShell.need = fn => { if (RA.tok()) return fn(); RAShell.auth('reg', () => { fn(); RAShell(ACTIVE, OPTS); }); };

  window.RAShell = RAShell;
  window.raToast = m => { let t = document.getElementById('toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.style.cssText = 'position:fixed;left:50%;bottom:calc(86px + env(safe-area-inset-bottom));transform:translateX(-50%);background:#F4F1EB;color:#0E0D11;padding:11px 18px;border-radius:14px;font:700 14px Manrope,system-ui;z-index:130;transition:opacity .3s;opacity:0;max-width:92vw;pointer-events:none'; document.body.append(t); } t.textContent = m; t.style.opacity = 1; clearTimeout(t._t); t._t = setTimeout(() => t.style.opacity = 0, 2600); };
  window.raEsc = esc;
  /* карточка теста для сетки */
  window.raTestCard = (p, pub) => {
    const n = (pub && pub.packCounts && pub.packCounts[p.id]) || 0, live = pub && pub.state && pub.state.activePack === p.id, tags = [];
    if (live) tags.push(['В эфире', '#FF4B3E']); if (p.st && RA.PST[p.st] && p.st !== 'new') tags.push(RA.PST[p.st]); if (RA.isNew(p)) tags.push(['NEW', '#FF6A55']);
    const qn = (p.id === 'rentgen' && !(p.q || []).length) ? 10 : Math.min(10, (p.q || []).length);
    return `<a class="tc" href="test?p=${esc(p.id)}" style="--pc:${esc(p.c || '#E8C27A')}"><div class="tags">${tags.map(t => `<span class="pst" style="--pc:${t[1]}">${t[0]}</span>`).join('')}</div><span class="em">${esc(p.em || '✦')}</span><h3>${esc(p.n)}</h3><p>${esc(p.d || '')}</p>
     <div class="ft">${p.au !== false ? '<span class="by"><span class="ava au" style="width:22px;height:22px"><span style="font-size:8px">Ра</span></span>Создал <b>Александр Ра</b><span class="ck">✓</span></span>' : ''}<span class="sp"></span><span class="mu num" style="font-size:12px">${qn} вопр.${n ? ' · ' + n + ' прошли' : ''}</span></div></a>`;
  };
  /* строка человека — одна и та же во всех списках */
  window.raUserRow = (u, o = {}) => `<div class="rs-u" data-login="${esc(u.login)}"><a href="u?l=${esc(u.login)}" class="rs-ul">${ava(u, 50)}<span class="rs-ut"><b>${esc(u.name || u.login)}${o.me && o.me === u.login ? ' <em>· это ты</em>' : ''}</b><small>@${esc(u.login)}${u.city ? ' · ' + esc(u.city) : ''}${u.arch ? ' · ' + esc(u.arch) : ''}</small>${u.status && RA.STATUS[u.status] ? `<span style="margin-top:4px">${RA.badge(u.status)}</span>` : ''}</span></a>${o.me && o.me !== u.login ? `<button class="rs-fb${u.iFollow ? ' on' : ''}" data-f="${esc(u.login)}">${u.iFollow ? 'Вы подписаны' : 'Подписаться'}</button>` : ''}</div>`;
  /* кнопки подписки внутри контейнера */
  window.raBindFollow = root => root.querySelectorAll('[data-f]').forEach(b => b.onclick = e => { e.preventDefault(); RAShell.need(async () => { const on = b.classList.contains('on'); try { await RA.u('POST', '/api/me/follow2', { login: b.dataset.f, off: on }); b.classList.toggle('on', !on); b.textContent = on ? 'Подписаться' : 'Вы подписаны'; } catch (x) { raToast(x.message || 'Не получилось'); } }); });
  const css2 = document.createElement('style'); css2.textContent = `.rs-u{display:flex;gap:12px;align-items:center;padding:12px;border-radius:20px;border:1px solid var(--ln,rgba(128,128,128,.18));background:var(--cd,rgba(128,128,128,.04))}.rs-ul{display:flex;gap:12px;align-items:center;flex:1;min-width:0;color:inherit;text-decoration:none}.rs-ut{display:flex;flex-direction:column;min-width:0}.rs-ut b{font-size:15.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rs-ut em{font-style:normal;opacity:.55;font-weight:600}.rs-ut small{opacity:.6;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rs-fb{flex:none;min-height:36px;padding:0 14px;border-radius:999px;border:0;background:var(--fg,#F4F1EB);color:var(--bg,#0E0D11);font:800 13px Manrope,system-ui;cursor:pointer}.rs-fb.on{background:none;color:inherit;border:1px solid rgba(128,128,128,.35)}`; document.head.append(css2);
})();
