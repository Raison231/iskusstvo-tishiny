/* Мастерская Тишины — интерфейс, отрисовка, управление, цели и достижения. */
(() => {
  'use strict'
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)]
  const PD = window.M_PARTS, LV = window.M_LEVELS, CH = window.M_CHAPTERS, ACH = window.M_ACH, E = window.M_ENGINE, TW = window.M_TW || {}
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII']
  const THEMES = {
    light: { board1: '#fffaf1', board2: '#f7efe1', minor: 'rgba(204,140,74,.10)', major: 'rgba(204,140,74,.22)', spiral: 'rgba(204,116,58,.14)', tileTop: '#ffffff', tileBot: '#f3ece0', tileLine: 'rgba(120,88,48,.20)', tileHi: 'rgba(255,255,255,1)', shadow: 'rgba(120,84,40,.22)', label: 'rgba(70,52,34,.58)', dot: 'rgba(70,52,34,.32)', volt: '#b4671c', heat: 1, frame: 'rgba(120,88,48,.18)', len: '#8a5a2b', lenBg: 'rgba(255,250,241,.92)', wsh: 'rgba(120,80,40,.16)' },
    dark: { board1: '#1b2140', board2: '#141933', minor: 'rgba(160,180,255,.05)', major: 'rgba(160,180,255,.13)', spiral: 'rgba(255,205,120,.10)', tileTop: '#2c3560', tileBot: '#212849', tileLine: 'rgba(255,255,255,.12)', tileHi: 'rgba(255,255,255,.08)', shadow: 'rgba(0,0,0,.45)', label: 'rgba(255,255,255,.55)', dot: 'rgba(255,255,255,.3)', volt: '#ffd27a', heat: 1, frame: 'rgba(255,255,255,.08)', len: '#ffd9a8', lenBg: 'rgba(20,25,51,.9)', wsh: 'rgba(0,0,0,.4)' }
  }
  let THEME = (() => { try { return localStorage.getItem('iit-mast-theme') } catch { return null } })() || 'light', PAL = THEMES[THEME]
  function setTheme(t) { THEME = t; PAL = THEMES[t]; document.documentElement.dataset.theme = t; try { localStorage.setItem('iit-mast-theme', t) } catch {} const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'light' ? '#f6efe3' : '#10142a'; if (typeof G !== 'undefined' && G) renderTray(); if ($('#home').classList.contains('on')) renderHome() }
  document.documentElement.dataset.theme = THEME
  $$('.thm').forEach(b => b.onclick = () => setTheme(THEME === 'light' ? 'dark' : 'light'))
  const GRAN = ['', '', '', 'Мера', 'Опора', 'Поток', 'Гармония', 'Глубина', 'Сила', 'Тишина']
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  const TAU = Math.PI * 2

  /* ---------- сохранения ---------- */
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d } catch { return d } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } }
  const PROG = LS.get('iit-mast', { lv: {}, ach: {} }); PROG.lv = PROG.lv || {}; PROG.ach = PROG.ach || {}; PROG.gr = PROG.gr || {}; PROG.seen = PROG.seen || {}
  const saveProg = () => LS.set('iit-mast', PROG)

  /* ---------- звук ---------- */
  let AC = null, buzzOsc = null
  const ac = () => { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume() } catch {} return AC }
  function tone(f, d = 0.08, type = 'sine', vol = 0.07, slide = 0) { const a = ac(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, a.currentTime); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f + slide), a.currentTime + d); g.gain.setValueAtTime(vol, a.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + d); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + d + 0.02) }
  function noise(d = 0.2, vol = 0.12, f = 1200) { const a = ac(); if (!a) return; const L = Math.floor(a.sampleRate * d), b = a.createBuffer(1, L, a.sampleRate), x = b.getChannelData(0); for (let i = 0; i < L; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 2); const s = a.createBufferSource(); s.buffer = b; const fl = a.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f; const g = a.createGain(); g.gain.value = vol; s.connect(fl).connect(g).connect(a.destination); s.start() }
  const SND = { place: () => tone(520, 0.06, 'triangle', 0.06), wire: () => { tone(880, 0.05, 'sine', 0.05); setTimeout(() => tone(1320, 0.06, 'sine', 0.04), 50) }, del: () => tone(220, 0.1, 'triangle', 0.06, -80), run: () => tone(440, 0.15, 'sine', 0.06, 440), stop: () => tone(660, 0.12, 'sine', 0.05, -330), click: () => tone(1500, 0.03, 'square', 0.03), pop: () => { noise(0.5, 0.3, 500); tone(180, 0.3, 'sine', 0.12, -120) }, burn: () => noise(0.25, 0.2, 2500), win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.08), i * 110)), ach: () => [784, 1175].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'sine', 0.07), i * 90)), ignite: () => noise(0.3, 0.08, 3500) }
  function buzz(on) { const a = AC; if (!a) return; if (on && !buzzOsc) { const o = a.createOscillator(), g = a.createGain(); o.type = 'square'; o.frequency.value = 2400; g.gain.value = 0.025; o.connect(g).connect(a.destination); o.start(); buzzOsc = { o, g } } if (!on && buzzOsc) { buzzOsc.o.stop(); buzzOsc = null } }

  /* ---------- главное меню ---------- */
  const stars = id => (PROG.lv[id] && PROG.lv[id].stars) || 0
  const unlocked = i => i === 0 || LV[i].sandbox || !!PROG.lv[LV[i - 1].id] || !!PROG.lv[LV[i].id]
  function renderHome() {
    const lv = LV.filter(l => !l.sandbox), tot = lv.reduce((s, l) => s + stars(l.id), 0), gsum = lv.reduce((s, l) => s + (PROG.gr[l.id] || 0), 0), done = lv.filter(l => PROG.lv[l.id]).length
    $('#totStars').textContent = '★ ' + tot + ' / ' + lv.length * 3
    $('#hStats').innerHTML = `<div><b>${done}</b><small>из 108 глав</small></div><div><b>${gsum}</b><small>из 972 граней</small></div><div><b>${Object.keys(PROG.ach).length}</b><small>из ${ACH.length} наград</small></div>`
    const nextI = nextLevel()
    let h = ''
    CH.forEach((c, ci) => {
      const ls = LV.map((l, i) => [l, i]).filter(([l]) => l.ch === ci), dn = ls.filter(([l]) => PROG.lv[l.id]).length, open = unlocked(ls[0][1]), cur = LV[nextI] && LV[nextI].ch === ci
      h += `<section class="chp ${open ? '' : 'lock'} ${cur ? 'open' : ''} ${dn === c.n ? 'full' : ''}" style="--c:${c.c}" data-ci="${ci}"><header><div class="fib"><b>${c.n}</b><small>F</small></div><div class="ct"><b>${ROMAN[ci]} · ${esc(c.t)}</b><span>${esc(c.sub)}</span></div><div class="cp"><i style="width:${Math.round(dn / c.n * 100)}%"></i><small>${dn}/${c.n}</small></div></header>`
      h += `<div class="cbody"><div class="tools">${c.tools.map(t => `<span class="tchip" title="${esc(PD[t] ? PD[t].n : 'Магниты N52')}"><canvas data-t="${t}" width="64" height="64"></canvas>${open ? `<small>${esc(PD[t] ? PD[t].n : 'Магниты')}</small>` : '<small>?</small>'}</span>`).join('')}</div><div class="tiles">`
      ls.forEach(([l, i]) => { const st = stars(l.id), lk = !unlocked(i), gr = PROG.gr[l.id] || 0; h += `<button class="tl ${lk ? 'lock' : ''} ${PROG.lv[l.id] ? 'done' : ''} ${i === nextI ? 'next' : ''}" data-i="${i}"><i>${l.n}</i><b>${esc(l.t)}</b><span>${[0, 1, 2].map(k => k < st ? '<em>★</em>' : '★').join('')}</span>${gr ? `<u title="Грань прохождения">${gr}</u>` : ''}</button>` })
      h += '</div></div></section>'
    })
    $('#chaps').innerHTML = h
    $$('#chaps .chp header').forEach(hd => hd.onclick = () => { const sec = hd.parentElement; if (sec.classList.contains('lock')) { toastMsg('🔒', 'Глава откроется, когда пройдёшь предыдущую'); return } sec.classList.toggle('open') })
    $$('#chaps .tl').forEach(b => b.onclick = () => { const i = +b.dataset.i; if (!unlocked(i)) { toastMsg('🔒', 'Сначала пройди предыдущий уровень'); return } openLevel(i) })
    $$('#chaps canvas[data-t]').forEach(cv => toolIcon(cv, cv.dataset.t, !cv.closest('.chp').classList.contains('lock')))
    // шестерёнка
    let d = ''; for (let k = 0; k < 13; k++) { const a = k / 13 * TAU, a2 = (k + .5) / 13 * TAU; d += `M${50 + 30 * Math.cos(a)} ${50 + 30 * Math.sin(a)} L${50 + 38 * Math.cos(a + .1)} ${50 + 38 * Math.sin(a + .1)} L${50 + 38 * Math.cos(a2 - .1)} ${50 + 38 * Math.sin(a2 - .1)} L${50 + 30 * Math.cos(a2)} ${50 + 30 * Math.sin(a2)} ` }
    const cg = $('#tth'); if (cg) cg.setAttribute('d', d)
  }
  function nextLevel() { let i = LV.findIndex((l, k) => !l.sandbox && unlocked(k) && !PROG.lv[l.id]); return i < 0 ? 0 : i }
  function toolIcon(cv, t, open) {
    const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height)
    const k = cv.width / 44; c.scale(k, k)
    if (!open) { c.fillStyle = PAL.tileBot; rr(c, 4, 4, 36, 36, 10); c.fill(); c.fillStyle = '#5c6274'; c.font = '700 18px Inter'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', 22, 23); return }
    if (t === 'magnet') { drawMagnetIcon(c); return }
    const d = PD[t], s = 40 / Math.max(d.w, d.h); c.translate(22 - d.w * s / 2, 22 - d.h * s / 2); c.scale(s, s); drawPart(c, { type: t, r: 0, cfg: newPart(t, 0, 0).cfg, s: {} }, 0, true)
  }
  function toBook(n) { try { sessionStorage.setItem('iit-go', '1'); sessionStorage.setItem('iit-gch', String(n)); sessionStorage.setItem('iit-ret-url', 'masterskaya/'); sessionStorage.setItem('iit-ret-lbl', 'Мастерская') } catch {} location.href = '../' }
  $('#toGame').onclick = e => { e.preventDefault(); try { sessionStorage.setItem('iit-go', '1') } catch {} location.href = '../' }
  $('#hContinue').onclick = () => openLevel(nextLevel())
  $('#hSand').onclick = () => openLevel(LV.findIndex(l => l.sandbox))
  $('#hAch').onclick = () => showAch()

  /* ---------- уровень ---------- */
  let L = null, LI = 0, G = null // G — состояние доски
  let uidN = 1
  function newPart(type, x, y, r = 0, cfg = {}, fixed = false, id = '') {
    const d = PD[type], c = {}; for (const k in (d.cfg || {})) { if (k === 'mag') c.mag = new Array(12).fill(false); else c[k] = d.cfg[k].d }
    return { uid: uidN++, type, x, y, r, cfg: Object.assign(c, JSON.parse(JSON.stringify(cfg))), fixed, id }
  }
  function openLevel(i) {
    LI = i; L = LV[i]; stopRun(true)
    const saved = LS.get('iit-mast-b-' + L.id, null)
    G = { parts: [], wires: [], w: L.w, h: L.h, inv: L.inv ? JSON.parse(JSON.stringify(L.inv)) : null, hint: false, runs: 0, fails: 0 }
    if (saved && saved.parts) {
      uidN = 1 + Math.max(0, ...saved.parts.map(p => p.uid))
      G.parts = saved.parts.filter(p => PD[p.type]); G.wires = saved.wires || []; G.hint = !!saved.hint
      if (G.inv) { G.parts.filter(p => !p.fixed).forEach(p => { if (G.inv[p.type] != null) G.inv[p.type]-- }); G.parts.filter(p => p.type === 'rotor').forEach(p => { if (G.inv.magnet != null) G.inv.magnet -= (p.cfg.mag || []).filter(Boolean).length }) }
    } else L.fixed.forEach(f => G.parts.push(newPart(f[0], f[1], f[2], f[3], f[4], true, f[5])))
    $('#lvCh').textContent = L.sandbox ? 'Свободная сборка' : `Глава ${L.n} из 108 · ${CH[L.ch].t}`
    $('#lvT').textContent = L.t
    selType = null; selPart = null; wireMode = false; meterMode = false; pend = null
    $('#home').classList.remove('on'); $('#play').classList.add('on')
    UNDO.length = 0; G.log = null; renderTray(); renderGoals(); closeInsp(); syncBtns(); syncUndo(); fit(true); setMode(); renderLog()
    if (!L.sandbox && !PROG.seen[L.ch]) showChapter(L.ch, showIntro); else showIntro()
  }
  function persist() { if (!L) return; LS.set('iit-mast-b-' + L.id, { parts: G.parts.map(p => ({ uid: p.uid, type: p.type, x: p.x, y: p.y, r: p.r, cfg: p.cfg, fixed: p.fixed, id: p.id })), wires: G.wires, hint: G.hint }) }
  $('#bHome').onclick = () => { stopRun(true); $('#play').classList.remove('on'); $('#home').classList.add('on'); renderHome() }
  $('#bClear').onclick = () => { if (running) return; if (!confirm('Очистить доску и начать уровень заново?')) return; LS.set('iit-mast-b-' + L.id, null); try { localStorage.removeItem('iit-mast-b-' + L.id) } catch {} const h = G.hint; openLevel(LI); G.hint = h; closeModal('mIntro') }
  $('#bInfo').onclick = () => showIntro()
  $('#bHint').onclick = () => {
    G.hint = true; persist()
    modal('mIntro', `<div class="k">Подсказка</div><h2>${esc(L.t)}</h2><p>${esc(L.hint)}</p><p style="color:var(--mute);font-size:13.5px">С подсказкой третья звезда не даётся — но знание важнее звёзд.</p><div class="row"><button class="pri" data-close>Понятно</button></div>`)
  }
  const SPARK = '<svg class="spark" viewBox="0 0 40 40" aria-hidden="true"><defs><radialGradient id="sg" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff8d6"/><stop offset=".45" stop-color="#f2c464"/><stop offset="1" stop-color="#e0925a" stop-opacity="0"/></radialGradient></defs><circle cx="20" cy="20" r="18" fill="url(#sg)"/><path d="M20 6l3 10 10 4-10 4-3 10-3-10-10-4 10-4z" fill="#fff6cc"/><circle cx="16.5" cy="19" r="1.4" fill="#3a2508"/><circle cx="23.5" cy="19" r="1.4" fill="#3a2508"/><path d="M17 23.5q3 2.4 6 0" stroke="#3a2508" stroke-width="1.3" fill="none" stroke-linecap="round"/></svg>'
  const say = (txt, cls = '') => `<div class="say ${cls}">${SPARK}<div class="bub"><small>Искра</small>${txt}</div></div>`
  function showIntro() {
    const c = L.sandbox ? null : CH[L.ch]
    const nt = (L.tools || []).filter(t => PD[t])
    modal('mIntro', `<div class="k" style="color:${c ? c.c : 'var(--gold)'}">${L.sandbox ? 'Песочница' : 'Глава ' + L.n + ' из 108 · ' + esc(c.t)}</div><h2>${esc(L.t)}</h2>${L.story ? say(esc(L.story)) : ''}<p>${esc(L.intro)}</p>${nt.length ? `<div class="newt">${nt.map(t => `<span><canvas data-t="${t}" width="64" height="64"></canvas><b>Новинка: ${esc(PD[t].n)}</b><small>${esc(PD[t].d)}</small></span>`).join('')}</div>` : ''}${L.goals.length ? `<ul>${L.goals.map(g => `<li>🎯 ${esc(g.txt)}</li>`).join('')}${L.sep ? '<li>⛔ Цепи не соединять проводами между собой</li>' : ''}${L.use ? `<li>🔧 Обязательно задействуй: ${L.use.map(t => esc(PD[t].n)).join(', ')}</li>` : ''}</ul>` : ''}${L.sandbox ? '' : `<div class="facets9">Грань прохождения — до 9: цель (3) · норма деталей · без подсказки · с первого запуска · быстро · без сгоревших деталей · с мультиметром</div>`}<div class="row">${c ? `<button data-book="${L.book}">Глава ${L.book} в книге ↗</button>` : ''}<button class="pri" data-close>Поехали!</button></div>`)
    $$('#mIntroB canvas[data-t]').forEach(cv => toolIcon(cv, cv.dataset.t, true))
    const b = $('#mIntroB [data-book]'); if (b) b.onclick = () => toBook(+b.dataset.book)
  }
  function showChapter(ci, then) {
    const c = CH[ci]; PROG.seen[ci] = 1; saveProg()
    modal('mIntro', `<div class="chrev" style="--c:${c.c}"><div class="fibbig"><b>${c.n}</b><small>${ROMAN[ci]} глава · ${c.n} ${c.n === 1 ? 'уровень' : c.n < 5 ? 'уровня' : 'уровней'}</small></div><h2>${esc(c.t)}</h2>${say(esc(c.say), 'big')}<div class="k" style="margin:14px 0 8px">Новые инструменты</div><div class="revtools">${c.tools.map((t, k) => `<span style="animation-delay:${.15 + k * .09}s"><canvas data-t="${t}" width="72" height="72"></canvas><small>${esc(PD[t] ? PD[t].n : 'Магниты N52')}</small></span>`).join('')}</div><p class="fibnote">Главы растут по числам Фибоначчи: 1, 2, 3, 5, 8, 13, 21, 55 — вместе ровно 108, как глав в книге.</p><div class="row"><button class="pri" id="chGo">Открыть главу</button></div></div>`)
    $$('#mIntroB canvas[data-t]').forEach(cv => toolIcon(cv, cv.dataset.t, true))
    SND.ach(); $('#chGo').onclick = () => { closeModal('mIntro'); then && then() }
  }
  function modal(id, html) { const m = $('#' + id); $('#' + id + 'B').innerHTML = html; m.classList.add('on'); $$('#' + id + ' [data-close]').forEach(b => b.onclick = () => closeModal(id)); m.onclick = e => { if (e.target === m) closeModal(id) } }
  function closeModal(id) { $('#' + id).classList.remove('on') }

  /* ---------- склад деталей ---------- */
  let selType = null
  const avail = t => !G.inv ? Infinity : (G.inv[t] || 0)
  function trayTypes() { if (!G.inv) return Object.keys(PD); return Object.keys(G.inv).filter(t => PD[t]) }
  function renderTray() {
    const types = trayTypes(); let h = '', lastCat = ''
    const order = window.M_CATS
    types.sort((a, b) => order.indexOf(PD[a].cat) - order.indexOf(PD[b].cat))
    types.forEach(t => { const d = PD[t]; if (!G.inv && d.cat !== lastCat) { h += `<div class="catT">${esc(d.cat)}</div>`; lastCat = d.cat } const n = avail(t); h += `<button class="it ${selType === t ? 'sel' : ''} ${n === 0 ? 'zero' : ''}" data-t="${t}" aria-label="${esc(d.n)}"><canvas width="88" height="88"></canvas><span>${esc(d.n)}</span>${G.inv ? `<em>${n}</em>` : ''}</button>` })
    if (G.inv && G.inv.magnet != null) h += `<button class="it" data-t="magnet" aria-label="Неодимовые магниты"><canvas width="88" height="88"></canvas><span>Магниты N52</span><em>${G.inv.magnet}</em></button>`
    if (!types.length && !(G.inv && G.inv.magnet != null)) h = '<div style="color:var(--mute);font-size:13px;padding:10px 6px">Здесь только провода: коснись медной точки, потом другой.</div>'
    $('#tray').innerHTML = h
    $$('#tray .it').forEach(b => {
      const t = b.dataset.t, cv = b.querySelector('canvas'), c = cv.getContext('2d')
      if (t === 'magnet') { c.scale(2, 2); drawMagnetIcon(c) } else { const d = PD[t], s = 40 / Math.max(d.w, d.h); c.scale(2, 2); c.translate(22 - d.w * s / 2, 22 - d.h * s / 2); c.scale(s, s); drawPart(c, { type: t, r: 0, cfg: newPart(t, 0, 0).cfg, s: {} }, 0, true) }
      b.onclick = () => {
        if (running) return
        if (t === 'magnet') { const r = G.parts.find(p => p.type === 'rotor'); if (r) { selPart = r; openInsp(r) } else toastMsg('🧲', 'Магниты вставляются в ротор'); return }
        selType = selType === t ? null : t; wireMode = false; syncBtns(); renderTray(); setMode()
        if (selType) { const d = PD[t]; showInfo(d) }
      }
    })
  }
  function drawMagnetIcon(c) { c.save(); c.translate(22, 22); c.rotate(-0.5); const g = c.createLinearGradient(-12, 0, 12, 0); g.addColorStop(0, '#e2514a'); g.addColorStop(.5, '#e2514a'); g.addColorStop(.5, '#4a7be2'); g.addColorStop(1, '#4a7be2'); c.fillStyle = g; rr(c, -13, -7, 26, 14, 4); c.fill(); c.fillStyle = '#fff'; c.font = '700 8px Inter'; c.textAlign = 'center'; c.fillText('N', -7, 3); c.fillText('S', 7, 3); c.restore() }

  /* ---------- холст ---------- */
  const cv = $('#cv'), cx = cv.getContext('2d')
  let S = 60, DPR = 1
  let S0 = 60, zoom = 1, ox = 0, oy = 0, VW = 300, VH = 300
  function fit(reset) {
    if (!G) return
    const wrap = $('#boardWrap').getBoundingClientRect(); if (!wrap.width) return
    VW = wrap.width; VH = wrap.height; DPR = Math.min(devicePixelRatio || 1, 2.5)
    cv.width = Math.round(VW * DPR); cv.height = Math.round(VH * DPR); cv.style.width = VW + 'px'; cv.style.height = VH + 'px'
    S0 = Math.max(22, Math.min(110, Math.floor(Math.min((VW - 28) / G.w, (VH - 28) / G.h))))
    if (reset) zoom = 1
    S = S0 * zoom; ox = (VW - G.w * S) / 2; oy = (VH - G.h * S) / 2
  }
  function zoomAt(px, py, nz) { const wx = (px - ox) / S, wy = (py - oy) / S; zoom = Math.max(0.6, Math.min(3.5, nz)); S = S0 * zoom; ox = px - wx * S; oy = py - wy * S }
  addEventListener('resize', () => { fit() })
  new ResizeObserver(() => fit()).observe($('#boardWrap'))
  cv.addEventListener('wheel', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, zoom * Math.exp(-e.deltaY * 0.0015)) }, { passive: false })
  $('#zIn').onclick = () => zoomAt(VW / 2, VH / 2, zoom * 1.25); $('#zOut').onclick = () => zoomAt(VW / 2, VH / 2, zoom / 1.25); $('#zFit').onclick = () => fit(true)

  /* ---------- рисование ---------- */
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath() }
  function tile(c, w = 1, h = 1, tint) {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, THEME === 'dark' && tint ? tint : PAL.tileTop); g.addColorStop(1, PAL.tileBot)
    c.shadowColor = PAL.shadow; c.shadowBlur = 10; c.shadowOffsetY = 3
    rr(c, 0.08, 0.08, w - 0.16, h - 0.16, 0.16); c.fillStyle = g; c.fill(); c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0
    c.strokeStyle = PAL.tileLine; c.lineWidth = 0.025; c.stroke()
    if (THEME === 'light' && tint) { c.fillStyle = ({ '#23384a': '#5fa8d3', '#2a3245': '#d1a46a', '#33293f': '#a48cf0', '#2e2a3c': '#e0925a', '#262c3e': '#a0a8b8', '#2b3346': '#6fa8ff', '#2b3043': '#e9a84a', '#2a2436': '#ff6b6b', '#1e2534': '#7cc8f0' })[tint] || tint; c.globalAlpha = .55; rr(c, .2, .12, w - .4, .05, .02); c.fill(); c.globalAlpha = 1 }
    c.strokeStyle = PAL.tileHi; c.beginPath(); c.moveTo(0.22, 0.1); c.lineTo(w - 0.22, 0.1); c.stroke()
  }
  function leads(c, d) { c.strokeStyle = '#c98a55'; c.lineWidth = 0.05; c.lineCap = 'round'; (d.T || []).forEach(([u, v]) => { const cx0 = Math.min(Math.max(u, 0.2), d.w - 0.2), cy0 = Math.min(Math.max(v, 0.2), d.h - 0.2); c.beginPath(); c.moveTo(u, v); c.lineTo(u === 0 ? 0.22 : u === d.w ? d.w - 0.22 : u, v === 0 ? 0.22 : v === d.h ? d.h - 0.22 : v); c.stroke(); void cx0; void cy0 }) }
  function glow(c, x, y, r, col, a) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col.replace('A', a)); g.addColorStop(1, col.replace('A', 0)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill() }
  const BANDS = ['#111', '#7b4a2a', '#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa', '#9e9e9e', '#fff']
  function bandsFor(R) { const e = Math.floor(Math.log10(R)) - 1, d = Math.round(R / Math.pow(10, e)); return [Math.floor(d / 10), d % 10, e].map(x => BANDS[Math.max(0, Math.min(9, x))]) }
  // T — время для анимаций; icon — рисуем значок в складе
  function drawPart(c, p, T, icon) {
    const d = PD[p.type], s = p.s || {}, run = !icon && running
    c.lineJoin = 'round'; c.lineCap = 'round'
    switch (p.type) {
      case 'battery': { tile(c); leads(c, d); const g = c.createLinearGradient(0, .3, 0, .7); g.addColorStop(0, '#3a3f4c'); g.addColorStop(.5, '#1c1f27'); g.addColorStop(1, '#2c3039'); rr(c, .24, .32, .5, .36, .07); c.fillStyle = g; c.fill(); c.fillStyle = '#f2c464'; rr(c, .24, .32, .14, .36, .05); c.fill(); c.fillStyle = '#8d93a1'; rr(c, .74, .42, .05, .16, .02); c.fill(); c.fillStyle = '#2a1a04'; c.font = '700 .16px Inter'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('+', .31, .51); break }
      case 'solar': { tile(c); leads(c, d); const lit = s.lit || 0; const g = c.createLinearGradient(.2, .2, .8, .8); g.addColorStop(0, `rgb(${30 + lit * 60},${60 + lit * 80},${140 + lit * 80})`); g.addColorStop(1, '#10204a'); rr(c, .2, .22, .6, .56, .05); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(190,210,255,.35)'; c.lineWidth = .015; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(.2 + i * .15, .22); c.lineTo(.2 + i * .15, .78); c.stroke() } for (let j = 1; j < 3; j++) { c.beginPath(); c.moveTo(.2, .22 + j * .187); c.lineTo(.8, .22 + j * .187); c.stroke() } break }
      case 'lamp': { tile(c); leads(c, d); const br = Math.min(2, s.br || 0); if (run && br > 0.02 && !s.burned) glow(c, .5, .5, .5 + br * .35, 'rgba(255,214,130,A)', Math.min(.95, br * .7)); c.beginPath(); c.arc(.5, .48, .24, 0, TAU); const g = c.createRadialGradient(.45, .4, .02, .5, .48, .26); g.addColorStop(0, br > .05 && !s.burned ? '#fffbe6' : 'rgba(255,255,255,.35)'); g.addColorStop(1, br > .05 && !s.burned ? `rgba(255,190,90,${.4 + br * .3})` : 'rgba(170,190,220,.12)'); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = .02; c.stroke(); c.strokeStyle = s.burned ? '#555' : br > .05 ? '#fff4c0' : '#b5875a'; c.lineWidth = .025; c.beginPath(); c.moveTo(.38, .62); c.lineTo(.42, .44); for (let i = 0; i < 4; i++) c.lineTo(.44 + i * .035, i % 2 ? .44 : .5); c.lineTo(.6, .44); c.lineTo(.62, .62); c.stroke(); c.fillStyle = '#8d93a1'; rr(c, .4, .66, .2, .1, .03); c.fill(); if (s.burned) { c.strokeStyle = '#ff7a6b'; c.lineWidth = .03; c.beginPath(); c.moveTo(.36, .3); c.lineTo(.64, .62); c.stroke() } break }
      case 'led': { tile(c); leads(c, d); if (run && s.on) glow(c, .5, .45, .55, 'rgba(255,90,120,A)', .8); c.fillStyle = s.burned ? '#3a2a2a' : s.on ? '#ff6b8a' : '#8a2b3d'; c.beginPath(); c.arc(.5, .46, .15, Math.PI, 0); c.lineTo(.65, .6); c.lineTo(.35, .6); c.closePath(); c.fill(); c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(.45, .42, .04, 0, TAU); c.fill(); c.fillStyle = '#9aa1b2'; c.font = '700 .13px Inter'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('A', .2, .32); c.fillText('K', .8, .32); break }
      case 'resistor': { tile(c, 1, 1, '#2b3043'); c.strokeStyle = '#c98a55'; c.lineWidth = .05; c.beginPath(); c.moveTo(0, .5); c.lineTo(1, .5); c.stroke(); const g = c.createLinearGradient(0, .38, 0, .62); g.addColorStop(0, '#e6d2a8'); g.addColorStop(1, '#b89c6c'); rr(c, .24, .38, .52, .24, .11); c.fillStyle = g; c.fill(); bandsFor(p.cfg.R || 330).forEach((col, i) => { c.fillStyle = col; c.fillRect(.33 + i * .1, .38, .05, .24) }); c.fillStyle = '#c9a227'; c.fillRect(.66, .38, .04, .24); break }
      case 'switch': { tile(c); leads(c, d); c.fillStyle = '#9aa1b2'; c.beginPath(); c.arc(.28, .58, .055, 0, TAU); c.arc(.72, .58, .055, 0, TAU); c.fill(); const cl = run ? s.closed : false; c.strokeStyle = cl ? '#5fd0bf' : '#f2c464'; c.lineWidth = .06; c.beginPath(); c.moveTo(.28, .58); c.lineTo(cl ? .72 : .66, cl ? .58 : .28); c.stroke(); break }
      case 'button': { c.fillStyle = '#20263a'; rr(c, .06, .82, .88, .14, .05); c.fill(); const pr = run && s.closed; c.fillStyle = pr ? '#5fd0bf' : '#ff7a6b'; rr(c, .1, pr ? .78 : .72, .8, .08, .04); c.fill(); leads(c, d); c.strokeStyle = 'rgba(255,255,255,.15)'; c.lineWidth = .02; c.beginPath(); c.moveTo(.5, .5); c.lineTo(.5, .65); c.stroke(); break }
      case 'photo': { tile(c); leads(c, d); c.fillStyle = '#121624'; c.beginPath(); c.arc(.5, .5, .2, 0, TAU); c.fill(); c.strokeStyle = '#e0c060'; c.lineWidth = .02; c.beginPath(); for (let i = 0; i < 4; i++) { c.moveTo(.38, .42 + i * .055); c.lineTo(.62, .42 + i * .055) } c.stroke(); c.fillStyle = run && s.closed ? '#5fd0bf' : '#3a4152'; c.beginPath(); c.arc(.78, .24, .05, 0, TAU); c.fill(); break }
      case 'thermo': { tile(c); leads(c, d); const T0 = s.T || 20, k = Math.min(1, Math.max(0, (T0 - 20) / 80)); c.fillStyle = '#2a3042'; rr(c, .44, .2, .12, .5, .06); c.fill(); c.fillStyle = `rgb(${200 + k * 55},${90 - k * 40},${80 - k * 40})`; rr(c, .465, .66 - k * .42, .07, .04 + k * .42, .035); c.fill(); c.beginPath(); c.arc(.5, .72, .08, 0, TAU); c.fill(); c.fillStyle = run && s.closed ? '#5fd0bf' : '#3a4152'; c.beginPath(); c.arc(.78, .24, .05, 0, TAU); c.fill(); break }
      case 'hall': { tile(c); leads(c, d); c.fillStyle = '#0f1118'; rr(c, .32, .3, .36, .32, .04); c.fill(); c.fillStyle = '#9aa1b2'; c.font = '700 .18px Inter'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('H', .5, .47); c.fillStyle = run && s.closed ? '#5fd0bf' : '#3a4152'; c.beginPath(); c.arc(.78, .24, .05, 0, TAU); c.fill(); break }
      case 'buzzer': { tile(c); leads(c, d); c.fillStyle = '#111520'; c.beginPath(); c.arc(.5, .5, .22, 0, TAU); c.fill(); c.fillStyle = '#2c3244'; c.beginPath(); c.arc(.5, .5, .05, 0, TAU); c.fill(); if (run && s.on) { c.strokeStyle = 'rgba(242,196,100,.8)'; c.lineWidth = .025; for (let i = 0; i < 2; i++) { const ph = ((T * 3 + i * .5) % 1); c.globalAlpha = 1 - ph; c.beginPath(); c.arc(.5, .5, .25 + ph * .2, -.6, .6); c.stroke() } c.globalAlpha = 1 } break }
      case 'heater': { tile(c); leads(c, d); const T0 = s.T || 20, k = Math.min(1, Math.max(0, (T0 - 40) / 220)); if (run && k > .05) glow(c, .5, .5, .55, 'rgba(255,110,40,A)', k * .8); c.strokeStyle = k > .05 ? `rgb(${200 + 55 * k},${120 + 100 * k * k},${60 + 60 * k * k})` : '#b07a4a'; c.lineWidth = .045; c.beginPath(); c.moveTo(.18, .5); for (let i = 0; i <= 8; i++) c.lineTo(.22 + i * .07, i % 2 ? .34 : .66); c.lineTo(.82, .5); c.stroke(); break }
      case 'capacitor': { tile(c); leads(c, d); c.strokeStyle = '#c98a55'; c.lineWidth = .045; c.beginPath(); c.moveTo(.2, .5); c.lineTo(.43, .5); c.moveTo(.57, .5); c.lineTo(.8, .5); c.stroke(); c.fillStyle = '#d8dde8'; c.fillRect(.42, .28, .04, .44); c.fillRect(.54, .28, .04, .44); if (run) { const q = Math.max(-1, Math.min(1, (s.v || 0) / 9)); c.fillStyle = q > 0 ? 'rgba(242,196,100,.9)' : 'rgba(95,180,255,.9)'; c.fillRect(.47, .72 - Math.abs(q) * .44, .06, Math.abs(q) * .44) } break }
      case 'inductor': { tile(c); leads(c, d); c.strokeStyle = '#e0925a'; c.lineWidth = .04; c.beginPath(); c.moveTo(.16, .55); for (let i = 0; i < 4; i++) c.arc(.27 + i * .15, .55, .075, Math.PI, 0); c.lineTo(.84, .55); c.stroke(); if (run && Math.abs(s.i || 0) > .01) glow(c, .5, .5, .45, 'rgba(120,180,255,A)', Math.min(.6, Math.abs(s.i) * .4)); break }
      case 'coil': { tile(c); leads(c, d); const I = Math.abs(s.i || 0); if (run && I > .05) glow(c, .5, .5, .5, 'rgba(110,170,255,A)', Math.min(.8, I * .2)); c.fillStyle = '#6c7386'; rr(c, .28, .3, .44, .4, .05); c.fill(); c.strokeStyle = '#e0925a'; c.lineWidth = .03; for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(.31 + i * .055, .28); c.lineTo(.31 + i * .055, .72); c.stroke() } break }
      case 'motor': case 'generator': { tile(c, 1, 1, p.type === 'generator' ? '#23384a' : '#2a3245'); leads(c, d); const a = s.ang || 0; c.fillStyle = '#c7ccd8'; c.beginPath(); c.arc(.5, .5, .25, 0, TAU); c.fill(); c.fillStyle = '#2a2f3d'; c.beginPath(); c.arc(.5, .5, .19, 0, TAU); c.fill(); c.strokeStyle = p.type === 'generator' ? '#5fd0bf' : '#f2c464'; c.lineWidth = .035; for (let i = 0; i < 3; i++) { const b = a + i * TAU / 3; c.beginPath(); c.moveTo(.5, .5); c.lineTo(.5 + .17 * Math.cos(b), .5 + .17 * Math.sin(b)); c.stroke() } c.fillStyle = '#fff'; c.font = '700 .15px Inter'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.type === 'generator' ? 'G' : 'M', .5, .51); break }
      case 'fan': { tile(c); const a = s.ang || 0; c.save(); c.translate(.45, .5); c.rotate(a * 0.6); c.fillStyle = 'rgba(160,200,255,.85)'; for (let i = 0; i < 3; i++) { c.rotate(TAU / 3); c.beginPath(); c.ellipse(0, -.16, .07, .16, .3, 0, TAU); c.fill() } c.restore(); c.fillStyle = '#e7ebf3'; c.beginPath(); c.arc(.45, .5, .05, 0, TAU); c.fill(); c.strokeStyle = '#5fd0bf'; c.lineWidth = .04; c.beginPath(); c.moveTo(.74, .36); c.lineTo(.88, .5); c.lineTo(.74, .64); c.stroke(); if (run && Math.abs(s.omega || 0) > 20) { c.strokeStyle = 'rgba(180,230,255,.35)'; c.lineWidth = .02; for (let i = 0; i < 3; i++) { const ph = (T * 2 + i / 3) % 1; c.beginPath(); c.moveTo(.9 + ph * .6, .35 + i * .15); c.lineTo(1.05 + ph * .6, .35 + i * .15); c.stroke() } } break }
      case 'sparkgap': { tile(c); leads(c, d); c.fillStyle = '#d8dde8'; c.beginPath(); c.arc(.36, .5, .08, 0, TAU); c.arc(.64, .5, .08, 0, TAU); c.fill(); if (run && s.firing) { c.strokeStyle = '#d9e8ff'; c.lineWidth = .025; c.shadowColor = '#9cc3ff'; c.shadowBlur = 6; c.beginPath(); c.moveTo(.44, .5); for (let i = 1; i < 5; i++) c.lineTo(.44 + i * .03, .5 + (Math.random() - .5) * .14); c.lineTo(.56, .5); c.stroke(); c.shadowBlur = 0 } break }
      case 'nst': { tile(c, 1, 1, '#33293f'); leads(c, d); c.fillStyle = '#4c5366'; rr(c, .22, .26, .56, .48, .06); c.fill(); c.fillStyle = '#f2c464'; c.beginPath(); c.moveTo(.54, .3); c.lineTo(.42, .52); c.lineTo(.5, .52); c.lineTo(.46, .7); c.lineTo(.6, .46); c.lineTo(.52, .46); c.closePath(); c.fill(); break }
      case 'tcap': { tile(c, 1, 1, '#33293f'); leads(c, d); for (let i = 0; i < 3; i++) { c.fillStyle = ['#5f7fd0', '#6a8ad8', '#7896e0'][i]; rr(c, .26, .26 + i * .17, .48, .13, .04); c.fill() } break }
      case 'primary': { tile(c, 2, 2, '#2e2a3c'); leads(c, d); const N = p.cfg.N || 6; c.strokeStyle = '#e0925a'; c.lineWidth = .05; c.beginPath(); for (let a = 0; a <= 14 * TAU; a += .1) { const r = .22 + a / TAU * .055; if (r > .85) break; c.lineTo(1 + r * Math.cos(a), 1 + r * Math.sin(a)) } c.stroke(); const ta = N * TAU, tr = .22 + N * .055; c.fillStyle = '#f2c464'; c.beginPath(); c.arc(1 + tr * Math.cos(ta), 1 + tr * Math.sin(ta), .07, 0, TAU); c.fill(); break }
      case 'secondary': { tile(c, 1, 2, '#262c3e'); leads(c, d); const ok = run && window.M_SIM && M_SIM.tesla && M_SIM.tesla.ok; const g = c.createLinearGradient(.3, 0, .7, 0); g.addColorStop(0, '#7a4f30'); g.addColorStop(.5, '#e0a06a'); g.addColorStop(1, '#7a4f30'); c.fillStyle = g; rr(c, .3, .2, .4, 1.6, .06); c.fill(); c.strokeStyle = 'rgba(40,20,10,.35)'; c.lineWidth = .01; for (let y = .24; y < 1.78; y += .035) { c.beginPath(); c.moveTo(.3, y); c.lineTo(.7, y); c.stroke() } if (ok) glow(c, .5, 1, 1, 'rgba(150,120,255,A)', .25); break }
      case 'toroid': { tile(c, 1, 1, '#262c3e'); leads(c, d); const g = c.createLinearGradient(0, .3, 0, .7); g.addColorStop(0, '#f1f3f8'); g.addColorStop(1, '#7e8597'); c.fillStyle = g; c.beginPath(); c.ellipse(.5, .45, .34, .16, 0, 0, TAU); c.fill(); c.fillStyle = '#1b2030'; c.beginPath(); c.ellipse(.5, .43, .14, .06, 0, 0, TAU); c.fill(); break }
      case 'ground': { tile(c); leads(c, d); c.strokeStyle = '#9aa1b2'; c.lineWidth = .045; c.beginPath(); c.moveTo(.5, .22); c.lineTo(.5, .45); [.3, .2, .1].forEach((w, i) => { c.moveTo(.5 - w, .48 + i * .1); c.lineTo(.5 + w, .48 + i * .1) }); c.stroke(); break }
      case 'rotor': { const th = s.theta || 0; c.fillStyle = 'rgba(255,255,255,.03)'; rr(c, .05, .05, 2.9, 2.9, .3); c.fill(); c.save(); c.translate(1.5, 1.5); c.rotate(th); const g = c.createRadialGradient(0, 0, .2, 0, 0, 1.3); g.addColorStop(0, '#3b4256'); g.addColorStop(1, '#20253a'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1.25, 0, TAU); c.fill(); c.strokeStyle = 'rgba(242,196,100,.5)'; c.lineWidth = .03; c.stroke(); for (let k = 0; k < 12; k++) { const a = k * TAU / 12; c.save(); c.rotate(a); const on = p.cfg.mag && p.cfg.mag[k]; c.fillStyle = on ? '#e2514a' : 'rgba(255,255,255,.08)'; rr(c, .88, -.1, .3, .2, .04); c.fill(); if (on) { c.fillStyle = '#4a7be2'; rr(c, .88, -.1, .14, .2, .04); c.fill() } c.restore() } c.fillStyle = '#c7ccd8'; c.beginPath(); c.arc(0, 0, .18, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = .02; for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(.2 * Math.cos(k * TAU / 6), .2 * Math.sin(k * TAU / 6)); c.lineTo(.85 * Math.cos(k * TAU / 6), .85 * Math.sin(k * TAU / 6)); c.stroke() } c.restore(); break }
      case 'ball': { if (run) break; const g = c.createRadialGradient(.42, .42, .03, .5, .5, .32); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#c9cfdb'); g.addColorStop(1, '#5d6476'); c.fillStyle = g; c.beginPath(); c.arc(.5, .5, .3, 0, TAU); c.fill(); break }
      case 'ramp': { c.strokeStyle = '#7a5434'; c.lineWidth = .14; c.beginPath(); c.moveTo(.03, .07); c.lineTo(.97, 1.01); c.stroke(); c.strokeStyle = '#c08a58'; c.lineWidth = .08; c.beginPath(); c.moveTo(.03, .02); c.lineTo(.97, .96); c.stroke(); break }
      case 'block': { const g = c.createLinearGradient(0, 0, 1, 1); g.addColorStop(0, '#c08a58'); g.addColorStop(1, '#8a5d38'); c.fillStyle = g; rr(c, .04, .04, .92, .92, .08); c.fill(); c.strokeStyle = 'rgba(60,30,10,.35)'; c.lineWidth = .015; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(.1, .2 + i * .2); c.bezierCurveTo(.4, .15 + i * .2, .6, .27 + i * .2, .9, .2 + i * .2); c.stroke() } break }
      case 'shelf': { c.fillStyle = '#b07e50'; rr(c, 0, .8, 1, .13, .04); c.fill(); c.fillStyle = '#6d4a2e'; c.fillRect(.12, .93, .06, .07); c.fillRect(.82, .93, .06, .07); break }
      case 'basket': { c.strokeStyle = '#d9a35e'; c.lineWidth = .07; c.beginPath(); c.moveTo(.1, .25); c.lineTo(.1, .94); c.lineTo(.9, .94); c.lineTo(.9, .25); c.stroke(); c.strokeStyle = 'rgba(217,163,94,.45)'; c.lineWidth = .025; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(.1, .4 + i * .14); c.lineTo(.9, .4 + i * .14); c.stroke() } if (!icon && (s.got || 0) > 0) glow(c, .5, .6, .6, 'rgba(95,208,191,A)', .5); break }
      case 'trapdoor': { c.fillStyle = '#4a5066'; c.beginPath(); c.arc(.06, .9, .05, 0, TAU); c.fill(); c.save(); c.translate(.06, .9); c.rotate(run && s.open ? 1.3 : 0); c.fillStyle = '#b07e50'; rr(c, 0, -.05, .94, .1, .03); c.fill(); c.restore(); break }
      case 'fuse': { const st = s.fire || 0; c.strokeStyle = st === 2 ? '#4a4a4a' : '#d4b06a'; c.lineWidth = .07; c.setLineDash(st === 2 ? [.05, .06] : []); c.beginPath(); c.moveTo(0, .55); c.bezierCurveTo(.3, .4, .7, .7, 1, .55); c.stroke(); c.setLineDash([]); if (run && st === 1) { const k = (s.ft || 0) / 1.2, x = k, y = .55 + Math.sin(k * Math.PI) * .0; glow(c, x, y, .4, 'rgba(255,170,60,A)', .9); c.fillStyle = '#fff6d0'; c.beginPath(); c.arc(x, y, .06, 0, TAU); c.fill() } break }
      case 'firework': { if (run && s.launched) { c.fillStyle = '#333847'; rr(c, .3, .86, .4, .08, .03); c.fill(); break } c.fillStyle = '#7a5434'; c.fillRect(.48, .55, .04, .4); const g = c.createLinearGradient(.36, 0, .64, 0); g.addColorStop(0, '#b8323c'); g.addColorStop(.5, '#ff5d6c'); g.addColorStop(1, '#b8323c'); c.fillStyle = g; rr(c, .38, .26, .24, .4, .05); c.fill(); c.fillStyle = '#f2c464'; c.beginPath(); c.moveTo(.38, .27); c.lineTo(.5, .1); c.lineTo(.62, .27); c.closePath(); c.fill(); c.fillStyle = '#f2c464'; c.fillRect(.38, .44, .24, .04); break }
      case 'relay': { tile(c, 2, 1, '#2b3346'); leads(c, d); c.fillStyle = '#6c7386'; rr(c, .3, .24, .5, .52, .06); c.fill(); c.strokeStyle = '#e0925a'; c.lineWidth = .025; for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(.33 + i * .058, .24); c.lineTo(.33 + i * .058, .76); c.stroke() } const cl = run ? !!s.closed : !!p.cfg.nc; c.strokeStyle = THEME === 'light' ? '#7a6a58' : '#d7dbe6'; c.lineWidth = .05; c.beginPath(); c.moveTo(1.25, .72); c.lineTo(1.25, .6); c.lineTo(cl ? 1.72 : 1.66, cl ? .3 : .12); c.stroke(); c.fillStyle = cl ? '#5fd0bf' : '#9aa1b2'; c.beginPath(); c.arc(1.75, .28, .055, 0, TAU); c.fill(); c.beginPath(); c.arc(1.25, .72, .055, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,255,255,.12)'; c.setLineDash([.04, .04]); c.lineWidth = .02; c.beginPath(); c.moveTo(.85, .5); c.lineTo(1.4, .5); c.stroke(); c.setLineDash([]); c.fillStyle = PAL.label; c.font = '700 .13px Onest, Inter'; c.textAlign = 'center'; c.fillText(p.cfg.nc ? 'НЗ' : 'НР', 1.5, .9); if (run && Math.abs(s.i || 0) > .03) glow(c, .55, .5, .45, 'rgba(110,170,255,A)', .5); break }
      case 'laser': { tile(c, 1, 1, '#2a2436'); leads(c, d); c.fillStyle = '#1a1d27'; rr(c, .22, .34, .5, .32, .08); c.fill(); c.fillStyle = '#c33'; rr(c, .66, .4, .12, .2, .03); c.fill(); if (run && s.on) { glow(c, .78, .5, .35, 'rgba(255,60,60,A)', .9); c.fillStyle = '#fff'; c.beginPath(); c.arc(.78, .5, .04, 0, TAU); c.fill() } c.fillStyle = 'rgba(255,120,120,.8)'; c.beginPath(); c.moveTo(.9, .5); c.lineTo(.82, .44); c.lineTo(.82, .56); c.fill(); break }
      case 'mirror': case 'splitter': { tile(c, 1, 1, '#1e2534'); const g = c.createLinearGradient(.15, .85, .85, .15); g.addColorStop(0, p.type === 'mirror' ? '#9fb4d8' : '#9fe0ff'); g.addColorStop(.5, '#ffffff'); g.addColorStop(1, p.type === 'mirror' ? '#7d93bb' : '#7fcfe8'); c.strokeStyle = g; c.lineWidth = p.type === 'mirror' ? .09 : .06; if (p.type === 'splitter') c.globalAlpha = .75; c.beginPath(); c.moveTo(.16, .84); c.lineTo(.84, .16); c.stroke(); c.globalAlpha = 1; c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = .03; c.beginPath(); c.moveTo(.2, .9); c.lineTo(.9, .2); c.stroke(); if (p.type === 'splitter') { c.fillStyle = 'rgba(159,224,255,.18)'; c.beginPath(); c.arc(.5, .5, .2, 0, TAU); c.fill() } break }
      case 'spring': { const b = run && s.boing ? (s.boing = Math.max(0, s.boing - .04)) : 0; c.fillStyle = '#2a3042'; rr(c, .06, .86, .88, .1, .03); c.fill(); c.strokeStyle = '#9aa1b2'; c.lineWidth = .04; c.beginPath(); const top = .42 + b * .2; for (let i = 0; i <= 8; i++) { const y = .86 - (.86 - top) * i / 8; c.lineTo(i % 2 ? .3 : .7, y) } c.stroke(); c.fillStyle = '#5fd0bf'; rr(c, .08, top - .06, .84, .08, .04); c.fill(); c.fillStyle = PAL.label; c.font = '700 .12px Onest, Inter'; c.textAlign = 'center'; c.fillText('k' + (p.cfg.k || 11), .5, .3); break }
      case 'peltier': { tile(c, 1, 1, '#2b3043'); leads(c, d); const T0 = s.T || 20, k = Math.min(1, Math.max(0, (T0 - 20) / 150)); c.fillStyle = `rgb(${120 + 135 * k},${150 - 60 * k},${200 - 150 * k})`; rr(c, .22, .26, .56, .2, .03); c.fill(); c.fillStyle = '#5f8fd0'; rr(c, .22, .54, .56, .2, .03); c.fill(); c.fillStyle = '#e8e8e8'; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) c.fillRect(.27 + i * .13, .47 + j * .0, .05, .07); c.fillStyle = 'rgba(255,255,255,.7)'; c.font = '700 .11px Inter'; c.textAlign = 'center'; c.fillText('ΔT', .5, .4); break }
      case 'sun': { const g = c.createLinearGradient(0, 0, 0, 1); g.addColorStop(0, '#6fb6ff'); g.addColorStop(1, '#bfe3ff'); rr(c, .08, .08, .84, .84, .1); c.fillStyle = g; c.fill(); glow(c, .66, .34, .45, 'rgba(255,240,170,A)', .9); c.fillStyle = '#ffe27a'; c.beginPath(); c.arc(.66, .34, .13, 0, TAU); c.fill(); c.strokeStyle = '#e8eef8'; c.lineWidth = .05; rr(c, .08, .08, .84, .84, .1); c.stroke(); c.beginPath(); c.moveTo(.5, .08); c.lineTo(.5, .92); c.moveTo(.08, .5); c.lineTo(.92, .5); c.stroke(); break }
    }
  }

  /* ---------- состояние ввода ---------- */
  let running = false, SIM = null, fast = 1, wireMode = false, meterMode = false, pend = null, selPart = null, drag = null, ptr = null, hover = null
  window.M_SIM = null
  const pAt = (x, y) => G.parts.slice().reverse().find(p => { const { W, H } = E.dims(p); return x >= p.x && x < p.x + W && y >= p.y && y < p.y + H })
  function fits(p, x, y, r) { const q = Object.assign({}, p, { x, y, r }); const { W, H } = E.dims(q); if (x < 0 || y < 0 || x + W > G.w || y + H > G.h) return false; return !G.parts.some(o => o !== p && E.overlap(o, q)) }
  function termAt(fx, fy) { let best = null, bd = 0.36; G.parts.forEach(p => PD[p.type].T.forEach((_, k) => { const [tx, ty] = E.termW(p, k), d = Math.hypot(tx - fx, ty - fy); if (d < bd) { bd = d; best = { p, k } } })); return best }
  function wirePts(w) { const a = G.parts.find(p => p.uid === w.a), b = G.parts.find(p => p.uid === w.b); if (!a || !b) return null; const [x1, y1] = E.termW(a, w.ta), [x2, y2] = E.termW(b, w.tb), dist = Math.hypot(x2 - x1, y2 - y1); return { x1, y1, x2, y2, mx: (x1 + x2) / 2, my: (y1 + y2) / 2 + 0.12 + dist * 0.08, a, b } }
  function wireAt(fx, fy) { let best = null, bd = 0.22; G.wires.forEach(w => { const q = wirePts(w); if (!q) return; for (let t = 0; t <= 1; t += 0.05) { const x = (1 - t) * (1 - t) * q.x1 + 2 * (1 - t) * t * q.mx + t * t * q.x2, y = (1 - t) * (1 - t) * q.y1 + 2 * (1 - t) * t * q.my + t * t * q.y2, d = Math.hypot(x - fx, y - fy); if (d < bd) { bd = d; best = w } } }); return best }
  const toCell = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - ox) / S, (e.clientY - r.top - oy) / S] }
  const PTS = new Map(); let pinch = null
  const wiresAt = t => G.wires.filter(w => (w.a === t.p.uid && w.ta === t.k) || (w.b === t.p.uid && w.tb === t.k))
  cv.addEventListener('pointerdown', e => {
    ac(); cv.setPointerCapture(e.pointerId); PTS.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (PTS.size === 2) { const [a, b] = [...PTS.values()], r = cv.getBoundingClientRect(); pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: zoom, cx: (a.x + b.x) / 2 - r.left, cy: (a.y + b.y) / 2 - r.top, ox, oy }; ptr = null; drag = null; return }
    const [fx, fy] = toCell(e); ptr = { fx, fy, x0: e.clientX, y0: e.clientY, lx: e.clientX, ly: e.clientY, t0: performance.now(), moved: false }
    if (running) { ptr.pan = !pAt(Math.floor(fx), Math.floor(fy)); return }
    const t = termAt(fx, fy); if (t && !selType) { ptr.term = t; return }
    const p = pAt(Math.floor(fx), Math.floor(fy))
    if (p && !p.fixed && !wireMode && !selType) drag = { p, ox: fx - p.x, oy: fy - p.y, x: p.x, y: p.y }
    else if (!p) ptr.pan = true
  })
  cv.addEventListener('pointermove', e => {
    const [fx, fy] = toCell(e); hover = [fx, fy]
    if (PTS.has(e.pointerId)) PTS.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pinch && PTS.size >= 2) { const [a, b] = [...PTS.values()], r = cv.getBoundingClientRect(), d = Math.hypot(a.x - b.x, a.y - b.y), cxp = (a.x + b.x) / 2 - r.left, cyp = (a.y + b.y) / 2 - r.top; zoom = pinch.z; S = S0 * zoom; ox = pinch.ox; oy = pinch.oy; zoomAt(pinch.cx, pinch.cy, pinch.z * d / pinch.d); ox += cxp - pinch.cx; oy += cyp - pinch.cy; return }
    if (!ptr) return
    if (Math.hypot(e.clientX - ptr.x0, e.clientY - ptr.y0) > 7) ptr.moved = true
    if (drag && ptr.moved) { drag.x = Math.round(fx - drag.ox); drag.y = Math.round(fy - drag.oy) }
    else if (ptr.pan && ptr.moved) { ox += e.clientX - ptr.lx; oy += e.clientY - ptr.ly }
    ptr.lx = e.clientX; ptr.ly = e.clientY
  })
  cv.addEventListener('pointerleave', () => { hover = null })
  cv.addEventListener('pointercancel', e => { PTS.delete(e.pointerId); pinch = null; ptr = null; drag = null })
  cv.addEventListener('pointerup', e => {
    PTS.delete(e.pointerId)
    if (pinch) { if (PTS.size < 2) pinch = null; ptr = null; return }
    const [fx, fy] = toCell(e), cxl = Math.floor(fx), cyl = Math.floor(fy), was = ptr; ptr = null
    if (drag && was && was.moved) { const p = drag.p; if (fits(p, drag.x, drag.y, p.r) && (p.x !== drag.x || p.y !== drag.y)) { pushUndo(); p.x = drag.x; p.y = drag.y; SND.place(); persist() } drag = null; return }
    drag = null
    if (!was || (was.moved && was.pan)) return
    if (was.moved) return
    if (running) return tapRun(fx, fy, cxl, cyl)
    if (was.term) return termTap(was.term)
    if (pend) { if (pend.grab) { pushUndo(); G.wires = G.wires.filter(w => w !== pend.grab); SND.del(); persist(); renderGoals(); toastMsg('✂️', 'Провод снят. Узлы разъединены.') } pend = null; setMode(); return }
    if (wireMode) { const w = wireAt(fx, fy); if (w) { pushUndo(); G.wires = G.wires.filter(x => x !== w); SND.del(); persist(); renderGoals() } return }
    const p = pAt(cxl, cyl)
    if (selType && !p) { place(selType, cxl, cyl); return }
    if (p) { selPart = p; openInsp(p); return }
    selPart = null; closeInsp()
  })
  // касание медной точки: начать провод, переподключить или снять
  function termTap(t) {
    if (pend) {
      if (pend.p === t.p && pend.k === t.k) { if (pend.grab) { pend = { p: t.p, k: t.k }; SND.click(); setMode('Новый провод от этого узла — нажми на вторую точку') } else { pend = null; setMode() } return }
      if (pend.grab) { pushUndo(); const w = pend.grab; if (pend.end === 'a') { w.a = t.p.uid; w.ta = t.k } else { w.b = t.p.uid; w.tb = t.k } if (w.a === w.b && w.ta === w.tb) G.wires = G.wires.filter(x => x !== w); SND.wire(); pend = null; persist(); renderGoals(); toastMsg('🔌', 'Переподключено · ' + wireCm(w) + ' см провода'); setMode(); return }
      if (!G.wires.some(w => (w.a === pend.p.uid && w.ta === pend.k && w.b === t.p.uid && w.tb === t.k) || (w.b === pend.p.uid && w.tb === pend.k && w.a === t.p.uid && w.ta === t.k))) { pushUndo(); const w = { a: pend.p.uid, ta: pend.k, b: t.p.uid, tb: t.k }; G.wires.push(w); SND.wire(); persist(); renderGoals(); const cm = wireCm(w); toastMsg('〰️', `Провод ${cm} см · ${(cm / 100 * 0.034).toFixed(3).replace('.', ',')} Ом`) }
      pend = null; setMode(); return
    }
    const ws = wiresAt(t)
    if (ws.length) { const w = ws[ws.length - 1]; pend = { p: t.p, k: t.k, grab: w, end: (w.a === t.p.uid && w.ta === t.k) ? 'a' : 'b' }; SND.click(); setMode('Провод снят с узла: нажми другую точку — переподключить · пустое место — убрать · эту же — новый провод'); return }
    pend = t; SND.click(); setMode('Теперь нажми на вторую медную точку')
  }
  const wireLen = w => { const q = wirePts(w); if (!q) return 0; let L = 0, px = q.x1, py = q.y1; for (let t = .1; t <= 1.001; t += .1) { const x = (1 - t) * (1 - t) * q.x1 + 2 * (1 - t) * t * q.mx + t * t * q.x2, y = (1 - t) * (1 - t) * q.y1 + 2 * (1 - t) * t * q.my + t * t * q.y2; L += Math.hypot(x - px, y - py); px = x; py = y } return L }
  const wireCm = w => Math.max(1, Math.round(wireLen(w) * 5))
  /* ---------- отмена ---------- */
  const UNDO = []
  function pushUndo() { if (!G) return; UNDO.push(JSON.stringify({ parts: G.parts.map(p => ({ uid: p.uid, type: p.type, x: p.x, y: p.y, r: p.r, cfg: p.cfg, fixed: p.fixed, id: p.id })), wires: G.wires, inv: G.inv })); if (UNDO.length > 80) UNDO.shift(); syncUndo() }
  function syncUndo() { const b = $('#bUndo'); if (b) b.disabled = running || !UNDO.length }
  function undo() { if (running || !UNDO.length) return; const st = JSON.parse(UNDO.pop()); G.parts = st.parts; G.wires = st.wires; G.inv = st.inv; uidN = 1 + Math.max(0, ...G.parts.map(p => p.uid)); pend = null; selPart = null; closeInsp(); persist(); renderTray(); renderGoals(); SND.del(); syncUndo(); setMode('Шаг назад') }
  $('#bUndo').onclick = undo
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo() } })
  function place(t, x, y) {
    if (avail(t) <= 0) { toastMsg('📦', 'Таких деталей больше нет на складе'); return }
    const p = newPart(t, x, y, 0)
    const d = PD[t]; let ok = false; for (const [dx, dy] of [[0, 0], [-1, 0], [0, -1], [-1, -1], [-2, 0], [0, -2], [-2, -2], [-1, -2], [-2, -1]]) if (fits(p, x + dx, y + dy, 0)) { p.x = x + dx; p.y = y + dy; ok = true; break }
    if (!ok) { toastMsg('↔️', 'Здесь не помещается: ' + d.n + ' — ' + d.w + '×' + d.h); return }
    pushUndo(); G.parts.push(p); if (G.inv) G.inv[t]--; SND.place(); persist(); renderTray(); renderGoals()
    if (avail(t) <= 0) { selType = null; renderTray(); setMode() }
  }
  function removePart(p) { if (p.fixed) return; pushUndo(); G.parts = G.parts.filter(o => o !== p); G.wires = G.wires.filter(w => w.a !== p.uid && w.b !== p.uid); if (G.inv) { G.inv[p.type] = (G.inv[p.type] || 0) + 1; if (p.type === 'rotor' && G.inv.magnet != null) G.inv.magnet += (p.cfg.mag || []).filter(Boolean).length } SND.del(); persist(); renderTray(); closeInsp(); renderGoals() }

  /* ---------- режимы и кнопки ---------- */
  function syncBtns() {
    $('#bWire').classList.toggle('on', wireMode); $('#bMeter').classList.toggle('on', meterMode)
    $('#bRun').innerHTML = running ? '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg><span>Стоп</span>' : '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg><span>Запуск</span>'
    $('#bFast').textContent = '×' + fast; $('#bWire').disabled = running; $('#bClear').disabled = running; syncUndo()
  }
  let modeT = 0
  function setMode(txt) {
    const m = $('#mode'); const t = txt || (running ? (meterMode ? 'Нажми на деталь — увидишь напряжение, ток и мощность' : 'Нажимай выключатели · ротор можно толкнуть') : wireMode ? (pend ? 'Теперь нажми на вторую медную точку' : 'Нажми на медную точку, затем на другую. Нажми на провод — удалить') : selType ? 'Нажми на клетку, чтобы поставить: ' + PD[selType].n : (innerWidth >= 900 ? 'Выбери деталь слева. Детали можно перетаскивать' : 'Выбери деталь снизу. Перетаскивай детали пальцем'))
    m.textContent = t; m.classList.add('on'); clearTimeout(modeT); modeT = setTimeout(() => m.classList.remove('on'), 3800)
  }
  $('#bWire').onclick = () => { if (running) return; wireMode = !wireMode; selType = null; pend = null; syncBtns(); renderTray(); setMode() }
  $('#bMeter').onclick = () => { meterMode = !meterMode; syncBtns(); setMode(); if (!meterMode && running && selPart) openInsp(selPart) }
  $('#bFast').onclick = () => { fast = fast === 1 ? 3 : fast === 3 ? 8 : 1; syncBtns() }
  $('#bRun').onclick = () => { ac(); running ? stopRun() : startRun() }

  /* ---------- инспектор ---------- */
  function closeInsp() { $('#insp').classList.remove('on') }
  function showInfo(d) { const el = $('#insp'); el.innerHTML = `<button id="insX" aria-label="Закрыть"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="cat">${esc(d.cat)} · ${d.w}×${d.h}</div><h3>${esc(d.n)}</h3><p>${esc(d.d)}</p><div class="real"><b>В реальности:</b> ${esc(d.real)}</div>`; el.classList.add('on'); $('#insX').onclick = closeInsp }
  function openInsp(p) {
    const d = PD[p.type], el = $('#insp')
    if (running) return meterView(p)
    let h = `<button id="insX" aria-label="Закрыть"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="cat">${esc(d.cat)}${p.fixed ? ' · закреплена' : ''}${p.id ? ' · ' + esc(p.id) : ''}</div><h3>${esc(d.n)}</h3><p>${esc(d.d)}</p>`
    Object.entries(d.cfg || {}).forEach(([k, c]) => {
      if (k === 'mag') { h += `<div class="cfg"><label>Магниты: ${(p.cfg.mag || []).filter(Boolean).length} из 12${G.inv && G.inv.magnet != null ? ' · на складе ' + G.inv.magnet : ''}</label><svg class="slots" viewBox="-110 -110 220 220">${Array.from({ length: 12 }, (_, i) => { const a = i * TAU / 12, on = p.cfg.mag[i]; return `<g data-slot="${i}" style="cursor:pointer"><circle cx="${80 * Math.cos(a)}" cy="${80 * Math.sin(a)}" r="17" fill="${on ? '#e2514a' : 'rgba(255,255,255,.06)'}" stroke="${on ? '#ffb3a8' : 'rgba(255,255,255,.25)'}"/><text x="${80 * Math.cos(a)}" y="${80 * Math.sin(a) + 4}" text-anchor="middle" font-size="11" fill="#fff" font-family="Inter">${i * 30}°</text></g>` }).join('')}<circle r="44" fill="none" stroke="rgba(242,196,100,.4)"/><text y="5" text-anchor="middle" fill="#f2c464" font-size="13" font-family="Inter">ротор</text></svg></div>`; return }
      if (p.fixed) { h += `<div class="cfg"><label>${esc(c.l)} · закреплено</label><div class="chips"><button class="on" disabled>${p.cfg.hide ? '? — измерь мультиметром' : esc(c.f(p.cfg[k]))}</button></div></div>`; return }
      h += `<div class="cfg"><label>${esc(c.l)}</label><div class="chips">${c.o.map(v => `<button data-k="${k}" data-v="${v}" class="${p.cfg[k] === v ? 'on' : ''}">${esc(c.f(v))}</button>`).join('')}</div></div>`
    })
    if (p.type === 'primary' || p.type === 'tcap' || p.type === 'toroid') { const R = E.teslaCheck(G.parts, E.nets(G.parts, G.wires)); if (R) h += `<div class="meter"><div><small>f₁ первичка</small><b>${(R.f1 / 1e3).toFixed(1)} кГц</b></div><div><small>f₂ вторичка</small><b>${(R.f2 / 1e3).toFixed(1)} кГц</b></div><div><small>Расстройка</small><b>${(R.det * 100).toFixed(1)}%</b></div></div>` }
    h += `<div class="real"><b>В реальности:</b> ${esc(d.real)}</div>`
    if (!p.fixed) h += `<div class="irow"><button id="iRot">⟳ Повернуть</button><button id="iDel">Убрать</button></div>`
    el.innerHTML = h; el.classList.add('on'); $('#insX').onclick = closeInsp
    $$('#insp [data-k]').forEach(b => b.onclick = () => { pushUndo(); const v = isNaN(+b.dataset.v) ? b.dataset.v : +b.dataset.v; p.cfg[b.dataset.k] = v; SND.click(); persist(); openInsp(p) })
    $$('#insp [data-slot]').forEach(g => g.onclick = () => { pushUndo(); const i = +g.dataset.slot; if (!p.cfg.mag[i]) { if (G.inv && (G.inv.magnet || 0) <= 0) { toastMsg('🧲', 'Магниты кончились'); return } p.cfg.mag[i] = true; if (G.inv) G.inv.magnet-- } else { p.cfg.mag[i] = false; if (G.inv) G.inv.magnet++ } SND.click(); persist(); renderTray(); openInsp(p) })
    if ($('#iRot')) $('#iRot').onclick = () => { const r = (p.r + 1) % 4; let ok = fits(p, p.x, p.y, r); if (ok) { pushUndo(); p.r = r; SND.click(); persist() } else toastMsg('↔️', 'Повернуть не выходит: мешают соседи или край доски') }
    if ($('#iDel')) $('#iDel').onclick = () => removePart(p)
  }

  /* ---------- мультиметр ---------- */
  let scopeHist = [], scopeOf = null
  function meterView(p) {
    selPart = p; if (scopeOf !== p) { scopeHist = []; scopeOf = p }
    const el = $('#insp'), d = PD[p.type]
    el.innerHTML = `<button id="insX" aria-label="Закрыть"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="cat">Мультиметр</div><h3>📟 ${esc(d.n)}${p.id ? ' · ' + esc(p.id) : ''}</h3><div class="meter" id="mtr"></div><canvas id="scope"></canvas>`
    el.classList.add('on'); $('#insX').onclick = () => { closeInsp(); selPart = null }
    unlock('meter'); if (running) G.measured = true; updMeter()
  }
  const fmtA = i => Math.abs(i) < 1 ? (i * 1000).toFixed(Math.abs(i) < .01 ? 1 : 0) + ' мА' : i.toFixed(2) + ' А'
  function updMeter() {
    const p = selPart; if (!p || !running || !$('#mtr')) return
    const s = p.s || {}, [cx0, cy0] = E.center(p), cell = Math.floor(cy0) * G.w + Math.floor(cx0), T0 = SIM.heat[cell] || 20, lux = SIM.light[cell] || 0
    const it = []
    if ((PD[p.type].T.length === 2 || p.type === 'relay') && !PD[p.type].tesla) { it.push(['Напряжение', (s.v || 0).toFixed(2) + ' В'], ['Ток', fmtA(s.i || 0)], ['Мощность', Math.abs(s.P || 0).toFixed(2) + ' Вт']); if (Math.abs(s.i) > 1e-6) it.push(['Сопротивление', Math.abs(s.v / s.i) > 1e5 ? '∞' : Math.abs(s.v / s.i).toFixed(1) + ' Ом']) }
    if (['switch', 'button', 'photo', 'thermo', 'hall', 'relay'].includes(p.type)) it.push(['Контакт', s.closed ? 'замкнут' : 'разомкнут'])
    if (p.type === 'relay') it.push(['Катушка', fmtA(s.i || 0)], ['Через контакт', fmtA(s.ik || 0)])
    if (p.type === 'laser') it.push(['Луч', s.on ? 'светит' : 'нет'])
    if (p.type === 'peltier') it.push(['ΔT', ((s.T || 20) - 20).toFixed(0) + ' °C'])
    if (['motor', 'generator', 'fan', 'rotor'].includes(p.type)) it.push(['Обороты', Math.abs((s.omega || 0) * 60 / TAU).toFixed(0) + ' об/мин'])
    if (p.type === 'capacitor') it.push(['Частота', SIM.freq.f ? SIM.freq.f.toFixed(3) + ' Гц' : '—'], ['Колебаний', Math.floor(SIM.freq.cycles || 0)])
    if (PD[p.type].tesla && SIM.tesla) { const R = SIM.tesla; it.push(['f₁', (R.f1 / 1e3).toFixed(1) + ' кГц'], ['f₂', (R.f2 / 1e3).toFixed(1) + ' кГц'], ['Передача', Math.round(R.eta * 100) + '%'], ['Разряд', R.len.toFixed(0) + ' см']) }
    it.push(['Температура', T0.toFixed(0) + ' °C'], ['Свет', lux.toFixed(0) + ' лк'])
    $('#mtr').innerHTML = it.map(([a, b]) => `<div><small>${a}</small><b>${b}</b></div>`).join('')
    const val = p.type === 'rotor' || p.type === 'motor' || p.type === 'generator' || p.type === 'fan' ? (s.omega || 0) * 60 / TAU : PD[p.type].tesla && SIM.tesla ? SIM.tesla.len : (s.v || 0)
    scopeHist.push(val); if (scopeHist.length > 360) scopeHist.shift()
    const sc = $('#scope'), r = sc.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2); if (sc.width !== Math.round(r.width * dpr)) { sc.width = Math.round(r.width * dpr); sc.height = Math.round(r.height * dpr) }
    const c = sc.getContext('2d'), w = sc.width, h = sc.height; c.clearRect(0, 0, w, h)
    c.strokeStyle = 'rgba(95,208,191,.12)'; c.lineWidth = 1; for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(i * w / 6, 0); c.lineTo(i * w / 6, h); c.stroke() } c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke()
    const mx = Math.max(1e-3, ...scopeHist.map(Math.abs)) * 1.15
    c.strokeStyle = '#5fe0c8'; c.lineWidth = 2 * dpr; c.shadowColor = '#5fe0c8'; c.shadowBlur = 6; c.beginPath(); scopeHist.forEach((v, i) => { const x = i / 359 * w, y = h / 2 - v / mx * h * 0.45; i ? c.lineTo(x, y) : c.moveTo(x, y) }); c.stroke(); c.shadowBlur = 0
    c.fillStyle = '#7fb8ae'; c.font = `${10 * dpr}px Inter`; c.fillText('±' + (mx < 10 ? mx.toFixed(2) : mx.toFixed(0)), 6 * dpr, 13 * dpr)
    if (p.type === 'capacitor' && SIM.freq.cycles >= 2) unlock('osc')
  }

  /* ---------- запуск ---------- */
  let goalState = [], winT = 0, sepBad = false, SIM_last = false, logT = 0
  function startRun() {
    if (running) return
    G.parts.forEach(p => { if (p.type === 'switch') p.cfg.on = false })
    SIM = E.build(G); window.M_SIM = SIM; running = true; G.runs++; winT = 0; fx.length = 0; rockets.length = 0; G.measured = false; G.burnRun = false; G.winSim = 0; G.ev = []; G.log = null; G.logAuto = false; pend = null
    goalState = L.goals.map(() => ({ t: 0, done: false, prog: 0 }))
    sepBad = false
    if (L.sep) { const comp = compOf(SIM), gs = L.sep.map(g => g.map(id => comp(byId(id)))); for (let a = 0; a < gs.length; a++) for (let b = a + 1; b < gs.length; b++) if (gs[a].some(x => gs[b].includes(x))) sepBad = true; if (sepBad) toastMsg('⛔', 'Цепи соединены проводом. Здесь связь — только без проводов') }
    if (SIM.tesla && !SIM.tesla.ok && SIM.tesla.why.length) toastMsg('⚡', SIM.tesla.why[0])
    selType = null; pend = null; wireMode = false; renderTray(); syncBtns(); setMode(); SND.run(); closeInsp()
    if (L.sandbox && G.parts.length >= 15) unlock('sand')
  }
  function stopRun(silent) {
    if (!running) return; SIM_last = true; if (!silent && !winT && L && !L.sandbox) { G.fails++; if (G.fails === 3 && !G.hint) setTimeout(() => spark('Застрял? Это нормально. Нажми 💡 — подскажу. Знание важнее звёзд.'), 400) } running = false; SIM = null; window.M_SIM = null; buzz(false)
    if (SIM_last) G.logOld = true; G.parts.forEach(p => { delete p.s }); fx.length = 0; rockets.length = 0; renderLog()
    syncBtns(); renderGoals(); if (!silent) { SND.stop(); setMode() } closeInsp()
  }
  const byId = id => G.parts.find(p => p.id === id)
  function compOf(S) {
    const pr = [...Array(S.net.count).keys()], f = k => { while (pr[k] !== k) { pr[k] = pr[pr[k]]; k = pr[k] } return k }
    S.el.forEach(e => { pr[f(e.a)] = f(e.b) })
    return p => p ? f(S.net.map[p.uid + ':0']) : -1
  }
  function tapRun(fx_, fy_, x, y) {
    const p = pAt(x, y); if (!p) { if (!meterMode) { selPart = null; closeInsp() } return }
    if (!meterMode && p.type === 'switch') { p.s.closed = !p.s.closed; SND.click(); return }
    if (!meterMode && p.type === 'rotor') { const sh = SIM.shafts.find(s => s.parts.includes(p)); if (sh) { sh.omega += sh.omega < 0 ? -8 : 8 }; SND.click(); spawnBurst(E.center(p)[0], E.center(p)[1], 8, ['#f2c464']); return }
    meterView(p)
  }

  /* ---------- цели ---------- */
  function renderGoals() {
    if (!L) return
    $('#goals').innerHTML = (L.goals.length ? L.goals.map((g, i) => { const s = goalState[i] || {}; const tt = g.t === 'truth' && running && s.bits ? ` <b class="tt">${g.ins.map((n, j) => n + '=' + (s.bits[j] ? 1 : 0)).join(' ')}</b>` : ''; return `<div class="gl ${s.done ? 'ok' : ''}"><i>${s.done ? '✓' : `<u style="height:${Math.round((s.prog || 0) * 100)}%"></u>`}</i>${esc(g.txt)}${tt}</div>` }).join('') : '<div class="gl">Свободная сборка — без целей</div>') + (sepBad ? '<div class="gl warn"><i>!</i>Цепи соединены</div>' : '') + (L.goals.length ? `<div class="gl"><i>★</i>${G.parts.filter(p => !p.fixed).length + G.wires.length} / ${L.par}</div>` : '')
  }
  function usesOk() { if (!L.use) return true; return L.use.every(t => G.parts.some(p => p.type === t && p.s && Math.abs(p.s.i || 0) > 1e-3)) }
  function checkGoals(dt) {
    const all = E.evalGoals(SIM, L.goals, goalState, byId, dt, () => usesOk() && !sepBad)
    goalState.forEach(st => { if (st.fresh) { st.fresh = false; SND.ach() } })
    if (all && !G.winSim) G.winSim = SIM.t
    return all
  }
  function facets() {
    const used = G.parts.filter(p => !p.fixed).length + G.wires.length, tw = TW[L.id]
    return { used, list: [
      ['Механизм работает', true, 3], ['Норма деталей: ' + used + ' из ' + L.par, used <= L.par, 1], ['Без подсказки', !G.hint, 1], ['С первого запуска', G.runs === 1, 1],
      ['Быстро' + (tw ? ' (норма ' + (tw * 1.5 + 1).toFixed(0) + ' с)' : ''), !tw || G.winSim <= tw * 1.5 + 1, 1], ['Ни одной сгоревшей детали', !G.burnRun, 1], ['Заглянул в мультиметр', !!G.measured, 1]] } }
  const PRAISE = { 9: ['Тишина. Ни одного лишнего движения — так работают мастера.', 'Девять граней из девяти. Я сияю!'], 8: ['Сила! Почти безупречно.', 'Восемь граней. Чуть-чуть до тишины.'], 7: ['Глубоко! Ты понимаешь, а не угадываешь.', 'Семь граней — уверенная рука.'], 6: ['Гармония. Красиво собрано!', 'Шесть граней — отличная работа.'], 5: ['Поток пошёл! А можно ещё изящнее.', 'Пять граней. Попробуй с первого запуска.'], 4: ['Опора есть. Механизм живёт!', 'Работает! Есть куда расти.'], 3: ['Заработало! Теперь найди путь короче.', 'Мера взята. Попробуй ещё раз — грань поднимется.'] }
  function win() {
    const F = facets(), gr = F.list.reduce((s, [, ok, w]) => s + (ok ? w : 0), 0)
    const st = 1 + (F.used <= L.par ? 1 : 0) + (G.hint ? 0 : 1)
    const prev = stars(L.id), prevGr = PROG.gr[L.id] || 0, first = !PROG.lv[L.id]
    PROG.lv[L.id] = { stars: Math.max(prev, st), used: F.used }; PROG.gr[L.id] = Math.max(prevGr, gr); saveProg()
    const A = { l8: 'chain', l9: 'wind', m10: 'peltier', g90: 'logic', l13: 'all108' }; if (A[L.id]) unlock(A[L.id]); if (L.id === 'l4' && G.runs === 1) unlock('ohm')
    if (gr === 9) unlock('gr9'); if (LV.filter(l => stars(l.id) === 3).length >= 5) unlock('stars')
    const done = LV.filter(l => PROG.lv[l.id]).length; if (done >= 100) unlock('hundred'); if (done >= 108) unlock('all108')
    CH.forEach((c, ci) => { if (LV.filter(l => l.ch === ci).every(l => PROG.lv[l.id])) unlock('ch' + ci) })
    SND.win(); spawnBurst(G.w / 2, G.h / 2, 60 + gr * 8, ['#f2c464', '#5fd0bf', '#b49cf5', '#ff7a6b'])
    const nx = LV[LI + 1], newCh = nx && !nx.sandbox && nx.ch !== L.ch, pr = PRAISE[gr][Math.floor(Math.random() * 2)]
    const ring = `<svg class="gring" viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="9"/>${[...Array(9)].map((_, k) => { const a0 = -Math.PI / 2 + k * TAU / 9 + .05, a1 = a0 + TAU / 9 - .1; return `<path d="M${60 + 50 * Math.cos(a0)} ${60 + 50 * Math.sin(a0)} A50 50 0 0 1 ${60 + 50 * Math.cos(a1)} ${60 + 50 * Math.sin(a1)}" fill="none" stroke="${k < gr ? (gr === 9 ? '#fff2c2' : '#f2c464') : 'transparent'}" stroke-width="9" stroke-linecap="round" style="animation-delay:${.2 + k * .09}s"/>` }).join('')}<text x="60" y="66" text-anchor="middle">${gr}</text></svg>`
    modal('mWin', `<div class="k">Механизм работает · глава ${L.n}</div><h2>${esc(L.t)}</h2><div class="gwrap">${ring}<div><small>Грань прохождения</small><b>${GRAN[gr]}</b><span>${gr} из 9${prevGr && gr > prevGr ? ' · рекорд!' : prevGr > gr ? ' · лучшая: ' + prevGr : ''}</span><div class="bigstars sm">${[0, 1, 2].map(k => `<span class="${k < st ? 'on' : ''}" style="animation-delay:${k * .18}s">★</span>`).join('')}</div></div></div>${say(esc(L.yay || 'Заработало!') + '<br><em>' + esc(pr) + '</em>')}<ul class="fct">${F.list.map(([t, ok, w]) => `<li class="${ok ? 'ok' : ''}">${ok ? '✓' : '○'} ${esc(t)}<b>+${ok ? w : 0}</b></li>`).join('')}</ul><div class="row"><button id="wStay">${gr < 9 ? 'Поднять грань' : 'Остаться'}</button>${nx && !nx.sandbox ? `<button class="pri" id="wNext">${newCh ? 'Новая глава →' : 'Дальше →'}</button>` : '<button class="pri" id="wHome">К главам</button>'}</div>`)
    if (first && L.n % 9 === 0) setTimeout(() => toastMsg('🔢', `Глава ${L.n} — кратна девяти. Цифровой корень: 9`, 'Число'), 1600)
    $('#wStay').onclick = () => { closeModal('mWin'); if (gr < 9) { stopRun(true); G.runs = 0; G.hint = G.hint; setMode('Собери ещё раз — с первого запуска, быстро и с мультиметром') } }
    if ($('#wNext')) $('#wNext').onclick = () => { closeModal('mWin'); openLevel(LI + 1) }
    if ($('#wHome')) $('#wHome').onclick = () => { closeModal('mWin'); $('#bHome').click() }
  }
  function spark(txt) { toastMsg('✨', txt, 'Искра') }

  /* ---------- журнал мастера ---------- */
  function logEv(e, t) { if (!G || !G.ev) return; G.ev.unshift({ e, t: t, s: SIM ? SIM.t : 0 }); if (G.ev.length > 6) G.ev.pop(); renderLog() }
  function renderLog() {
    const el = $('#log'); if (!el) return
    const X = G && G.log
    if (!X) { el.classList.remove('on', 'open'); return }
    el.classList.add('on'); el.dataset.tone = X.tone
    if (running && !G.logAuto && (X.tone !== 'ok')) { G.logAuto = true; el.classList.add('open') }
    $('#logH span').textContent = (running ? '' : 'Последний запуск · ') + X.head
    const ic = { ok: '✓', warn: '!', bad: '✕', info: 'i' }
    $('#logB').innerHTML = (G.ev && G.ev.length ? `<div class="evs">${G.ev.map(v => `<span>${v.e} ${esc(v.t)}<small>${v.s.toFixed(1).replace('.', ',')} с</small></span>`).join('')}</div>` : '') +
      `<ul>${X.items.map(i => `<li class="${i.k}"><b>${ic[i.k]}</b><span>${esc(i.t)}</span></li>`).join('')}</ul>` +
      (X.how.length ? `<div class="how"><small>Как это работает</small>${X.how.map(h => `<p>${esc(h)}</p>`).join('')}</div>` : '')
  }
  $('#logH').onclick = () => $('#log').classList.toggle('open')

  /* ---------- достижения ---------- */
  function unlock(id) { if (PROG.ach[id]) return; const a = ACH.find(x => x.id === id); if (!a) return; PROG.ach[id] = Date.now(); saveProg(); toastMsg(a.e, a.t, 'Достижение'); SND.ach() }
  let tT = 0
  function toastMsg(e, t, k = '') { const el = $('#toast'); el.querySelector('.e').textContent = e; el.querySelector('small').textContent = k; el.querySelector('small').style.display = k ? '' : 'none'; el.querySelector('b').textContent = t; el.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => el.classList.remove('on'), 2600) }
  function showAch() { modal('mAch', `<div class="k">Мастерская</div><h2>Достижения · ${Object.keys(PROG.ach).length} / ${ACH.length}</h2><div class="achs">${ACH.map(a => `<div class="ach ${PROG.ach[a.id] ? 'on' : ''}"><span class="e">${a.e}</span><b>${esc(a.t)}</b><small>${esc(a.d)}</small></div>`).join('')}</div><div class="row" style="margin-top:14px"><button class="pri" data-close>Закрыть</button></div>`) }

  /* ---------- эффекты ---------- */
  const fx = [], rockets = []
  function spawnBurst(x, y, n, cols, sp = 4) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (0.4 + Math.random()); fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, dec: .6 + Math.random() * .6, c: cols[i % cols.length], s: .05 + Math.random() * .05, g: 4 }) } }
  function handleEvents() {
    SIM.events.forEach(ev => {
      const [x, y] = E.center(ev.p)
      if (ev.t === 'relay') { SND.click(); unlock('relay'); logEv('🔁', 'Реле щёлкнуло: контакт ' + (ev.p.s.closed ? 'замкнулся' : 'разомкнулся')) }
      if (ev.t === 'short') { G.burnRun = true; SND.burn(); spawnBurst(x, y, 30, ['#fff', '#ffd27a', '#ff7a6b'], 3); toastMsg('⚡', 'Короткое замыкание! Смотри журнал — почему так нельзя', 'Искра'); logEv('⚡', 'Короткое замыкание батареи ' + (ev.p.id || '')) }
      if (ev.t === 'ignite') logEv('🔥', 'Фитиль загорелся')
      if (ev.t === 'launch') logEv('🎆', 'Салют взлетел!')
      if (ev.t === 'boing') { tone(300, .18, 'sine', .07, 500); unlock('spring') }
      if (ev.t === 'burn') { logEv('💥', PD[ev.p.type].n + ' перегорело'); G.burnRun = true; SND.burn(); unlock('burn'); spawnBurst(x, y, 24, ['#ffffff', '#aaa', '#ff7a6b'], 3); toastMsg('💥', PD[ev.p.type].n + ': перегорело! Слишком большой ток — посчитай по закону Ома', 'Искра') }
      if (ev.t === 'ignite') SND.ignite()
      if (ev.t === 'launch') { rockets.push({ x, y: y - .2, vy: -9, t: 0 }); SND.ignite(); unlock('salute') }
    })
  }
  function stepFx(dt) {
    for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.vy += f.g * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= .985; f.life -= f.dec * dt; if (f.life <= 0) fx.splice(i, 1) }
    for (let i = rockets.length - 1; i >= 0; i--) { const r = rockets[i]; r.t += dt; r.y += r.vy * dt; r.vy += 3 * dt; fx.push({ x: r.x + (Math.random() - .5) * .1, y: r.y + .2, vx: (Math.random() - .5) * .6, vy: 1.5, life: .6, dec: 1.6, c: '#ffcf6b', s: .05, g: 1 }); if (r.y < 1 || r.t > 1.1) { spawnBurst(r.x, r.y, 90, ['#f2c464', '#ff7a6b', '#5fd0bf', '#b49cf5', '#ffffff'], 6); SND.pop(); rockets.splice(i, 1) } }
    if (running) G.parts.forEach(p => {
      const s = p.s; if (!s) return
      if (p.type === 'fuse' && s.fire === 1 && Math.random() < .7) { const [x, y] = E.toW(p, (s.ft || 0) / 1.2, .55); fx.push({ x, y, vx: (Math.random() - .5) * 2, vy: -Math.random() * 2.5, life: .6, dec: 1.8, c: Math.random() < .5 ? '#ffd27a' : '#ff8a4a', s: .035, g: 3 }) }
      if (p.type === 'heater' && (s.T || 0) > 160 && Math.random() < .08) { const [x, y] = E.center(p); fx.push({ x: x + (Math.random() - .5) * .5, y: y - .2, vx: 0, vy: -.6, life: 1, dec: .8, c: '#ff8a4a', s: .03, g: -0.2 }) }
    })
  }
  // молнии катушки Тесла
  function streamers(c) {
    const R = SIM && SIM.tesla; if (!R || !R.parts.to || R.len < 2) return
    const [x0, y0] = E.center(R.parts.to), L = R.len / 15 // 15 см на клетку
    c.save(); c.lineCap = 'round'; c.globalCompositeOperation = 'lighter'
    const n = 3 + Math.floor(Math.random() * 3)
    for (let k = 0; k < n; k++) {
      let a = -Math.PI / 2 + (Math.random() - .5) * 2.6, x = x0 + Math.cos(a) * .35, y = y0 + Math.sin(a) * .18, len = L * (0.6 + Math.random() * .6)
      c.strokeStyle = `rgba(200,180,255,${.5 + Math.random() * .4})`; c.lineWidth = .035; c.shadowColor = '#a08cff'; c.shadowBlur = 10 / S
      c.beginPath(); c.moveTo(x * S, y * S); const st = Math.max(4, Math.round(len * 5))
      for (let i = 0; i < st; i++) { a += (Math.random() - .5) * .9; x += Math.cos(a) * len / st; y += Math.sin(a) * len / st; c.lineTo(x * S, y * S); if (Math.random() < .12) { c.moveTo(x * S, y * S) } }
      c.lineWidth = 1.6; c.stroke()
    }
    c.restore()
  }

  /* ---------- кадр ---------- */
  let last = performance.now(), acc = 0
  function frame(now) {
    const dtR = Math.min(0.05, (now - last) / 1000); last = now
    if (running && SIM) {
      acc += dtR * fast; let n = 0
      while (acc >= 1 / 240 && n < 240) { E.step(SIM, 1 / 240); handleEvents(); acc -= 1 / 240; n++; if (!L.sandbox && checkGoals(1 / 240) && !winT) winT = now }
      SIM.parts.forEach(p => { const [cx0, cy0] = E.center(p), k = Math.floor(cy0) * G.w + Math.floor(cx0); p.s.T = SIM.heat[k]; if (p.type === 'solar') p.s.lit = Math.min(1, (SIM.light[k] || 0) / 1000) })
      buzz(G.parts.some(p => p.type === 'buzzer' && p.s && p.s.on))
      // достижения во время работы
      G.parts.forEach(p => { if (p.type === 'lamp' && p.s && p.s.br > .6 && !p.s.burned) unlock('first'); if (p.type === 'rotor' && p.s && Math.abs(p.s.omega * 60 / TAU) >= 300) { unlock('rotor'); if ([2, 3, 5, 8].includes((p.cfg.mag || []).filter(Boolean).length)) unlock('fibo') } })
      if (SIM.beamHit && SIM.beamHit.size) unlock('laser')
      if (SIM.tesla && SIM.tesla.ok) { if (SIM.tesla.det < 0.02 && SIM.tesla.len > 10) unlock('tesla'); if (SIM.tesla.len >= 100) unlock('meter1'); if (Math.random() < .15) noise(.04, .05, 3000 + Math.random() * 2000) }
      renderGoalsThrottled(now)
      if (now - logT > 600 && SIM.t > 0.35) { logT = now; G.log = window.M_EXPLAIN(SIM, G, L); renderLog() }
      if (winT > 0 && now - winT > 1200 && !$('#mWin').classList.contains('on')) { winT = -1; win() }
      if (selPart && (meterMode || $('#mtr'))) updMeter()
    }
    stepFx(dtR)
    draw(now / 1000)
    requestAnimationFrame(frame)
  }
  let gT = 0; function renderGoalsThrottled(now) { if (now - gT > 150) { gT = now; renderGoals() } }

  function draw(T) {
    if (!G) return
    const c = cx; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, VW, VH); c.setTransform(DPR, 0, 0, DPR, DPR * ox, DPR * oy); const W = G.w * S, H = G.h * S
    // доска — чертёжная бумага
    c.save(); c.shadowColor = PAL.shadow; c.shadowBlur = 26; c.shadowOffsetY = 8; rr(c, -6, -6, W + 12, H + 12, 18); const bg = c.createLinearGradient(0, 0, W, H); bg.addColorStop(0, PAL.board1); bg.addColorStop(1, PAL.board2); c.fillStyle = bg; c.fill(); c.restore()
    c.save(); rr(c, -6, -6, W + 12, H + 12, 18); c.strokeStyle = PAL.frame; c.lineWidth = 1; c.stroke(); c.restore()
    c.lineWidth = 1; c.strokeStyle = PAL.minor; c.beginPath(); for (let x = 0; x <= G.w * 5; x++) { if (x % 5) { c.moveTo(x * S / 5, 0); c.lineTo(x * S / 5, H) } } for (let y = 0; y <= G.h * 5; y++) { if (y % 5) { c.moveTo(0, y * S / 5); c.lineTo(W, y * S / 5) } } if (S > 40) c.stroke()
    c.strokeStyle = PAL.major; c.beginPath(); for (let x = 0; x <= G.w; x++) { c.moveTo(x * S, 0); c.lineTo(x * S, H) } for (let y = 0; y <= G.h; y++) { c.moveTo(0, y * S); c.lineTo(W, y * S) } c.stroke()
    // золотая спираль на фоне
    c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip(); c.strokeStyle = PAL.spiral; c.lineWidth = 1.5; c.beginPath(); const cxs = W * .62, cys = H * .62; for (let a = 0; a < 5 * TAU; a += .05) { const r = 2 * Math.pow(1.3063, a); if (r > Math.max(W, H)) break; c.lineTo(cxs + r * Math.cos(a), cys + r * Math.sin(a)) } c.stroke(); c.restore()
    if (running && SIM) {
      // тепло
      for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) { const t = SIM.heat[y * G.w + x]; if (t > 35) { c.fillStyle = `rgba(255,${Math.max(60, 160 - t * .4)},60,${Math.min(.35, (t - 35) / 400)})`; c.fillRect(x * S, y * S, S, S) } }
    }
    // детали
    const ghost = drag && ptr && ptr.moved ? drag : null
    G.parts.forEach(p => {
      if (ghost && ghost.p === p) return
      drawAt(c, p, T)
    })
    if (ghost) { const q = Object.assign({}, ghost.p, { x: ghost.x, y: ghost.y }); c.globalAlpha = fits(ghost.p, ghost.x, ghost.y, ghost.p.r) ? .75 : .3; drawAt(c, q, T); c.globalAlpha = 1 }
    // лучи лазера
    if (running && SIM && SIM.beams && SIM.beams.length) { c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; SIM.beams.forEach(b => { [[S * .22, 'rgba(255,40,40,.16)'], [S * .09, 'rgba(255,70,70,.5)'], [Math.max(1.5, S * .025), '#ffe0e0']].forEach(([lw, col]) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(b.x1 * S, b.y1 * S); c.lineTo(b.x2 * S, b.y2 * S); c.stroke() }); c.fillStyle = 'rgba(255,200,200,.9)'; c.beginPath(); c.arc(b.x2 * S, b.y2 * S, S * (.06 + .02 * Math.sin(T * 20)), 0, TAU); c.fill() }); c.restore() }
    // провода
    G.wires.forEach(w => {
      if (pend && pend.grab === w) return
      const q = wirePts(w); if (!q) return
      c.lineCap = 'round'; c.strokeStyle = PAL.wsh; c.lineWidth = Math.max(3, S * .075); c.beginPath(); c.moveTo(q.x1 * S, q.y1 * S + 2); c.quadraticCurveTo(q.mx * S, q.my * S + 2, q.x2 * S, q.y2 * S + 2); c.stroke()
      const g = c.createLinearGradient(q.x1 * S, q.y1 * S, q.x2 * S, q.y2 * S); g.addColorStop(0, '#e9a26a'); g.addColorStop(.5, '#ffd0a2'); g.addColorStop(1, '#c97a44'); c.strokeStyle = g; c.lineWidth = Math.max(2.4, S * .055); c.beginPath(); c.moveTo(q.x1 * S, q.y1 * S); c.quadraticCurveTo(q.mx * S, q.my * S, q.x2 * S, q.y2 * S); c.stroke()
      if (running) { const ti = (p, k) => p.s ? (p.type === 'relay' && k >= 2 ? p.s.ik : p.s.i) : null, sg = k => (k % 2 === 0 ? -1 : 1), ia0 = ti(q.a, w.ta), ib0 = ti(q.b, w.tb), ia = ia0 != null ? ia0 * sg(w.ta) : ib0 != null ? ib0 * -sg(w.tb) : 0; const I = Math.abs(ia); if (I > 1e-3) { const sp = Math.min(2.5, .3 + I * 1.2), dir = Math.sign(ia); c.fillStyle = '#fff6c8'; for (let k = 0; k < 4; k++) { let t = ((T * sp + k / 4) % 1); if (dir < 0) t = 1 - t; const x = (1 - t) * (1 - t) * q.x1 + 2 * (1 - t) * t * q.mx + t * t * q.x2, y = (1 - t) * (1 - t) * q.y1 + 2 * (1 - t) * t * q.my + t * t * q.y2; c.beginPath(); c.arc(x * S, y * S, Math.max(1.6, S * .035), 0, TAU); c.fill() } } }
    })
    // клеммы
    G.parts.forEach(p => PD[p.type].T.forEach((_, k) => { const [x, y] = E.termW(p, k); const isP = pend && pend.p === p && pend.k === k; c.fillStyle = isP ? '#fff' : wireMode ? '#ffb070' : '#d88b4a'; c.beginPath(); c.arc(x * S, y * S, Math.max(3.2, S * (wireMode ? .085 : .06)) * (isP ? 1.3 : 1), 0, TAU); c.fill(); if (wireMode) { c.strokeStyle = 'rgba(255,176,112,.35)'; c.lineWidth = 2; c.beginPath(); c.arc(x * S, y * S, S * .16 + Math.sin(T * 4) * 2, 0, TAU); c.stroke() } }))
    if (!running && (wireMode || pend)) G.wires.forEach(w => { if (pend && pend.grab === w) return; const q = wirePts(w); if (!q) return; const x = .25 * q.x1 + .5 * q.mx + .25 * q.x2, y = .25 * q.y1 + .5 * q.my + .25 * q.y2, t = wireCm(w) + ' см'; c.font = `600 ${Math.max(9, S * .15)}px Onest, Inter`; const tw = c.measureText(t).width + 8; c.fillStyle = PAL.lenBg; rr(c, x * S - tw / 2, y * S - 8, tw, 16, 8); c.fill(); c.fillStyle = PAL.len; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x * S, y * S + .5) })
    if (pend && pend.grab && hover) { const w = pend.grab, o = pend.end === 'a' ? [w.b, w.tb] : [w.a, w.ta], op = G.parts.find(p => p.uid === o[0]); if (op) { const [x, y] = E.termW(op, o[1]); c.strokeStyle = '#e0925a'; c.setLineDash([8, 6]); c.lineWidth = Math.max(2.4, S * .05); c.beginPath(); c.moveTo(x * S, y * S); c.lineTo(hover[0] * S, hover[1] * S); c.stroke(); c.setLineDash([]); c.fillStyle = '#e0925a'; c.beginPath(); c.arc(hover[0] * S, hover[1] * S, Math.max(4, S * .07), 0, TAU); c.fill() } }
    if (pend && !pend.grab && hover) { const [x, y] = E.termW(pend.p, pend.k); c.strokeStyle = 'rgba(255,208,162,.7)'; c.setLineDash([6, 6]); c.lineWidth = 2; c.beginPath(); c.moveTo(x * S, y * S); c.lineTo(hover[0] * S, hover[1] * S); c.stroke(); c.setLineDash([]) }
    // шары
    if (running && SIM) SIM.balls.forEach(b => { const g = c.createRadialGradient((b.x - .1) * S, (b.y - .1) * S, 1, b.x * S, b.y * S, b.r * S); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#c9cfdb'); g.addColorStop(1, '#5d6476'); c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(b.x * S, (b.y + b.r * .9) * S, b.r * S * .8, b.r * S * .25, 0, 0, TAU); c.fill(); c.fillStyle = g; c.beginPath(); c.arc(b.x * S, b.y * S, b.r * S, 0, TAU); c.fill() })
    // выделение
    if (selPart && G.parts.includes(selPart)) { const { W: w, H: h } = E.dims(selPart); c.strokeStyle = meterMode || running ? '#5fd0bf' : '#f2c464'; c.lineWidth = 2; c.setLineDash([5, 5]); c.lineDashOffset = -T * 20; rr(c, selPart.x * S + 2, selPart.y * S + 2, w * S - 4, h * S - 4, 10); c.stroke(); c.setLineDash([]) }
    // подсветка клетки для установки
    if (selType && hover && !running) { const d = PD[selType], x = Math.floor(hover[0]), y = Math.floor(hover[1]); c.strokeStyle = 'rgba(242,196,100,.7)'; c.lineWidth = 2; c.setLineDash([4, 4]); c.strokeRect(x * S + 3, y * S + 3, d.w * S - 6, d.h * S - 6); c.setLineDash([]) }
    if (running) streamers(c)
    // частицы
    c.globalCompositeOperation = 'lighter'
    fx.forEach(f => { c.globalAlpha = Math.max(0, f.life); c.fillStyle = f.c; c.beginPath(); c.arc(f.x * S, f.y * S, Math.max(1, f.s * S), 0, TAU); c.fill() })
    rockets.forEach(r => { c.globalAlpha = 1; c.fillStyle = '#fff'; c.beginPath(); c.arc(r.x * S, r.y * S, Math.max(2, S * .06), 0, TAU); c.fill() })
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'
  }
  function drawAt(c, p, T) {
    const d = PD[p.type], { W, H } = E.dims(p)
    c.save(); c.translate((p.x + W / 2) * S, (p.y + H / 2) * S); c.rotate(p.r * Math.PI / 2); c.translate(-d.w / 2 * S, -d.h / 2 * S); c.scale(S, S)
    drawPart(c, p, T, false); c.restore()
    // подписи без поворота
    if (p.type === 'battery') { c.fillStyle = PAL.volt; c.font = `700 ${Math.max(9, S * .16)}px Onest, Inter`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(p.cfg.hide ? '? В' : (p.cfg.V || 9) + ' В', (p.x + .5) * S, (p.y + .97) * S - 2) }
    if (p.id && p.id.length <= 3 && !['ball'].includes(p.type)) { c.fillStyle = PAL.label; c.font = `600 ${Math.max(8, S * .13)}px Onest, Inter`; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(p.id, (p.x + .1) * S, (p.y + .22) * S) }
    if (p.fixed) { c.fillStyle = PAL.dot; c.beginPath(); c.arc((p.x + W - .14) * S, (p.y + .14) * S, Math.max(1.5, S * .025), 0, TAU); c.fill() }
  }

  /* ---------- старт ---------- */
  renderHome()
  requestAnimationFrame(frame)
  const qs = new URLSearchParams(location.search); if (qs.get('lv')) { const i = LV.findIndex(l => l.id === qs.get('lv')); if (i >= 0) openLevel(i) }
  window.__mast = { view: () => ({ ox, oy, S }), G: () => G, sim: () => SIM, openLevel, startRun, stopRun, newPart, persist, place: (t, x, y, r = 0, cfg) => { const p = newPart(t, x, y, r, cfg || {}); G.parts.push(p); if (G.inv && G.inv[t] != null) G.inv[t]--; return p }, wire: (a, ta, b, tb) => G.wires.push({ a: a.uid, ta, b: b.uid, tb }), byId }
})()
