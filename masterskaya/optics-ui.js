/* Мастерская Тишины — интерфейс оптического стола «Свет и радуга». */
(() => {
  const O = window.M_OPTICS, U = window.__ui, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)]
  const TAU = Math.PI * 2, D2R = Math.PI / 180, esc = U.esc
  const cv = $('#ocv'), cx = cv.getContext('2d')
  let LVo = null, LI = -1, WS = null, items = [], inv = {}, sel = null, selType = null, ptr = null, hint = false, holdT = 0, won = false, K = 40, ox = 0, oy = 0, VW = 300, VH = 300, DPR = 1, T = null, alive = false
  const FREE = { id: 'ofree', t: 'Свободный стол', items: [{ t: 'src', id: 'S', x: 1.5, y: 5, a: 0, col: null }], goals: [], sol: [], inv: null, story: 'Свободный стол: ставь источники, зеркала, призмы и кристаллы как хочешь.', intro: 'Нажми на деталь внизу, потом на стол. Любую деталь можно двигать и поворачивать. Источник: нажми на него, чтобы сменить цвет.' }
  const key = () => WS ? 'iit-opt-ws-' + WS : 'iit-opt-b-' + LVo.id
  function open(i, ws) {
    LI = i; WS = ws || null; LVo = i >= 0 ? O.OL[i] : Object.assign({}, FREE, { t: ws ? ((U.PROG.ws || []).find(w => w.id === ws) || {}).name || FREE.t : FREE.t })
    items = LVo.items.map(it => Object.assign({}, it))
    inv = LVo.inv ? Object.assign({}, LVo.inv) : null; hint = false; won = false; holdT = 0; sel = null; selType = null
    const saved = U.LS.get(key(), null)
    if (saved && saved.items) { items = saved.items; hint = !!saved.hint; if (inv) items.filter(it => it.placed).forEach(it => { if (inv[it.t] != null) inv[it.t]-- }) }
    $$('.screen').forEach(x => x.classList.remove('on')); $('#optics').classList.add('on')
    $('#oCh').textContent = i >= 0 ? 'Свет и радуга · опыт ' + LVo.n + ' из ' + O.OL.length : 'Свободный стол'
    $('#oT').textContent = LVo.t; $('#oWrap').classList.remove('d3')
    fit(); renderTray(); renderCtl(); goals([]); alive = true; requestAnimationFrame(frame)
    if (i >= 0 && !U.PROG.lv[LVo.id]) intro(); else if (i < 0 && !saved) intro()
  }
  const persist = () => U.LS.set(key(), { items, hint })
  function intro() {
    U.modal('mIntro', `<div class="k" style="color:#8a63e8">${LI >= 0 ? 'Свет и радуга · ' + LVo.n : 'Оптический стол'}</div><h2>${esc(LVo.t)}</h2>${U.say(esc(LVo.story || ''), '', 'max')}<p>${esc(LVo.intro || '')}</p>${LVo.goals.length ? `<ul>${LVo.goals.map(g => `<li>🎯 ${esc(g.txt)}</li>`).join('')}</ul>` : ''}<div class="row"><button class="pri" data-close>Включить свет</button></div>`)
  }
  $('#oInfo').onclick = intro
  $('#oHint').onclick = () => { if (LI < 0) return; hint = true; persist(); U.modal('mIntro', `<div class="k">Подсказка</div><h2>${esc(LVo.t)}</h2><p>${esc(LVo.hint || '')}</p><p style="color:var(--mute);font-size:13.5px">С подсказкой третья звезда не даётся.</p><div class="row"><button class="pri" data-close>Понятно</button></div>`) }
  $('#oReset').onclick = () => { if (!confirm('Убрать все свои детали и начать опыт заново?')) return; try { localStorage.removeItem(key()) } catch {} open(LI, WS) }
  $('#oBack').onclick = () => { alive = false; U.goHome(WS ? 'sand' : 'light') }
  $('#o3d').onclick = () => { $('#oWrap').classList.toggle('d3'); U.SND.click() }
  /* ---------- размеры ---------- */
  function fit() { const r = $('#oWrap').getBoundingClientRect(); if (!r.width) return; VW = r.width; VH = r.height; DPR = Math.min(devicePixelRatio || 1, 2.5); cv.width = VW * DPR; cv.height = VH * DPR; cv.style.width = VW + 'px'; cv.style.height = VH + 'px'; K = Math.min((VW - 20) / O.TW, (VH - 20) / O.TH); ox = (VW - O.TW * K) / 2; oy = (VH - O.TH * K) / 2 }
  addEventListener('resize', () => { if (alive) fit() }); new ResizeObserver(() => { if (alive) fit() }).observe($('#oWrap'))
  /* ---------- склад ---------- */
  const TYPES = ['mir', 'spl', 'pri', 'src', 'tgt', 'ring', 'blk']
  function renderTray() {
    const types = inv ? Object.keys(inv) : TYPES
    $('#oTray').innerHTML = types.map(t => `<button class="it ${selType === t ? 'sel' : ''} ${inv && !inv[t] ? 'zero' : ''}" data-t="${t}"><canvas width="88" height="88"></canvas><span>${esc(O.ITEM[t].n)}</span>${inv ? `<em>${inv[t]}</em>` : ''}</button>`).join('') || '<div style="color:var(--mute);font-size:13px;padding:12px 6px">Здесь нужно только поворачивать — нажми на зеркало.</div>'
    $$('#oTray .it').forEach(b => { const c = b.querySelector('canvas').getContext('2d'); c.scale(88 / 3.2, 88 / 3.2); c.translate(1.6, 1.6); drawItem(c, Object.assign({ t: b.dataset.t, x: 0, y: 0, a: b.dataset.t === 'pri' ? 0 : -45, w: 1, h: 1, col: null }, b.dataset.t === 'blk' ? { x: -.5, y: -.5 } : {}), 1, false, true)
      b.onclick = () => { selType = selType === b.dataset.t ? null : b.dataset.t; sel = null; renderTray(); renderCtl(); mode(selType ? 'Нажми на стол, чтобы поставить: ' + O.ITEM[selType].n : '') } })
  }
  function renderCtl() {
    const el = $('#oCtl')
    if (!sel) { el.classList.remove('on'); el.innerHTML = ''; return }
    const rot = !sel.fixed || sel.rot, t = sel.t
    el.innerHTML = (rot && t !== 'tgt' && t !== 'ring' && t !== 'blk' ? `<button data-d="-15">⟲15°</button><button data-d="-1">−1°</button><b>${Math.round(((sel.a % 360) + 360) % 360)}°</b><button data-d="1">+1°</button><button data-d="15">15°⟳</button>` : `<b style="font-size:15px;min-width:0">${esc(O.ITEM[t].n)}</b>`) + (t === 'src' && !sel.fixed ? '<button data-col>Цвет</button>' : '') + (!sel.fixed ? '<button data-del>Убрать</button>' : '')
    el.classList.add('on')
    $$('#oCtl [data-d]').forEach(b => b.onclick = () => { sel.a = ((sel.a + +b.dataset.d) % 360 + 360) % 360; U.SND.click(); persist(); renderCtl() })
    const del = $('#oCtl [data-del]'); if (del) del.onclick = () => { items = items.filter(x => x !== sel); if (inv && inv[sel.t] != null) inv[sel.t]++; sel = null; persist(); renderTray(); renderCtl() }
    const col = $('#oCtl [data-col]'); if (col) col.onclick = () => { sel.col = sel.col == null ? 0 : sel.col >= 6 ? null : sel.col + 1; persist(); renderCtl() }
  }
  let mT = 0; function mode(t) { const m = $('#oMode'); if (!t) { m.classList.remove('on'); return } m.textContent = t; m.classList.add('on'); clearTimeout(mT); mT = setTimeout(() => m.classList.remove('on'), 3500) }
  function goals(res) { $('#ogoals').innerHTML = LVo.goals.map((g, i) => `<div class="gl ${res[i] ? 'ok' : ''}"><i>${res[i] ? '✓' : ''}</i>${esc(g.txt)}</div>`).join('') + (LI >= 0 ? `<div class="gl"><i>★</i>${items.filter(i => i.placed).length} / ${LVo.par}</div>` : '') }
  /* ---------- ввод ---------- */
  const toW = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - ox) / K, (e.clientY - r.top - oy) / K] }
  const handle = it => [it.x + Math.cos(it.a * D2R) * 1.25, it.y + Math.sin(it.a * D2R) * 1.25]
  function hitItem(x, y) { return items.slice().reverse().find(it => { if (it.t === 'blk') return x >= it.x && x <= it.x + it.w && y >= it.y && y <= it.y + it.h; return Math.hypot(x - it.x, y - it.y) < (it.t === 'pri' ? 1 : .6) }) }
  cv.addEventListener('pointerdown', e => {
    if ($('#oWrap').classList.contains('d3')) { $('#oWrap').classList.remove('d3'); return }
    U.ac(); cv.setPointerCapture(e.pointerId); const [x, y] = toW(e); ptr = { x, y, sx: e.clientX, sy: e.clientY, moved: false }
    if (sel && (!sel.fixed || sel.rot) && !['tgt', 'ring', 'blk'].includes(sel.t)) { const [hx, hy] = handle(sel); if (Math.hypot(x - hx, y - hy) < .55) { ptr.rot = sel; return } }
    const it = hitItem(x, y); if (it) { ptr.it = it; if (!it.fixed) ptr.drag = { it, dx: x - it.x, dy: y - it.y } }
  })
  cv.addEventListener('pointermove', e => {
    if (!ptr) return; const [x, y] = toW(e); if (Math.hypot(e.clientX - ptr.sx, e.clientY - ptr.sy) > 6) ptr.moved = true
    if (ptr.rot) { const a = Math.atan2(y - ptr.rot.y, x - ptr.rot.x) / D2R; ptr.rot.a = Math.round(((a % 360) + 360) % 360); renderCtl(); return }
    if (ptr.drag && ptr.moved) { const it = ptr.drag.it; it.x = Math.round(Math.max(.3, Math.min(O.TW - .3, x - ptr.drag.dx)) * 10) / 10; it.y = Math.round(Math.max(.3, Math.min(O.TH - .3, y - ptr.drag.dy)) * 10) / 10; sel = it }
  })
  cv.addEventListener('pointerup', e => {
    const p = ptr; ptr = null; if (!p) return
    if (p.rot || (p.drag && p.moved)) { persist(); renderCtl(); return }
    const [x, y] = toW(e)
    if (p.it) { if (p.it.t === 'src' && !p.it.fixed && sel === p.it) { p.it.col = p.it.col == null ? 0 : p.it.col >= 6 ? null : p.it.col + 1; persist() } sel = (!p.it.fixed || p.it.rot) ? p.it : null; if (p.it.fixed && !p.it.rot) mode(O.ITEM[p.it.t].d); else mode(p.it.rot && p.it.fixed ? 'Это зеркало закреплено, но поворачивается: кнопки внизу или круглая ручка' : 'Тяни, чтобы двигать · ручка — поворот'); renderCtl(); U.SND.click(); return }
    if (selType && x > 0 && y > 0 && x < O.TW && y < O.TH) {
      if (inv && !inv[selType]) { U.toastMsg('📦', 'Таких деталей больше нет'); return }
      const it = { t: selType, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, a: selType === 'pri' ? 0 : 45, placed: 1, col: null, id: 'p' + Date.now() }
      if (selType === 'blk') Object.assign(it, { w: 1, h: 1, x: Math.round(x - .5), y: Math.round(y - .5) })
      if (selType === 'tgt' || selType === 'ring') it.id = 'u' + Date.now()
      items.push(it); if (inv) inv[selType]--; sel = it; if (inv && !inv[selType]) selType = null
      U.SND.click(); persist(); renderTray(); renderCtl(); return
    }
    sel = null; renderCtl()
  })
  cv.addEventListener('wheel', e => { if (!sel || (sel.fixed && !sel.rot)) return; e.preventDefault(); sel.a = ((sel.a + (e.deltaY > 0 ? 1 : -1)) % 360 + 360) % 360; persist(); renderCtl() }, { passive: false })
  /* ---------- рисование ---------- */
  function drawItem(c, it, k, hot, icon) {
    c.save()
    if (it.t === 'mir' || it.t === 'spl') {
      const L = O.ITEM[it.t].L; c.translate(it.x, it.y); c.rotate(it.a * D2R)
      const g = c.createLinearGradient(-L / 2, 0, L / 2, 0); g.addColorStop(0, it.t === 'mir' ? '#b9c8e6' : '#9fe0ff'); g.addColorStop(.5, '#ffffff'); g.addColorStop(1, it.t === 'mir' ? '#8ea2c8' : '#6fc8ee')
      c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-L / 2, .02, L, .14)
      c.strokeStyle = g; c.lineWidth = it.t === 'mir' ? .13 : .09; c.lineCap = 'round'; if (it.t === 'spl') c.globalAlpha = .8; c.beginPath(); c.moveTo(-L / 2, 0); c.lineTo(L / 2, 0); c.stroke(); c.globalAlpha = 1
      if (it.t === 'mir') { c.strokeStyle = 'rgba(40,50,80,.8)'; c.lineWidth = .02; for (let x = -L / 2 + .05; x < L / 2; x += .12) { c.beginPath(); c.moveTo(x, .07); c.lineTo(x + .08, .16); c.stroke() } }
    } else if (it.t === 'pri') {
      const P = O.triOf(it); c.beginPath(); P.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath()
      const g = c.createLinearGradient(it.x - 1, it.y - 1, it.x + 1, it.y + 1); g.addColorStop(0, 'rgba(200,230,255,.35)'); g.addColorStop(1, 'rgba(160,140,255,.22)'); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(220,235,255,.9)'; c.lineWidth = .04; c.stroke()
    } else if (it.t === 'src') {
      c.translate(it.x, it.y); c.rotate(it.a * D2R); c.fillStyle = '#2a2f45'; c.fillRect(-.45, -.2, .7, .4); c.fillStyle = '#c98a55'; c.fillRect(-.45, -.2, .1, .4); c.fillStyle = it.col == null ? '#fff' : O.COLS[it.col]; c.shadowColor = c.fillStyle; c.shadowBlur = icon ? 0 : 14; c.beginPath(); c.arc(.28, 0, .12, 0, TAU); c.fill()
    } else if (it.t === 'tgt') {
      c.translate(it.x, it.y); if (it.r) c.scale(it.r / .45 * 1.3, it.r / .45 * 1.3); const col = it.col == null ? '#ffffff' : O.COLS[it.col]
      if (hot) { const g = c.createRadialGradient(0, 0, 0, 0, 0, 1.1); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = .55; c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1.1, 0, TAU); c.fill(); c.globalAlpha = 1 }
      c.fillStyle = hot ? col : 'rgba(255,255,255,.08)'; c.strokeStyle = col; c.lineWidth = .05; c.beginPath(); c.moveTo(0, -.42); c.lineTo(.34, 0); c.lineTo(0, .42); c.lineTo(-.34, 0); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = .02; c.beginPath(); c.moveTo(-.34, 0); c.lineTo(.34, 0); c.moveTo(0, -.42); c.lineTo(0, .42); c.stroke()
    } else if (it.t === 'ring') {
      c.translate(it.x, it.y); c.strokeStyle = hot ? '#7cf0c8' : 'rgba(255,255,255,.45)'; c.lineWidth = .06; c.setLineDash([.12, .08]); c.beginPath(); c.arc(0, 0, .42, 0, TAU); c.stroke(); c.setLineDash([]); if (hot) { c.shadowColor = '#7cf0c8'; c.shadowBlur = 16; c.stroke() }
    } else if (it.t === 'blk') { c.fillStyle = '#20253a'; c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = .03; c.fillRect(it.x, it.y, it.w, it.h); c.strokeRect(it.x, it.y, it.w, it.h) }
    c.restore()
  }
  function draw(now) {
    const c = cx; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, VW, VH); c.setTransform(DPR * K, 0, 0, DPR * K, DPR * ox, DPR * oy)
    // стол: тёмная оптическая плита с отверстиями
    c.save(); c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 30 / K; const g = c.createLinearGradient(0, 0, O.TW, O.TH); g.addColorStop(0, '#1b2036'); g.addColorStop(1, '#0f1324'); c.fillStyle = g; c.beginPath(); c.roundRect ? c.roundRect(-.2, -.2, O.TW + .4, O.TH + .4, .4) : c.rect(-.2, -.2, O.TW + .4, O.TH + .4); c.fill(); c.restore()
    c.fillStyle = 'rgba(255,255,255,.07)'; for (let x = .5; x < O.TW; x += 1) for (let y = .5; y < O.TH; y += 1) { c.beginPath(); c.arc(x, y, .05, 0, TAU); c.fill() }
    // лучи
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'
    T.out.forEach(s => { const col = s.k < 0 ? '255,255,255' : hex(O.COLS[s.k]); [[.32, .10], [.12, .35], [.035, .95]].forEach(([w, a]) => { c.strokeStyle = `rgba(${col},${a * s.I})`; c.lineWidth = w; c.beginPath(); c.moveTo(s.x1, s.y1); c.lineTo(s.x2, s.y2); c.stroke() }) })
    c.restore()
    // углы отражения
    T.angles.forEach(a => { const show = sel && a.it === sel; c.fillStyle = 'rgba(255,255,255,.85)'; c.font = '600 .34px Onest, Inter'; c.textAlign = 'center'; c.fillText(Math.round(a.a) + '°', a.x + a.nx * .65, a.y + a.ny * .65 + .12); if (show) { c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = .025; c.setLineDash([.1, .1]); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(a.x + a.nx * 1.4, a.y + a.ny * 1.4); c.stroke(); c.setLineDash([]) } })
    // детали
    items.forEach(it => drawItem(c, it, 1, (it.t === 'tgt' && T.hits.has(it) && hitOk(it)) || (it.t === 'ring' && T.passes.has(it))))
    // выделение и ручка поворота
    if (sel) { c.strokeStyle = '#ffd27a'; c.lineWidth = .03; c.setLineDash([.12, .1]); c.beginPath(); c.arc(sel.x + (sel.t === 'blk' ? sel.w / 2 : 0), sel.y + (sel.t === 'blk' ? sel.h / 2 : 0), sel.t === 'pri' ? 1.15 : .85, 0, TAU); c.stroke(); c.setLineDash([])
      if ((!sel.fixed || sel.rot) && !['tgt', 'ring', 'blk'].includes(sel.t)) { const [hx, hy] = handle(sel); c.strokeStyle = 'rgba(255,210,122,.5)'; c.beginPath(); c.moveTo(sel.x, sel.y); c.lineTo(hx, hy); c.stroke(); c.fillStyle = '#ffd27a'; c.beginPath(); c.arc(hx, hy, .22, 0, TAU); c.fill(); c.fillStyle = '#1b2036'; c.font = '700 .26px Onest'; c.textAlign = 'center'; c.fillText('⟳', hx, hy + .09) } }
  }
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',')
  const hitOk = it => { const m = T.hits.get(it); return it.col == null ? true : m && m.has(it.col) }
  function frame(now) {
    if (!alive || !$('#optics').classList.contains('on')) { alive = false; return }
    T = O.trace(items); const res = O.goalsOk(LVo, items, T); if (Math.random() < .2) goals(res)
    if (LI >= 0 && res.length && res.every(Boolean) && !won) { holdT += 1 / 60; if (holdT > .7) win() } else if (!res.every(Boolean)) holdT = 0
    draw(now); requestAnimationFrame(frame)
  }
  function win() {
    won = true; goals(O.goalsOk(LVo, items, T))
    const used = items.filter(i => i.placed).length, st = 1 + (used <= LVo.par ? 1 : 0) + (hint ? 0 : 1), P = U.PROG, prev = (P.lv[LVo.id] || {}).stars || 0
    P.lv[LVo.id] = { stars: Math.max(prev, st), used }; U.saveProg(); U.unlock('optic'); if (LVo.id === 'o11') U.unlock('rainbow')
    U.SND.win && U.SND.win()
    const nx = O.OL[LI + 1]
    U.modal('mWin', `<div class="k" style="color:#8a63e8">Опыт удался · свет и радуга</div><h2>${esc(LVo.t)}</h2><div class="bigstars">${[0, 1, 2].map(k => `<span class="${k < st ? 'on' : ''}" style="animation-delay:${k * .18}s">★</span>`).join('')}</div>${U.say(esc(LVo.yay || ['Свет послушался! Ты нашёл его путь.', 'Точно в кристалл. Угол падения равен углу отражения — всегда.', 'Красиво. Свет — самый честный инструмент.'][LVo.n % 3]), '', 'max')}<ul class="fct"><li class="ok">✓ Кристаллы горят<b>★</b></li><li class="${used <= LVo.par ? 'ok' : ''}">${used <= LVo.par ? '✓' : '○'} Деталей: ${used} из ${LVo.par}<b>★</b></li><li class="${hint ? '' : 'ok'}">${hint ? '○' : '✓'} Без подсказки<b>★</b></li></ul><div class="row"><button data-close>Остаться</button>${nx ? '<button class="pri" id="oNext">Дальше →</button>' : '<button class="pri" id="oHome">К опытам</button>'}</div>`)
    const n = $('#oNext'); if (n) n.onclick = () => { U.closeModal('mWin'); open(LI + 1) }
    const h = $('#oHome'); if (h) h.onclick = () => { U.closeModal('mWin'); $('#oBack').click() }
  }
  window.OPTUI = { open, _sol: () => { (LVo.sol || []).forEach(s => { items.push(Object.assign({}, s, { placed: 1, id: 'p' + Math.random() })); if (inv) inv[s.t]-- }); items.forEach(i => { if (i.rot && i.sa != null) i.a = i.sa }); renderTray() } }
})()
