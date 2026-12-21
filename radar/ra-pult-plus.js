/* РаДар · кабинет Ра, расширение: стена, подписчики, аналитика (12 разделов), продукты, команда и роли,
   доступ и пароли, полный профиль человека, меню всех разделов. Использует window.PULT из основного файла. */
(function () {
  const P = window.PULT; if (!P) return;
  const { api, sheet, RENDER, esc, toast, ST, ago, contactLink, contactIcon, colorOf, radar12, FN, pct, openResult, AC } = P;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const D = t => new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  const ava = (u, s = 46) => `<span class="av" style="background:${colorOf(u.login || u.name || '?')};width:${s}px;height:${s}px;font-size:${s * .36}px;overflow:hidden">${u.avatar ? `<img src="${esc(u.avatar)}" style="width:100%;height:100%;object-fit:cover" alt="">` : esc(((u.name || u.login || '?').trim()[0] || '?').toUpperCase())}</span>`;
  const pickImg = (inp, cb, max = 1100) => inp.onchange = e => { const f = e.target.files[0]; if (!f) return; const img = new Image(); img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); cb(c.toDataURL('image/jpeg', .82)); }; img.src = URL.createObjectURL(f); };

  /* ---------- графики (SVG, подсказка при наведении) ---------- */
  const CH = {
    bars(vals, lab, o = {}) { const W = 640, H = 180, mx = Math.max(o.min || 3, ...vals), bw = W / vals.length, g = [];
      for (let k = 0; k <= 2; k++) { const y = 16 + (H - 40) * (1 - k / 2); g.push(`<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="currentColor" stroke-opacity=".08"/><text x="${W}" y="${y - 3}" font-size="10" text-anchor="end" fill="currentColor" fill-opacity=".45">${Math.round(mx * k / 2)}</text>`); }
      vals.forEach((v, i) => { const h = (H - 40) * v / mx, x = i * bw + bw * .18, w = Math.max(2, bw * .64), y = H - 24 - h, v2 = o.second ? o.second[i] : null;
        g.push(`<g><rect x="${i * bw}" y="0" width="${bw}" height="${H}" fill="transparent"/><rect x="${x}" y="${y}" width="${w}" height="${Math.max(h, v ? 2 : 0)}" rx="3" fill="${o.color || AC}"/>${v2 ? `<rect x="${x}" y="${H - 24 - (H - 40) * v2 / mx}" width="${w}" height="${(H - 40) * v2 / mx}" rx="3" fill="${o.color2 || '#7BE0A6'}"/>` : ''}<title>${D(lab[i])}: ${v}${v2 != null ? ' · ' + (o.l2 || '') + ' ' + v2 : ''}</title></g>`);
        if (vals.length <= 31 ? i % Math.ceil(vals.length / 8) === 0 : i % 14 === 0) g.push(`<text x="${i * bw + bw / 2}" y="${H - 6}" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity=".5">${D(lab[i])}</text>`); });
      return `<svg viewBox="0 0 ${W} ${H}" class="viz">${g.join('')}</svg>`; },
    line(series, lab, o = {}) { const W = 640, H = 180, all = series.flatMap(s => s.v), mx = Math.max(o.min || 3, ...all), n = lab.length, X = i => 8 + i * (W - 16) / Math.max(1, n - 1), Y = v => 16 + (H - 40) * (1 - v / mx), g = [];
      for (let k = 0; k <= 2; k++) g.push(`<line x1="0" x2="${W}" y1="${Y(mx * k / 2)}" y2="${Y(mx * k / 2)}" stroke="currentColor" stroke-opacity=".08"/><text x="${W}" y="${Y(mx * k / 2) - 3}" font-size="10" text-anchor="end" fill="currentColor" fill-opacity=".45">${Math.round(mx * k / 2)}</text>`);
      series.forEach(s => { const d = s.v.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join(''); if (o.area) g.push(`<path d="${d}L${X(n - 1)} ${H - 24}L${X(0)} ${H - 24}Z" fill="${s.c}" fill-opacity=".1"/>`); g.push(`<path d="${d}" fill="none" stroke="${s.c}" stroke-width="2" stroke-linejoin="round"/>`); });
      lab.forEach((t, i) => g.push(`<g><rect x="${X(i) - W / n / 2}" y="0" width="${W / n}" height="${H}" fill="transparent"/><title>${D(t)}: ${series.map(s => (s.n ? s.n + ' ' : '') + s.v[i]).join(' · ')}</title></g>`));
      [0, Math.floor(n / 2), n - 1].forEach(i => g.push(`<text x="${X(i)}" y="${H - 6}" font-size="10" text-anchor="${i ? i === n - 1 ? 'end' : 'middle' : 'start'}" fill="currentColor" fill-opacity=".5">${D(lab[i])}</text>`));
      const leg = series.length > 1 ? `<div class="row" style="gap:14px;font-size:12px;margin-top:4px">${series.map(s => `<span><i style="display:inline-block;width:10px;height:3px;border-radius:2px;background:${s.c};vertical-align:middle;margin-right:5px"></i>${esc(s.n)}</span>`).join('')}</div>` : '';
      return `<svg viewBox="0 0 ${W} ${H}" class="viz">${g.join('')}</svg>${leg}`; },
    hbars(rows, o = {}) { const mx = Math.max(1, ...rows.map(r => r[1])); return `<div class="bars">${rows.map(r => `<div class="r" title="${esc(r[0])}: ${r[1]}${r[2] != null ? ' · свобода ' + pct(r[2]) + '%' : ''}"><span>${esc(r[0] || '—')}</span><div class="t"><i style="width:${r[1] / mx * 100}%;${o.color ? 'background:' + o.color : ''}"></i></div><b>${r[1]}</b></div>`).join('') || '<div class="empty">Пока нет данных</div>'}</div>`; },
    heat(m) { const mx = Math.max(1, ...m.flat()), DN = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], c = 24, g = [];
      m.forEach((row, d) => { g.push(`<text x="0" y="${d * 22 + 15}" font-size="10" fill="currentColor" fill-opacity=".55">${DN[d]}</text>`); row.forEach((v, h) => g.push(`<rect x="${26 + h * c}" y="${d * 22}" width="${c - 3}" height="19" rx="4" fill="${AC}" fill-opacity="${v ? .12 + .88 * v / mx : .04}"><title>${DN[d]} ${h}:00 — ${v}</title></rect>`)); });
      [0, 6, 12, 18, 23].forEach(h => g.push(`<text x="${26 + h * c + 10}" y="${7 * 22 + 12}" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity=".5">${h}</text>`));
      return `<svg viewBox="0 0 ${26 + 24 * c} ${7 * 22 + 16}" class="viz">${g.join('')}</svg>`; },
    hist(h) { const mx = Math.max(1, ...h); return `<svg viewBox="0 0 640 150" class="viz">${h.map((v, i) => `<g><rect x="${i * 64 + 6}" y="${126 - 110 * v / mx}" width="52" height="${110 * v / mx}" rx="4" fill="${AC}" fill-opacity="${.35 + .065 * i}"/><title>${i * 10}–${i * 10 + 10}%: ${v}</title><text x="${i * 64 + 32}" y="143" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity=".5">${i * 10}%</text>${v ? `<text x="${i * 64 + 32}" y="${120 - 110 * v / mx}" font-size="11" font-weight="700" text-anchor="middle" fill="currentColor">${v}</text>` : ''}</g>`).join('')}</svg>`; },
    funnel(f) { const mx = Math.max(1, f[0][1]); return `<div style="display:grid;gap:6px">${f.map(([n, v], i) => `<div title="${esc(n)}: ${v}" style="display:grid;grid-template-columns:minmax(0,11em) minmax(0,1fr) auto;gap:10px;align-items:center;font-size:13px;font-weight:600"><span>${esc(n)}</span><div style="height:24px;border-radius:7px;background:color-mix(in srgb,var(--fg) 6%,transparent);overflow:hidden"><i style="display:block;height:100%;width:${Math.max(2, v / mx * 100)}%;background:${AC};opacity:${1 - i * .12};border-radius:7px"></i></div><b class="num">${v}${i ? ` <small style="color:var(--mu);font-weight:600">${Math.round(v / mx * 100)}%</small>` : ''}</b></div>`).join('')}</div>`; }
  };

  /* ---------- АНАЛИТИКА · 12 разделов ---------- */
  RENDER.stats = async () => {
    const el = $('[data-p=stats]'), days = ST.aDays || 30; el.innerHTML = '<div class="empty">Считаю…</div>';
    let a; try { a = await api('GET', '/api/admin/analytics?days=' + days); } catch (e) { el.innerHTML = `<div class="empty">Аналитика появится после обновления сервера.<br><small>${esc(e.message)}</small></div>`; return; }
    const sum = v => v.reduce((x, y) => x + y, 0), T = a.totals, half = Math.floor(a.days / 2), tr = v => { const x = sum(v.slice(half)), y = sum(v.slice(0, half)); return y ? Math.round((x - y) / y * 100) : null; };
    const trend = v => { const t = tr(v); return t == null ? '' : `<em class="${t >= 0 ? 'up' : 'dn'}">${t >= 0 ? '▲' : '▼'} ${Math.abs(t)}%</em>`; };
    const peak = (() => { let b = [0, 0, 0]; a.heat.forEach((r, d) => r.forEach((v, h) => { if (v > b[0]) b = [v, d, h]; })); return b[0] ? `${['понедельник', 'вторник', 'среду', 'четверг', 'пятницу', 'субботу', 'воскресенье'][b[1]]}, ${b[2]}:00` : '—'; })();
    const card = (n, t, note, body, wide) => `<div class="card${wide ? ' wide' : ''}"><div class="k">${String(n).padStart(2, '0')}</div><h3>${t}</h3><p class="note">${note}</p>${body}</div>`;
    el.innerHTML = `<div class="row" style="margin-bottom:12px"><div class="chips">${[7, 30, 90, 180].map(d => `<button class="chip${d === days ? ' on' : ''}" data-ad="${d}">${d} дней</button>`).join('')}</div><span class="sp"></span><a class="btn sm" id="aCsv">⬇ CSV карточек</a></div>
     <div class="kpi"><div class="hot"><b>${sum(a.tests)}</b><span>тестов за период ${trend(a.tests)}</span></div><div><b>${sum(a.regs)}</b><span>регистраций ${trend(a.regs)}</span></div><div><b>${T.folRa}</b><span>подписчиков Ра ${sum(a.fol) ? `<em class="up">+${sum(a.fol)}</em>` : ''}</span></div><div><b>${T.avgFree != null ? pct(T.avgFree) + '%' : '—'}</b><span>средняя свобода</span></div></div>
     <div class="kpi"><div><b>${T.dau}</b><span>активны сегодня</span></div><div><b>${T.wau}</b><span>за 7 дней</span></div><div><b>${T.mau}</b><span>за 30 дней</span></div><div><b>${T.users}</b><span>аккаунтов всего</span></div></div>
     <div class="ag">
      ${card(1, 'Прохождения тестов', 'Жёлтым — все прохождения, зелёным — те, кто оставил контакт. Наведи на столбик.', CH.bars(a.tests, a.lab, { second: a.withC, l2: 'с контактом' }), 1)}
      ${card(2, 'Воронка платформы', 'Как люди идут от первого теста к сообществу.', CH.funnel(a.funnel))}
      ${card(3, 'Регистрации', 'Новые аккаунты по дням.', CH.bars(a.regs, a.lab, { color: '#7BE0A6' }))}
      ${card(4, 'Рост подписчиков Александра', 'Накопительно: аккаунты и быстрые подписки.', CH.line([{ v: a.folCum, c: AC }], a.lab, { area: 1 }))}
      ${card(5, 'Социальная активность', 'Подписки между людьми, отметки ♥ и лайки постов.', CH.line([{ n: 'Подписки', v: a.soc.follows, c: AC }, { n: 'Отметки ♥', v: a.soc.likes, c: '#FF8AD8' }, { n: 'Лайки постов', v: a.soc.postLikes, c: '#5CC8FF' }], a.lab))}
      ${card(6, 'Темы тестов', 'Сколько прошли и средняя свобода по теме (в подсказке).', CH.hbars(a.packs.slice(0, 12)))}
      ${card(7, 'Архетипы аудитории', 'Какие архетипы выпадают чаще.', CH.hbars(a.arch.slice(0, 12), { color: '#A98BFF' }))}
      ${card(8, 'Аудитория на радаре', 'Средняя сила 12 граней: красным — самые сильные тормоза.', a.facets ? radar12(a.facets) : '<div class="empty">Нет данных</div>')}
      ${card(9, 'Главные тормоза', 'Что чаще всего попадает в топ-3 у людей.', CH.hbars(a.brakes, { color: '#FF6A55' }))}
      ${card(10, 'Когда проходят', `Пик — ${peak}. Лучшее время для эфира и постов.`, CH.heat(a.heat), 1)}
      ${card(11, 'Распределение свободы', 'Сколько людей в каждом диапазоне свободы.', CH.hist(a.hist))}
      ${card(12, 'Способ ответа', 'Текст, голос или видео с лицом.', CH.hbars(a.modes.map(([m, n]) => [{ simple: 'Текст / голос', face: 'Видео · лицо', text: 'Текст', voice: 'Голос', video: 'Видео' }[m] || m, n]), { color: '#5CC8FF' }))}
      <div class="card wide"><div class="k">+</div><h3>Самые активные люди и посты</h3><div class="ag" style="margin-top:8px"><div><div class="k" style="margin-bottom:6px">люди · подписчики · ♥ · тесты</div>${a.topPeople.map(u => `<div class="row" style="padding:6px 0;border-top:1px solid var(--ln);font-size:14px"><b class="sp">${esc(u.name || u.login)} <span style="color:var(--mu);font-weight:600">@${esc(u.login)}</span></b><span class="num">${u.fo} · ${u.li} · ${u.te}</span></div>`).join('') || '<div class="empty">—</div>'}</div><div><div class="k" style="margin-bottom:6px">посты · просмотры · ♥</div>${a.posts.map(p => `<div class="row" style="padding:6px 0;border-top:1px solid var(--ln);font-size:14px"><span class="sp">${esc(p.text)}</span><span class="num">${p.views} · ${p.likes}</span></div>`).join('') || '<div class="empty">Постов пока нет</div>'}</div></div></div>
     </div>`;
    $$('[data-ad]').forEach(b => b.onclick = () => { ST.aDays = +b.dataset.ad; RENDER.stats(); });
    $('#aCsv').href = RA.base + '/api/admin/export.csv?token=' + encodeURIComponent(P.LS.get('ra-admin-token', ''));
  };

  /* ---------- СТЕНА ---------- */
  const postSheet = (p = {}) => sheet(`<div class="row"><h2 class="sp">${p.id ? 'Редактировать пост' : 'Новый пост'}</h2><button class="btn sm" data-close>✕</button></div>
    <label class="fl"><span>Заголовок (необязательно)</span>${P.field('wT', p.title || '', 'Например: эфир сегодня в 20:00', false)}</label>
    <label class="fl"><span>Текст</span>${P.field('wX', p.text || '', 'Что хочешь сказать подписчикам — можно надиктовать 🎙', true)}</label>
    <div class="row" style="margin:8px 0"><label class="btn sm">🖼 Картинка<input type="file" accept="image/*" id="wF" hidden></label><button class="btn sm bad ${p.image ? '' : 'hide'}" id="wFx">Убрать</button></div><div id="wPrev">${p.image ? `<img src="${p.image}" style="width:100%;border-radius:14px;max-height:260px;object-fit:cover">` : ''}</div>
    <div class="row"><input class="f sp" id="wL" placeholder="Ссылка https://…" value="${esc(p.link || '')}"><input class="f" id="wLT" placeholder="Текст кнопки" value="${esc(p.linkT || '')}" style="max-width:170px"></div>
    <div class="chips" style="margin:10px 0">${[['post', 'Пост'], ['live', 'Эфир'], ['tip', 'Совет'], ['offer', 'Предложение']].map(([k, n]) => `<button class="chip${(p.kind || 'post') === k ? ' on' : ''}" data-wk="${k}">${n}</button>`).join('')}</div>
    <label class="row" style="margin:8px 0"><input type="checkbox" class="sw" id="wP" ${p.pinned ? 'checked' : ''}><span>Закрепить наверху</span></label>
    ${p.id ? '' : '<label class="row" style="margin:8px 0"><input type="checkbox" class="sw" id="wN" checked><span>Уведомить подписчиков</span></label>'}
    <div class="row" style="margin-top:12px"><button class="btn pri" id="wS">${p.id ? 'Сохранить' : 'Опубликовать'}</button><button class="btn" data-close>Отмена</button></div>`, (d, close) => {
      d.querySelectorAll('.inp').forEach(w => P.micFor(w.querySelector('input,textarea'), w.querySelector('.mic')));
      let img = p.image || '', kind = p.kind || 'post';
      pickImg(d.querySelector('#wF'), v => { img = v; d.querySelector('#wPrev').innerHTML = `<img src="${v}" style="width:100%;border-radius:14px;max-height:260px;object-fit:cover">`; d.querySelector('#wFx').classList.remove('hide'); });
      d.querySelector('#wFx').onclick = () => { img = ''; d.querySelector('#wPrev').innerHTML = ''; };
      d.querySelectorAll('[data-wk]').forEach(b => b.onclick = () => { kind = b.dataset.wk; d.querySelectorAll('[data-wk]').forEach(x => x.classList.toggle('on', x === b)); });
      d.querySelector('#wS').onclick = async () => { const n = d.querySelector('#wN'), body = { title: d.querySelector('.wT').value.trim(), text: d.querySelector('.wX').value.trim(), image: img, link: d.querySelector('#wL').value.trim(), linkT: d.querySelector('#wLT').value.trim(), kind, pinned: d.querySelector('#wP').checked, notify: n ? n.checked : false };
        try { await api(p.id ? 'PUT' : 'POST', '/api/admin/posts' + (p.id ? '/' + p.id : ''), body); close(); toast(p.id ? 'Пост обновлён' : 'Пост опубликован'); RENDER.wall(); } catch (e) { toast(e.message); } };
    });
  RENDER.wall = async () => {
    const el = $('[data-p=wall]'); el.innerHTML = '<div class="empty">Загружаю…</div>'; let L = [];
    try { L = await RA.call('GET', '/api/posts'); } catch (e) { el.innerHTML = '<div class="empty">Стена появится после обновления сервера</div>'; return; }
    el.innerHTML = `<div class="card" style="display:flex;gap:12px;align-items:center"><div class="sp"><h3 style="font-size:20px">Твоя стена</h3><p class="note" style="margin:4px 0 0">Посты видят все на твоей странице. Подписчики получают уведомление.</p></div><button class="btn pri" id="wNew">＋ Пост</button></div>
     ${L.map(p => `<div class="post"><div class="meta">${p.pinned ? '<b style="color:var(--acT)">📌 Закреплён</b>' : ''}<span>${ago(p.at)}</span><span>👁 ${p.views}</span><span>♥ ${p.likes}</span><span>${{ post: 'Пост', live: 'Эфир', tip: 'Совет', offer: 'Предложение' }[p.kind] || ''}</span></div>${p.title ? `<h3 style="margin-top:8px">${esc(p.title)}</h3>` : ''}${p.image ? `<img src="${p.image}" alt="">` : ''}<p style="white-space:pre-wrap;margin:8px 0">${esc(p.text)}</p>${p.link ? `<a class="chip" href="${esc(p.link)}" target="_blank">${esc(p.linkT || 'Ссылка')} ↗</a>` : ''}
       <div class="row" style="margin-top:10px"><button class="btn sm" data-we="${p.id}">✎ Изменить</button><button class="btn sm" data-wp="${p.id}">${p.pinned ? 'Открепить' : '📌 Закрепить'}</button><span class="sp"></span><button class="btn sm bad" data-wd="${p.id}">Удалить</button></div></div>`).join('') || '<div class="empty">Постов пока нет. Напиши первый — он появится на твоей странице во вкладке «Стена».</div>'}`;
    $('#wNew').onclick = () => postSheet();
    $$('[data-we]').forEach(b => b.onclick = () => postSheet(L.find(p => p.id === +b.dataset.we)));
    $$('[data-wp]').forEach(b => b.onclick = async () => { const p = L.find(x => x.id === +b.dataset.wp); await api('PUT', '/api/admin/posts/' + p.id, { ...p, pinned: !p.pinned }).catch(e => toast(e.message)); RENDER.wall(); });
    $$('[data-wd]').forEach(b => b.onclick = async () => { if (!confirm('Удалить пост?')) return; await api('DELETE', '/api/admin/posts/' + b.dataset.wd); RENDER.wall(); toast('Пост удалён'); });
  };

  /* ---------- ПОДПИСЧИКИ ---------- */
  RENDER.followers = async () => {
    const el = $('[data-p=followers]'); el.innerHTML = '<div class="empty">Загружаю…</div>'; let L;
    try { L = await api('GET', '/api/admin/ra-followers'); } catch (e) { try { L = (await api('GET', '/api/admin/followers')).map(f => ({ kind: f.user_id ? 'account' : 'quick', ...f, login: (f.source || '').startsWith('@') ? f.source.slice(1) : '', id: f.user_id })); } catch (x) { el.innerHTML = '<div class="empty">Нет связи</div>'; return; } }
    const draw = () => { const q = ($('#fq') && $('#fq').value.trim().toLowerCase()) || '', k = ST.fk || 'all', F = L.filter(f => (k === 'all' || f.kind === k) && (!q || [f.name, f.login, f.contact].join(' ').toLowerCase().includes(q)));
      $('#fl').innerHTML = F.map(f => { const l = contactLink(f.contact); return `<div class="li">${ava(f)}<span class="sp"><b>${esc(f.name || f.login || f.contact)}</b><span>${f.kind === 'account' ? '@' + esc(f.login) + ' · аккаунт' : 'быстрая подписка' + (f.source ? ' · ' + esc(f.source) : '')} · ${ago(f.at)}</span></span>${l ? `<a class="btn sm" href="${esc(l)}" target="_blank">${contactIcon(f.contact)}</a>` : ''}${f.kind === 'account' && f.id ? `<button class="btn sm" data-ou="${f.id}">Профиль</button>` : ''}</div>`; }).join('') || '<div class="empty">Никого</div>';
      $$('[data-ou]').forEach(b => b.onclick = () => P.openUserFull(+b.dataset.ou)); };
    const acc = L.filter(f => f.kind === 'account').length;
    el.innerHTML = `<div class="kpi" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="hot"><b>${L.length}</b><span>всего подписчиков</span></div><div><b>${acc}</b><span>с аккаунтом</span></div><div><b>${L.length - acc}</b><span>быстрая подписка</span></div></div>
     <div class="srch"><input class="f" id="fq" placeholder="Имя, логин или контакт"></div><div class="chips" style="margin-bottom:10px">${[['all', 'Все'], ['account', 'Аккаунты'], ['quick', 'Быстрые']].map(([k, n]) => `<button class="chip${(ST.fk || 'all') === k ? ' on' : ''}" data-fk="${k}">${n}</button>`).join('')}</div><div class="list" id="fl"></div>`;
    $('#fq').oninput = draw; $$('[data-fk]').forEach(b => b.onclick = () => { ST.fk = b.dataset.fk; $$('[data-fk]').forEach(x => x.classList.toggle('on', x === b)); draw(); }); draw();
  };

  /* ---------- ПРОДУКТЫ (показываются на странице Александра) ---------- */
  const DEF_PROD = [{ em: '🧬', n: 'Разбор по дате рождения', d: 'Четыре числа личности, сильные стороны, тормоза и прогноз на год', price: '', tag: 'Хит' }, { em: '💞', n: 'Разбор пары', d: 'Совместимость, как вы спорите и на чём строить союз', price: '', tag: '' }, { em: '🎯', n: 'Личная консультация', d: 'Час с Александром: запрос, разбор, план действий', price: '', tag: 'Премиум' }, { em: '🏢', n: 'Диагностика команды', d: 'Профайлинг сотрудников и кандидатов для бизнеса', price: '', tag: '' }, { em: '🎓', n: 'Обучение системе РаДар', d: 'Научись читать людей по цифрам и лицу сам', price: '', tag: 'Скоро' }];
  RENDER.products = () => {
    const el = $('[data-p=products]'), pr = (ST.pub && ST.pub.profile) || {}; let L = JSON.parse(JSON.stringify(pr.products && pr.products.length ? pr.products : DEF_PROD));
    const draw = () => { el.innerHTML = `<div class="card"><h3 style="font-size:20px">Продукты на твоей странице</h3><p class="note">Карточки во вкладке «Продукты». Кнопка ведёт по ссылке или в твой Telegram.</p></div>
      ${L.map((p, i) => `<div class="qe"><div class="h"><b>${i + 1}</b><span class="sp"></span><button class="btn sm" data-pu="${i}" ${i ? '' : 'disabled'}>↑</button><button class="btn sm bad" data-pd="${i}">✕</button></div>
        <div class="row"><input class="f" data-k="em" data-i="${i}" value="${esc(p.em || '')}" style="max-width:70px;text-align:center"><input class="f sp" data-k="n" data-i="${i}" value="${esc(p.n || '')}" placeholder="Название"></div>
        <textarea class="f" data-k="d" data-i="${i}" placeholder="Описание" style="margin-top:6px;min-height:60px">${esc(p.d || '')}</textarea>
        <div class="row" style="margin-top:6px"><input class="f sp" data-k="price" data-i="${i}" value="${esc(p.price || '')}" placeholder="Цена, например 150 $"><input class="f sp" data-k="tag" data-i="${i}" value="${esc(p.tag || '')}" placeholder="Метка: Хит / Новое / Скоро"></div>
        <input class="f" data-k="link" data-i="${i}" value="${esc(p.link || '')}" placeholder="Ссылка https://… (пусто — твой Telegram)" style="margin-top:6px"></div>`).join('')}
      <div class="row"><button class="btn" id="pA">＋ Продукт</button><span class="sp"></span><button class="btn pri" id="pS">Сохранить</button></div>`;
      $$('[data-k]').forEach(f => f.oninput = () => { L[+f.dataset.i][f.dataset.k] = f.value; });
      $$('[data-pd]').forEach(b => b.onclick = () => { L.splice(+b.dataset.pd, 1); draw(); });
      $$('[data-pu]').forEach(b => b.onclick = () => { const i = +b.dataset.pu; [L[i - 1], L[i]] = [L[i], L[i - 1]]; draw(); });
      $('#pA').onclick = () => { L.push({ em: '✦', n: '', d: '', price: '', tag: '' }); draw(); };
      $('#pS').onclick = async () => { try { await api('PUT', '/api/admin/profile', { products: L.filter(p => p.n.trim()).map(p => ({ em: p.em, n: p.n.trim(), d: (p.d || '').trim(), price: (p.price || '').trim(), tag: (p.tag || '').trim(), link: /^https:\/\//.test(p.link || '') ? p.link.trim() : '' })) }); ST.pub = await RA.pub(); toast('Продукты сохранены'); } catch (e) { toast(e.message); } }; };
    draw();
  };

  /* ---------- КОМАНДА И РОЛИ ---------- */
  RENDER.team = async () => {
    const el = $('[data-p=team]'); el.innerHTML = '<div class="empty">Загружаю…</div>'; let L = [];
    try { L = await api('GET', '/api/admin/users'); } catch (e) { el.innerHTML = '<div class="empty">Нет связи</div>'; return; }
    const mods = L.filter(u => u.role === 'moderator'), st = L.filter(u => u.status);
    el.innerHTML = `<div class="card"><h3 style="font-size:20px">Роли</h3><p class="note">Роль даёт человеку отдельный рабочий экран на платформе. <b>Модератор</b> видит ленту карточек тестов без контактов. Статус — это знак в профиле (эксперт, партнёр, VIP…).</p></div>
     <div class="card"><div class="k">Модераторы · ${mods.length}</div><div class="list" style="margin-top:8px">${mods.map(u => `<button class="li" data-ou="${u.id}">${ava(u)}<span class="sp"><b>${esc(u.name)}</b><span>@${esc(u.login)}</span></span>⛨</button>`).join('') || '<div class="empty" style="padding:10px">Пока никого. Выбери человека ниже и выдай роль.</div>'}</div></div>
     <div class="card"><div class="k">Со статусом · ${st.length}</div><div class="list" style="margin-top:8px">${st.map(u => `<button class="li" data-ou="${u.id}">${ava(u)}<span class="sp"><b>${esc(u.name)}</b><span>@${esc(u.login)}</span></span>${RA.badge(u.status)}</button>`).join('') || '<div class="empty" style="padding:10px">Статусов пока нет</div>'}</div></div>
     <div class="card"><div class="k">Выдать роль или статус</div><input class="f" id="tq" placeholder="Найти человека" style="margin-top:8px"><div class="list" id="tl" style="margin-top:8px"></div></div>`;
    const tl = () => { const q = $('#tq').value.trim().toLowerCase(); $('#tl').innerHTML = L.filter(u => !q || [u.name, u.login, u.contact].join(' ').toLowerCase().includes(q)).slice(0, 30).map(u => `<button class="li" data-ou="${u.id}">${ava(u)}<span class="sp"><b>${esc(u.name)}</b><span>@${esc(u.login)} · тестов ${u.tests}</span></span>›</button>`).join(''); $$('#tl [data-ou]').forEach(b => b.onclick = () => P.openUserFull(+b.dataset.ou)); };
    $('#tq').oninput = tl; tl(); $$('[data-ou]').forEach(b => b.onclick = () => P.openUserFull(+b.dataset.ou));
  };

  /* ---------- ДОСТУП И ПАРОЛИ ---------- */
  const resetPw = async (id, login) => { if (!confirm(`Выдать @${login} новый временный пароль? Старый перестанет работать, все входы сбросятся.`)) return;
    try { const r = await api('POST', `/api/admin/users/${id}/reset`, {}); const l = contactLink(r.contact), msg = `Привет! Новый пароль для РаДар: ${r.password}\nЛогин: ${r.login}\nВойди на ra-dar.club и смени пароль в настройках профиля.`;
      sheet(`<h2>Новый пароль</h2><p class="note">Передай человеку — сам пароль больше нигде не хранится.</p><div class="qbig" style="text-align:center;font-family:var(--num)">${esc(r.password)}</div><div class="row" style="margin-top:12px"><button class="btn pri" id="rpC">Скопировать сообщение</button>${l ? `<a class="btn" href="${esc(l)}" target="_blank">${contactIcon(r.contact)} Написать</a>` : ''}${r.email ? `<a class="btn" href="mailto:${esc(r.email)}?subject=${encodeURIComponent('Доступ к РаДар')}&body=${encodeURIComponent(msg)}">✉ Письмо</a>` : ''}<button class="btn" data-close>Готово</button></div>`, d => { d.querySelector('#rpC').onclick = () => navigator.clipboard.writeText(msg).then(() => toast('Скопировано')); });
      if (ST.tab === 'access') RENDER.access(); } catch (e) { toast(e.message); } };
  P.resetPw = resetPw;
  RENDER.access = async () => {
    const el = $('[data-p=access]'); el.innerHTML = '<div class="empty">Загружаю…</div>'; let L = [];
    try { L = await api('GET', '/api/admin/recovery'); } catch (e) { el.innerHTML = '<div class="empty">Раздел появится после обновления сервера</div>'; return; }
    const open = L.filter(r => !r.done); const b = $('#bdAcc'); if (b) { b.textContent = open.length; b.classList.toggle('hide', !open.length); }
    el.innerHTML = `<div class="card"><h3 style="font-size:20px">Как люди восстанавливают доступ</h3><p class="note">1) Сами — по контрольному слову, которое задали в настройках профиля. 2) Если слова нет — оставляют заявку, она приходит сюда. Ты выдаёшь временный пароль и отправляешь его в Telegram, WhatsApp или на почту.</p></div>
     <div class="k" style="margin:14px 4px 8px">Заявки · ${open.length} новых</div><div class="list">${L.map(r => { const c = r.contact || r.ucontact, l = contactLink(c); return `<div class="li" style="${r.done ? 'opacity:.55' : ''}"><i>${r.done ? '✓' : '🔑'}</i><span class="sp"><b>${esc(r.name || r.login)} ${r.uid ? `<span style="color:var(--mu);font-weight:600">@${esc(r.login)}</span>` : '<span style="color:var(--bad);font-weight:700">аккаунт не найден</span>'}</b><span>${ago(r.at)}${c ? ' · ' + esc(c) : ''}${r.email ? ' · ' + esc(r.email) : ''}${r.note ? ' · ' + esc(r.note) : ''}</span></span>${l ? `<a class="btn sm" href="${esc(l)}" target="_blank">${contactIcon(c)}</a>` : ''}${r.uid && !r.done ? `<button class="btn sm pri" data-rr="${r.uid}" data-rl="${esc(r.login)}">Новый пароль</button>` : ''}${!r.done ? `<button class="btn sm" data-rd="${r.id}">Закрыть</button>` : ''}</div>`; }).join('') || '<div class="empty">Заявок нет</div>'}</div>`;
    $$('[data-rr]').forEach(x => x.onclick = () => resetPw(+x.dataset.rr, x.dataset.rl));
    $$('[data-rd]').forEach(x => x.onclick = async () => { await api('POST', `/api/admin/recovery/${x.dataset.rd}/done`, {}); RENDER.access(); });
  };

  /* ---------- ПОЛНЫЙ ПРОФИЛЬ ЧЕЛОВЕКА ---------- */
  P.openUserFull = async id => {
    let u; try { u = await api('GET', `/api/admin/users/${id}/full`); } catch (e) { try { u = await api('GET', '/api/admin/users/' + id); } catch (x) { toast('Не загрузилось'); return; } }
    const link = contactLink(u.contact), list = (L, empty) => (L || []).length ? `<div class="chips" style="flex-wrap:wrap;margin-top:6px">${L.map(x => `<button class="chip" data-ou="${x.id}">${esc(x.name || x.login)} @${esc(x.login)}</button>`).join('')}</div>` : `<p class="note">${empty}</p>`;
    sheet(`<div class="row">${ava(u, 72)}<div class="sp"><h2>${esc(u.name)} ${u.arch && window.RAEmblem ? RAEmblem(u.arch, 28) : ''}</h2><div style="color:var(--mu);font-size:14px">@${esc(u.login)}${u.city ? ' · ' + esc(u.city) : ''} · с ${new Date(u.at).toLocaleDateString('ru-RU')}${u.seen ? ' · был ' + ago(u.seen) : ''}${u.private ? ' · 🔒 закрытый' : ''}</div><div style="margin-top:6px" id="uSt">${RA.badge(u.status)}${u.role === 'moderator' ? ' ' + RA.badge('moderator') : ''}</div></div><button class="btn sm" data-close>✕</button></div>
      ${u.bio ? `<p style="font-size:14px">${esc(u.bio)}</p>` : ''}
      <div class="ustat"><div><b>${(u.results || []).length}</b><span>тестов</span></div><div><b>${(u.followers || []).length}</b><span>подписчиков</span></div><div><b>${(u.following || []).length}</b><span>подписок</span></div><div><b>${u.likesIn ?? 0}</b><span>♥ получил</span></div><div><b>${u.views ?? 0}</b><span>просмотров</span></div><div><b>${u.msgs ?? 0}</b><span>сообщений</span></div><div><b>${u.followsRa ? '✓' : '—'}</b><span>подписан на Ра</span></div><div><b>${u.sessions ?? 0}</b><span>входов</span></div></div>
      <div class="row" style="margin:8px 0 12px">${link ? `<a class="btn pri" href="${esc(link)}" target="_blank">${contactIcon(u.contact)} ${esc(u.contact)}</a>` : ''}${u.email ? `<a class="btn" href="mailto:${esc(u.email)}">✉ ${esc(u.email)}</a>` : ''}<a class="btn" href="u?l=${esc(u.login)}" target="_blank">Публичный профиль ↗</a></div>
      ${u.offer || u.seek || (u.skills || []).length || (u.links || []).length ? `<div class="card"><div class="k">Витрина профиля</div>${u.offer ? `<p style="margin:6px 0;font-size:14px"><b>Предлагает:</b> ${esc(u.offer)}</p>` : ''}${u.seek ? `<p style="margin:6px 0;font-size:14px"><b>Ищет:</b> ${esc(u.seek)}</p>` : ''}${(u.skills || []).length ? `<div class="chips" style="flex-wrap:wrap">${u.skills.map(s => `<span class="chip">${esc(s)}</span>`).join('')}</div>` : ''}${(u.links || []).length ? `<div class="row" style="margin-top:8px">${u.links.map(l => `<a class="btn sm" href="${esc(l.u)}" target="_blank" rel="noopener">${esc(l.t || 'Ссылка')} ↗</a>`).join('')}</div>` : ''}</div>` : ''}
      ${u.cab ? `<div class="card"><div class="k">Личный кабинет</div><p style="margin:6px 0;font-size:14px">${u.cab.profile ? `${esc(u.cab.profile.name || '')}${u.cab.profile.birth ? ' · дата: ' + esc(u.cab.profile.birth) : ''}${u.cab.profile.city ? ' · ' + esc(u.cab.profile.city) : ''}` : 'Профиль не заполнен'} · бизнесов: ${u.cab.businesses} · челленджей: ${u.cab.challenges}</p>${u.cab.profile && u.cab.profile.about ? `<p class="note">${esc(u.cab.profile.about)}</p>` : ''}</div>` : ''}
      <div class="card"><div class="k">Подписчики</div>${list(u.followers, 'Пока нет')}<div class="k" style="margin-top:10px">Подписки</div>${list(u.following, 'Ни на кого не подписан')}</div>
      <div class="card"><div class="k">Роль</div><div class="chips" style="flex-wrap:wrap;margin-top:6px">${[['user', 'Участник'], ['moderator', '⛨ Модератор']].map(([k, n]) => `<button class="chip${(u.role || 'user') === k ? ' on' : ''}" data-ur="${k}">${n}</button>`).join('')}</div>
       <div class="k" style="margin-top:12px">Статус</div><div class="chips" style="flex-wrap:wrap;margin-top:6px"><button class="chip${!u.status ? ' on' : ''}" data-us="">Без статуса</button>${Object.entries(RA.STATUS).filter(([k]) => k !== 'author').map(([k, v]) => `<button class="chip${u.status === k ? ' on' : ''}" data-us="${k}">${v[1]} ${v[0]}</button>`).join('')}</div></div>
      <div class="card"><div class="k">Тесты · ${(u.results || []).length}</div><div class="feed" style="margin-top:8px">${(u.results || []).map(r => P.rc({ ...r, name: r.pack_title, packTitle: new Date(r.at).toLocaleDateString('ru-RU') })).join('') || '<div class="empty">Ещё не проходил</div>'}</div></div>
      <div class="row"><button class="btn sm" id="uRp">🔑 Новый пароль</button><button class="btn sm" id="uLo">Выйти со всех устройств</button><span class="sp"></span><button class="btn sm bad" id="uDel">Удалить аккаунт</button></div>`, (d, close) => {
      d.querySelectorAll('[data-us]').forEach(b => b.onclick = async () => { try { const r = await api('PATCH', '/api/admin/users/' + id, { status: b.dataset.us }); d.querySelectorAll('[data-us]').forEach(x => x.classList.toggle('on', x === b)); d.querySelector('#uSt').innerHTML = RA.badge(r.status); toast(r.status ? 'Статус выдан' : 'Статус снят'); } catch (e) { toast(e.message); } });
      d.querySelectorAll('[data-ur]').forEach(b => b.onclick = async () => { try { await api('PATCH', '/api/admin/users/' + id, { role: b.dataset.ur }); d.querySelectorAll('[data-ur]').forEach(x => x.classList.toggle('on', x === b)); toast(b.dataset.ur === 'moderator' ? 'Права модератора выданы' : 'Права сняты'); } catch (e) { toast(e.message); } });
      d.querySelectorAll('[data-ou]').forEach(b => b.onclick = () => { close(); P.openUserFull(+b.dataset.ou); });
      d.querySelectorAll('.rc').forEach(b => b.onclick = () => { close(); openResult(+b.dataset.id); });
      d.querySelector('#uRp').onclick = () => resetPw(id, u.login);
      d.querySelector('#uLo').onclick = async () => { await api('POST', `/api/admin/users/${id}/logout`, {}).catch(e => toast(e.message)); toast('Все входы сброшены'); };
      d.querySelector('#uDel').onclick = async () => { if (!confirm('Удалить аккаунт @' + u.login + '? Карточки тестов останутся.')) return; await api('DELETE', '/api/admin/users/' + id); close(); toast('Аккаунт удалён'); if (RENDER[ST.tab]) RENDER[ST.tab](); };
    });
  };

  /* ---------- МЕНЮ ВСЕХ РАЗДЕЛОВ (телефон) ---------- */
  const DESC = { live: 'Вопросы, QR, оверлей, живая лента', wall: 'Посты для подписчиков', people: 'Карточки тестов и аккаунты', followers: 'Кто подписан на тебя', stats: '12 видов аналитики', packs: 'Свои вопросы и темы', products: 'Карточки на твоей странице', team: 'Модераторы и статусы', access: 'Заявки и новые пароли', more: 'Объявление, новости, профиль' };
  RENDER.menu = () => { const el = $('[data-p=menu]'); el.innerHTML = `<div class="mgrid">${$$('.tabs [data-t]').filter(b => b.dataset.t !== 'menu').map(b => `<button data-mg="${b.dataset.t}">${b.querySelector('svg').outerHTML}<b>${b.querySelector('span').textContent}</b><small>${DESC[b.dataset.t] || ''}</small></button>`).join('')}</div>`; $$('[data-mg]').forEach(b => b.onclick = () => P.go(b.dataset.mg)); };

  // новые заявки на доступ — счётчик в меню
  setTimeout(() => { if (P.LS.get('ra-admin-token', '')) api('GET', '/api/admin/recovery').then(L => { const n = L.filter(r => !r.done).length, b = $('#bdAcc'); if (b) { b.textContent = n; b.classList.toggle('hide', !n); } }).catch(() => {}); }, 2500);
})();
