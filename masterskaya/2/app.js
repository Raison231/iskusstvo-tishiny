/* Мастерская Тишины — интерфейс, отрисовка, управление, цели и достижения. */
(() => {
  'use strict'
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)]
  const C2 = window.M_CORE, AIR = window.M_AIR, REF = window.M_REF || {}
  const PD = window.M_PARTS, LV = window.M_LEVELS, CH = window.M_CHAPTERS, ACH = window.M_ACH, E = window.M_ENGINE, TW = window.M_TW || {}
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII']
  const THEMES = {
    light: { board1: '#fffdf9', board2: '#fdf4ea', minor: 'rgba(14,90,86,.06)', major: 'rgba(14,90,86,.13)', spiral: 'rgba(216,106,66,.13)', tileTop: '#ffffff', tileBot: '#eef3f0', tileLine: 'rgba(16,62,60,.20)', tileHi: 'rgba(255,255,255,1)', shadow: 'rgba(20,70,68,.20)', label: 'rgba(16,48,47,.66)', dot: 'rgba(16,48,47,.32)', volt: '#a84d1c', heat: 1, frame: 'rgba(14,90,86,.16)', len: '#0e5a56', lenBg: 'rgba(255,253,249,.94)', wsh: 'rgba(20,70,68,.16)', ring: '14,110,104' },
    dark: { board1: '#143a3c', board2: '#0e2d30', minor: 'rgba(190,240,230,.045)', major: 'rgba(190,240,230,.10)', spiral: 'rgba(255,200,150,.12)', tileTop: '#2a5557', tileBot: '#1c4144', tileLine: 'rgba(220,255,248,.14)', tileHi: 'rgba(255,255,255,.10)', shadow: 'rgba(0,12,14,.5)', label: 'rgba(235,250,246,.66)', dot: 'rgba(235,250,246,.3)', volt: '#ffcf9a', heat: 1, frame: 'rgba(220,255,248,.10)', len: '#ffe2c4', lenBg: 'rgba(10,34,36,.92)', wsh: 'rgba(0,14,16,.45)', ring: '160,226,214' }
  }
  let THEME = (() => { try { return localStorage.getItem('iit-m2-theme') } catch { return null } })() || 'dark', PAL = THEMES[THEME]
  function setTheme(t) { THEME = t; PAL = THEMES[t]; document.documentElement.dataset.theme = t; try { localStorage.setItem('iit-m2-theme', t) } catch {} const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'light' ? '#fbf1e6' : '#0a2224'; if (typeof G !== 'undefined' && G && L) renderTray(); if ($('#home').classList.contains('on')) renderHome() }
  document.documentElement.dataset.theme = THEME
  $$('.thm').forEach(b => b.onclick = () => setTheme(THEME === 'light' ? 'dark' : 'light'))
  const GRAN = ['', '', '', 'Мера', 'Опора', 'Поток', 'Гармония', 'Глубина', 'Сила', 'Тишина']
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  const TAU = Math.PI * 2

  /* ---------- сохранения ---------- */
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d } catch { return d } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } }
  const PROG = LS.get('iit-m2', { lv: {}, ach: {} }); PROG.lv = PROG.lv || {}; PROG.ach = PROG.ach || {}; PROG.gr = PROG.gr || {}; PROG.seen = PROG.seen || {}; PROG.at = PROG.at || {}; PROG.zero = PROG.zero || {}; PROG.seal = PROG.seal || {}; PROG.seam = PROG.seam || {}; PROG.guess = PROG.guess || { ok: 0, n: 0 }
  const saveProg = () => LS.set('iit-m2', PROG)

  /* ---------- звук ---------- */
  let AC = null, buzzOsc = null
  const ac = () => { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume() } catch {} return AC }
  function tone(f, d = 0.08, type = 'sine', vol = 0.07, slide = 0) { if (PROG.mute) return; const a = ac(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, a.currentTime); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f + slide), a.currentTime + d); g.gain.setValueAtTime(vol, a.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + d); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + d + 0.02) }
  function noise(d = 0.2, vol = 0.12, f = 1200) { if (PROG.mute) return; const a = ac(); if (!a) return; const L = Math.floor(a.sampleRate * d), b = a.createBuffer(1, L, a.sampleRate), x = b.getChannelData(0); for (let i = 0; i < L; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 2); const s = a.createBufferSource(); s.buffer = b; const fl = a.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f; const g = a.createGain(); g.gain.value = vol; s.connect(fl).connect(g).connect(a.destination); s.start() }
  const SND = { place: () => tone(520, 0.06, 'triangle', 0.06), wire: () => { tone(880, 0.05, 'sine', 0.05); setTimeout(() => tone(1320, 0.06, 'sine', 0.04), 50) }, del: () => tone(220, 0.1, 'triangle', 0.06, -80), run: () => tone(440, 0.15, 'sine', 0.06, 440), stop: () => tone(660, 0.12, 'sine', 0.05, -330), click: () => tone(1500, 0.03, 'square', 0.03), pop: () => { noise(0.5, 0.3, 500); tone(180, 0.3, 'sine', 0.12, -120) }, burn: () => noise(0.25, 0.2, 2500), win: () => {}, ach: () => [784, 1175].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'sine', 0.07), i * 90)), ignite: () => noise(0.3, 0.08, 3500) }
  function buzz(on) { const a = AC; if (!a) return; if (PROG.mute) on = false; if (on && !buzzOsc) { const o = a.createOscillator(), g = a.createGain(); o.type = 'square'; o.frequency.value = 2400; g.gain.value = 0.025; o.connect(g).connect(a.destination); o.start(); buzzOsc = { o, g } } if (!on && buzzOsc) { buzzOsc.o.stop(); buzzOsc = null } }

  /* ---------- главное меню ---------- */
  const BR = window.M_BRANCHES || [], OPT = window.M_OPTICS
  const brOf = id => BR.find(b => b.id === id)
  const stars = id => (PROG.lv[id] && PROG.lv[id].stars) || 0
  function unlocked(i) {
    const l = LV[i]; if (!l || l.sandbox || PROG.lv[l.id] || PROG.all) return true
    if (l.br) { const sib = LV.filter(q => q.br === l.br), k = sib.indexOf(l); return k === 0 || !!PROG.lv[sib[k - 1].id] }
    if (i === 0) return true
    let j = i - 1; while (j >= 0 && LV[j].br) j--; return j < 0 || !!PROG.lv[LV[j].id]
  }
  const pathLv = () => LV.filter(l => !l.sandbox && !l.br)
  function nextLevel() { let i = LV.findIndex((l, k) => !l.sandbox && !l.br && unlocked(k) && !PROG.lv[l.id]); return i < 0 ? 0 : i }
  let TAB = 'path', OPENBR = null, SEL = null, SEED = null
  $$('#tabs button').forEach(b => b.onclick = () => { TAB = b.dataset.tab; renderHome(); $('#hBody').scrollTop = 0 })
  $('#hMax').onclick = () => { TAB = 'me'; renderHome(); $('#hBody').scrollTop = 0 }
  function brProg(id) { const ls = LV.filter(l => l.br === id); return [ls.filter(l => PROG.lv[l.id]).length, ls.length] }
  function optProg() { return [OPT.OL.filter(l => PROG.lv[l.id]).length, OPT.OL.length] }
  const days = t => (Date.now() - t) / 864e5
  const lawPct = k => { const ls = LV.filter(l => !l.sandbox && l.br !== 'trials' && C2.lawOf(l) === k); return Math.round(ls.reduce((s, l) => s + (PROG.gr[l.id] || 0), 0) / (ls.length * 9) * 100) }
  // Искра-планировщик: одна подсказка «что сейчас», без ленты заданий
  function coach() {
    const back = LV.filter(l => PROG.lv[l.id] && PROG.at[l.id] && days(PROG.at[l.id]) >= 1 && (PROG.gr[l.id] || 0) < 9).sort((a, b) => PROG.at[a.id] - PROG.at[b.id])[0]
    if (back) return { i: LV.indexOf(back), k: 'Новый виток', t: back.t, d: `В прошлый раз ${PROG.gr[back.id]} из 9. Память крепнет, когда к ней возвращаются.` }
    const tr = LV.filter(l => l.br === 'trials' && PROG.lv[l.src]), day = tr[Math.floor(Date.now() / 864e5) % (tr.length || 1)]
    if (day) return { i: LV.indexOf(day), k: 'Испытание дня', t: day.t, d: day.story }
    return null
  }
  function renderHome() {
    $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === TAB))
    const P = pathLv(), done = P.filter(l => PROG.lv[l.id]).length
    $('#hSub').textContent = done ? `${done} из 108 звучат` : 'версия 2.0'
    const W = $('#hWrap'); let h = ''; SEED = null
    if (TAB === 'path') {
      if (SEL == null || !LV[SEL]) SEL = nextLevel()
      h += `<div class="seedw"><canvas id="seed" role="img" aria-label="108 глав, разложенных по золотому углу"></canvas></div><div id="selC"></div>`
      const co = coach(); if (co) h += `<button class="card2" data-lv="${co.i}" style="--c:var(--cu)"><span class="tx"><small>${co.k}</small><b>${esc(co.t)}</b><small>${esc(co.d)}</small></span><span class="pr">→</span></button>`
      const [zd] = brProg('zero')
      h += `<button class="zcard" id="toZero"><span class="zr">${[...Array(9)].map((_, k) => `<i class="${k < zd ? 'on' : ''}"></i>`).join('')}</span><span><b>Девять пустот</b><small>Новая ветка: склад пуст, механизм уже собран. Услышь лишнее и убери.</small></span></button>`
      h += `<div class="sec"><b>Восемь колец</b><span>1 + 2 + 3 + 5 + 8 + 13 + 21 + 55 = 108</span></div><div id="chaps"></div>`
    }
    if (TAB === 'zero') {
      const b = brOf('zero'), ls = LV.map((l, i) => [l, i]).filter(([l]) => l.br === 'zero')
      h += `<div class="zhero"><div class="zero"></div><h1>Девять пустот</h1><p>${esc(b.say)}</p></div><div class="zlist">` + ls.map(([l, i]) => { const ok = PROG.lv[l.id], lk = !unlocked(i); return `<button class="zl ${ok ? 'done' : ''} ${lk ? 'lock' : ''}" data-i="${i}"><i>${l.bn}</i><span><b>${esc(l.t)}</b><small>${ok ? esc(l.life) : lk ? 'после пустоты ' + (l.bn - 1) : 'убрать: ' + l.cut}</small></span></button>` }).join('') + '</div>'
    }
    if (TAB === 'branches') {
      const [d0, n0] = optProg()
      h += `<div class="sec"><b>Ветки</b><span>сюжеты Макса</span></div>`
      BR.filter(b => b.id !== 'zero').forEach(b => { const [d, n] = brProg(b.id); h += `<div class="brc ${OPENBR === b.id ? 'open' : ''}" style="--c:${b.c}" data-br="${b.id}"><div class="art">${ART[b.id] || ''}<div><b>${esc(b.t)}</b><small>${esc(b.sub)} · ${d}/${n}</small></div></div><div class="bb">${say(esc(b.say), '', 'max')}<div class="tiles">${LV.map((l, i) => [l, i]).filter(([l]) => l.br === b.id).map(([l, i]) => tileH(l, i, b.c)).join('')}</div></div></div>` })
      h += `<div class="brc ${OPENBR === 'light' ? 'open' : ''}" style="--c:#7d6be0" data-br="light"><div class="art">${ART.light}<div><b>Свет и радуга</b><small>оптический стол · ${d0}/${n0}</small></div></div><div class="bb">${say('Зеркала здесь поворачиваются на любой угол, до градуса. Призма раскладывает белый свет на семь цветов.', '', 'max')}<div class="tiles">${OPT.OL.map((l, i) => `<button class="tl ${PROG.lv[l.id] ? 'done' : ''} ${!PROG.all && i && !PROG.lv[OPT.OL[i - 1].id] && !PROG.lv[l.id] ? 'lock' : ''}" data-opt="${i}" style="--c:#7d6be0"><i>${l.n}</i><b>${esc(l.t)}</b></button>`).join('')}</div><button id="optFree" style="margin-top:10px;width:100%">Свободный оптический стол</button></div></div>`
    }
    if (TAB === 'sand') {
      PROG.ws = PROG.ws || []
      h += `<div class="sec"><b>Свои мастерские</b><span>${PROG.ws.length || ''}</span></div><div class="modes">${WSMODES.map(m => `<button data-new="${m.id}" style="--c:${m.c}">${esc(m.t)}<small>${esc(m.d)}</small></button>`).join('')}</div>`
      h += PROG.ws.length ? `<div class="wsl">${PROG.ws.slice().reverse().map(w => { const m = WSMODES.find(x => x.id === w.mode) || WSMODES[0]; return `<div class="ws" style="--c:${m.c}"><span class="tx" data-ws="${w.id}"><b>${esc(w.name)}</b><small>${esc(m.t)} · ${new Date(w.at).toLocaleDateString('ru')}</small></span><button data-ren="${w.id}" aria-label="Переименовать">✎</button><button data-del="${w.id}" aria-label="Удалить">✕</button></div>` }).join('')}</div>` : say('Место для своих изобретений. Всё сохраняется само.', '', 'max')
    }
    if (TAB === 'me') h += meHtml()
    W.innerHTML = h
    if (TAB === 'path') { renderChaps(); seedInit(); renderSel(); $('#toZero').onclick = () => { TAB = 'zero'; renderHome(); $('#hBody').scrollTop = 0 } }
    if (TAB === 'me') meBind()
    $$('#hWrap .zl').forEach(b => b.onclick = () => { const i = +b.dataset.i; if (!unlocked(i)) return toastMsg('○', 'Сначала предыдущая пустота'); openLevel(i) })
    $$('#hWrap .card2[data-lv]').forEach(b => b.onclick = () => openLevel(+b.dataset.lv))
    $$('#hWrap .brc .art').forEach(a => a.onclick = () => { const id = a.parentElement.dataset.br; OPENBR = OPENBR === id ? null : id; a.parentElement.classList.toggle('open') })
    $$('#hWrap .brc .tl[data-i]').forEach(b => b.onclick = () => { const i = +b.dataset.i; if (!unlocked(i)) { toastMsg('○', 'Сначала пройди предыдущий уровень'); return } openLevel(i) })
    $$('#hWrap .tl[data-opt]').forEach(b => b.onclick = () => { if (b.classList.contains('lock')) { toastMsg('○', 'Сначала предыдущий опыт'); return } window.OPTUI.open(+b.dataset.opt) })
    if ($('#optFree')) $('#optFree').onclick = () => window.OPTUI.open(-1)
    $$('#hWrap [data-new]').forEach(b => b.onclick = () => newWs(b.dataset.new))
    $$('#hWrap [data-ws]').forEach(b => b.onclick = () => openWs(b.dataset.ws))
    $$('#hWrap [data-ren]').forEach(b => b.onclick = () => { const w = PROG.ws.find(x => x.id === b.dataset.ren); ask('Имя мастерской', '', 'Сохранить', n => { if (n.trim()) { w.name = n.trim().slice(0, 40); saveProg(); renderHome() } }, w.name) })
    $$('#hWrap [data-del]').forEach(b => b.onclick = () => { const w = PROG.ws.find(x => x.id === b.dataset.del); ask('Удалить «' + w.name + '»?', 'Вернуть мастерскую не получится.', 'Удалить', () => { PROG.ws = PROG.ws.filter(x => x !== w); try { localStorage.removeItem('iit-m2-b-' + w.id); localStorage.removeItem('iit-m2-opt-ws-' + w.id) } catch {} saveProg(); renderHome() }) })
  }
  /* подсолнух: главы стоят под золотым углом 137,5° — так семена не заслоняют друг друга */
  const GA = Math.PI * (3 - Math.sqrt(5)), seedPos = (k, R) => { const r = R * Math.sqrt((k + .55) / 108.6), a = k * GA - Math.PI / 2; return [r * Math.cos(a), r * Math.sin(a)] }
  function seedInit() {
    const el = $('#seed'), w = el.parentElement.clientWidth, sz = Math.min(w, 540), d = Math.min(devicePixelRatio || 1, 2.5)
    el.width = el.height = Math.round(sz * d); el.style.width = el.style.height = sz + 'px'; SEED = { el, c: el.getContext('2d'), sz, d, R: sz * .475, rip: [] }
    let dn = false
    const pick = e => { const r = el.getBoundingClientRect(), x = e.clientX - r.left - sz / 2, y = e.clientY - r.top - sz / 2; let b = 0, bd = 1e9; for (let k = 0; k < 108; k++) { const [a, q] = seedPos(k, SEED.R), z = (a - x) ** 2 + (q - y) ** 2; if (z < bd) { bd = z; b = k } } if (bd > (sz * .09) ** 2) return; if (b !== SEL) { SEL = b; renderSel(); buzzHand(4); SEED.rip.push([...seedPos(b, SEED.R), performance.now() / 1000]); if (SEED.rip.length > 5) SEED.rip.shift(); if (AC) tone(216 * [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8, 2, 9 / 4][C2.root9(b + 1) - 1], .35, 'sine', .035) } }
    el.onpointerdown = e => { ac(); dn = true; pick(e) }; el.onpointermove = e => { if (dn && e.pointerType === 'mouse') pick(e) }; el.onpointerup = el.onpointerleave = () => { dn = false }
  }
  function seedFrame(T) {
    const s = SEED; if (!s || !s.el.isConnected) return; const c = s.c, dark = THEME === 'dark', nx = nextLevel(), br = RM ? .5 : .5 - .5 * Math.cos(T * TAU / 10)
    c.setTransform(s.d, 0, 0, s.d, s.d * s.sz / 2, s.d * s.sz / 2); c.clearRect(-s.sz, -s.sz, s.sz * 2, s.sz * 2)
    c.lineWidth = 1
    let q = 0; CH.forEach(ch => { q += ch.n; const r = s.R * Math.sqrt(q / 108.6) + (q === 108 ? 7 : 0); c.strokeStyle = `rgba(${PAL.ring},${.09 + .05 * br})`; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke() })
    if (!RM) s.rip.forEach(([x, y, t]) => { const a = T - t; if (a > 2.4) return; for (let k = 0; k < 3; k++) { const r = a * 90 - k * 16; if (r > 0) { c.strokeStyle = `rgba(${PAL.ring},${.35 * (1 - a / 2.4)})`; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke() } } })
    const r0 = s.R * .0715
    for (let k = 0; k < 108; k++) {
      const l = LV[k], [x, y] = seedPos(k, s.R), col = CH[l.ch].c, ok = PROG.lv[l.id], op = unlocked(k), g = PROG.gr[l.id] || 0, r = r0 * (.8 + .22 * k / 108)
      if (ok) { c.globalAlpha = .16 + .1 * br; c.fillStyle = col; c.beginPath(); c.arc(x, y, r * 1.5, 0, TAU); c.fill(); c.globalAlpha = .55 + g / 9 * .45; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.globalAlpha = 1; if (g >= 9) { c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r * .34, 0, TAU); c.fill() } if (PROG.zero[l.id]) { c.strokeStyle = dark ? '#fff' : '#12302f'; c.lineWidth = 1.4; c.beginPath(); c.arc(x, y, r * 1.18, 0, TAU); c.stroke() } }
      else { c.globalAlpha = op ? 1 : dark ? .5 : .42; c.fillStyle = col; c.beginPath(); c.arc(x, y, r * (op ? .82 : .66), 0, TAU); if (op && k !== nx) { c.strokeStyle = col; c.lineWidth = 1.6; c.stroke() } else c.fill(); c.globalAlpha = 1 }
      if (k === nx && !ok) { c.strokeStyle = col; c.lineWidth = 2; c.globalAlpha = .75 - .55 * br; c.beginPath(); c.arc(x, y, r * (1.1 + br * .9), 0, TAU); c.stroke(); c.globalAlpha = 1 }
      if (k === SEL) { c.strokeStyle = dark ? '#ffe7cf' : '#12302f'; c.lineWidth = 2.2; c.beginPath(); c.arc(x, y, r * 1.42, 0, TAU); c.stroke() }
    }
  }
  function renderSel() {
    const l = LV[SEL], ch = CH[l.ch], ok = PROG.lv[l.id], op = unlocked(SEL), g = PROG.gr[l.id] || 0, el = $('#selC'); if (!el) return
    el.innerHTML = `<div class="sel" style="--c:${ch.c}"><span class="no">${PROG.seal[l.id] ? '<canvas width="112" height="112"></canvas>' : l.n}</span><span class="tx"><small>${esc(ch.t)} · глава ${l.n} из 108</small><b>${esc(l.t)}</b><small>${ok ? `Грань ${g} из 9${PROG.zero[l.id] ? ' · ноль лишнего' : ''}` : op ? esc(l.story || ch.sub) : 'Откроется, когда зазвучит предыдущая'}</small></span><button class="pri" ${op ? '' : 'disabled'}>${ok ? 'Снова' : 'Войти'}</button></div>`
    const cv = el.querySelector('canvas'); if (cv) sealOf(cv, l)
    el.querySelector('button').onclick = () => openLevel(SEL)
  }
  const sealOf = (cv, l) => { const q = PROG.seal[l.id]; C2.seal(cv, { root: C2.root9(l.bn || l.n), color: l.br ? brOf(l.br).c : CH[l.ch].c, modes: q.m, R: q.R }) }
  function meHtml() {
    const g = PROG.guess, sl = LV.filter(l => PROG.seal[l.id]).sort((a, b) => (PROG.at[b.id] || 0) - (PROG.at[a.id] || 0)).slice(0, 12), sn = Object.keys(PROG.seam).length
    return `<div class="sec"><b>Девять законов</b><span>растут от граней</span></div><div class="laws">${C2.LAWS.map((w, k) => { const p = lawPct(k); return `<details><summary><i>${k + 1}</i><b>${w.n}</b><u><em style="width:${p}%"></em></u><small>${p}%</small></summary><p>${w.d}</p><p class="hand">${w.w}</p></details>` }).join('')}</div>
    <div class="sec"><b>Золотые швы</b><span>${sn} из 9</span></div><p class="note">Ошибка заживает и остаётся знанием. Собери все девять — ошибаться здесь выгодно.</p><div class="seams">${C2.SEAMS.map(q => PROG.seam[q.k] ? `<div class="on"><b>${q.n}</b><small>${q.d}</small></div>` : `<div><b>${q.n}</b><small>ещё не случилось</small></div>`).join('')}</div>
    ${sl.length ? `<div class="sec"><b>Печати</b><span>узоры твоих механизмов</span></div><div class="seals">${sl.map(l => `<span><canvas width="150" height="150" data-s="${l.id}"></canvas><small>${esc(l.t)}</small></span>`).join('')}</div>` : ''}
    ${g.n ? `<div class="sec"><b>Наблюдатель</b><span>${g.ok} из ${g.n} предвидений сбылось</span></div>` : ''}
    <div class="sec"><b>Настройки</b></div><div class="sets"><button id="sMute" aria-pressed="${!PROG.mute}">Звук поля <u>${PROG.mute ? 'выключен' : 'включён'}</u></button><button id="sAll" aria-pressed="${!!PROG.all}">Открыть все уровни <u>${PROG.all ? 'открыты' : 'по порядку'}</u></button><button id="sGate">Три вдоха: пройти порог заново</button><button id="sStory">История Макса</button><button id="sSpirit">Что нового в 2.0 и почему</button><a href="https://raison231.github.io/iskusstvo-tishiny/" target="_blank" rel="noopener">Игра «Искусство тишины» ↗</a><a href="https://raison231.github.io/iskusstvo-tishiny/masterskaya/" target="_blank" rel="noopener">Мастерская, первая версия ↗</a><claude-share></claude-share></div>
    <div class="sec"><b>Награды</b><span>${Object.keys(PROG.ach).length} из ${ACH.length}</span></div><div class="achs">${ACH.filter(a => PROG.ach[a.id]).map(a => `<div class="ach on"><b>${esc(a.t)}</b><small>${esc(a.d)}</small></div>`).join('') || '<p class="note">Появятся сами, по дороге.</p>'}</div>`
  }
  function meBind() {
    $$('#hWrap canvas[data-s]').forEach(cv => sealOf(cv, LV.find(l => l.id === cv.dataset.s)))
    $('#sMute').onclick = toggleMute; $('#sAll').onclick = () => { PROG.all = !PROG.all; saveProg(); const y = $('#hBody').scrollTop; renderHome(); $('#hBody').scrollTop = y }
    $('#sGate').onclick = showGate; $('#sStory').onclick = showStory; $('#sSpirit').onclick = showSpirit
  }
  function toggleMute() { PROG.mute = !PROG.mute; saveProg(); AIR.mute(PROG.mute); syncMute(); if (!PROG.mute && running) AIR.start(C2.root9(L.bn || L.n || 9)); if ($('#home').classList.contains('on')) { const y = $('#hBody').scrollTop; renderHome(); $('#hBody').scrollTop = y } }
  function syncMute() { const b = $('#bMute'); b.classList.toggle('off', !!PROG.mute); b.setAttribute('aria-label', PROG.mute ? 'Включить звук' : 'Выключить звук') }
  function showSpirit() {
    modal('mIntro', `<h2>Дух 2.0</h2><p>Раньше тишина была в названии. Теперь она в механике: чем согласнее собран механизм, тем меньше в нём шума. В точном решении шум исчезает совсем.</p><dl>
    <dt>Слушание вместо подсказки</dt><dd>Четыре шага: услышать поле, понять куда оно идёт, освободить место, отпустить. Первые три бесплатны. Основа: Праксиология Условий.</dd>
    <dt>Девять пустот</dt><dd>Игра наоборот: только убирать. Основа: Книга Нуля.</dd>
    <dt>Наблюдатель</dt><dd>До запуска можно предсказать исход. Сбылось — это твоё понимание, а не удача.</dd>
    <dt>Золотые швы</dt><dd>Сгоревшая деталь заживает. Ошибка один раз становится знанием и больше не отнимает грань.</dd>
    <dt>Проверка вычитанием</dt><dd>После победы игра сама убирает каждую деталь по очереди и честно говорит, что было лишним.</dd>
    <dt>Звук 108 Гц</dt><dd>432 / 4 = 108. Лад выбирает цифровой корень главы, голоса — сами детали. Расстройка звука и есть расстройка механизма.</dd>
    <dt>Печать</dt><dd>Узор, как у песка на звучащей пластине. Его рисует твоя сборка, симметрию даёт цифровой корень.</dd></dl><p class="note">Физика считается по-настоящему: узловые схемы, тепло, свет, механика. Шкалы «поле, согласие, намерение» и лад по числам — авторская модель, а не измерение.</p><div class="row"><button class="pri" data-close>Понятно</button></div>`)
  }
  function tileH(l, i, c) { const st = stars(l.id), lk = !unlocked(i), gr = PROG.gr[l.id] || 0; return `<button class="tl ${lk ? 'lock' : ''} ${PROG.lv[l.id] ? 'done' : ''}" data-i="${i}" style="--c:${c}"><i>${l.bn || l.n}</i><b>${esc(l.t)}</b><span>${[0, 1, 2].map(k => k < st ? '<em>★</em>' : '★').join('')}</span>${gr ? `<u>${gr}</u>` : ''}</button>` }
  function renderChaps() {
    const nextI = nextLevel(); let h = ''
    CH.forEach((c, ci) => {
      const ls = LV.map((l, i) => [l, i]).filter(([l]) => !l.br && l.ch === ci), dn = ls.filter(([l]) => PROG.lv[l.id]).length, open = unlocked(ls[0][1]), cur = LV[nextI] && LV[nextI].ch === ci && !LV[nextI].br
      h += `<section class="chp ${open ? '' : 'lock'} ${cur ? 'open' : ''} ${dn === c.n ? 'full' : ''}" style="--c:${c.c}"><header><div class="fib"><b>${c.n}</b><small>F</small></div><div class="ct"><b>${ROMAN[ci]} · ${esc(c.t)}</b><span>${esc(c.sub)}</span></div><div class="cp"><i style="width:${Math.round(dn / c.n * 100)}%"></i><small>${dn}/${c.n}</small></div></header>`
      h += `<div class="cbody"><div class="tools">${c.tools.map(t => `<span class="tchip"><canvas data-t="${t}" width="64" height="64"></canvas><small>${open ? esc(PD[t] ? PD[t].n : 'Магниты') : '?'}</small></span>`).join('')}</div><div class="tiles">`
      ls.forEach(([l, i]) => { h += tileH(l, i, c.c).replace('class="tl ', `class="tl ${i === nextI ? 'next ' : ''}`) })
      h += '</div></div></section>'
    })
    $('#chaps').innerHTML = h
    $$('#chaps .chp header').forEach(hd => hd.onclick = () => { const sec = hd.parentElement; if (sec.classList.contains('lock')) { toastMsg('🔒', 'Глава откроется, когда пройдёшь предыдущую'); return } sec.classList.toggle('open') })
    $$('#chaps .tl').forEach(b => b.onclick = () => { const i = +b.dataset.i; if (!unlocked(i)) { toastMsg('🔒', 'Сначала пройди предыдущий уровень'); return } openLevel(i) })
  }
  // иллюстрации карточек веток
  const ART = {
    garden: '<svg class="deco" viewBox="0 0 200 112"><g fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".85"><path d="M150 112V60M150 75c-18-6-26-20-22-34 14 4 22 16 22 34zM150 68c16-8 30-6 38 4-12 10-28 8-38-4z"/><path d="M100 18v18" stroke-dasharray="3 6"/><path d="M112 22v24" stroke-dasharray="3 6"/><circle cx="60" cy="30" r="14"/></g></svg>',
    kitchen: '<svg class="deco" viewBox="0 0 200 112"><g fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".85"><path d="M120 70h56l-6 30h-44z"/><path d="M128 64q4-8 0-16t0-16M148 64q4-8 0-16t0-16M168 64q4-8 0-16"/><path d="M148 112q-6-8 0-14 6 6 0 14z" fill="#fff"/></g></svg>',
    nature: '<svg class="deco" viewBox="0 0 200 112"><g fill="none" stroke="#fff" stroke-width="2.5" stroke-linejoin="round" opacity=".9"><path d="M110 34a14 14 0 0 1 26-8 12 12 0 0 1 22 6 10 10 0 0 1-2 20h-42a10 10 0 0 1-4-18z"/><path d="M140 52l-10 20h12l-10 22" stroke-width="3"/><path d="M30 112l40-40 30 26 30-18 70 32"/></g></svg>',
    crazy: '<svg class="deco" viewBox="0 0 200 112"><g fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".85"><circle cx="150" cy="50" r="22"/><circle cx="150" cy="50" r="6"/><path d="M150 28v-8M150 80v-8M128 50h-8M180 50h-8M134 34l-6-6M172 72l-6-6"/><path d="M60 20l30 30-20 10 40 30"/><circle cx="60" cy="20" r="6" fill="#fff"/></g></svg>',
    trials: '<svg class="deco" viewBox="0 0 200 112"><g fill="none" stroke="#fff" stroke-width="2.5" stroke-linejoin="round" opacity=".9"><path d="M130 24h40v18a20 20 0 0 1-40 0zM130 30h-12a12 12 0 0 0 12 14M170 30h12a12 12 0 0 1-12 14M150 62v16M136 90h28l-4-12h-20z"/></g></svg>',
    light: '<svg class="deco" viewBox="0 0 200 112"><path d="M120 20l34 64h-68z" fill="none" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/><path d="M20 56h88" stroke="#fff" stroke-width="3"/>' + ['#ff3b30', '#ff9500', '#ffd60a', '#34c759', '#32ade6', '#3f5bff', '#af52de'].map((c, k) => `<path d="M138 58L200 ${36 + k * 9}" stroke="${c}" stroke-width="3.5"/>`).join('') + '</svg>'
  }
  /* ---------- песочницы ---------- */
  const WSMODES = [
    { id: 'board', t: 'Доска', d: '13 × 8, все детали', icon: '🧰', c: '#d0733a', env: 'lab' },
    { id: 'garden', t: 'Сад', d: 'дерево, кран, цветы', icon: '🌱', c: '#3fae5a', env: 'garden', fixed: [['tree', 9, 5, 0, {}, ''], ['tap', 1, 0, 0, {}, ''], ['pot', 6, 7, 0, {}, '']] },
    { id: 'kitchen', t: 'Кухня', d: 'стол, свеча, котелок', icon: '♨️', c: '#e46a3c', env: 'kitchen', fixed: [['table', 5, 6, 0, {}, ''], ['kettle', 6, 4, 0, { w: 20 }, ''], ['candle', 6, 5, 0, {}, '']] },
    { id: 'nature', t: 'Гроза', d: 'туча, ветер, земля', icon: '⚡', c: '#3b8fd9', env: 'nature', wind: 1, fixed: [['cloud', 5, 0, 0, {}, '']] },
    { id: 'optics', t: 'Оптика', d: 'свет, зеркала, призмы', icon: '🌈', c: '#8a63e8' }
  ]
  function newWs(mode) {
    const m = WSMODES.find(x => x.id === mode); PROG.ws = PROG.ws || []
    const w = { id: 'ws' + Date.now().toString(36), mode, name: m.t + ' ' + (PROG.ws.filter(x => x.mode === mode).length + 1), at: Date.now() }
    PROG.ws.push(w); saveProg(); openWs(w.id)
  }
  function openWs(id) {
    const w = (PROG.ws || []).find(x => x.id === id); if (!w) return
    if (w.mode === 'optics') { window.OPTUI.open(-1, w.id); return }
    const m = WSMODES.find(x => x.id === w.mode) || WSMODES[0]
    let i = LV.findIndex(l => l.id === w.id)
    if (i < 0) { LV.splice(LV.length, 0, { id: w.id, t: w.name, w: 13, h: 8, sandbox: true, ws: 1, env: m.env, wind: m.wind || 0, fixed: m.fixed || [], inv: null, goals: [], par: 99, intro: 'Свободная мастерская: все детали без ограничений. Собирай что угодно — журнал объяснит, что происходит.', hint: 'Попробуй: туча → громоотвод → конденсатор → лампа. Или кран → колесо → генератор.' }); i = LV.length - 1 }
    LV[i].t = w.name; openLevel(i)
  }
  /* ---------- история Макса ---------- */
  const MAXSVG = document.querySelector('.maxav').outerHTML
  const STORY = [
    ['Макс', 'Привет! Я Макс — исследователь. Это моя мастерская. Здесь я ищу закономерности: как течёт ток, как ломается свет, как вода становится паром и как числа прячутся в природе.', 'max'],
    ['Макс', 'Всё, что я нашёл, я записал в книгу «Искусство тишины» — 108 глав. Здесь каждая глава — механизм, который можно собрать своими руками.', 'book'],
    ['Искра', 'А я — Искра! Живу в проводах. Буду подсказывать, что происходит: почему лампа горит, почему сгорела, почему вода не кипит. И честно считать всё по физике.', 'spark'],
    ['Макс', 'Тут всё по-настоящему: закон Ома, тепло, свет, пар, молния. Что заработает здесь — заработает и в жизни. Только с огнём и током — осторожно.', 'lab'],
    ['Макс', 'Начнём с точки — первого круга тока. Дальше — сад, кухня, гроза, радуга и сто восьмая глава: тишина резонанса. Пойдём?', 'map']
  ]
  const STA = {
    max: () => `<svg viewBox="0 0 300 260">${'<circle cx="150" cy="130" r="118" fill="none" stroke="var(--line2)" stroke-dasharray="4 8"/>'}<circle cx="150" cy="130" r="92" fill="var(--card)" stroke="var(--cu)" stroke-width="3"/><g transform="translate(86 66) scale(2)">${MAXSVG.replace(/<svg[^>]*>/, '').replace('</svg>', '')}</g><circle cx="248" cy="60" r="10" fill="#ffd27a"><animate attributeName="r" values="8;12;8" dur="2s" repeatCount="indefinite"/></circle></svg>`,
    book: () => `<svg viewBox="0 0 300 260"><path d="M150 70c-30-18-70-20-100-12v150c30-8 70-6 100 12 30-18 70-20 100-12V58c-30-8-70-6-100 12z" fill="var(--card)" stroke="var(--cu)" stroke-width="3" stroke-linejoin="round"/><path d="M150 70v150" stroke="var(--cu)" stroke-width="3"/>${[...Array(9)].map((_, k) => `<path d="M${70 + (k % 3) * 22} ${92 + Math.floor(k / 3) * 34}h14" stroke="var(--mute)" stroke-width="3" stroke-linecap="round"/>`).join('')}<text x="200" y="152" text-anchor="middle" font-family="Geologica, sans-serif" font-size="46" font-weight="700" fill="var(--cu)">108</text></svg>`,
    spark: () => `<svg viewBox="0 0 300 260"><circle cx="150" cy="130" r="80" fill="#ffd27a" opacity=".25"><animate attributeName="r" values="70;90;70" dur="3s" repeatCount="indefinite"/></circle><g transform="translate(90 70) scale(3)">${SPARK.replace(/<svg[^>]*>/, '').replace('</svg>', '').replace('id="sg"', 'id="sg2"').replace('url(#sg)', 'url(#sg2)')}</g><path d="M30 220c40-30 80 20 120-10s80 20 120-10" fill="none" stroke="var(--cu)" stroke-width="4" stroke-linecap="round"/></svg>`,
    lab: () => `<svg viewBox="0 0 300 260"><rect x="40" y="150" width="220" height="14" rx="7" fill="var(--cu)"/><path d="M60 164v70M240 164v70" stroke="var(--cu)" stroke-width="8" stroke-linecap="round"/><path d="M90 150v-50h30v50" fill="none" stroke="var(--teal)" stroke-width="4"/><path d="M96 130h18" stroke="#32ade6" stroke-width="10"/><path d="M180 150l20-60 20 60z" fill="none" stroke="var(--vio)" stroke-width="4"/><path d="M140 70h50" stroke="#fff" stroke-width="3"/>${['#ff3b30', '#ffd60a', '#34c759', '#3f5bff'].map((c, k) => `<path d="M208 110L280 ${70 + k * 14}" stroke="${c}" stroke-width="3"/>`).join('')}<path d="M70 60q10-20 0-40M84 60q10-20 0-40" stroke="var(--mute)" stroke-width="3" fill="none"/></svg>`,
    map: () => `<svg viewBox="0 0 300 260">${[...Array(108)].map((_, k) => { const a = k * 137.5 * Math.PI / 180, r = 9 * Math.sqrt(k + 1); return `<circle cx="${150 + r * Math.cos(a)}" cy="${130 + r * Math.sin(a)}" r="${k < 1 ? 7 : 3.4}" fill="${k < 1 ? 'var(--cu)' : 'var(--line2)'}"><animate attributeName="opacity" values=".3;1;.3" dur="3s" begin="${(k % 13) * .2}s" repeatCount="indefinite"/></circle>` }).join('')}</svg>`
  }
  let SI = 0
  function showStory() { SI = 0; $$('.screen').forEach(x => x.classList.remove('on')); $('#story').classList.add('on'); drawStory() }
  function drawStory() {
    const [who, txt, art] = STORY[SI]
    $('#stBar').innerHTML = STORY.map((_, k) => `<i class="${k <= SI ? 'on' : ''}"></i>`).join('')
    $('#stArt').innerHTML = STA[art](); $('#stWho').textContent = who; $('#stTxt').textContent = txt
    $('#stNext').textContent = SI === STORY.length - 1 ? 'Войти в мастерскую' : 'Дальше'
    const t = $('.sttxt'); t.style.animation = 'none'; t.offsetHeight; t.style.animation = ''
  }
  $('#stNext').onclick = () => { if (SI < STORY.length - 1) { SI++; drawStory(); SND.click() } else endStory() }
  $('#stSkip').onclick = () => endStory()
  function endStory() { try { localStorage.setItem('iit-m2-story', '1') } catch {} $('#story').classList.remove('on'); $('#home').classList.add('on'); renderHome() }
  function goHome(tab) { if (tab) TAB = tab === 'light' ? 'branches' : tab; $$('.screen').forEach(x => x.classList.remove('on')); $('#home').classList.add('on'); renderHome() }
  function toolIcon(cv, t, open) {
    const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height)
    const k = cv.width / 44; c.scale(k, k)
    if (!open) { c.fillStyle = PAL.tileBot; rr(c, 4, 4, 36, 36, 10); c.fill(); c.fillStyle = '#5c6274'; c.font = '700 18px Onest'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', 22, 23); return }
    if (t === 'magnet') { drawMagnetIcon(c); return }
    const d = PD[t], s = 40 / Math.max(d.w, d.h); c.translate(22 - d.w * s / 2, 22 - d.h * s / 2); c.scale(s, s); drawPart(c, { type: t, r: 0, cfg: newPart(t, 0, 0).cfg, s: {} }, 0, true)
  }
  /* ---------- уровень ---------- */
  let L = null, LI = 0, G = null // G — состояние доски
  let uidN = 1
  function newPart(type, x, y, r = 0, cfg = {}, fixed = false, id = '') {
    const d = PD[type], c = {}; for (const k in (d.cfg || {})) { if (k === 'mag') c.mag = new Array(12).fill(false); else c[k] = d.cfg[k].d }
    return { uid: uidN++, type, x, y, r, cfg: Object.assign(c, JSON.parse(JSON.stringify(cfg))), fixed, id }
  }
  function openLevel(i) {
    LI = i; L = LV[i]; stopRun(true)
    const saved = LS.get('iit-m2-b-' + L.id, null)
    G = { wind: L.wind || 0, env: L.env || 'lab', parts: [], wires: [], w: L.w, h: L.h, inv: L.inv ? JSON.parse(JSON.stringify(L.inv)) : null, hint: false, runs: 0, fails: 0, cuts: 0, acts: [], guess: null }; EAR = null; hush(false); AIR.stop()
    if (saved && saved.parts) {
      uidN = 1 + Math.max(0, ...saved.parts.map(p => p.uid))
      G.parts = saved.parts.filter(p => PD[p.type]); G.wires = saved.wires || []; G.hint = !!saved.hint; G.cuts = saved.cuts || 0
      if (G.inv) { G.parts.filter(p => !p.fixed).forEach(p => { if (G.inv[p.type] != null) G.inv[p.type]-- }); G.parts.filter(p => p.type === 'rotor').forEach(p => { if (G.inv.magnet != null) G.inv.magnet -= (p.cfg.mag || []).filter(Boolean).length }) }
    } else if (L.nul) { L.start.p.forEach(f => G.parts.push(newPart(f[0], f[1], f[2], f[3], f[4], !!f[6], f[5]))); const u = id => G.parts.find(p => p.id === id).uid; G.wires = L.start.w.map(w => ({ a: u(w[0]), ta: w[1], b: u(w[2]), tb: w[3] })) }
    else L.fixed.forEach(f => G.parts.push(newPart(f[0], f[1], f[2], f[3], f[4], true, f[5])))
    $('#play').classList.toggle('nul', !!L.nul); $('#play').style.setProperty('--c', L.br ? brOf(L.br).c : L.sandbox ? '#3f8fd8' : CH[L.ch].c)
    $('#lvCh').textContent = L.sandbox ? 'Своя мастерская' : L.br ? `${brOf(L.br).t} · ${L.bn} из ${LV.filter(q => q.br === L.br).length}` : `Глава ${L.n} · ${CH[L.ch].t}`
    $('#boardWrap').classList.remove('d3')
    $('#lvT').textContent = L.t
    selType = null; selPart = null; wireMode = false; meterMode = false; pend = null
    $('#home').classList.remove('on'); $('#play').classList.add('on')
    UNDO.length = 0; G.log = null; renderTray(); renderGoals(); closeInsp(); syncBtns(); syncUndo(); fit(true); setMode(); renderLog(); syncField(); renderEar(); whisper('')
    if (L.br && !PROG.seen['b_' + L.br]) showBranch(L.br, showIntro); else if (!L.sandbox && !L.br && !PROG.seen[L.ch]) showChapter(L.ch, showIntro); else showIntro()
  }
  function persist() { if (!L) return; LS.set('iit-m2-b-' + L.id, { parts: G.parts.map(p => ({ uid: p.uid, type: p.type, x: p.x, y: p.y, r: p.r, cfg: p.cfg, fixed: p.fixed, id: p.id, seam: p.seam })), wires: G.wires, hint: G.hint, cuts: G.cuts }) }
  $('#bHome').onclick = () => { stopRun(true); $('#play').classList.remove('on'); hush(false); EAR = null; AIR.stop(); goHome(L && L.nul ? 'zero' : L && L.br ? 'branches' : L && L.sandbox ? 'sand' : 'path') }
  $('#bClear').onclick = () => { if (running) return; ask('Начать с чистой доски?', 'Все детали вернутся на место, как в начале уровня.', 'Очистить', () => { try { localStorage.removeItem('iit-m2-b-' + L.id) } catch {} const h = G.hint; openLevel(LI); G.hint = h; closeModal('mIntro') }) }
  $('#bInfo').onclick = () => showIntro()
  $('#bHint').onclick = () => openEar()
  const SPARK = '<svg class="spark" viewBox="0 0 40 40" aria-hidden="true"><defs><radialGradient id="sg" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff8d6"/><stop offset=".45" stop-color="#f2c464"/><stop offset="1" stop-color="#e0925a" stop-opacity="0"/></radialGradient></defs><circle cx="20" cy="20" r="18" fill="url(#sg)"/><path d="M20 6l3 10 10 4-10 4-3 10-3-10-10-4 10-4z" fill="#fff6cc"/><circle cx="16.5" cy="19" r="1.4" fill="#3a2508"/><circle cx="23.5" cy="19" r="1.4" fill="#3a2508"/><path d="M17 23.5q3 2.4 6 0" stroke="#3a2508" stroke-width="1.3" fill="none" stroke-linecap="round"/></svg>'
  const say = (txt, cls = '', who) => who === 'max' ? `<div class="say ${cls}">${MAXSVG.replace('class="maxav"', 'class="spark max"')}<div class="bub"><small>Макс</small>${txt}</div></div>` : `<div class="say ${cls}">${SPARK}<div class="bub"><small>Искра</small>${txt}</div></div>`
  function ask(t, d, ok, cb, input) {
    modal('mIntro', `<h2>${esc(t)}</h2>${d ? `<p>${esc(d)}</p>` : ''}${input != null ? '<input id="askI" maxlength="40" aria-label="Название">' : ''}<div class="row"><button data-close>Отмена</button><button class="pri" id="askOk">${esc(ok)}</button></div>`)
    if (input != null) { $('#askI').value = input; $('#askI').select() }
    $('#askOk').onclick = () => { const v = input != null ? $('#askI').value : 1; closeModal('mIntro'); cb(v) }
  }
  function showIntro() {
    const c = L.sandbox ? null : L.br ? brOf(L.br) : CH[L.ch], nt = (L.tools || []).filter(t => PD[t])
    modal('mIntro', `<div class="k" style="color:${c ? c.c : 'var(--cu)'}">${L.sandbox ? 'Своя мастерская' : esc(c.t) + ' · ' + (L.bn || 'глава ' + L.n)}</div><h2>${esc(L.t)}</h2>${L.story ? say(esc(L.story), '', L.br ? 'max' : '') : ''}${L.goals.length ? `<ul>${L.goals.map(g => `<li>${esc(g.txt)}</li>`).join('')}${L.nul ? `<li>Лишнего здесь: ${L.cut}</li>` : ''}${L.sep ? '<li>Цепи не соединять проводами между собой</li>' : ''}${L.use ? `<li>Обязательно: ${L.use.map(t => esc(PD[t].n)).join(', ')}</li>` : ''}${L.lim ? `<li>${L.lim.time ? 'Успеть за ' + L.lim.time + ' с' : 'Ровно ' + L.lim.parts + ' деталей и проводов'}</li>` : ''}</ul>` : ''}<p>${esc(L.intro)}</p>${nt.length ? `<div class="newt">${nt.map(t => `<span><canvas data-t="${t}" width="64" height="64"></canvas><b>Новинка: ${esc(PD[t].n)}</b><small>${esc(PD[t].d)}</small></span>`).join('')}</div>` : ''}<div class="row"><button class="pri" data-close>${L.nul ? 'Слушаю' : 'К доске'}</button></div>`)
    $$('#mIntroB canvas[data-t]').forEach(cv => toolIcon(cv, cv.dataset.t, true))
  }
  function showBranch(id, then) {
    const b = brOf(id), z = id === 'zero'; PROG.seen['b_' + id] = 1; saveProg()
    modal('mIntro', `<div class="chrev" style="--c:${b.c}">${z ? '<div class="zero sm"></div>' : `<div class="fibbig"><b>${LV.filter(q => q.br === id).length}</b></div>`}<h2>${esc(b.t)}</h2>${say(esc(b.say), 'big', 'max')}<div class="row"><button class="pri" id="chGo">Войти</button></div></div>`)
    $('#chGo').onclick = () => { closeModal('mIntro'); then && then() }
  }
  function showChapter(ci, then) {
    const c = CH[ci]; PROG.seen[ci] = 1; saveProg()
    modal('mIntro', `<div class="chrev" style="--c:${c.c}"><div class="fibbig"><b>${c.n}</b></div><h2>${esc(c.t)}</h2>${say(esc(c.say), 'big')}<div class="revtools">${c.tools.map((t, k) => `<span style="animation-delay:${.15 + k * .09}s"><canvas data-t="${t}" width="72" height="72"></canvas><small>${esc(PD[t] ? PD[t].n : 'Магниты N52')}</small></span>`).join('')}</div><div class="row"><button class="pri" id="chGo">Открыть кольцо</button></div></div>`)
    $$('#mIntroB canvas[data-t]').forEach(cv => toolIcon(cv, cv.dataset.t, true))
    $('#chGo').onclick = () => { closeModal('mIntro'); then && then() }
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
    if (L.nul) h = '<div class="empty"><b>Склад пуст</b>Коснись детали или провода на доске, чтобы убрать.</div>'; else if (!types.length && !(G.inv && G.inv.magnet != null)) h = '<div style="color:var(--mute);font-size:13px;padding:10px 6px">Здесь только провода: потяни от медной точки к другой.</div>'
    $('#tray').innerHTML = h
    $$('#tray .it').forEach(b => {
      trayDrag(b)
      const t = b.dataset.t, cv = b.querySelector('canvas'), c = cv.getContext('2d')
      if (t === 'magnet') { c.scale(2, 2); drawMagnetIcon(c) } else { const d = PD[t], s = 40 / Math.max(d.w, d.h); c.scale(2, 2); c.translate(22 - d.w * s / 2, 22 - d.h * s / 2); c.scale(s, s); drawPart(c, { type: t, r: 0, cfg: newPart(t, 0, 0).cfg, s: {} }, 0, true) }
      b.onclick = () => {
        if (running || b.dragged) { b.dragged = 0; return }
        if (t === 'magnet') { const r = G.parts.find(p => p.type === 'rotor'); if (r) { selPart = r; openInsp(r) } else toastMsg('🧲', 'Магниты вставляются в ротор'); return }
        selType = selType === t ? null : t; wireMode = false; syncBtns(); renderTray(); setMode()
        if (selType) { const d = PD[t]; showInfo(d) }
      }
    })
  }
  function drawMagnetIcon(c) { c.save(); c.translate(22, 22); c.rotate(-0.5); const g = c.createLinearGradient(-12, 0, 12, 0); g.addColorStop(0, '#e2514a'); g.addColorStop(.5, '#e2514a'); g.addColorStop(.5, '#4a7be2'); g.addColorStop(1, '#4a7be2'); c.fillStyle = g; rr(c, -13, -7, 26, 14, 4); c.fill(); c.fillStyle = '#fff'; c.font = '700 8px Onest'; c.textAlign = 'center'; c.fillText('N', -7, 3); c.fillText('S', 7, 3); c.restore() }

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
      case 'battery': { tile(c); leads(c, d); const g = c.createLinearGradient(0, .3, 0, .7); g.addColorStop(0, '#3a3f4c'); g.addColorStop(.5, '#1c1f27'); g.addColorStop(1, '#2c3039'); rr(c, .24, .32, .5, .36, .07); c.fillStyle = g; c.fill(); c.fillStyle = '#f2c464'; rr(c, .24, .32, .14, .36, .05); c.fill(); c.fillStyle = '#8d93a1'; rr(c, .74, .42, .05, .16, .02); c.fill(); c.fillStyle = '#2a1a04'; c.font = '700 .16px Onest'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('+', .31, .51); break }
      case 'solar': { tile(c); leads(c, d); const lit = s.lit || 0; const g = c.createLinearGradient(.2, .2, .8, .8); g.addColorStop(0, `rgb(${30 + lit * 60},${60 + lit * 80},${140 + lit * 80})`); g.addColorStop(1, '#10204a'); rr(c, .2, .22, .6, .56, .05); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(190,210,255,.35)'; c.lineWidth = .015; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(.2 + i * .15, .22); c.lineTo(.2 + i * .15, .78); c.stroke() } for (let j = 1; j < 3; j++) { c.beginPath(); c.moveTo(.2, .22 + j * .187); c.lineTo(.8, .22 + j * .187); c.stroke() } break }
      case 'lamp': { tile(c); leads(c, d); const br = Math.min(2, s.br || 0); if (run && br > 0.02 && !s.burned) glow(c, .5, .5, .5 + br * .35, 'rgba(255,214,130,A)', Math.min(.95, br * .7)); c.beginPath(); c.arc(.5, .48, .24, 0, TAU); const g = c.createRadialGradient(.45, .4, .02, .5, .48, .26); g.addColorStop(0, br > .05 && !s.burned ? '#fffbe6' : 'rgba(255,255,255,.35)'); g.addColorStop(1, br > .05 && !s.burned ? `rgba(255,190,90,${.4 + br * .3})` : 'rgba(170,190,220,.12)'); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = .02; c.stroke(); c.strokeStyle = s.burned ? '#555' : br > .05 ? '#fff4c0' : '#b5875a'; c.lineWidth = .025; c.beginPath(); c.moveTo(.38, .62); c.lineTo(.42, .44); for (let i = 0; i < 4; i++) c.lineTo(.44 + i * .035, i % 2 ? .44 : .5); c.lineTo(.6, .44); c.lineTo(.62, .62); c.stroke(); c.fillStyle = '#8d93a1'; rr(c, .4, .66, .2, .1, .03); c.fill(); if (s.burned) { c.strokeStyle = '#ff7a6b'; c.lineWidth = .03; c.beginPath(); c.moveTo(.36, .3); c.lineTo(.64, .62); c.stroke() } break }
      case 'led': { tile(c); leads(c, d); if (run && s.on) glow(c, .5, .45, .55, 'rgba(255,90,120,A)', .8); c.fillStyle = s.burned ? '#3a2a2a' : s.on ? '#ff6b8a' : '#8a2b3d'; c.beginPath(); c.arc(.5, .46, .15, Math.PI, 0); c.lineTo(.65, .6); c.lineTo(.35, .6); c.closePath(); c.fill(); c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(.45, .42, .04, 0, TAU); c.fill(); c.fillStyle = '#9aa1b2'; c.font = '700 .13px Onest'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('A', .2, .32); c.fillText('K', .8, .32); break }
      case 'resistor': { tile(c, 1, 1, '#2b3043'); c.strokeStyle = '#c98a55'; c.lineWidth = .05; c.beginPath(); c.moveTo(0, .5); c.lineTo(1, .5); c.stroke(); const g = c.createLinearGradient(0, .38, 0, .62); g.addColorStop(0, '#e6d2a8'); g.addColorStop(1, '#b89c6c'); rr(c, .24, .38, .52, .24, .11); c.fillStyle = g; c.fill(); bandsFor(p.cfg.R || 330).forEach((col, i) => { c.fillStyle = col; c.fillRect(.33 + i * .1, .38, .05, .24) }); c.fillStyle = '#c9a227'; c.fillRect(.66, .38, .04, .24); break }
      case 'switch': { tile(c); leads(c, d); c.fillStyle = '#9aa1b2'; c.beginPath(); c.arc(.28, .58, .055, 0, TAU); c.arc(.72, .58, .055, 0, TAU); c.fill(); const cl = run ? s.closed : false; c.strokeStyle = cl ? '#5fd0bf' : '#f2c464'; c.lineWidth = .06; c.beginPath(); c.moveTo(.28, .58); c.lineTo(cl ? .72 : .66, cl ? .58 : .28); c.stroke(); break }
      case 'button': { c.fillStyle = '#20263a'; rr(c, .06, .82, .88, .14, .05); c.fill(); const pr = run && s.closed; c.fillStyle = pr ? '#5fd0bf' : '#ff7a6b'; rr(c, .1, pr ? .78 : .72, .8, .08, .04); c.fill(); leads(c, d); c.strokeStyle = 'rgba(255,255,255,.15)'; c.lineWidth = .02; c.beginPath(); c.moveTo(.5, .5); c.lineTo(.5, .65); c.stroke(); break }
      case 'photo': { tile(c); leads(c, d); c.fillStyle = '#121624'; c.beginPath(); c.arc(.5, .5, .2, 0, TAU); c.fill(); c.strokeStyle = '#e0c060'; c.lineWidth = .02; c.beginPath(); for (let i = 0; i < 4; i++) { c.moveTo(.38, .42 + i * .055); c.lineTo(.62, .42 + i * .055) } c.stroke(); c.fillStyle = run && s.closed ? '#5fd0bf' : '#3a4152'; c.beginPath(); c.arc(.78, .24, .05, 0, TAU); c.fill(); break }
      case 'thermo': { tile(c); leads(c, d); const T0 = s.T || 20, k = Math.min(1, Math.max(0, (T0 - 20) / 80)); c.fillStyle = '#2a3042'; rr(c, .44, .2, .12, .5, .06); c.fill(); c.fillStyle = `rgb(${200 + k * 55},${90 - k * 40},${80 - k * 40})`; rr(c, .465, .66 - k * .42, .07, .04 + k * .42, .035); c.fill(); c.beginPath(); c.arc(.5, .72, .08, 0, TAU); c.fill(); c.fillStyle = run && s.closed ? '#5fd0bf' : '#3a4152'; c.beginPath(); c.arc(.78, .24, .05, 0, TAU); c.fill(); break }
      case 'hall': { tile(c); leads(c, d); c.fillStyle = '#0f1118'; rr(c, .32, .3, .36, .32, .04); c.fill(); c.fillStyle = '#9aa1b2'; c.font = '700 .18px Onest'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('H', .5, .47); c.fillStyle = run && s.closed ? '#5fd0bf' : '#3a4152'; c.beginPath(); c.arc(.78, .24, .05, 0, TAU); c.fill(); break }
      case 'buzzer': { tile(c); leads(c, d); c.fillStyle = '#111520'; c.beginPath(); c.arc(.5, .5, .22, 0, TAU); c.fill(); c.fillStyle = '#2c3244'; c.beginPath(); c.arc(.5, .5, .05, 0, TAU); c.fill(); if (run && s.on) { c.strokeStyle = 'rgba(242,196,100,.8)'; c.lineWidth = .025; for (let i = 0; i < 2; i++) { const ph = ((T * 3 + i * .5) % 1); c.globalAlpha = 1 - ph; c.beginPath(); c.arc(.5, .5, .25 + ph * .2, -.6, .6); c.stroke() } c.globalAlpha = 1 } break }
      case 'heater': { tile(c); leads(c, d); const T0 = s.T || 20, k = Math.min(1, Math.max(0, (T0 - 40) / 220)); if (run && k > .05) glow(c, .5, .5, .55, 'rgba(255,110,40,A)', k * .8); c.strokeStyle = k > .05 ? `rgb(${200 + 55 * k},${120 + 100 * k * k},${60 + 60 * k * k})` : '#b07a4a'; c.lineWidth = .045; c.beginPath(); c.moveTo(.18, .5); for (let i = 0; i <= 8; i++) c.lineTo(.22 + i * .07, i % 2 ? .34 : .66); c.lineTo(.82, .5); c.stroke(); break }
      case 'capacitor': { tile(c); leads(c, d); c.strokeStyle = '#c98a55'; c.lineWidth = .045; c.beginPath(); c.moveTo(.2, .5); c.lineTo(.43, .5); c.moveTo(.57, .5); c.lineTo(.8, .5); c.stroke(); c.fillStyle = '#d8dde8'; c.fillRect(.42, .28, .04, .44); c.fillRect(.54, .28, .04, .44); if (run) { const q = Math.max(-1, Math.min(1, (s.v || 0) / 9)); c.fillStyle = q > 0 ? 'rgba(242,196,100,.9)' : 'rgba(95,180,255,.9)'; c.fillRect(.47, .72 - Math.abs(q) * .44, .06, Math.abs(q) * .44) } break }
      case 'inductor': { tile(c); leads(c, d); c.strokeStyle = '#e0925a'; c.lineWidth = .04; c.beginPath(); c.moveTo(.16, .55); for (let i = 0; i < 4; i++) c.arc(.27 + i * .15, .55, .075, Math.PI, 0); c.lineTo(.84, .55); c.stroke(); if (run && Math.abs(s.i || 0) > .01) glow(c, .5, .5, .45, 'rgba(120,180,255,A)', Math.min(.6, Math.abs(s.i) * .4)); break }
      case 'coil': { tile(c); leads(c, d); const I = Math.abs(s.i || 0); if (run && I > .05) glow(c, .5, .5, .5, 'rgba(110,170,255,A)', Math.min(.8, I * .2)); c.fillStyle = '#6c7386'; rr(c, .28, .3, .44, .4, .05); c.fill(); c.strokeStyle = '#e0925a'; c.lineWidth = .03; for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(.31 + i * .055, .28); c.lineTo(.31 + i * .055, .72); c.stroke() } break }
      case 'motor': case 'generator': { tile(c, 1, 1, p.type === 'generator' ? '#23384a' : '#2a3245'); leads(c, d); const a = s.ang || 0; c.fillStyle = '#c7ccd8'; c.beginPath(); c.arc(.5, .5, .25, 0, TAU); c.fill(); c.fillStyle = '#2a2f3d'; c.beginPath(); c.arc(.5, .5, .19, 0, TAU); c.fill(); c.strokeStyle = p.type === 'generator' ? '#5fd0bf' : '#f2c464'; c.lineWidth = .035; for (let i = 0; i < 3; i++) { const b = a + i * TAU / 3; c.beginPath(); c.moveTo(.5, .5); c.lineTo(.5 + .17 * Math.cos(b), .5 + .17 * Math.sin(b)); c.stroke() } c.fillStyle = '#fff'; c.font = '700 .15px Onest'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.type === 'generator' ? 'G' : 'M', .5, .51); break }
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
      case 'relay': { tile(c, 2, 1, '#2b3346'); leads(c, d); c.fillStyle = '#6c7386'; rr(c, .3, .24, .5, .52, .06); c.fill(); c.strokeStyle = '#e0925a'; c.lineWidth = .025; for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(.33 + i * .058, .24); c.lineTo(.33 + i * .058, .76); c.stroke() } const cl = run ? !!s.closed : !!p.cfg.nc; c.strokeStyle = THEME === 'light' ? '#7a6a58' : '#d7dbe6'; c.lineWidth = .05; c.beginPath(); c.moveTo(1.25, .72); c.lineTo(1.25, .6); c.lineTo(cl ? 1.72 : 1.66, cl ? .3 : .12); c.stroke(); c.fillStyle = cl ? '#5fd0bf' : '#9aa1b2'; c.beginPath(); c.arc(1.75, .28, .055, 0, TAU); c.fill(); c.beginPath(); c.arc(1.25, .72, .055, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,255,255,.12)'; c.setLineDash([.04, .04]); c.lineWidth = .02; c.beginPath(); c.moveTo(.85, .5); c.lineTo(1.4, .5); c.stroke(); c.setLineDash([]); c.fillStyle = PAL.label; c.font = '700 .13px Onest, Onest'; c.textAlign = 'center'; c.fillText(p.cfg.nc ? 'НЗ' : 'НР', 1.5, .9); if (run && Math.abs(s.i || 0) > .03) glow(c, .55, .5, .45, 'rgba(110,170,255,A)', .5); break }
      case 'laser': { tile(c, 1, 1, '#2a2436'); leads(c, d); c.fillStyle = '#1a1d27'; rr(c, .22, .34, .5, .32, .08); c.fill(); c.fillStyle = '#c33'; rr(c, .66, .4, .12, .2, .03); c.fill(); if (run && s.on) { glow(c, .78, .5, .35, 'rgba(255,60,60,A)', .9); c.fillStyle = '#fff'; c.beginPath(); c.arc(.78, .5, .04, 0, TAU); c.fill() } c.fillStyle = 'rgba(255,120,120,.8)'; c.beginPath(); c.moveTo(.9, .5); c.lineTo(.82, .44); c.lineTo(.82, .56); c.fill(); break }
      case 'mirror': case 'splitter': { tile(c, 1, 1, '#1e2534'); const g = c.createLinearGradient(.15, .85, .85, .15); g.addColorStop(0, p.type === 'mirror' ? '#9fb4d8' : '#9fe0ff'); g.addColorStop(.5, '#ffffff'); g.addColorStop(1, p.type === 'mirror' ? '#7d93bb' : '#7fcfe8'); c.strokeStyle = g; c.lineWidth = p.type === 'mirror' ? .09 : .06; if (p.type === 'splitter') c.globalAlpha = .75; c.beginPath(); c.moveTo(.16, .84); c.lineTo(.84, .16); c.stroke(); c.globalAlpha = 1; c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = .03; c.beginPath(); c.moveTo(.2, .9); c.lineTo(.9, .2); c.stroke(); if (p.type === 'splitter') { c.fillStyle = 'rgba(159,224,255,.18)'; c.beginPath(); c.arc(.5, .5, .2, 0, TAU); c.fill() } break }
      case 'spring': { const b = run && s.boing ? (s.boing = Math.max(0, s.boing - .04)) : 0; c.fillStyle = '#2a3042'; rr(c, .06, .86, .88, .1, .03); c.fill(); c.strokeStyle = '#9aa1b2'; c.lineWidth = .04; c.beginPath(); const top = .42 + b * .2; for (let i = 0; i <= 8; i++) { const y = .86 - (.86 - top) * i / 8; c.lineTo(i % 2 ? .3 : .7, y) } c.stroke(); c.fillStyle = '#5fd0bf'; rr(c, .08, top - .06, .84, .08, .04); c.fill(); c.fillStyle = PAL.label; c.font = '700 .12px Onest, Onest'; c.textAlign = 'center'; c.fillText('k' + (p.cfg.k || 11), .5, .3); break }
      case 'peltier': { tile(c, 1, 1, '#2b3043'); leads(c, d); const T0 = s.T || 20, k = Math.min(1, Math.max(0, (T0 - 20) / 150)); c.fillStyle = `rgb(${120 + 135 * k},${150 - 60 * k},${200 - 150 * k})`; rr(c, .22, .26, .56, .2, .03); c.fill(); c.fillStyle = '#5f8fd0'; rr(c, .22, .54, .56, .2, .03); c.fill(); c.fillStyle = '#e8e8e8'; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) c.fillRect(.27 + i * .13, .47 + j * .0, .05, .07); c.fillStyle = 'rgba(255,255,255,.7)'; c.font = '700 .11px Onest'; c.textAlign = 'center'; c.fillText('ΔT', .5, .4); break }
      case 'tap': { c.fillStyle = '#8b97ab'; rr(c, .1, .3, .8, .26, .1); c.fill(); c.fillStyle = '#6b7588'; rr(c, .38, .5, .24, .4, .06); c.fill(); const op = run ? s.closed : p.cfg.on; c.fillStyle = op ? '#32ade6' : '#e0563f'; c.beginPath(); c.ellipse(.5, .22, .22, .08, 0, 0, TAU); c.fill(); c.fillStyle = '#4a5468'; c.fillRect(.47, .22, .06, .1); if (op && run) { c.fillStyle = 'rgba(80,170,255,.8)'; c.fillRect(.46, .9, .08, .1) } break }
      case 'valve': { tile(c, 1, 1, '#2b3346'); leads(c, d); c.fillStyle = '#8b97ab'; rr(c, .38, .55, .24, .45, .05); c.fill(); c.fillStyle = '#6c7386'; rr(c, .28, .2, .44, .34, .05); c.fill(); c.strokeStyle = '#e0925a'; c.lineWidth = .025; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(.31 + i * .07, .2); c.lineTo(.31 + i * .07, .54); c.stroke() } if (run && s.open) { glow(c, .5, .9, .3, 'rgba(80,170,255,A)', .7) } break }
      case 'vessel': { const lv = Math.min(1, (s.w || 0) / 40); c.fillStyle = 'rgba(80,170,255,.75)'; if (lv > 0) { c.fillRect(.12, .92 - .7 * lv, .76, .7 * lv) } c.strokeStyle = '#8b97ab'; c.lineWidth = .07; c.beginPath(); c.moveTo(.1, .2); c.lineTo(.12, .94); c.lineTo(.88, .94); c.lineTo(.9, .2); c.stroke(); c.strokeStyle = '#6b7588'; c.lineWidth = .03; c.beginPath(); c.arc(.5, .22, .42, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); break }
      case 'pot': { const need = p.cfg.need || 25, g = Math.min(1, (s.w || 0) / need), T0 = run ? (performance.now() / 1000) : 0; c.fillStyle = '#c9744a'; c.beginPath(); c.moveTo(.18, .55); c.lineTo(.82, .55); c.lineTo(.74, .95); c.lineTo(.26, .95); c.closePath(); c.fill(); c.fillStyle = '#a95f3a'; c.fillRect(.16, .52, .68, .08); c.fillStyle = '#5a3a20'; c.fillRect(.22, .5, .56, .04); const hgt = .12 + .3 * g; c.strokeStyle = '#3fae5a'; c.lineWidth = .045; c.beginPath(); c.moveTo(.5, .52); c.quadraticCurveTo(.46 + Math.sin(T0 * 2) * .02, .52 - hgt / 2, .5, .52 - hgt); c.stroke(); c.fillStyle = '#4cc56a'; c.beginPath(); c.ellipse(.4, .5 - hgt * .4, .09, .04, -.6, 0, TAU); c.ellipse(.6, .5 - hgt * .55, .09, .04, .6, 0, TAU); c.fill(); if (g >= 1) { for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + T0 * .5; c.fillStyle = k % 2 ? '#ff8fb1' : '#ff6b9a'; c.beginPath(); c.ellipse(.5 + Math.cos(a) * .08, .52 - hgt + Math.sin(a) * .08, .07, .04, a, 0, TAU); c.fill() } c.fillStyle = '#ffd60a'; c.beginPath(); c.arc(.5, .52 - hgt, .05, 0, TAU); c.fill() } else if (g < .3) { c.fillStyle = 'rgba(160,120,60,.7)'; c.beginPath(); c.arc(.5, .52 - hgt, .04, 0, TAU); c.fill() } break }
      case 'kettle': { const w = run ? (s.w || 0) : (p.cfg.w || 0), lv = Math.min(1, w / 20), Tw = s.Tw || 20, k = Math.min(1, Math.max(0, (Tw - 20) / 80)); if (lv > 0) { c.fillStyle = `rgba(${80 + 150 * k},${170 - 60 * k},${255 - 120 * k},.8)`; c.fillRect(.17, .88 - .55 * lv, .66, .55 * lv); if (s.boil) for (let i = 0; i < 4; i++) { c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(.25 + Math.random() * .5, .88 - Math.random() * .5 * lv, .03, 0, TAU); c.fill() } } c.strokeStyle = '#5b6478'; c.lineWidth = .07; c.beginPath(); c.moveTo(.12, .3); c.lineTo(.16, .9); c.lineTo(.84, .9); c.lineTo(.88, .3); c.stroke(); c.strokeStyle = '#3f4656'; c.lineWidth = .04; c.beginPath(); c.moveTo(.1, .35); c.lineTo(.02, .3); c.moveTo(.9, .35); c.lineTo(.98, .3); c.stroke(); if (run && w > 0) { c.fillStyle = PAL.label; c.font = '700 .15px Onest, Onest'; c.textAlign = 'center'; c.fillText(Math.round(Tw) + '°', .5, .2) } break }
      case 'candle': { c.fillStyle = '#f3ead6'; rr(c, .36, .42, .28, .5, .05); c.fill(); c.fillStyle = '#d9ccaf'; c.fillRect(.36, .86, .28, .06); c.strokeStyle = '#3a2a1c'; c.lineWidth = .025; c.beginPath(); c.moveTo(.5, .42); c.lineTo(.5, .34); c.stroke(); const lit = run ? s.lit : p.cfg.lit; if (lit) { const f = Math.sin(performance.now() / 70) * .02; glow(c, .5, .22, .45, 'rgba(255,170,60,A)', .6); c.fillStyle = '#ffb02e'; c.beginPath(); c.moveTo(.5, .02 + f); c.quadraticCurveTo(.64, .24, .5, .34); c.quadraticCurveTo(.36, .24, .5, .02 + f); c.fill(); c.fillStyle = '#fff4c2'; c.beginPath(); c.ellipse(.5, .26, .04, .06, 0, 0, TAU); c.fill() } else if (run && s.wasLit) { c.strokeStyle = 'rgba(150,150,150,.5)'; c.lineWidth = .02; c.beginPath(); c.moveTo(.5, .32); c.bezierCurveTo(.56, .2, .44, .12, .52, 0); c.stroke() } break }
      case 'whistle': { const on = run && s.on; c.fillStyle = '#c9cfdb'; c.beginPath(); c.moveTo(.3, .9); c.lineTo(.7, .9); c.lineTo(.58, .3); c.lineTo(.42, .3); c.closePath(); c.fill(); c.fillStyle = '#5b6478'; c.fillRect(.45, .45, .1, .08); if (on) { c.strokeStyle = '#32ade6'; c.lineWidth = .03; for (let k = 1; k <= 3; k++) { c.beginPath(); c.arc(.5, .3, .1 * k + (performance.now() / 300 % .1), Math.PI * 1.15, Math.PI * 1.85); c.stroke() } } break }
      case 'wheel': { const a = s.ang || 0; c.save(); c.translate(.5, .5); c.rotate(a * (p.cfg.dir ? -1 : 1)); c.strokeStyle = '#8a6a48'; c.lineWidth = .05; c.beginPath(); c.arc(0, 0, .3, 0, TAU); c.stroke(); c.fillStyle = '#b88a5a'; for (let k = 0; k < 8; k++) { c.save(); c.rotate(k * TAU / 8); c.fillRect(.24, -.04, .2, .08); c.restore() } c.fillStyle = '#5a3a20'; c.beginPath(); c.arc(0, 0, .07, 0, TAU); c.fill(); c.restore(); break }
      case 'cloud': { const g = c.createLinearGradient(0, 0, 0, 1); g.addColorStop(0, '#6d7690'); g.addColorStop(1, '#3d4458'); c.fillStyle = g; c.beginPath(); c.arc(.55, .55, .32, 0, TAU); c.arc(1, .42, .42, 0, TAU); c.arc(1.48, .58, .32, 0, TAU); c.fill(); c.fillRect(.4, .6, 1.25, .3); if (run && (s.ct || 9) > (p.cfg.T || 2.5) - .2) glow(c, 1, .6, 1, 'rgba(200,190,255,A)', .7); break }
      case 'rod': { tile(c); leads(c, d); c.strokeStyle = '#b9c2d3'; c.lineWidth = .05; c.beginPath(); c.moveTo(.5, .85); c.lineTo(.5, .14); c.stroke(); c.fillStyle = '#ffd27a'; c.beginPath(); c.moveTo(.5, .06); c.lineTo(.56, .2); c.lineTo(.44, .2); c.fill(); if (run && s.flash > 0) { glow(c, .5, .2, .6, 'rgba(210,200,255,A)', s.flash); s.flash -= .05 } break }
      case 'earth': { tile(c, 1, 1, '#2e2a22'); leads(c, d); c.fillStyle = '#6b4a2c'; rr(c, .18, .5, .64, .38, .06); c.fill(); c.fillStyle = '#c87533'; c.fillRect(.33, .22, .07, .5); c.fillStyle = '#a7b3c4'; c.fillRect(.6, .22, .07, .5); c.fillStyle = PAL.label; c.font = '700 .11px Onest, Onest'; c.textAlign = 'center'; c.fillText('Cu  Zn', .5, .97); break }
      case 'tree': { c.fillStyle = '#7a5434'; c.fillRect(.88, 1, .24, 2); const g = c.createRadialGradient(1, .7, .1, 1, .8, 1.1); g.addColorStop(0, '#6fd17f'); g.addColorStop(1, '#2f8f4a'); c.fillStyle = g; c.beginPath(); c.arc(.6, .85, .45, 0, TAU); c.arc(1.4, .85, .45, 0, TAU); c.arc(1, .5, .5, 0, TAU); c.fill(); c.fillStyle = '#ff6b5b'; [[.6, .9], [1.3, .6], [1.5, 1]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, .06, 0, TAU); c.fill() }); break }
      case 'table': { c.fillStyle = '#b07e50'; rr(c, 0, .12, 3, .14, .04); c.fill(); c.fillStyle = '#8a5f3a'; c.fillRect(.12, .26, .08, .74); c.fillRect(2.8, .26, .08, .74); break }
      case 'sun': { const g = c.createLinearGradient(0, 0, 0, 1); g.addColorStop(0, '#6fb6ff'); g.addColorStop(1, '#bfe3ff'); rr(c, .08, .08, .84, .84, .1); c.fillStyle = g; c.fill(); glow(c, .66, .34, .45, 'rgba(255,240,170,A)', .9); c.fillStyle = '#ffe27a'; c.beginPath(); c.arc(.66, .34, .13, 0, TAU); c.fill(); c.strokeStyle = '#e8eef8'; c.lineWidth = .05; rr(c, .08, .08, .84, .84, .1); c.stroke(); c.beginPath(); c.moveTo(.5, .08); c.lineTo(.5, .92); c.moveTo(.08, .5); c.lineTo(.92, .5); c.stroke(); break }
    }
  }

  /* ---------- состояние ввода ---------- */
  let running = false, SIM = null, fast = 1, wireMode = false, meterMode = false, pend = null, selPart = null, drag = null, ptr = null, hover = null
  window.M_SIM = null
  const pAt = (x, y) => G.parts.slice().reverse().find(p => { const { W, H } = E.dims(p); return x >= p.x && x < p.x + W && y >= p.y && y < p.y + H })
  function fits(p, x, y, r) { const q = Object.assign({}, p, { x, y, r }); const { W, H } = E.dims(q); if (x < 0 || y < 0 || x + W > G.w || y + H > G.h) return false; return !G.parts.some(o => o !== p && E.overlap(o, q)) }
  function termAt(fx, fy, rad) { let best = null, bd = rad || Math.max(.3, Math.min(.46, 20 / S)); G.parts.forEach(p => PD[p.type].T.forEach((_, k) => { const [tx, ty] = E.termW(p, k), d = Math.hypot(tx - fx, ty - fy); if (d < bd) { bd = d; best = { p, k } } })); return best }
  function wirePts(w) { const a = G.parts.find(p => p.uid === w.a), b = G.parts.find(p => p.uid === w.b); if (!a || !b) return null; const [x1, y1] = E.termW(a, w.ta), [x2, y2] = E.termW(b, w.tb), dist = Math.hypot(x2 - x1, y2 - y1); return { x1, y1, x2, y2, mx: (x1 + x2) / 2, my: (y1 + y2) / 2 + 0.12 + dist * 0.08 + around(a, x1, y1, x2, y2) + around(b, x2, y2, x1, y1), a, b } }
  function around(p, x, y, tx, ty) { const [cx0, cy0] = E.center(p); return (x - cx0) * (tx - x) + (y - cy0) * (ty - y) < -.05 && Math.abs(tx - x) > Math.abs(ty - y) * 1.6 ? .8 : 0 }
  function wireAt(fx, fy, rad) { let best = null, bd = rad || 0.22; G.wires.forEach(w => { const q = wirePts(w); if (!q) return; for (let t = 0; t <= 1; t += 0.05) { const x = (1 - t) * (1 - t) * q.x1 + 2 * (1 - t) * t * q.mx + t * t * q.x2, y = (1 - t) * (1 - t) * q.y1 + 2 * (1 - t) * t * q.my + t * t * q.y2, d = Math.hypot(x - fx, y - fy); if (d < bd) { bd = d; best = w } } }); return best }
  const toCell = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - ox) / S, (e.clientY - r.top - oy) / S] }
  const PTS = new Map(); let pinch = null
  const wiresAt = t => G.wires.filter(w => (w.a === t.p.uid && w.ta === t.k) || (w.b === t.p.uid && w.tb === t.k))
  cv.addEventListener('pointerdown', e => {
    ac(); cv.setPointerCapture(e.pointerId); PTS.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (PTS.size === 2) { const [a, b] = [...PTS.values()], r = cv.getBoundingClientRect(); pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: zoom, cx: (a.x + b.x) / 2 - r.left, cy: (a.y + b.y) / 2 - r.top, ox, oy }; ptr = null; drag = null; return }
    const [fx, fy] = toCell(e); ptr = { fx, fy, x0: e.clientX, y0: e.clientY, lx: e.clientX, ly: e.clientY, t0: performance.now(), moved: false }
    if (running) { ptr.pan = !pAt(Math.floor(fx), Math.floor(fy)); return }
    if (EAR) closeEar()
    if (L.nul) { ptr.pan = !pAt(Math.floor(fx), Math.floor(fy)) && !wireAt(fx, fy, .4); return }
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
    if (ptr.term && ptr.moved && !pend) { pend = { p: ptr.term.p, k: ptr.term.k }; ptr.pull = true; SND.click(); buzzHand(8) }
    if (drag && ptr.moved) { drag.x = Math.round(fx - drag.ox); drag.y = Math.round(fy - drag.oy) }
    else if (ptr.pan && ptr.moved && !ptr.pull) { ox += e.clientX - ptr.lx; oy += e.clientY - ptr.ly }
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
    if (was && was.pull) { const t = termAt(fx, fy, .7); if (t && pend && !(t.p === pend.p && t.k === pend.k)) { termTap(t); buzzHand(14) } else { pend = null; setMode() } return }
    if (!was || (was.moved && was.pan)) return
    if (was.moved) return
    if (running) return tapRun(fx, fy, cxl, cyl)
    if (L.nul) return tapNul(fx, fy, cxl, cyl)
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
  function pushUndo() { if (!G) return; UNDO.push(JSON.stringify({ parts: G.parts.map(p => ({ uid: p.uid, type: p.type, x: p.x, y: p.y, r: p.r, cfg: p.cfg, fixed: p.fixed, id: p.id, seam: p.seam })), wires: G.wires, inv: G.inv, cuts: G.cuts })); if (UNDO.length > 80) UNDO.shift(); syncUndo() }
  function syncUndo() { const b = $('#bUndo'); if (b) b.disabled = running || !UNDO.length }
  function undo() { if (running || !UNDO.length) return; const st = JSON.parse(UNDO.pop()); G.parts = st.parts; G.wires = st.wires; G.inv = st.inv; G.cuts = st.cuts || 0; uidN = 1 + Math.max(0, ...G.parts.map(p => p.uid)); pend = null; selPart = null; closeInsp(); persist(); renderTray(); renderGoals(); SND.del(); syncUndo(); setMode('Шаг назад') }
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
    $('#bFast').textContent = '×' + fast; $('#play').classList.toggle('run', running); $('#bWire').disabled = running; $('#bClear').disabled = running; syncUndo()
  }
  let modeT = 0
  function setMode(txt) {
    const m = $('#mode'); const t = txt || (running ? (meterMode ? 'Нажми на деталь — увидишь напряжение, ток и мощность' : G.parts.some(p => p.type === 'tap' && !p.cfg.on) ? 'Нажми на кран, чтобы пустить воду' : G.parts.some(p => p.type === 'switch') ? 'Нажимай на выключатели, чтобы замкнуть цепь' : G.parts.some(p => p.type === 'rotor') ? 'Толкни ротор пальцем' : 'Слушай: чистый звук — детали согласны, шум и биение — есть лишнее') : wireMode ? (pend ? 'Теперь нажми на вторую медную точку' : 'Нажми на медную точку, затем на другую. Нажми на провод — удалить') : L.nul ? 'Коснись лишнего, чтобы убрать. Шаг назад вернёт' : selType ? 'Нажми на клетку, чтобы поставить: ' + PD[selType].n : (innerWidth >= 900 ? 'Тяни деталь слева на доску, провод — от точки к точке' : 'Тяни деталь снизу на доску, провод — от точки к точке'))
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
      if (k === 'mag') { h += `<div class="cfg"><label>Магниты: ${(p.cfg.mag || []).filter(Boolean).length} из 12${G.inv && G.inv.magnet != null ? ' · на складе ' + G.inv.magnet : ''}</label><svg class="slots" viewBox="-110 -110 220 220">${Array.from({ length: 12 }, (_, i) => { const a = i * TAU / 12, on = p.cfg.mag[i]; return `<g data-slot="${i}" style="cursor:pointer"><circle cx="${80 * Math.cos(a)}" cy="${80 * Math.sin(a)}" r="17" fill="${on ? '#e2514a' : 'rgba(255,255,255,.06)'}" stroke="${on ? '#ffb3a8' : 'rgba(255,255,255,.25)'}"/><text x="${80 * Math.cos(a)}" y="${80 * Math.sin(a) + 4}" text-anchor="middle" font-size="11" fill="#fff" font-family="Onest">${i * 30}°</text></g>` }).join('')}<circle r="44" fill="none" stroke="rgba(242,196,100,.4)"/><text y="5" text-anchor="middle" fill="#f2c464" font-size="13" font-family="Onest">ротор</text></svg></div>`; return }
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
    if (p.type === 'kettle') it.push(['Вода', Math.round(s.w || 0) + ' капель'], ['Вода, °C', Math.round(s.Tw || 20)], ['Кипит', s.boil ? 'да' : 'нет'])
    if (p.type === 'pot' || p.type === 'vessel') it.push(['Вода', (s.w || 0) + ' капель'])
    if (p.type === 'candle') it.push(['Пламя', s.lit ? 'горит' : 'нет'])
    if (p.type === 'wheel') it.push(['Обороты', Math.abs((s.omega || 0) * 60 / TAU).toFixed(0) + ' об/мин'])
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
    c.fillStyle = '#7fb8ae'; c.font = `${10 * dpr}px Onest`; c.fillText('±' + (mx < 10 ? mx.toFixed(2) : mx.toFixed(0)), 6 * dpr, 13 * dpr)
    if (p.type === 'capacitor' && SIM.freq.cycles >= 2) unlock('osc')
  }

  /* ---------- запуск ---------- */
  let goalState = [], winT = 0, sepBad = false, SIM_last = false, logT = 0
  function startRun() {
    if (running) return
    G.parts.forEach(p => { if (p.type === 'switch') p.cfg.on = false })
    closeEar(); whisper(''); G.acts = []; G.timeWarn = 0; G.outcome = null; SIM = E.build(G); AIR.start(C2.root9(L.bn || L.n || 9), PROG.mute); window.M_SIM = SIM; running = true; G.runs++; winT = 0; fx.length = 0; rockets.length = 0; G.measured = false; G.burnRun = false; G.winSim = 0; G.ev = []; G.log = null; G.logAuto = false; pend = null
    goalState = L.goals.map(() => ({ t: 0, done: false, prog: 0 }))
    sepBad = false
    if (L.sep) { const comp = compOf(SIM), gs = L.sep.map(g => g.map(id => comp(byId(id)))); for (let a = 0; a < gs.length; a++) for (let b = a + 1; b < gs.length; b++) if (gs[a].some(x => gs[b].includes(x))) sepBad = true; if (sepBad) toastMsg('⛔', 'Цепи соединены проводом. Здесь связь — только без проводов') }
    if (SIM.tesla && !SIM.tesla.ok && SIM.tesla.why.length) toastMsg('⚡', SIM.tesla.why[0])
    selType = null; pend = null; wireMode = false; renderTray(); syncBtns(); setMode(); SND.run(); closeInsp()
    if (L.sandbox && G.parts.length >= 15) unlock('sand')
  }
  function stopRun(silent) {
    if (!running) return; SIM_last = true; if (winT <= 0 && winT !== -1 && L && !L.sandbox) { G.fails++; afterRun(silent) } hush(false); AIR.stop(); R2 = null; running = false; SIM = null; window.M_SIM = null; buzz(false)
    if (SIM_last) G.logOld = true; G.parts.forEach(p => { delete p.s }); fx.length = 0; rockets.length = 0; renderLog()
    syncBtns(); renderGoals(); syncField(); if (!silent) { SND.stop(); setMode() } closeInsp()
  }
  const byId = id => G.parts.find(p => p.id === id)
  function compOf(S) {
    const pr = [...Array(S.net.count).keys()], f = k => { while (pr[k] !== k) { pr[k] = pr[pr[k]]; k = pr[k] } return k }
    S.el.forEach(e => { pr[f(e.a)] = f(e.b) })
    return p => p ? f(S.net.map[p.uid + ':0']) : -1
  }
  function tapRun(fx_, fy_, x, y) {
    const p = pAt(x, y); if (!p) { if (!meterMode) { selPart = null; closeInsp() } return }
    if (!meterMode && (p.type === 'switch' || p.type === 'tap')) { p.s.closed = !p.s.closed; G.acts.push([SIM.t, p.uid, p.s.closed ? 'on' : 'off']); SND.click(); buzzHand(10); return }
    if (!meterMode && p.type === 'rotor') { const sh = SIM.shafts.find(s => s.parts.includes(p)); if (sh) { sh.omega += sh.omega < 0 ? -8 : 8; G.acts.push([SIM.t, p.uid, 'kick']) }; SND.click(); spawnBurst(E.center(p)[0], E.center(p)[1], 8, ['#f2c464']); return }
    meterView(p)
  }

  /* ---------- цели ---------- */
  function renderGoals() {
    if (!L) return
    $('#goals').innerHTML = (L.goals.length ? L.goals.map((g, i) => { const s = goalState[i] || {}; const tt = g.t === 'truth' && running && s.bits ? ` <b class="tt">${g.ins.map((n, j) => n + '=' + (s.bits[j] ? 1 : 0)).join(' ')}</b>` : ''; return `<div class="gl ${s.done ? 'ok' : ''}"><i>${s.done ? '✓' : `<u style="height:${Math.round((s.prog || 0) * 100)}%"></u>`}</i>${esc(g.txt)}${tt}</div>` }).join('') : '<div class="gl">Свободная сборка — без целей</div>') + (sepBad ? '<div class="gl warn"><i>!</i>Цепи соединены</div>' : '') + (L.goals.length ? `<div class="gl"><i>${L.nul ? '−' : '◦'}</i>${L.nul ? 'убрано ' + usedN() + ' из ' + L.cut : usedN() + ' из ' + L.par + ' деталей'}</div>` : '')
  }
  function usesOk() { if (!L.use) return true; return L.use.every(t => G.parts.some(p => p.type === t && p.s && Math.abs(p.s.i || 0) > 1e-3)) }
  function checkGoals(dt) {
    const all = E.evalGoals(SIM, L.goals, goalState, byId, dt, () => usesOk() && !sepBad)
    goalState.forEach(st => { if (st.fresh) { st.fresh = false; SND.ach() } })
    if (all && !G.winSim) G.winSim = SIM.t
    return all
  }
  const RM = matchMedia('(prefers-reduced-motion:reduce)').matches
  const usedN = () => L.nul ? (G.cuts || 0) : G.parts.filter(p => !p.fixed).length + G.wires.length
  const buzzHand = ms => { try { navigator.vibrate && navigator.vibrate(ms) } catch {} }
  /* ---------- слушание: четыре шага праксиологии ---------- */
  let EAR = null, R2 = null, SUB = null, WH = 0
  function openEar() { if (running) stopRun(true); if (EAR) { nextEar(); return } closeInsp(); whisper(''); G.extra = null; EAR = { step: 1, L: C2.listen(G) }; if (!PROG.mute) tone(216, .9, 'sine', .04); renderEar() }
  function closeEar() { if (!EAR) return; EAR = null; renderEar() }
  function nextEar() { if (EAR.step >= 4) { closeEar(); return } EAR.step++; if (EAR.step === 4) { G.hint = true; persist() } if (!PROG.mute) tone(216 * [1, 1.25, 1.5, 2][EAR.step - 1], .8, 'sine', .04); renderEar() }
  const low = n => n[0].toLowerCase() + n.slice(1)
  function earText() {
    const X = EAR.L, P = X.S.parts, nm = a => [...new Set(a.map(p => low(PD[p.type].n)))].join(', '), S0 = k => C2.SEAMS.find(q => q.k === k).q
    if (EAR.step === 1) {
      const lv = P.filter(p => X.live[p.uid] && !['battery', 'switch'].includes(p.type)); let t = '', q = ''
      if (X.trail) { t = 'Пунктир — куда шар уйдёт сам, если отпустить его сейчас.'; q = S0('miss') }
      else if (X.shorted) { t = 'Поле сжимается в одну точку: весь поток уходит коротким путём.'; q = S0('short') }
      else if (lv.length) { t = 'Поле готово течь через: ' + nm(lv) + '.'; q = X.burned.length ? 'Выдержит ли каждый на этом пути столько силы?' : 'Всем ли на этом пути хватает? Нет ли того, кто берёт лишнее?' }
      else { t = P.some(p => PD[p.type].T.length) ? 'Поле неподвижно: замкнутого пути пока нет.' : 'Здесь пока тихо.'; q = S0('open') }
      if (X.open.length && !L.nul) t += ` Открытых концов: ${X.open.length}, они мерцают.`
      return [t, q]
    }
    if (EAR.step === 2) { const s = (L.sol && L.sol.p) || []; return L.nul ? ['Кольцо — то, что должно зазвучать. Проследи, кто стоит между ним и источником.', 'Без кого ему станет легче?'] : ['Кольцо — куда всё хочет прийти.' + (s.length ? ' Помогут: ' + [...new Set(s.map(p => low(PD[p[0]].n)))].join(', ') + '.' : ' Детали не нужны, только связь.'), 'Какой путь здесь самый короткий?'] }
    if (EAR.step === 3) return L.nul ? ['Мерцает одно из лишних.', 'Почувствуй, что изменится, если его не станет.'] : [((L.sol && L.sol.p) || []).length ? 'Тени показывают места, где это может случиться. Это один путь, не единственный.' : 'Место уже есть: всё нужное стоит на доске.', 'Осталось соединить.']
    return [L.hint, 'Собери и отпусти: дальше оно само.']
  }
  function renderEar() {
    const el = $('#ear'); $('#boardWrap').classList.toggle('ear', !!EAR); cv.style.transform = ''; if (!EAR) { el.classList.remove('on'); return }
    const [t, q] = earText(), nm = ['Слушание', 'Следование', 'Пространство', 'Отпускание'][EAR.step - 1], canGo = L.sandbox ? EAR.step < 1 : EAR.step < 4
    el.innerHTML = `<div class="eh"><b>${nm}</b><span>${[1, 2, 3, 4].map(k => `<i class="${k <= EAR.step ? 'on' : ''}"></i>`).join('')}</span><button id="earX" aria-label="Закрыть">✕</button></div><p>${esc(t)}</p><p class="hand">${esc(q)}</p>${canGo ? `<button id="earN">${EAR.step === 3 ? 'Показать путь (минус грань)' : 'Глубже'}</button>` : ''}`
    el.classList.add('on'); if (innerWidth < 900) { const bot = oy + G.h * S, up = Math.min(Math.max(0, bot - (VH - el.offsetHeight - 18)), Math.max(0, oy - 8)); if (up) cv.style.transform = `translateY(${-up}px)` } $('#earX').onclick = closeEar; if ($('#earN')) $('#earN').onclick = nextEar
  }
  function whisper(t) { const el = $('#whisper'); clearTimeout(WH); if (!t) { el.classList.remove('on'); return } el.innerHTML = SPARK + `<span>${esc(t)}</span>`; el.classList.add('on'); el.onclick = () => { whisper(''); openEar() }; WH = setTimeout(() => el.classList.remove('on'), 9000) }
  /* ---------- вычитание ---------- */
  function tapNul(fx, fy, x, y) {
    const p = pAt(x, y), mid = p && !p.fixed && Math.hypot(fx - E.center(p)[0], fy - E.center(p)[1]) < .36, w = !mid && wireAt(fx, fy, .17) || (!mid && (!p || p.fixed) && wireAt(fx, fy, .4))
    const cut = (px, py, f) => { pushUndo(); f(); G.cuts++; SND.del(); buzzHand(12); spawnBurst(px, py, 16, THEME === 'dark' ? ['#e9fff9', '#ffd9b8'] : ['#0e6e68', '#d86a42'], 1.6); persist(); renderGoals(); G.extra = null }
    if (w) { const q = wirePts(w); cut(.25 * q.x1 + .5 * q.mx + .25 * q.x2, .25 * q.y1 + .5 * q.my + .25 * q.y2, () => { G.wires = G.wires.filter(o => o !== w) }); return }
    if (p && !p.fixed) { const [a, b] = E.center(p); cut(a, b, () => { G.parts = G.parts.filter(o => o !== p); G.wires = G.wires.filter(o => o.a !== p.uid && o.b !== p.uid) }); return }
    if (p) { selPart = p; openInsp(p); return }
    selPart = null; closeInsp()
  }
  /* ---------- деталь тянется со склада на доску ---------- */
  function trayDrag(b) {
    const t = b.dataset.t; if (t === 'magnet') return; let s = null
    b.addEventListener('pointerdown', e => { if (!running && avail(t) > 0) s = { x: e.clientX, y: e.clientY, id: e.pointerId, go: false } })
    b.addEventListener('pointermove', e => {
      if (!s) return; const dx = e.clientX - s.x, dy = e.clientY - s.y, side = innerWidth >= 900
      if (!s.go && (side ? dx > 14 && dx > Math.abs(dy) : dy < -12 && -dy > Math.abs(dx))) { s.go = true; try { b.setPointerCapture(s.id) } catch {} selType = null; closeInsp(); closeEar(); drag = { p: newPart(t, 0, 0), x: 0, y: 0 }; SND.click() }
      if (s.go && drag) { const [fx, fy] = toCell(e), d = PD[t]; drag.x = Math.round(fx - d.w / 2); drag.y = Math.round(fy - d.h / 2 - (e.pointerType === 'mouse' ? 0 : .35)); ptr = { moved: true } }
    })
    const end = ok => e => { if (s && s.go && drag) { const { x, y } = drag, d = PD[t]; drag = null; ptr = null; b.dragged = 1; setTimeout(() => { b.dragged = 0 }, 60); if (ok && x > -d.w && y > -d.h && x < G.w && y < G.h) { place(t, Math.max(0, x), Math.max(0, y)); buzzHand(10) } } s = null; void e }
    b.addEventListener('pointerup', end(true)); b.addEventListener('pointercancel', end(false))
  }
  /* ---------- поле: строка под доской ---------- */
  const GUESS = [['go', 'Заработает'], ['quiet', 'Промолчит'], ['spark', 'Сгорит']]
  function syncField() {
    const el = $('#fieldBar'); if (!L) return
    if (running) { if (!el.querySelector('.mt')) el.innerHTML = '<div class="mt"><span>поле<i><u></u></i></span><span>согласие<i><u></u></i></span><span>намерение<i><u></u></i></span><b></b></div>'; return }
    if (L.sandbox) { el.innerHTML = ''; return }
    el.innerHTML = `<div class="gs"><small>Что будет?</small>${GUESS.map(([k, t]) => `<button data-g="${k}" class="${G.guess === k ? 'on' : ''}">${t}</button>`).join('')}</div>`
    $$('#fieldBar [data-g]').forEach(b => b.onclick = () => { G.guess = G.guess === b.dataset.g ? null : b.dataset.g; SND.click(); syncField() })
  }
  function hush(on) { document.body.classList.toggle('hush', on) }
  let t2 = 0
  function tick2(now) {
    if (winT > 0 && !document.body.classList.contains('hush')) { hush(true); closeInsp(); $('#log').classList.remove('open'); AIR.chord(); buzzHand([12, 60, 24]) }
    if (now - t2 < 120) return; t2 = now
    const m = C2.measure(SIM, L.goals, goalState); R2 = R2 ? { F: R2.F + (m.F - R2.F) * .3, C: R2.C + (m.C - R2.C) * .3, I: R2.I + (m.I - R2.I) * .3, R: R2.R + (m.R - R2.R) * .3, now: m.R } : Object.assign({ now: m.R }, m)
    if (winT > 0 && !G.winR) G.winR = m.R
    if (!winT || winT < -1) AIR.set(SIM.parts, L.sandbox ? { R: m.C } : m); syncField()
    const u = $$('#fieldBar u'); if (u.length) { ['F', 'C', 'I'].forEach((k, i) => { u[i].style.width = Math.round(R2[k] * 100) + '%' }); $('#fieldBar .mt b').textContent = Math.round(R2.R * 100) + '%' }
  }
  function afterRun(silent) { // запуск не дошёл до цели: что он показал?
    if (!SIM || SIM.t < .5) return
    const k = C2.seamOf(SIM, G, L), q = k && C2.SEAMS.find(s => s.k === k), out = ['short', 'blamp', 'bled'].includes(k) ? 'spark' : 'quiet', saw = G.guess === out
    if (G.guess) { PROG.guess.n++; if (saw) PROG.guess.ok++; G.guess = null }
    if (q && !PROG.seam[k]) { PROG.seam[k] = Date.now(); if (!silent) toastMsg('✦', `${q.n}: шов стал золотым`, 'Новое знание') }
    persist(); saveProg(); if (silent) return
    const s = (saw ? 'Ты увидел это заранее. ' : '') + (q ? q.q : G.fails > 2 ? 'Остановись и послушай доску: кнопка с ухом вверху.' : 'Чего ему не хватило?')
    setTimeout(() => { if (!running) whisper(s) }, 350)
  }
  /* ---------- вода, поле и тени на доске ---------- */
  function water(c, W, H, T) {
    const cx1 = W / 2, cy1 = H / 2, n = 11, R = running && R2 ? R2.R : 1, ns = running ? 1 - R : 0, br = RM ? 0 : Math.sin(T * TAU / 10)
    c.lineWidth = 1.2
    for (let k = 1; k <= n; k++) {
      const r0 = Math.max(W, H) * .5 + k * k * 3.4 + k * 9 + br * 5, a = .16 * (1 - k / (n + 1)); c.strokeStyle = `rgba(${PAL.ring},${a})`; c.beginPath()
      if (ns < .02) c.ellipse(cx1, cy1, r0, r0, 0, 0, TAU); else for (let i = 0; i <= 90; i++) { const t = i / 90 * TAU, r = r0 + ns * (Math.sin(t * 9 + T * 5 + k) + Math.sin(t * 14 - T * 7 + k * 2)) * 7; c.lineTo(cx1 + r * Math.cos(t), cy1 + r * Math.sin(t)) }
      c.stroke()
    }
  }
  const FC = document.createElement('canvas'); let fT = -1, fS = null
  function drawField(c, W, H, T) {
    const S1 = EAR ? EAR.L.S : running ? SIM : null; if (!S1) { fS = null; return }
    if (fS !== S1 || (running && T - fT > .09) || EAR) {
      if (!(EAR && fS === S1 && T - fT < .06)) {
        fS = S1; fT = T; const q = C2.potential(S1, 7); if (!q) { FC.width = 0; return }
        if (FC.width !== q.w || FC.height !== q.h) { FC.width = q.w; FC.height = q.h }
        const x = FC.getContext('2d'), im = x.createImageData(q.w, q.h), D = im.data, st = EAR ? 1 : .62, dk = THEME === 'dark'
        for (let i = 0; i < q.f.length; i++) { const f = q.f[i], b = (f * 7 - (RM ? 0 : T * .22)) % 1, l = Math.pow(1 - Math.abs(((b + 1) % 1) - .5) * 2, 3), j = i * 4; D[j] = 60 + f * 195; D[j + 1] = 190 - f * 50; D[j + 2] = 178 - f * 100; D[j + 3] = q.g[i] * (dk ? 70 : 62) * st + l * q.g[i] * 95 * st }
        x.putImageData(im, 0, 0)
      }
    }
    if (FC.width) { c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; rr(c, 0, 0, W, H, 12); c.clip(); c.drawImage(FC, 0, 0, W, H); c.restore() }
  }
  function seamLine(c, p, d) { c.save(); c.strokeStyle = '#ffc95e'; c.shadowColor = '#ffb23e'; c.shadowBlur = 5; c.lineWidth = .035; c.lineJoin = 'round'; c.beginPath(); c.moveTo(d.w * .18, .1); c.lineTo(d.w * .3, .34); c.lineTo(d.w * .24, .5); c.lineTo(d.w * .44, .68); c.lineTo(d.w * .4, .92); c.moveTo(d.w * .3, .34); c.lineTo(d.w * .46, .26); c.stroke(); c.restore() }
  function drawGhost(c, T) {
    const pl = .5 + .5 * Math.sin(T * 3.2)
    const ringP = (p, col) => { const { W: w, H: h } = E.dims(p); c.strokeStyle = col; c.lineWidth = 2.5; c.globalAlpha = .45 + .55 * pl; rr(c, p.x * S - 3 - pl * 3, p.y * S - 3 - pl * 3, w * S + 6 + pl * 6, h * S + 6 + pl * 6, 14); c.stroke(); c.globalAlpha = 1 }
    const wireG = (w, col) => { const q = wirePts(w); if (!q) return; c.strokeStyle = col; c.lineWidth = Math.max(4, S * .1); c.globalAlpha = .3 + .6 * pl; c.beginPath(); c.moveTo(q.x1 * S, q.y1 * S); c.quadraticCurveTo(q.mx * S, q.my * S, q.x2 * S, q.y2 * S); c.stroke(); c.globalAlpha = 1 }
    if (G.extra && !running) G.extra.forEach(([k, v]) => { if (k === 'p') { const p = G.parts.find(q => q.uid === v); if (p) ringP(p, '#ff7d5c') } else if (G.wires[v]) wireG(G.wires[v], '#ff7d5c') })
    if (!EAR) return
    const X = EAR.L
    if (EAR.step < 3 && !L.nul) X.open.forEach(([u, k]) => { const p = G.parts.find(q => q.uid === u); if (!p) return; const [x, y] = E.termW(p, k); c.strokeStyle = '#ffb27a'; c.lineWidth = 2; c.globalAlpha = .9 - .7 * pl; c.beginPath(); c.arc(x * S, y * S, S * (.09 + .14 * pl), 0, TAU); c.stroke(); c.globalAlpha = 1 })
    if (X.trail) X.trail.forEach(tr => { c.fillStyle = PAL.volt; tr.forEach(([x, y], i) => { c.globalAlpha = .8 * (1 - i / tr.length * .6); c.beginPath(); c.arc(x * S, y * S, Math.max(1.6, S * .045), 0, TAU); c.fill() }); c.globalAlpha = 1 })
    if (EAR.step >= 2) L.goals.forEach(g => [].concat(g.ids || g.out || g.id || []).forEach(id => { const p = byId(id); if (p) ringP(p, '#ffc95e') }))
    if (EAR.step < 3 || !L.sol) return
    if (L.nul) { L.sol.cut.slice(0, EAR.step === 3 ? 1 : 9).forEach(k => { if (/^w\d/.test(k)) { const w = L.start.w[+k.slice(1)], u = id => (byId(id) || {}).uid, o = G.wires.find(q => q.a === u(w[0]) && q.ta === w[1] && q.b === u(w[2]) && q.tb === w[3]); if (o) wireG(o, '#ff7d5c') } else { const p = byId(k); if (p) ringP(p, '#ff7d5c') } }); return }
    const ref = {}; (L.sol.p || []).forEach((q, i) => { const p = ref['#' + i] = { type: q[0], x: q[1], y: q[2], r: q[3] || 0, cfg: Object.assign(C2.defCfg(q[0]), q[4] || {}), s: {} }; if (G.parts.some(o => o.type === p.type && o.x === p.x && o.y === p.y)) return; c.globalAlpha = .3 + .3 * pl; drawAt(c, p, T); c.globalAlpha = 1; const { W: w, H: h } = E.dims(p); c.setLineDash([5, 5]); c.strokeStyle = '#ffc95e'; c.lineWidth = 1.5; rr(c, p.x * S + 2, p.y * S + 2, w * S - 4, h * S - 4, 10); c.stroke(); c.setLineDash([]) })
    if (EAR.step >= 4) (L.sol.w || []).forEach(w => { const a = ref[w[0]] || byId(w[0]), b = ref[w[2]] || byId(w[2]); if (!a || !b) return; const [x1, y1] = E.termW(a, w[1]), [x2, y2] = E.termW(b, w[3]); c.strokeStyle = '#ffc95e'; c.setLineDash([7, 7]); c.lineDashOffset = -T * 22; c.lineWidth = Math.max(2.2, S * .045); c.beginPath(); c.moveTo(x1 * S, y1 * S); c.quadraticCurveTo((x1 + x2) / 2 * S, ((y1 + y2) / 2 + .12 + Math.hypot(x2 - x1, y2 - y1) * .08 + around(a, x1, y1, x2, y2) + around(b, x2, y2, x1, y1)) * S, x2 * S, y2 * S); c.stroke(); c.setLineDash([]) })
  }
  /* ---------- грани 2.0: цель, предвидение, согласие, мера, свой путь, понимание, поток ---------- */
  function facets() {
    const used = usedN(), par = L.nul ? L.cut : L.par, tw = TW[L.id], ref = REF[L.id] || 90, r = Math.round((G.winR || 0) * 100)
    return { used, list: [
      ['Механизм живёт', true, 3], ['Увидел заранее', G.guess === 'go', 1], [`Согласие ${r}%`, r >= Math.min(95, ref - 5), 1], [L.nul ? `Убрано ${used} из ${par}` : `Мера: ${used} из ${par}`, used <= par, 1],
      ['Свой путь, без ответа', !G.hint, 1], ['Заглянул внутрь', !!G.measured, 1], ['Поток: без спешки и задержки', !tw || G.winSim <= tw * 1.5 + 1.5, 1]] }
  }
  function win() {
    const F = facets(), gr = F.list.reduce((s, [, ok, w]) => s + (ok ? w : 0), 0), st = 1 + (F.list[3][1] ? 1 : 0) + (G.hint ? 0 : 1), first = !PROG.lv[L.id], prevGr = PROG.gr[L.id] || 0
    if (G.guess) { PROG.guess.n++; if (G.guess === 'go') PROG.guess.ok++; G.guess = null }
    PROG.lv[L.id] = { stars: Math.max(stars(L.id), st), used: F.used }; PROG.gr[L.id] = Math.max(prevGr, gr); PROG.at[L.id] = Date.now()
    PROG.seal[L.id] = { m: C2.modesOf(G.parts, G.wires), R: +(G.winR || .8).toFixed(2) }; saveProg()
    const A = { l8: 'chain', l9: 'wind', m10: 'peltier', g90: 'logic', l13: 'all108', ga1: 'water', ki2: 'boil', na2: 'storm', na1: 'earthb' }; if (L.br === 'trials') unlock('trial'); if (L.br && LV.filter(q => q.br === L.br).every(q => PROG.lv[q.id])) unlock('br_' + L.br); if (A[L.id]) unlock(A[L.id])
    if (gr === 9) unlock('gr9'); const done = pathLv().filter(l => PROG.lv[l.id]).length; if (done >= 100) unlock('hundred'); if (done >= 108) unlock('all108')
    if (!L.br) CH.forEach((c, ci) => { if (LV.filter(l => l.ch === ci && !l.br).every(l => PROG.lv[l.id])) unlock('ch' + ci) })
    let nx = LV[LI + 1]; if (nx && (nx.sandbox || nx.br !== L.br)) nx = null
    const col = L.br ? brOf(L.br).c : CH[L.ch].c, law = C2.LAWS[C2.lawOf(L)], miss = F.list.filter(x => !x[1])
    modal('mWin', `<div class="wtop" style="--c:${col}"><canvas id="wSeal" width="300" height="300"></canvas><div><small>${L.br ? esc(brOf(L.br).t) + ' · ' + L.bn : 'Глава ' + L.n}</small><h2>${esc(L.t)}</h2><b class="gn">${gr}<i>из 9</i></b><small>${GRAN[gr]}${prevGr && gr > prevGr ? ' · новый виток' : ''}</small></div></div><p class="yay">${esc(L.yay || 'Заработало!')}</p><div class="fc">${F.list.map(([t, ok]) => `<span class="${ok ? 'ok' : ''}">${esc(t)}</span>`).join('')}</div>${L.nul ? '' : '<div id="wSub">Слушаю, нет ли лишнего…</div>'}<p class="hand">${esc(L.life || law.w)}</p><div class="row"><button id="wStay">${miss.length ? 'Ещё виток' : 'Остаться'}</button>${nx ? '<button class="pri" id="wNext">Дальше</button>' : '<button class="pri" id="wHome">К главам</button>'}</div>`)
    C2.seal($('#wSeal'), { root: C2.root9(L.bn || L.n), color: col, modes: PROG.seal[L.id].m, R: PROG.seal[L.id].R })
    if (!L.nul) SUB = { it: C2.subtract(G, L, G.acts.slice(), G.winSim * 1.15 + .4), id: L.id, t0: performance.now() }
    if (first && L.id === 'n9') setTimeout(() => toastMsg('○', 'Девять пустот пройдены. Ноль и девять — одна точка.', 'Круг'), 1200)
    const go = f => () => { SUB = null; closeModal('mWin'); f() }
    $('#wStay').onclick = go(() => { stopRun(true); if (miss.length) whisper('Следующая грань: ' + miss[0][0].toLowerCase()) })
    if ($('#wNext')) $('#wNext').onclick = go(() => openLevel(LI + 1))
    if ($('#wHome')) $('#wHome').onclick = go(() => $('#bHome').click())
  }
  // проверка вычитанием идёт малыми порциями между кадрами, чтобы экран не замирал
  function subTick() {
    const t = performance.now(); let r; do { r = SUB.it.next() } while (!r.done && performance.now() - t < 9)
    const late = t - SUB.t0 > 14000; if (!r.done && !late) return
    const el = $('#wSub'), id = SUB.id; SUB = null; if (!el || !L || L.id !== id) return
    if (!r.done) { el.textContent = 'Механизм большой: проверку на лишнее пропускаю.'; return }
    const X = r.value
    if (!X.length) { PROG.zero[id] = 1; saveProg(); el.className = 'ok'; el.textContent = 'Ноль лишнего: без любой из деталей он бы замолчал.'; return }
    const nm = X.map(([k, v]) => k === 'w' ? 'провод' : PD[G.parts.find(p => p.uid === v).type].n.toLowerCase())
    el.innerHTML = `<span>Работает и без этого: ${esc([...new Set(nm)].join(', '))}.</span><button id="wShow">Показать</button>`
    $('#wShow').onclick = () => { closeModal('mWin'); stopRun(true); G.extra = X; whisper('Мерцает то, без чего он тоже звучит. Попробуй убрать по одному.') }
  }
  function spark(txt) { toastMsg('✨', txt, 'Искра') }

  /* ---------- журнал мастера ---------- */
  function logEv(e, t) { if (!G || !G.ev) return; G.ev.unshift({ e, t: t, s: SIM ? SIM.t : 0 }); if (G.ev.length > 6) G.ev.pop(); renderLog() }
  function renderLog() {
    const el = $('#log'); if (!el) return
    const X = G && G.log
    if (!X) { el.classList.remove('on', 'open'); return }
    el.classList.add('on'); el.dataset.tone = X.tone
    $('#logH span').textContent = (running ? '' : 'Последний запуск · ') + X.head
    const ic = { ok: '✓', warn: '!', bad: '✕', info: 'i' }
    $('#logB').innerHTML = (G.ev && G.ev.length ? `<div class="evs">${G.ev.map(v => `<span>${v.e} ${esc(v.t)}<small>${v.s.toFixed(1).replace('.', ',')} с</small></span>`).join('')}</div>` : '') +
      `<ul>${X.items.map(i => `<li class="${i.k}"><b>${ic[i.k]}</b><span>${esc(i.t)}</span></li>`).join('')}</ul>` +
      (X.how.length ? `<div class="how"><small>Как это работает</small>${X.how.map(h => `<p>${esc(h)}</p>`).join('')}</div>` : '')
  }
  $('#logH').onclick = () => { $('#log').classList.toggle('open'); if (running) G.measured = true }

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
      if (ev.t === 'short') { G.burnRun = true; ev.p.seam = 1; SND.burn(); spawnBurst(x, y, 30, ['#fff', '#ffd27a', '#ff7a6b'], 3); toastMsg('⚡', 'Короткое замыкание! Смотри журнал — почему так нельзя', 'Искра'); logEv('⚡', 'Короткое замыкание батареи ' + (ev.p.id || '')) }
      if (ev.t === 'ignite') logEv('🔥', 'Фитиль загорелся')
      if (ev.t === 'lit') { SND.ignite(); logEv('🕯️', 'Свеча зажглась') }
      if (ev.t === 'out') { noise(.3, .08, 600); logEv('💨', 'Свеча погасла: вода отняла жар') }
      if (ev.t === 'whistle') { tone(1800, .5, 'sine', .05, 200); logEv('🎵', 'Свисток запел') }
      if (ev.t === 'strike') { noise(.5, .16, 300); setTimeout(() => noise(.8, .1, 120), 120); if (ev.tg && ev.tg.type === 'rod') ev.tg.s.flash = 1; logEv('⚡', 'Молния ударила в: ' + (ev.tg ? PD[ev.tg.type].n.toLowerCase() : 'землю')) }
      if (ev.t === 'launch') logEv('🎆', 'Салют взлетел!')
      if (ev.t === 'boing') { tone(300, .18, 'sine', .07, 500); unlock('spring') }
      if (ev.t === 'burn') { logEv('💥', PD[ev.p.type].n + ' перегорело'); G.burnRun = true; ev.p.seam = 1; SND.burn(); unlock('burn'); spawnBurst(x, y, 24, ['#ffffff', '#aaa', '#ff7a6b'], 3); toastMsg('💥', PD[ev.p.type].n + ' не выдержал' + (ev.p.type === 'lamp' ? 'а' : '') + ': слишком большой ток', 'Искра') }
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
      while (acc >= 1 / 240 && n < 240) { E.step(SIM, 1 / 240); handleEvents(); acc -= 1 / 240; n++; if (!L.sandbox && !winT && checkGoals(1 / 240)) { const used = usedN(); if (L.lim && L.lim.time && G.winSim > L.lim.time) { winT = -2; toastMsg('⏱', `Сработало за ${G.winSim.toFixed(1).replace('.', ',')} с — а нужно до ${L.lim.time} с. Ищи путь короче!`, 'Испытание') } else if (L.lim && L.lim.parts && used > L.lim.parts) { winT = -2; toastMsg('🧩', `Деталей и проводов ${used}, а нужно ровно ${L.lim.parts}`, 'Испытание') } else winT = now } }
      if (L.lim && L.lim.time && !winT && SIM.t > L.lim.time && !G.timeWarn) { G.timeWarn = 1; toastMsg('⏱', 'Время вышло! Останови и попробуй быстрее', 'Испытание') }
      SIM.parts.forEach(p => { const [cx0, cy0] = E.center(p), k = Math.floor(cy0) * G.w + Math.floor(cx0); p.s.T = SIM.heat[k]; if (p.type === 'solar') p.s.lit = Math.min(1, (SIM.light[k] || 0) / 1000) })
      buzz(G.parts.some(p => p.type === 'buzzer' && p.s && p.s.on))
      // достижения во время работы
      G.parts.forEach(p => { if (p.type === 'lamp' && p.s && p.s.br > .6 && !p.s.burned) unlock('first'); if (p.type === 'rotor' && p.s && Math.abs(p.s.omega * 60 / TAU) >= 300) { unlock('rotor'); if ([2, 3, 5, 8].includes((p.cfg.mag || []).filter(Boolean).length)) unlock('fibo') } })
      if (SIM.beamHit && SIM.beamHit.size) unlock('laser')
      if (SIM.tesla && SIM.tesla.ok) { if (SIM.tesla.det < 0.02 && SIM.tesla.len > 10) unlock('tesla'); if (SIM.tesla.len >= 100) unlock('meter1'); if (Math.random() < .15) noise(.04, .05, 3000 + Math.random() * 2000) }
      renderGoalsThrottled(now)
      if (now - logT > 600 && SIM.t > 0.35) { logT = now; G.log = window.M_EXPLAIN(SIM, G, L); renderLog() }
      tick2(now)
      if (winT > 0 && now - winT > 2900 && !$('#mWin').classList.contains('on')) { winT = -1; hush(false); win() }
      if (selPart && (meterMode || $('#mtr'))) updMeter()
    }
    if (G && $('#play').classList.contains('on')) { stepFx(dtR); draw(now / 1000) }
    if ($('#home').classList.contains('on') && TAB === 'path') seedFrame(now / 1000)
    if (SUB) subTick()
    requestAnimationFrame(frame)
  }
  let gT = 0; function renderGoalsThrottled(now) { if (now - gT > 150) { gT = now; renderGoals() } }

  function draw(T) {
    if (!G) return
    const c = cx; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, VW, VH); c.setTransform(DPR, 0, 0, DPR, DPR * ox, DPR * oy); const W = G.w * S, H = G.h * S
    water(c, W, H, T)
    // доска — чертёжная бумага
    c.save(); c.shadowColor = PAL.shadow; c.shadowBlur = 26; c.shadowOffsetY = 8; rr(c, -6, -6, W + 12, H + 12, 18); const bg = c.createLinearGradient(0, 0, W, H); bg.addColorStop(0, PAL.board1); bg.addColorStop(1, PAL.board2); c.fillStyle = bg; c.fill(); c.restore()
    c.save(); rr(c, -6, -6, W + 12, H + 12, 18); c.strokeStyle = PAL.frame; c.lineWidth = 1; c.stroke(); c.restore()
    drawEnv(c, W, H, T)
    c.lineWidth = 1; c.strokeStyle = PAL.minor; c.beginPath(); for (let x = 0; x <= G.w * 5; x++) { if (x % 5) { c.moveTo(x * S / 5, 0); c.lineTo(x * S / 5, H) } } for (let y = 0; y <= G.h * 5; y++) { if (y % 5) { c.moveTo(0, y * S / 5); c.lineTo(W, y * S / 5) } } if (S > 40) c.stroke()
    c.strokeStyle = PAL.major; c.beginPath(); for (let x = 0; x <= G.w; x++) { c.moveTo(x * S, 0); c.lineTo(x * S, H) } for (let y = 0; y <= G.h; y++) { c.moveTo(0, y * S); c.lineTo(W, y * S) } c.stroke()
    // золотая спираль на фоне
    c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip(); c.strokeStyle = PAL.spiral; c.lineWidth = 1.5; c.beginPath(); const cxs = W * .62, cys = H * .62; for (let a = 0; a < 5 * TAU; a += .05) { const r = 2 * Math.pow(1.3063, a); if (r > Math.max(W, H)) break; c.lineTo(cxs + r * Math.cos(a), cys + r * Math.sin(a)) } c.stroke(); c.restore()
    drawField(c, W, H, T)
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
    if (!running && (wireMode || pend)) G.wires.forEach(w => { if (pend && pend.grab === w) return; const q = wirePts(w); if (!q) return; const x = .25 * q.x1 + .5 * q.mx + .25 * q.x2, y = .25 * q.y1 + .5 * q.my + .25 * q.y2, t = wireCm(w) + ' см'; c.font = `600 ${Math.max(9, S * .15)}px Onest, Onest`; const tw = c.measureText(t).width + 8; c.fillStyle = PAL.lenBg; rr(c, x * S - tw / 2, y * S - 8, tw, 16, 8); c.fill(); c.fillStyle = PAL.len; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x * S, y * S + .5) })
    if (pend && pend.grab && hover) { const w = pend.grab, o = pend.end === 'a' ? [w.b, w.tb] : [w.a, w.ta], op = G.parts.find(p => p.uid === o[0]); if (op) { const [x, y] = E.termW(op, o[1]); c.strokeStyle = '#e0925a'; c.setLineDash([8, 6]); c.lineWidth = Math.max(2.4, S * .05); c.beginPath(); c.moveTo(x * S, y * S); c.lineTo(hover[0] * S, hover[1] * S); c.stroke(); c.setLineDash([]); c.fillStyle = '#e0925a'; c.beginPath(); c.arc(hover[0] * S, hover[1] * S, Math.max(4, S * .07), 0, TAU); c.fill() } }
    if (pend && !pend.grab && hover) { const [x, y] = E.termW(pend.p, pend.k); c.strokeStyle = 'rgba(255,208,162,.7)'; c.setLineDash([6, 6]); c.lineWidth = 2; c.beginPath(); c.moveTo(x * S, y * S); c.lineTo(hover[0] * S, hover[1] * S); c.stroke(); c.setLineDash([]) }
    // шары
    if (running && SIM) SIM.balls.forEach(b => { const g = c.createRadialGradient((b.x - .1) * S, (b.y - .1) * S, 1, b.x * S, b.y * S, b.r * S); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#c9cfdb'); g.addColorStop(1, '#5d6476'); c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(b.x * S, (b.y + b.r * .9) * S, b.r * S * .8, b.r * S * .25, 0, 0, TAU); c.fill(); c.fillStyle = g; c.beginPath(); c.arc(b.x * S, b.y * S, b.r * S, 0, TAU); c.fill() })
    drawFluids(c, T)
    // выделение
    if (selPart && G.parts.includes(selPart)) { const { W: w, H: h } = E.dims(selPart); c.strokeStyle = meterMode || running ? '#5fd0bf' : '#f2c464'; c.lineWidth = 2; c.setLineDash([5, 5]); c.lineDashOffset = -T * 20; rr(c, selPart.x * S + 2, selPart.y * S + 2, w * S - 4, h * S - 4, 10); c.stroke(); c.setLineDash([]) }
    // подсветка клетки для установки
    if (selType && hover && !running) { const d = PD[selType], x = Math.floor(hover[0]), y = Math.floor(hover[1]); c.strokeStyle = 'rgba(242,196,100,.7)'; c.lineWidth = 2; c.setLineDash([4, 4]); c.strokeRect(x * S + 3, y * S + 3, d.w * S - 6, d.h * S - 6); c.setLineDash([]) }
    drawGhost(c, T)
    if (running) streamers(c)
    // частицы
    c.globalCompositeOperation = 'lighter'
    fx.forEach(f => { c.globalAlpha = Math.max(0, f.life); c.fillStyle = f.c; c.beginPath(); c.arc(f.x * S, f.y * S, Math.max(1, f.s * S), 0, TAU); c.fill() })
    rockets.forEach(r => { c.globalAlpha = 1; c.fillStyle = '#fff'; c.beginPath(); c.arc(r.x * S, r.y * S, Math.max(2, S * .06), 0, TAU); c.fill() })
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'
  }
  function drawEnv(c, W, H, T) {
    const e = G.env; if (!e || e === 'lab') return
    c.save(); rr(c, 0, 0, W, H, 4); c.clip()
    const dark = THEME === 'dark'
    if (e === 'garden' || e === 'nature') {
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, dark ? '#1d2a55' : '#cfe8ff'); g.addColorStop(1, dark ? '#16203f' : '#f3f8ec'); c.fillStyle = g; c.globalAlpha = .75; c.fillRect(0, 0, W, H); c.globalAlpha = 1
      if (e === 'nature') { c.fillStyle = dark ? 'rgba(60,90,80,.5)' : 'rgba(120,170,120,.35)'; c.beginPath(); c.moveTo(0, H); c.lineTo(0, H * .7); c.quadraticCurveTo(W * .25, H * .45, W * .5, H * .68); c.quadraticCurveTo(W * .75, H * .5, W, H * .62); c.lineTo(W, H); c.fill() }
      else { c.fillStyle = dark ? '#ffe9a8' : '#ffd25a'; c.globalAlpha = .55; c.beginPath(); c.arc(W - S * .9, S * .9, S * .45, 0, TAU); c.fill(); c.globalAlpha = 1 }
      c.fillStyle = dark ? '#2c5a3a' : '#8fcf7a'; c.fillRect(0, H - S * .16, W, S * .16); c.fillStyle = dark ? '#3c7a4e' : '#6fbf5c'; for (let x = 0; x < W; x += S * .18) { c.beginPath(); c.moveTo(x, H - S * .14); c.lineTo(x + S * .05, H - S * .32 - Math.sin(x + T * 2) * S * .03); c.lineTo(x + S * .1, H - S * .14); c.fill() }
    }
    if (e === 'kitchen') { c.fillStyle = dark ? 'rgba(255,255,255,.03)' : 'rgba(120,150,190,.10)'; for (let x = 0; x < W; x += S * .5) for (let y = 0; y < H * .62; y += S * .5) if (((x + y) / (S * .5)) % 2 < 1) c.fillRect(x, y, S * .5, S * .5); c.fillStyle = dark ? 'rgba(160,110,70,.25)' : 'rgba(176,126,80,.18)'; c.fillRect(0, H * .62, W, H * .38) }
    c.restore()
    if (G.wind) { c.save(); c.strokeStyle = dark ? 'rgba(200,220,255,.25)' : 'rgba(80,120,170,.25)'; c.lineWidth = 1.5; c.lineCap = 'round'; for (let k = 0; k < 9; k++) { const y = ((k * 0.618) % 1) * H, x = ((T * 120 * (1 + k % 3 * .3) + k * 97) % (W + 120)) - 60; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 25, y - 6, x + 50, y); c.stroke() } c.restore() }
  }
  function drawFluids(c, T) {
    if (!running || !SIM) return
    if (SIM.water.length) { c.fillStyle = THEME === 'dark' ? 'rgba(110,190,255,.9)' : 'rgba(40,140,230,.85)'; SIM.water.forEach(q => { c.beginPath(); c.arc(q.x * S, q.y * S, Math.max(1.6, S * .085), 0, TAU); c.fill() }) }
    if (SIM.steam.length) SIM.steam.forEach(q => { const k = Math.max(0, q.life / 2.6); c.fillStyle = `rgba(${THEME === 'dark' ? '230,235,255' : '255,255,255'},${.55 * k})`; c.beginPath(); c.arc(q.x * S, q.y * S, S * (.12 + (1 - k) * .25), 0, TAU); c.fill(); if (THEME === 'light') { c.strokeStyle = `rgba(150,160,180,${.25 * k})`; c.lineWidth = 1; c.stroke() } })
    SIM.bolts.forEach(b => { const a = 1 - b.t / .35; c.save(); c.globalCompositeOperation = THEME === 'dark' ? 'lighter' : 'source-over'; c.strokeStyle = `rgba(190,180,255,${a})`; c.lineWidth = Math.max(2, S * .06); c.shadowColor = '#b9a8ff'; c.shadowBlur = 16; c.beginPath(); let x = b.x1, y = b.y1; c.moveTo(x * S, y * S); const n = 9; for (let i = 1; i <= n; i++) { const t = i / n; x = b.x1 + (b.x2 - b.x1) * t + (i < n ? (Math.sin((b.seed || .3) * 99 + i * 7.1) * .35) : 0); y = b.y1 + (b.y2 - b.y1) * t; c.lineTo(x * S, y * S) } c.stroke(); c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = Math.max(1, S * .02); c.stroke(); c.restore() })
  }
  function drawAt(c, p, T) {
    const d = PD[p.type], { W, H } = E.dims(p)
    c.save(); c.translate((p.x + W / 2) * S, (p.y + H / 2) * S); c.rotate(p.r * Math.PI / 2); c.translate(-d.w / 2 * S, -d.h / 2 * S); c.scale(S, S)
    drawPart(c, p, T, false); if (p.seam) seamLine(c, p, d); c.restore()
    // подписи без поворота
    if (p.type === 'battery') { c.fillStyle = PAL.volt; c.font = `700 ${Math.max(9, S * .16)}px Onest, Onest`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(p.cfg.hide ? '? В' : (p.cfg.V || 9) + ' В', (p.x + .5) * S, (p.y + .97) * S - 2) }
    if (p.id && p.id.length <= 3 && !['ball'].includes(p.type)) { c.fillStyle = PAL.label; c.font = `600 ${Math.max(8, S * .13)}px Onest, Onest`; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(p.id, (p.x + .1) * S, (p.y + .22) * S) }
    if (p.fixed) { c.fillStyle = PAL.dot; c.beginPath(); c.arc((p.x + W - .14) * S, (p.y + .14) * S, Math.max(1.5, S * .025), 0, TAU); c.fill() }
  }

  /* ---------- старт ---------- */
  /* порог: три вдоха перед мастерской (глава 35) */
  let GT = null
  function showGate() { $$('.screen').forEach(x => x.classList.remove('on')); $('#gate').classList.add('on'); GT = { n: -1, t: 0 }; $('#gT').innerHTML = 'Тишина — это не отсутствие звука.<br>Это отсутствие внутреннего шума.'; $('#gS').textContent = 'Глава 35'; $('#gGo').textContent = 'Три вдоха'; $('#gGo').style.visibility = ''; requestAnimationFrame(gateFrame) }
  function gateFrame(now) {
    if (!GT) return; const el = $('#gcv'), w = el.clientWidth, h = el.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (el.width !== Math.round(w * d)) { el.width = Math.round(w * d); el.height = Math.round(h * d) }
    const c = el.getContext('2d'), T = now / 1000; let k = .28 + (RM ? 0 : .04 * Math.sin(T * TAU / 10))
    if (GT.n >= 0) { const p = T - GT.t, U = 4, D = 4.4; k = p < U ? .28 + .72 * (.5 - .5 * Math.cos(p / U * Math.PI)) : .28 + .72 * (.5 + .5 * Math.cos((p - U) / D * Math.PI)); if (p >= U && !GT.dn) { GT.dn = 1; $('#gT').textContent = 'Выдох'; AIR.breath(GT.n, false) } if (p > U + D) { GT.n++; GT.t = T; GT.dn = 0; if (GT.n > 2) { $('#gT').textContent = 'Теперь слышно.'; AIR.stop(); GT = null; setTimeout(leaveGate, 1300); return } $('#gT').textContent = 'Вдох'; $('#gS').textContent = (GT.n + 1) + ' из 3'; AIR.breath(GT.n, true) } }
    c.setTransform(d, 0, 0, d, d * w / 2, d * h * .4); c.clearRect(-w, -h, w * 2, h * 2); const R = Math.min(w, h * .62) * .43
    for (let i = 14; i >= 0; i--) { const r = R * k * (1 + i * .15 * (1.2 - k * .5)), a = i ? .30 * (1 - i / 15) : 1; if (!i) { const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, THEME === 'dark' ? '#ffe2c2' : '#fff1e2'); g.addColorStop(.62, '#ff9d73'); g.addColorStop(1, '#e8694a'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * .92, 0, TAU); c.fill() } else { c.strokeStyle = `rgba(${PAL.ring},${a})`; c.lineWidth = 1.3; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke() } }
    requestAnimationFrame(gateFrame)
  }
  $('#gGo').onclick = () => { ac(); GT.n = 0; GT.t = performance.now() / 1000; GT.dn = 0; $('#gT').textContent = 'Вдох'; $('#gS').textContent = '1 из 3'; $('#gGo').style.visibility = 'hidden'; AIR.breath(0, true) }
  $('#gSkip').onclick = () => { ac(); GT = null; AIR.stop(); leaveGate() }
  function leaveGate() { GT = null; const f = !PROG.gate; PROG.gate = 1; PROG.seen[0] = 1; saveProg(); $('#gate').classList.remove('on'); if (f && !PROG.lv.l1) openLevel(0); else goHome('path') }
  $('#bMute').onclick = toggleMute; syncMute()
  addEventListener('resize', () => { if (TAB === 'path' && SEED && $('#home').classList.contains('on')) seedInit() })
  // страница-хозяин может сама менять тему: берём её, пока человек не выбрал свою
  new MutationObserver(() => { const t = document.documentElement.dataset.theme; if (t === THEME) return; let own = null; try { own = localStorage.getItem('iit-m2-theme') } catch {} if (own || !THEMES[t]) document.documentElement.dataset.theme = THEME; else { THEME = t; PAL = THEMES[t]; if (G && L) renderTray() } }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  if (PROG.gate || new URLSearchParams(location.search).get('lv')) renderHome(); else showGate()
  requestAnimationFrame(frame)
  const qs = new URLSearchParams(location.search); if (qs.get('lv')) { const i = LV.findIndex(l => l.id === qs.get('lv')); if (i >= 0) openLevel(i) }
  window.__ui = { modal, closeModal, toastMsg, say, SND, PROG, saveProg, unlock, goHome, esc, LS, ac, tone, noise, ask, lawCard: null, stars, MAXSVG, spawnBurst: (x, y) => 0 }
  $('#z3d').onclick = () => { $('#boardWrap').classList.toggle('d3'); SND.click() }
  window.__mast = { view: () => ({ ox, oy, S }), G: () => G, sim: () => SIM, openLevel, startRun, stopRun, newPart, persist, place: (t, x, y, r = 0, cfg) => { const p = newPart(t, x, y, r, cfg || {}); G.parts.push(p); if (G.inv && G.inv[t] != null) G.inv[t]--; return p }, wire: (a, ta, b, tb) => G.wires.push({ a: a.uid, ta, b: b.uid, tb }), byId }
})()
