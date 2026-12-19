/* MIGI · Считывание 2.0 — интерфейс, квесты, режимы, графики */
(() => {
'use strict';
const { $, esc, LS, clamp, mean, median, sd, pct, fmtT, EMO, NEG, FACT, X } = ME;
let toastT;
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); };
const note = m => { $('#note').textContent = m || ''; };
ME.hooks.toast = toast; ME.hooks.note = note;
const S = () => X.S, L0 = () => X.S && X.S.tr[0].last, now = () => ME.now();

/* ---------- тема, голос, слои ---------- */
const th = LS.get('mg-scan-theme', ''); if (th) document.documentElement.dataset.theme = th;
$('#thB').onclick = () => { const r = document.documentElement, n = r.dataset.theme === 'light' ? 'dark' : 'light'; r.dataset.theme = n; LS.set('mg-scan-theme', n); redraw(); };
const ttsUI = () => { $('#ttsB').textContent = ME.voiceOn ? '🔊' : '🔇'; $('#ttsB').title = ME.voiceOn ? 'Голос ведущего включён' : 'Голос ведущего выключен'; };
$('#ttsB').onclick = () => { ME.voiceOn = !ME.voiceOn; LS.set('mg-scan-tts', ME.voiceOn); ttsUI(); if (!ME.voiceOn) try { speechSynthesis.cancel(); } catch (e) {} else ME.say('Голос включён'); };
ttsUI();
const LAY = [['mesh', 'Сетка'], ['gaze', 'Взгляд'], ['emo', 'Эмоция'], ['heat', 'Карта взгляда'], ['body', 'Скелет'], ['head', 'Оси головы']];
$('#layers').innerHTML = LAY.map(([k, n]) => `<label><input type="checkbox" id="ly-${k}" ${ME.LON[k] ? 'checked' : ''}>${n}</label>`).join('');
LAY.forEach(([k]) => { $('#ly-' + k).onchange = e => { ME.LON[k] = e.target.checked ? 1 : 0; LS.set('mg-scan-layers2', ME.LON); }; });
ME.sayP = (txt) => new Promise(res => {
  if (!ME.voiceOn || !window.speechSynthesis) return res();
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt); u.lang = 'ru-RU'; u.rate = 1.04; const v = speechSynthesis.getVoices().find(v => /^ru/i.test(v.lang)); if (v) u.voice = v; let done = false; const fin = () => { if (!done) { done = true; res(); } }; u.onend = fin; u.onerror = fin; setTimeout(fin, 1500 + txt.length * 85); speechSynthesis.speak(u); } catch (e) { res(); }
});

/* ================= СУБТИТРЫ ================= */
ME.sttPref = LS.get('mg-scan-stt', true);
function subsRender() {
  const el = $('#subs'), st = ME.stt; if (!el) return;
  const on = st.on && ME.sttPref; $('#stage').classList.toggle('subs-on', !!on);
  if (!on) { el.innerHTML = ''; return; }
  const last = st.words.slice(-2).map(w => ME.markHTML(w.text)).join(' ');
  el.innerHTML = last || st.interim ? `<span class="bx">${last}${st.interim ? ' <span class="im">' + ME.esc(st.interim) + '</span>' : ''}</span>` : '';
  const b = $('#bStt'); if (b) b.classList.toggle('on', st.on);
}
ME.stt.onupdate = subsRender;
ME.stt.onfinal = w => { const M = MODES[MODE]; M.onWords && M.onWords(w); };
function sttAuto() { if (ME.stt.ok && ME.sttPref && MODES[MODE].stt) setTimeout(() => ME.stt.start(), 300); }
const LEGEND = `<div class="legend"><span><span class="tx" style="padding:0 6px;margin:0"><span class="ms">я</span></span> о себе</span><span><span class="tx" style="padding:0 6px;margin:0"><span class="mn">не</span></span> отрицание</span><span><mark class="mh">честно говоря</mark> оговорка</span><span><span class="tx" style="padding:0 6px;margin:0"><span class="md">вчера</span></span> деталь</span></div>`;

/* ================= ГРАФИКИ ================= */
const cssv = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function prep(c) { const w = c.clientWidth || 300, h = c.clientHeight || 160, d = devicePixelRatio || 1; c.width = w * d; c.height = h * d; const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return [g, w, h]; }
const C = {
  lines(c, series, o = {}) {
    if (!c) return; const [g, w, h] = prep(c), pad = 8, top = 18, bot = 20;
    const t0 = o.t0 ?? 0, t1 = Math.max(o.t1 ?? 1, t0 + 1), y0 = o.y0 ?? 0, y1 = o.y1 ?? 1;
    const Xp = t => pad + (t - t0) / (t1 - t0) * (w - pad * 2), Yp = v => top + (1 - (clamp(v, y0, y1) - y0) / (y1 - y0)) * (h - top - bot);
    const mu = cssv('--mu'), ln = cssv('--ln');
    g.strokeStyle = ln; g.lineWidth = 1; for (let i = 0; i <= 2; i++) { const y = top + i * (h - top - bot) / 2; g.beginPath(); g.moveTo(pad, y); g.lineTo(w - pad, y); g.stroke(); }
    for (const b of o.bands || []) { g.fillStyle = b.col; g.fillRect(Xp(b.t0), top, Math.max(2, Xp(b.t1) - Xp(b.t0)), h - top - bot); if (b.label) { g.fillStyle = mu; g.font = '11px Geist,sans-serif'; g.fillText(b.label, Xp(b.t0) + 3, top + 11); } }
    for (const s of series) {
      const pts = s.pts.filter(p => p[0] >= t0 - 1 && p[0] <= t1 + 1); if (pts.length < 2) continue;
      g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(Xp(p[0]), Yp(p[1])) : g.moveTo(Xp(p[0]), Yp(p[1])));
      if (s.fill) { g.lineTo(Xp(pts[pts.length - 1][0]), Yp(y0)); g.lineTo(Xp(pts[0][0]), Yp(y0)); g.closePath(); g.fillStyle = s.fill; g.fill(); g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(Xp(p[0]), Yp(p[1])) : g.moveTo(Xp(p[0]), Yp(p[1]))); }
      g.strokeStyle = s.col; g.lineWidth = s.w || 2; g.lineJoin = 'round'; g.stroke();
    }
    for (const k of o.ticks || []) { if (k.t < t0) continue; g.fillStyle = k.col; g.fillRect(Xp(k.t) - 1, h - bot + 4, 2, 8); }
    for (const d of o.dots || []) { if (d.t < t0) continue; g.beginPath(); g.arc(Xp(d.t), top - 8, 4, 0, 7); g.fillStyle = d.col; g.fill(); }
    g.fillStyle = mu; g.font = '11px Geist Mono,monospace'; g.textBaseline = 'alphabetic';
    if (!o.noTime) { g.fillText(fmtT(t0), pad, h - 3); const e = fmtT(t1); g.fillText(e, w - pad - g.measureText(e).width, h - 3); }
    let lx = pad + 50; for (const s of series) if (s.label) { g.fillStyle = s.col; g.fillRect(lx, 6, 10, 3); g.fillStyle = mu; g.font = '11px Geist,sans-serif'; g.fillText(s.label, lx + 14, 11); lx += g.measureText(s.label).width + 30; }
  },
  stream(c, frames, t0, t1) {
    if (!c) return; const [g, w, h] = prep(c), top = 6, bot = 20, cnt = frames.filter(f => f.e && f.t >= t0 && f.t <= t1).length, n = Math.max(10, Math.min(Math.floor(w / 4), Math.floor(cnt / 3)));
    const bins = Array.from({ length: n }, () => [0, 0, 0, 0, 0, 0, 0, 0]);
    for (const f of frames) { if (!f.e || f.t < t0 || f.t > t1) continue; const i = Math.min(n - 1, Math.floor((f.t - t0) / (t1 - t0 || 1) * n)); for (let k = 0; k < 7; k++) bins[i][k] += f.e[k]; bins[i][7]++; }
    for (let i = 1; i < n; i++) if (!bins[i][7] && bins[i - 1][7]) bins[i] = bins[i - 1].slice();
    for (let i = n - 2; i >= 0; i--) if (!bins[i][7] && bins[i + 1][7]) bins[i] = bins[i + 1].slice();
    let prev = new Array(n).fill(0);
    for (let k = 0; k < 7; k++) {
      const cur = bins.map((b, i) => { const s = b.slice(0, 7).reduce((a, x) => a + x, 0) || 1; return prev[i] + (b[7] ? b[k] / Math.max(s, b[7] * .5) : 0); });
      g.beginPath(); cur.forEach((v, i) => { const x = i / (n - 1) * w, y = top + (1 - clamp(v, 0, 1)) * (h - top - bot); i ? g.lineTo(x, y) : g.moveTo(x, y); });
      for (let i = n - 1; i >= 0; i--) { const x = i / (n - 1) * w, y = top + (1 - clamp(prev[i], 0, 1)) * (h - top - bot); g.lineTo(x, y); }
      g.closePath(); g.fillStyle = EMO[k][2]; g.globalAlpha = .85; g.fill(); g.globalAlpha = 1; prev = cur;
    }
    g.fillStyle = cssv('--mu'); g.font = '11px Geist Mono,monospace'; g.fillText(fmtT(t0), 4, h - 4); const e = fmtT(t1); g.fillText(e, w - 4 - g.measureText(e).width, h - 4);
  },
  radar(labels, vals, vals2, size = 260) {
    const n = labels.length, cx = size / 2, cy = size / 2, R = size * .29;
    const pt = (i, v) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * R * v, cy + Math.sin(a) * R * v]; };
    const ring = v => labels.map((_, i) => pt(i, v).join(',')).join(' ');
    const poly = (vs, f, s) => `<polygon points="${vs.map((v, i) => pt(i, clamp(v, .04, 1)).join(',')).join(' ')}" fill="${f}" stroke="${s}" stroke-width="2"/>`;
    return `<svg viewBox="-30 0 ${size + 60} ${size}" role="img" aria-label="Радар" style="width:100%;max-width:360px">${[.25, .5, .75, 1].map(v => `<polygon points="${ring(v)}" fill="none" stroke="var(--ln)"/>`).join('')}${labels.map((_, i) => { const p = pt(i, 1); return `<line x1="${cx}" y1="${cy}" x2="${p[0]}" y2="${p[1]}" stroke="var(--ln)"/>`; }).join('')}${vals2 ? poly(vals2, 'none', 'var(--mu)') : ''}${poly(vals, 'color-mix(in srgb,var(--ac) 40%,transparent)', 'var(--acT)')}${labels.map((l, i) => { const p = pt(i, 1.2); return `<text x="${p[0]}" y="${p[1]}" font-size="11" fill="var(--fg)" text-anchor="middle" dominant-baseline="middle" font-family="Geist,sans-serif">${esc(l)}</text>`; }).join('')}</svg>`;
  },
  gauge(v, label, sub, col) {
    v = clamp(v || 0, 0, 1); const a = Math.PI * (1 - v), x = 60 + Math.cos(a) * 46, y = 58 - Math.sin(a) * 46;
    return `<div class="gauge"><svg viewBox="0 0 120 66" aria-hidden="true"><path d="M14 58a46 46 0 0 1 92 0" fill="none" stroke="var(--ln)" stroke-width="10" stroke-linecap="round"/><path d="M14 58a46 46 0 0 1 ${x - 14} ${y - 58}" fill="none" stroke="${col || 'var(--ac)'}" stroke-width="10" stroke-linecap="round"/></svg><b>${pct(v)}</b><small>${esc(label)}</small>${sub ? `<div class="k">${esc(sub)}</div>` : ''}</div>`;
  },
  bars(items, div) {
    return `<div class="bars${div ? ' div' : ''}">${items.map(([l, v, c, txt]) => div
      ? `<div class="b"><span>${esc(l)}</span><span class="t"><i style="width:${Math.abs(v) * 50}%;${v < 0 ? `left:${50 - Math.abs(v) * 50}%;` : ''}--c:${v < 0 ? 'var(--bad)' : 'var(--ac)'}"></i></span><span>${txt ?? (v > 0 ? '+' : '') + Math.round(v * 100)}</span></div>`
      : `<div class="b"><span>${esc(l)}</span><span class="t"><i style="width:${clamp(v, 0, 1) * 100}%;--c:${c || 'var(--fg)'}"></i></span><span>${txt ?? pct(v)}</span></div>`).join('')}</div>`;
  },
  heat(g9, mirror) {
    const tot = g9.reduce((a, b) => a + b, 0) || 1, nm = ['↖', '↑', '↗', '←', '•', '→', '↙', '↓', '↘'];
    return `<div class="heat">${g9.map((_, i) => { const j = mirror ? Math.floor(i / 3) * 3 + (2 - i % 3) : i, v = g9[j] / tot; return `<i style="background:color-mix(in srgb,var(--ac) ${Math.round(8 + v * 92)}%,var(--cd));color:${v > .4 ? 'var(--onac)' : 'var(--fg)'}">${nm[i]} ${pct(v)}%</i>`; }).join('')}</div>`;
  }
};
function redraw() { const M = MODES[MODE]; M.charts && M.charts(true); }

/* ================= HUD ================= */
let hudAt = 0, fpsN = 0, fpsAt = 0, FPS = 0;
const ZN = ['вверх-вправо', 'вверх', 'вверх-влево', 'вправо', 'центр', 'влево', 'вниз-вправо', 'вниз', 'вниз-влево'];
function hud() {
  const n = performance.now(); fpsN++; if (n - fpsAt > 1000) { FPS = fpsN; fpsN = 0; fpsAt = n; }
  if (n - hudAt < 250 || !S()) return; hudAt = n;
  const s = S(), L = L0(), t = s.frames.length ? s.frames[s.frames.length - 1].t : 0, ch = [];
  const f = s.frames[s.frames.length - 1] || {};
  ch.push(`<span class="chip">${f.ok ? '● ' + (X.FACES === 2 ? f.ok + ' лица' : 'лицо') : '○ ищу лицо'} <b>${FPS}</b> к/с</span>`);
  if (X.FACES === 1) {
    ch.push(`<span class="chip">Пульс <b>${X.ST.hrv ? Math.round(X.ST.hrv) : '…'}</b></span>`);
    ch.push(`<span class="chip">Моргания <b>${Math.round(ME.blinkRate(t - 30000, t)) || '…'}</b>/мин</span>`);
    if (L) ch.push(`<span class="chip">Взгляд <b>${ZN[L.zone]}</b></span>`);
    ch.push(`<span class="chip">Напряжение <b>${pct(Math.min(1, s.tr[0].stress * 1.6))}%</b></span>`);
  } else ch.push(`<span class="chip">Резонанс <b>${pct(ME.sync())}%</b></span>`);
  if (X.BODY && s.body.last) ch.push(`<span class="chip">Открытость <b>${pct(s.body.last.open)}%</b></span>`);
  if (ME.hasAudio()) ch.push(`<span class="chip">${X.ST.voice ? '🎙 говорит' : 'тишина'}</span>`);
  $('#hud').innerHTML = ch.join('');
}
function big(html, boom) { $('#big').innerHTML = html ? `<div class="bigbox${boom ? ' boom' : ''}">${html}</div>` : ''; }
const verdictWord = p => p > .6 ? 'Похоже на ложь' : p > .38 ? 'Сомнительно' : 'Похоже на правду';
const pColor = p => p > .6 ? 'var(--bad)' : p > .38 ? '#F5C451' : 'var(--acT)';
function bigP(p, sub, boom) { big(`<div class="l">Вероятность неправды</div><div class="v" style="color:${p > .6 ? '#FF5C5C' : p > .38 ? '#F5C451' : '#C8FF2E'}">${pct(p)}%</div><div class="l">${esc(sub || verdictWord(p))}</div>`, boom); }

/* ================= КВЕСТ ================= */
const Q = {
  steps: [], i: -1, at: null, held: 0, ok: 0, lt: 0,
  run(steps) { this.steps = steps; this.i = -1; this.next(); },
  stop() { this.steps = []; this.i = -1; },
  cur() { return this.steps[this.i]; },
  next() {
    const s = this.cur(); s && s.leave && s.leave();
    this.i++; const n = this.cur(); this.at = null; this.held = 0; this.ok = 0;
    if (!n) { this.render(); return; }
    n.enter && n.enter();
    const say = typeof n.say === 'function' ? n.say() : n.say; if (say) ME.say(say);
    this.render();
  },
  jump(k) { const i = this.steps.findIndex(s => s.k === k); if (i >= 0) { this.i = i - 1; this.next(); } },
  render() {
    const g = $('#guide'), s = this.cur();
    if (!s) { MODES[MODE].idle(); return; }
    const vis = this.steps.filter(x => !x.hidden), vi = vis.indexOf(s);
    g.innerHTML = `<div class="steps">${vis.map((x, i) => `<i class="${i < vi ? 'd' : i === vi ? 'c' : ''}"></i>`).join('')}</div>
      <div class="sn">${vi >= 0 ? `Шаг ${vi + 1} из ${vis.length}` : ''}${s.tag ? ' · ' + esc(s.tag) : ''}</div>
      <h3>${esc(typeof s.title === 'function' ? s.title() : s.title)}</h3>${s.text ? `<p>${typeof s.text === 'function' ? s.text() : s.text}</p>` : ''}
      ${s.ui ? `<div id="gUi">${s.ui()}</div>` : ''}
      ${s.dur || s.auto ? '<div class="bar"><i id="gBar"></i></div>' : ''}<div class="live" id="gLive"></div>
      <div class="acts">${(s.btns || (s.dur || s.auto ? [] : [['Дальше', 'pri', () => this.next()]])).map((b, i) => `<button class="${b[1] || ''}" data-gb="${i}">${esc(b[0])}</button>`).join('')}${s.auto && !s.noskip ? '<button data-gskip>Пропустить</button>' : ''}</div>`;
    g.querySelectorAll('[data-gb]').forEach(b => b.onclick = () => (s.btns || [['', '', () => this.next()]])[+b.dataset.gb][2]());
    const sk = g.querySelector('[data-gskip]'); if (sk) sk.onclick = () => this.next();
    s.bind && s.bind(g);
  },
  tick(t) {
    const s = this.cur(); if (!s) return;
    if (this.at == null) { this.at = t; this.lt = t; }
    const dt = Math.min(500, t - this.lt); this.lt = t;
    const bar = $('#gBar'), live = $('#gLive');
    if (s.live && live) { const v = s.live(t); if (v != null) live.innerHTML = v; }
    if (this.ok) { s.tick && s.tick(t); return; }
    if (s.dur) {
      const p = clamp((t - this.at) / s.dur, 0, 1); if (bar) bar.style.width = p * 100 + '%';
      if (p >= 1) { this.ok = t; s.done && s.done(t); if (live) live.innerHTML = `<span class="ok">✓ ${esc(s.okText || 'Готово')}</span>`; setTimeout(() => { if (this.cur() === s) this.next(); }, 450); }
    } else if (s.auto) {
      if (s.auto(t)) this.held += dt; else this.held = Math.max(0, this.held - dt * .5);
      const need = s.hold || 500; if (bar) bar.style.width = clamp(this.held / need, 0, 1) * 100 + '%';
      if (this.held >= need) { this.ok = t; s.done && s.done(t); if (live) live.innerHTML = `<span class="ok">✓ ${esc(s.okText || 'Есть!')}</span>`; if (s.bigOk) big(`<div class="v" style="font-size:clamp(22px,5vw,40px)">✓ ${esc(s.bigOk)}</div>`, true); setTimeout(() => { if (this.cur() === s) { this.next(); if (s.bigOk) setTimeout(() => big(''), 600); } }, 650); }
    }
    s.tick && s.tick(t);
  }
};

/* ---------- готовые шаги ---------- */
function faceIssue() {
  const L = L0(); if (!L) return 'Лица не видно — наведи камеру на лицо';
  const w = Math.abs(L.lm[454].x - L.lm[234].x);
  if (w < .16) return 'Подойди ближе: лицо слишком маленькое';
  if (w > .8) return 'Чуть дальше: лицо не помещается';
  if (X.ST.lum && X.ST.lum < 55) return 'Мало света — повернись к окну или лампе';
  if (Math.abs(L.F.yaw) > .28) return 'Повернись лицом к камере';
  return '';
}
const step = {
  cam: (who = 'Лицо') => ({ k: 'cam', title: 'Поставь камеру', text: `${who} по центру кадра, крупно, свет спереди. Телефон лучше поставить, а не держать в руке.`, say: 'Поставь камеру так, чтобы лицо было по центру и хорошо освещено.', auto: () => !faceIssue(), hold: 900, okText: 'Вижу лицо, свет нормальный', live: () => { const i = faceIssue(); return i ? '⚠ ' + esc(i) : '✓ всё хорошо, держим…'; } }),
  body: () => ({ k: 'bodycam', title: 'Отойди от камеры', text: 'Нужно видеть голову, плечи и обе руки. Обычно это 1,5–2 метра.', say: 'Отойди от камеры, чтобы были видны плечи и руки.', auto: () => !!(S() && S().body.last), hold: 1000, okText: 'Вижу тело', live: () => S() && S().body.last ? '✓ вижу плечи и руки' : '⚠ не вижу плеч — отойди дальше' }),
  still: (sec, title, text, say) => ({ k: 'still', title: title || `Замри на ${sec} секунд`, text: text || 'Смотри в камеру, дыши спокойно, лицо расслаблено. Так система запоминает твою норму.', say: say || 'Замри и смотри в камеру. Я запоминаю твою норму.', dur: sec * 1000, okText: 'Норма снята',
    enter() { calStart(); }, done() { calEnd(); } }),
  task: (k) => {
    const T = {
      smile: ['Улыбнись', 'Широко, по-настоящему.', 'Улыбнись!', () => L0() && L0().E.e.joy > .55, 'Улыбка засчитана'],
      brows: ['Удивись', 'Подними брови и округли глаза.', 'А теперь удивись!', () => L0() && (L0().E.e.surprise > .45 || L0().z.browH > 1.6), 'Удивление засчитано'],
      frown: ['Нахмурься', 'Сведи брови, как будто злишься.', 'Нахмурься.', () => L0() && (L0().E.e.anger > .42 || -L0().z.knit > 1.6), 'Гнев засчитан'],
      sad: ['Погрусти', 'Опусти уголки губ, приподними внутренние края бровей.', 'Сделай грустное лицо.', () => L0() && (L0().E.e.sad > .42 || L0().E.smile < -1.4), 'Грусть засчитана'],
      left: ['Посмотри влево', 'Только глазами, голову держи прямо.', 'Посмотри влево.', () => L0() && L0().dx > .3, 'Взгляд влево засчитан'],
      right: ['Посмотри вправо', 'Только глазами.', 'Теперь вправо.', () => L0() && L0().dx < -.3, 'Взгляд вправо засчитан'],
      nod: ['Кивни', 'Пару раз, как будто соглашаешься.', 'Кивни.', null, 'Кивок засчитан'],
      blink: ['Моргни три раза', 'Обычно, не жмурясь.', 'Моргни три раза.', null, 'Моргания засчитаны']
    }[k];
    const st = { k: 't-' + k, title: T[0], text: T[1], say: T[2], hold: k === 'smile' || k === 'brows' ? 600 : 400, okText: T[4], bigOk: T[4], tag: 'калибровка' };
    if (k === 'nod') { st.enter = () => { st.n0 = S().heads.filter(h => h.k === 'nod').length; }; st.auto = () => S().heads.filter(h => h.k === 'nod').length > st.n0; st.hold = 1; }
    else if (k === 'blink') { st.enter = () => { st.n0 = S().blinks.length; }; st.auto = () => S().blinks.length - st.n0 >= 3; st.hold = 1; st.live = () => `Моргнул: ${Math.max(0, S().blinks.length - st.n0)} из 3`; }
    else st.auto = T[3];
    const d0 = st.done; st.done = t => { d0 && d0(t); const s = S(); s.amp = s.amp || {}; const L = L0(); if (L) s.amp[k] = 1; };
    return st;
  },
  bodyTask: (k) => {
    const T = {
      cross: ['Скрести руки на груди', 'Как будто закрываешься.', 'Скрести руки на груди.', () => S().body.last && S().body.last.crossed, 'Закрытая поза распознана'],
      touch: ['Коснись лица', 'Подбородка, носа или щеки.', 'Коснись рукой лица.', () => S().body.last && S().body.last.hf, 'Касание распознано'],
      gest: ['Объясни что-то руками', 'Активно жестикулируй пару секунд.', 'Теперь объясни что-нибудь руками.', () => S().body.last && S().body.last.ge > .05, 'Жесты распознаны']
    }[k];
    return { k: 'b-' + k, title: T[0], text: T[1], say: T[2], auto: T[3], hold: 600, okText: T[4], bigOk: T[4], tag: 'калибровка тела' };
  }
};
function calStart() { const s = S(); if (!s) return; s.cal = { t0: now(), t1: Infinity, arr: [], done: false }; }
function calEnd() {
  const s = S(); if (!s || !s.cal) return; const c = s.cal; c.t1 = now(); c.done = true;
  if (c.arr.length > 30) { s.tr[0].base = ME.buildBase(c.arr); s.tr[0].frozen = true; }
  const hb = s.hr.filter(h => h[0] >= c.t0).map(h => h[1]); if (hb.length) s.baseHr = mean(hb);
  const pb = ME.inWin(c.t0, c.t1).filter(f => f.pi).map(f => f.pi); if (pb.length) s.basePitch = median(pb);
}

/* ================= ВВОДНЫЙ ЛИСТ ================= */
function sheet(o) {
  const box = $('#sheetBox'); let role = o.roles ? o.roles[0].k : null;
  box.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="in">
   <div class="k">${esc(o.tag || 'Как это работает')}</div><h2>${esc(o.title)}</h2><p class="mu" style="margin:0 0 10px">${o.sub}</p>
   ${o.roles ? `<div class="k" style="margin-top:6px">Кто что делает</div><div class="roles">${o.roles.map((r, i) => `<button class="role${i ? '' : ' on'}" data-r="${r.k}"><b>${esc(r.t)}</b><span>${esc(r.d)}</span></button>`).join('')}</div>` : ''}
   ${o.extra ? o.extra : ''}
   ${o.need ? `<div class="need">${o.need.map(n => `<span>${esc(n)}</span>`).join('')}</div>` : ''}
   ${o.steps ? `<div class="k">Что будет</div><ol>${o.steps.map(s => `<li>${s}</li>`).join('')}</ol>` : ''}
   <div class="row" style="margin-top:14px"><button class="pri" id="shGo" style="min-height:52px;font-size:17px;padding:0 26px">${esc(o.cta || 'Понятно, начать')}</button><button id="shX">Отмена</button></div>
  </div></div>`;
  box.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { role = b.dataset.r; box.querySelectorAll('[data-r]').forEach(x => x.classList.toggle('on', x === b)); o.onRole && o.onRole(role); });
  $('#shX').onclick = () => { box.innerHTML = ''; };
  $('#shGo').onclick = async () => { const pr = o.go(role); box.innerHTML = ''; await pr; };
  o.bind && o.bind(box);
}
async function camFor(role) { X.FACES = MODES[MODE].faces || 1; X.BODY = !!MODES[MODE].body || !!MODES[MODE].bodyOpt; const ok = await ME.startCam(role === 'other' || role === 'back' || role === 'meet' ? 'environment' : 'user'); if (ok) sttAuto(); return ok; }

/* ================= ПОРТРЕТ ================= */
function portrait(g) {
  const T = [], add = (title, val, trad, seen) => T.push({ title, val, trad, seen });
  const bh = g.browHeight, bs = g.browSlant, ba = g.browArch, bg = g.browGap;
  add('Высота бровей', bh > .62 ? 'высоко' : bh < .48 ? 'низко' : 'средняя', bh > .62 ? 'Держит дистанцию, сначала присматривается.' : bh < .48 ? 'Напор и прямота: решает быстро, говорит что думает.' : 'Баланс открытости и осторожности.', bh > .62 ? 'Считывают как открытого и доброжелательного.' : bh < .48 ? 'Считывают как серьёзного и сильного.' : '');
  add('Наклон бровей', bs > .05 ? 'внутренние концы выше' : bs < -.05 ? 'внутренние концы ниже' : 'ровные', bs > .05 ? 'Сопереживание, тонко ловит чужие эмоции.' : bs < -.05 ? 'Воля, контроль, требовательность.' : 'Ровный характер.', bs > .05 ? 'Читается как мягкий, иногда грустный.' : bs < -.05 ? 'Читается как строгий, даже в покое.' : '');
  add('Изгиб бровей', ba > .1 ? 'дугой' : ba < .05 ? 'прямые' : 'с изломом', ba > .1 ? 'Эмоциональность, артистизм.' : ba < .05 ? 'Логика и факты.' : 'Лидерская жилка: чувствует и управляет.', ba > .1 ? 'Эмоции видны сразу.' : ba < .05 ? 'Эмоции читаются труднее.' : '');
  add('Между бровями', bg > 1.2 ? 'широко' : bg < .95 ? 'узко' : 'средне', bg > 1.2 ? 'Терпимость, легко прощает.' : bg < .95 ? 'Концентрация и нетерпение.' : 'Фокус без лишнего напряжения.', bg < .95 ? 'Добавляет вид сосредоточенности.' : '');
  add('Посадка глаз', g.spacing > 1.12 ? 'широко' : g.spacing < .92 ? 'близко' : 'обычно', g.spacing > 1.12 ? 'Видит картину целиком, ценит свободу.' : g.spacing < .92 ? 'Фокус на деталях, глубина.' : 'Видит и целое, и детали.', '');
  add('Уголки глаз', g.eyeTilt > .06 ? 'вверх' : g.eyeTilt < -.03 ? 'вниз' : 'ровно', g.eyeTilt > .06 ? 'Оптимизм, азарт.' : g.eyeTilt < -.03 ? 'Мягкость, умеет слушать.' : 'Устойчивое настроение.', g.eyeTilt < -.03 ? 'Читается как добрый.' : '');
  add('Глаза', g.eyeOpen > .36 ? 'большие' : g.eyeOpen < .26 ? 'с прищуром' : 'средние', g.eyeOpen > .36 ? 'Восприимчивость, доверчивость.' : g.eyeOpen < .26 ? 'Проницательность, сначала оценивает.' : 'Баланс доверия и осторожности.', g.eyeOpen > .36 ? 'Читается искреннее.' : g.eyeOpen < .26 ? 'Взгляд кажется оценивающим.' : '');
  add('Лоб', g.forehead > .36 ? 'высокий' : g.forehead < .28 ? 'невысокий' : 'средний', g.forehead > .36 ? 'Аналитик и стратег.' : g.forehead < .28 ? 'Практик: учится делом.' : 'План и действие вместе.', '');
  add('Губы', g.lipFull > .34 ? 'полные' : g.lipFull < .22 ? 'тонкие' : 'средние', g.lipFull > .34 ? 'Щедрость, тепло в отношениях.' : g.lipFull < .22 ? 'Сдержанность, держит слово.' : 'Тепло без лишней открытости.', g.lipFull > .34 ? 'Читается теплее.' : '');
  add('Рот', g.mouthRel > 1.08 ? 'широкий' : g.mouthRel < .92 ? 'небольшой' : 'средний', g.mouthRel > 1.08 ? 'Общительность, любит сцену.' : g.mouthRel < .92 ? 'Ценит узкий круг.' : 'Умеет говорить и слушать.', '');
  add('Уголки рта в покое', g.corner > .03 ? 'вверх' : g.corner < -.03 ? 'вниз' : 'ровно', g.corner > .03 ? 'Природный оптимизм.' : g.corner < -.03 ? 'Серьёзность, опыт.' : 'Спокойствие.', g.corner > .03 ? 'Главный признак «доброго» лица.' : g.corner < -.03 ? 'Лицо кажется недовольным, даже в покое.' : '');
  add('Ширина лица', g.fwhr > 1.95 ? 'широкое' : g.fwhr < 1.75 ? 'узкое' : 'среднее', g.fwhr > 1.95 ? 'Сила, напор, соревновательность.' : g.fwhr < 1.75 ? 'Дипломатия, гибкость.' : 'Сила и гибкость.', g.fwhr > 1.95 ? 'Широкое лицо чаще считывают как доминантное.' : '');
  add('Челюсть', g.jaw > .78 ? 'широкая' : g.jaw < .7 ? 'узкая' : 'средняя', g.jaw > .78 ? 'Упорство, доводит до конца.' : g.jaw < .7 ? 'Интуиция, быстрые решения.' : 'Упорство с гибкостью.', g.jaw > .78 ? 'Читается как волевой.' : '');
  add('Симметрия', g.asym < .03 ? 'высокая' : g.asym < .055 ? 'обычная' : 'заметная', g.asym < .03 ? 'Цельность, равновесие.' : 'Публичная и личная стороны заметно различаются.', g.asym < .03 ? 'Симметричные лица считывают как привлекательные.' : '');
  const warm = clamp(.5 + g.corner * 4 + bs * 1.2 + (bh - .55) * 1.2 - Math.max(0, .95 - bg) * .8 + (g.eyeTilt < -.03 ? .05 : 0), 0, 1);
  const dom = clamp(.5 + (g.fwhr - 1.85) * 1.6 - (bh - .55) * 1.4 + (g.jaw - .74) * 2 - bs * 1.5, 0, 1);
  const logic = clamp(.5 + (.08 - ba) * 3 + (g.forehead - .32) * 3, 0, 1), focus = clamp(.5 + (1 - g.spacing) * 1.5 + (1.05 - bg) * .8, 0, 1);
  const open = clamp(.5 + (g.eyeOpen - .31) * 4 + (g.mouthRel - 1) * 1.2 + (bh - .55), 0, 1), drive = clamp(.5 + (g.eyeTilt) * 3 + (g.jaw - .74) * 2 + (.55 - bh), 0, 1);
  return { T, warm, dom, axes: [['Тепло', warm], ['Сила', dom], ['Логика', logic], ['Фокус', focus], ['Открытость', open], ['Напор', drive]] };
}
function portraitHTML(P) {
  return `<div class="two"><div class="card" style="display:grid;place-items:center">${C.radar(P.axes.map(a => a[0]), P.axes.map(a => a[1]))}</div>
  <div class="card"><div class="k">Общее впечатление</div><div style="margin:8px 0"><div class="row" style="justify-content:space-between;font-size:14px"><span>Строгий</span><b>${P.warm > .6 ? 'добрый' : P.warm < .4 ? 'строгий' : 'нейтральный'}</b><span>Добрый</span></div><div class="pbar" style="background:linear-gradient(90deg,var(--fg),var(--ac))"><i style="left:${pct(P.warm)}%"></i></div></div>
  <div style="margin:12px 0"><div class="row" style="justify-content:space-between;font-size:14px"><span>Мягкий</span><b>${P.dom > .6 ? 'властный' : P.dom < .4 ? 'мягкий' : 'баланс'}</b><span>Властный</span></div><div class="pbar" style="background:linear-gradient(90deg,var(--ac),var(--fg))"><i style="left:${pct(P.dom)}%"></i></div></div>
  <p class="k" style="margin:10px 0 0">Строка «как считывают» — по исследованиям первого впечатления. Основной текст — по традиции чтения лица. Это интерпретация, не диагноз.</p></div></div>
  <div class="two" style="margin-top:10px">${P.T.map(t => `<div class="trait"><div class="k">${esc(t.title)}</div><h3>${esc(t.val)}</h3><p>${esc(t.trad)}</p>${t.seen ? `<p class="s">Как считывают: ${esc(t.seen)}</p>` : ''}</div>`).join('')}</div>`;
}

/* ================= ПРОФИЛЬ И ОТПЕЧАТОК ================= */
function profile(s) {
  const ok = s.frames.filter(f => f.ok && f.e); if (ok.length < 30) return null;
  const em = EMO.map((_, i) => mean(ok.map(f => f.e[i])));
  const peak = EMO.map((_, i) => Math.max(...ok.map(f => f.e[i])));
  const expr = clamp(mean(EMO.slice(0, 7).map((_, i) => sd(ok.map(f => f.e[i])))) * 6, 0, 1);
  const av = mean(ok.map(f => f.av)), mo = mean(ok.map(f => Math.abs(f.mo || 0))), st = clamp(mean(ok.map(f => f.st)) * 1.6, 0, 1);
  const dur = (ok[ok.length - 1].t - ok[0].t) / 60000, br = dur > .1 ? s.blinks.length / dur : 0;
  const hr = s.hr.length ? Math.round(median(s.hr.map(h => h[1]))) : null;
  const types = [
    ['Наблюдатель', 'Сначала смотрит, потом действует. Лицо спокойное, взгляд держит, эмоции внутри.', (1 - expr) * 1.2 + (1 - av) * .8],
    ['Дипломат', 'Тёплый и располагающий, мягко подстраивается, улыбается легко.', em[0] * 3 + expr * .6],
    ['Стратег', 'Собран, контролирует лицо, думает на шаг вперёд. Напряжение держит внутри.', (1 - expr) + st * 1.3 + (1 - mo / 1.5) * .5],
    ['Искра', 'Живой и быстрый: всё видно по лицу, много движения, реагирует мгновенно.', expr * 1.4 + mo * .6 + br / 40],
    ['Борец', 'Прямой и напористый, в моменте сосредоточен и готов спорить.', em[3] * 4 + st],
    ['Чувствующий', 'Тонко реагирует на атмосферу, переживания отражаются в бровях и глазах.', (em[4] + em[2]) * 3 + expr * .4]
  ].sort((a, b) => b[2] - a[2]);
  return { em, peak, expr, av, mo, st, br, hr, type: types[0], second: types[1], micro: s.micro.length };
}
function fingerprintCard(P, title) {
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const dark = document.documentElement.dataset.theme !== 'light', bg = dark ? '#0B0B0D' : '#EDEDE6', fg = dark ? '#EDEDE6' : '#0B0B0D';
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = '#C8FF2E'; g.beginPath(); g.arc(96, 100, 26, 0, 7); g.fill(); g.fillStyle = '#0B0B0D'; g.beginPath(); g.arc(96, 100, 9, 0, 7); g.fill();
  g.fillStyle = fg; g.font = '800 40px Geist, sans-serif'; g.fillText('MIGI · Считывание', 140, 114);
  g.font = '500 30px Geist, sans-serif'; g.globalAlpha = .6; g.fillText(title || 'Эмоциональный отпечаток', 72, 200); g.globalAlpha = 1;
  g.font = '800 120px Geist, sans-serif'; g.fillText(P.type[0], 66, 330);
  g.font = '500 32px Geist, sans-serif'; wrap(g, P.type[1], 72, 390, W - 144, 42);
  const cx = W / 2, cy = 780, R = 250, n = 7, labels = EMO.slice(0, 7);
  for (const v of [.33, .66, 1]) { g.beginPath(); for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / n; g.lineTo(cx + Math.cos(a) * R * v, cy + Math.sin(a) * R * v); } g.strokeStyle = dark ? 'rgba(237,237,230,.15)' : 'rgba(11,11,13,.15)'; g.lineWidth = 2; g.stroke(); }
  g.beginPath(); for (let i = 0; i <= n; i++) { const k = i % n, v = clamp(P.peak[k] * .7 + P.em[k] * 1.5, .06, 1), a = -Math.PI / 2 + k * 2 * Math.PI / n; g.lineTo(cx + Math.cos(a) * R * v, cy + Math.sin(a) * R * v); }
  g.fillStyle = 'rgba(200,255,46,.55)'; g.fill(); g.strokeStyle = '#C8FF2E'; g.lineWidth = 5; g.stroke();
  g.font = '600 28px Geist, sans-serif'; g.fillStyle = fg; g.textAlign = 'center';
  labels.forEach((e, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; g.fillText(e[1], cx + Math.cos(a) * (R + 60), cy + Math.sin(a) * (R + 60) + 10); });
  g.textAlign = 'left';
  const st = [['Выразительность', pct(P.expr) + '%'], ['Напряжение', pct(P.st) + '%'], ['Моргания', Math.round(P.br) + '/мин'], ['Пульс', P.hr ? P.hr + '' : '—']];
  st.forEach(([l, v], i) => { const x = 72 + i * 246; g.globalAlpha = .6; g.font = '500 26px Geist, sans-serif'; g.fillText(l, x, 1170); g.globalAlpha = 1; g.font = '700 54px Geist Mono, monospace'; g.fillText(v, x, 1236); });
  g.globalAlpha = .5; g.font = '500 24px Geist, sans-serif'; g.fillText('raison231.github.io/iskusstvo-tishiny/scan', 72, 1305); g.globalAlpha = 1;
  return c;
}
function wrap(g, txt, x, y, w, lh) { const ws = txt.split(' '); let line = ''; for (const wd of ws) { const t = line ? line + ' ' + wd : wd; if (g.measureText(t).width > w) { g.fillText(line, x, y); y += lh; line = wd; } else line = t; } g.fillText(line, x, y); }
function showCard(P, title, el) {
  const c = fingerprintCard(P, title); let url = ''; try { url = c.toDataURL('image/png'); } catch (e) {}
  el.innerHTML = `<div class="card"><div class="k">Карточка для сторис</div><img src="${url}" alt="Эмоциональный отпечаток" style="width:100%;max-width:420px;border-radius:16px;display:block;margin:8px 0"><div class="row"><button class="pri" id="cardDl">Скачать PNG</button><span class="k">На телефоне можно зажать картинку и сохранить</span></div></div>`;
  $('#cardDl').onclick = () => c.toBlob(b => b && ME.download(b, 'migi-otpechatok.png'));
}
function profileHTML(P) {
  const em = EMO.slice(0, 7).map((e, i) => [e[1], P.em[i], e[2]]).sort((a, b) => b[1] - a[1]);
  return `<div class="two"><div class="card"><div class="k">Тип реакций</div><h2 style="font-size:clamp(30px,5vw,46px);margin:6px 0">${P.type[0]}</h2><p style="margin:0">${P.type[1]}</p><p class="k" style="margin:8px 0 0">Вторая сторона: ${P.second[0].toLowerCase()}</p></div>
  <div class="card" style="display:grid;place-items:center">${C.radar(EMO.slice(0, 7).map(e => e[1]), EMO.slice(0, 7).map((_, i) => clamp(P.peak[i] * .7 + P.em[i] * 1.5, 0, 1)))}</div></div>
  <div class="meters" style="margin-top:10px"><div class="m"><small>Напряжение</small><b>${pct(P.st)}%</b></div><div class="m"><small>Моргания</small><b>${Math.round(P.br)}</b><em>${P.br > 26 ? 'выше нормы: волнение' : P.br < 10 ? 'ниже нормы: концентрация' : 'норма 15–20'}</em></div><div class="m"><small>Взгляд</small><b>${P.av < .15 ? 'прямой' : P.av < .35 ? 'гибкий' : 'уходит'}</b></div><div class="m"><small>Пульс</small><b>${P.hr || '—'}</b></div><div class="m"><small>Выразительность</small><b>${pct(P.expr)}%</b></div><div class="m"><small>Микровыражения</small><b>${P.micro}</b></div></div>
  <div class="card" style="margin-top:10px"><div class="k">Эмоциональный фон</div>${C.bars(em.slice(0, 5).map(([n, v, c]) => [n, clamp(v * 2, 0, 1), c, pct(v)]))}</div>`;
}

/* ================= ОБЩЕЕ ДЛЯ ОТВЕТОВ ================= */
function segCard(s, opts = {}) {
  const f = s.top && s.top.length ? s.top.map(k => FACT[k][1]).join(' · ') : 'отклонений от нормы почти нет';
  const lab = s.label == null ? '' : `<span class="k">отмечено: ${s.label ? 'неправда' : 'правда'}</span>`;
  const i = S().segs.indexOf(s);
  return `<div class="q"><div><b>${esc(s.text || 'Вопрос')}</b><br><span class="k">${fmtT(s.t0)}${s.lat != null ? ' · задержка ' + (s.lat / 1000).toFixed(1) + ' с' : ''} · замер: ${s.q || '—'}</span></div>
  <div class="p" style="color:${pColor(s.p)}">${s.p == null ? '…' : pct(s.p) + '%'}</div>
  <div class="f"><div class="pbar"><i style="left:${pct(s.p)}%"></i></div>${esc(f)} ${lab}${s.tx ? `<div class="tx">${ME.markHTML(s.tx)}${s.ling ? `<div class="k" style="margin-top:4px">слов ${s.ling.n} · «я» ${s.ling.self} · отрицаний ${s.ling.neg}${s.ling.hedge.length ? ' · оговорки: ' + esc(s.ling.hedge.join(', ')) : ''}${s.ling.echo ? ' · повтор вопроса' : ''}${s.ling.n > 10 && !s.ling.detail ? ' · без деталей' : ''}</div>` : ''}</div>` : ''}</div>${s.img ? `<img src="${s.img}" alt="">` : ''}
  ${opts.label && s.label == null ? `<div class="lbl"><span class="k">Как было на самом деле?</span><button data-lb="${i}" data-y="0">Правда</button><button data-lb="${i}" data-y="1">Неправда</button></div>` : ''}</div>`;
}
function bindLabels(root, after) {
  root.querySelectorAll('[data-lb]').forEach(b => b.onclick = () => {
    const s = S().segs[+b.dataset.lb]; if (!s || !s.c || s.label != null) return;
    s.label = +b.dataset.y; ME.learn(s.c, s.label); toast('Учтено. Алгоритм обучен на ' + ME.model().n + ' ответах'); after && after();
  });
}
function factorMatrix(segs) {
  const qs = segs.filter(s => s.c); if (!qs.length) return '';
  return `<div class="scroll"><table><thead><tr><th>Признак</th>${qs.map((_, i) => `<th class="num">${i + 1}</th>`).join('')}</tr></thead><tbody>${FACT.map((f, k) => qs.some(s => s.c[k] > 0) ? `<tr><td>${f[1]}</td>${qs.map(s => `<td><i style="display:block;width:22px;height:22px;border-radius:6px;background:color-mix(in srgb,var(--bad) ${Math.round(clamp(s.c[k] / 2, 0, 1) * 100)}%,var(--cd))"></i></td>`).join('')}</tr>` : '').join('')}</tbody></table></div>`;
}
function report(title) {
  const s = S(); if (!s) return '';
  const q = s.segs.filter(x => x.p != null && x.kind !== 'ctrl');
  return `MIGI · Считывание 2.0 — ${title || 'отчёт'} ${new Date().toLocaleString('ru')}\nКалибровка: ${s.cal && s.cal.done ? 'да' : 'нет'}\n\n` + q.map((x, i) => `${i + 1}. ${x.text || 'Вопрос'} — ${pct(x.p)}% (${verdictWord(x.p).toLowerCase()}), замер: ${x.q}\n   ${x.top.length ? x.top.map(k => FACT[k][1]).join('; ') : 'отклонений почти нет'}`).join('\n') + '\n\nОценка алгоритма по отклонению от нормы человека, не доказательство.';
}
function copy(txt) { const done = () => toast('Скопировано'); try { navigator.clipboard.writeText(txt).then(done, fb); } catch (e) { fb(); } function fb() { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('Не удалось скопировать'); } ta.remove(); } }
function saveHist(h) { const H = LS.get('mg-scan-hist', []); H.unshift({ at: Date.now(), ...h }); LS.set('mg-scan-hist', H.slice(0, 50)); }
const liveEmo = () => { const L = L0(); return C.bars(EMO.map(([k, n, c]) => [n, L ? L.E.e[k] : 0, c])); };

/* ---------- цикл вопрос → ответ (детектор, эфир, игры) ---------- */
function askStep(o) {
  // o: {text, kind, self, show, onDone(seg), title, tag, auto:true}
  const st = { k: o.k || 'ask', title: o.title || 'Вопрос', tag: o.tag, hidden: o.hidden, phase: 'ready', seg: null };
  st.text = () => st.phase === 'ready' ? (o.self ? 'Нажми «Задай вопрос» — ведущий прочитает его вслух. Отвечай в камеру.' : 'Прочитай вопрос человеку вслух. Как договоришь последнее слово — нажми «Вопрос задан».') : st.phase === 'answer' ? 'Слушаю ответ. ' + (ME.hasAudio() ? 'Когда человек замолчит на 1,5 секунды, ответ закроется сам.' : 'Когда ответ закончится — нажми «Ответ закончен».') : 'Готово.';
  st.ui = () => `<div class="qbig">${esc(o.text)}</div>${st.phase === 'ready' && o.yesno !== false ? `<div class="row" style="margin-bottom:6px"><span class="k">Тип ответа:</span>${[['yes', 'Да'], ['no', 'Нет'], ['', 'Рассказ']].map(([k, n]) => `<button class="${(st.ans || '') === k ? 'on' : ''}" data-ans="${k}" style="min-height:36px;font-size:14px">${n}</button>`).join('')}</div>` : ''}`;
  st.bind = g => g.querySelectorAll('[data-ans]').forEach(b => b.onclick = () => { st.ans = b.dataset.ans; Q.render(); });
  const start = async () => {
    if (o.self) { st.phase = 'reading'; st.btns = []; Q.render(); await ME.sayP(o.text); }
    st.phase = 'answer'; st.seg = { kind: o.kind || 'q', t0: now(), text: o.text, answer: st.ans || null }; S().segs.push(st.seg);
    st.btns = [['Ответ закончен', 'inv', finish]]; Q.render();
  };
  const finish = () => {
    if (st.phase !== 'answer') return; st.phase = 'done'; st.seg.ta = now(); ME.scoreSeg(st.seg);
    o.onDone && o.onDone(st.seg); Q.ok = 1; Q.next();
  };
  st.enter = () => { st.phase = 'ready'; st.ans = o.ans || ''; st.btns = [[o.btn || (o.self ? 'Задай вопрос' : 'Вопрос задан'), 'pri', start]]; };
  st.say = null;
  st.live = t => {
    if (st.phase !== 'answer') return '';
    if (t - (st._lt || 0) < 350) return null; st._lt = t;
    const tmp = ME.scoreSeg({ ...st.seg, ta: t });
    if (o.show !== false) bigP(tmp.p, 'идёт ответ');
    const s = S(), spoke = s.utt.some(u => u.t0 >= st.seg.t0 - 100);
    if (ME.hasAudio() && spoke && !X.ST.voice && (X.ST.silence || 0) > 1600 && t - st.seg.t0 > 1500) setTimeout(finish, 0);
    if (t - st.seg.t0 > 45000) setTimeout(finish, 0);
    return `${spoke ? '🎙 ответ идёт' : '… жду ответа'} · ${((t - st.seg.t0) / 1000).toFixed(1)} с${tmp.top.length ? ' · ' + esc(FACT[tmp.top[0]][1].toLowerCase()) : ''}`;
  };
  return st;
}

/* ================= РЕЖИМЫ ================= */
let MODE = 'emo';
const panel = $('#panel');
const srcBtns = list => {
  const map = { front: ['Фронтальная', () => camFor('self')], back: ['Основная камера', () => camFor('other')], file: ['Видео-файл', () => pickFile()], screen: ['Экран созвона', () => ME.startScreen()], photo: ['Фото', () => $('#fPic').click()] };
  $('#srcs').innerHTML = list.map(k => `<button data-src="${k}">${map[k][0]}</button>`).join('') + '<button id="bStop">Стоп</button>' + (ME.stt.ok && MODES[MODE].stt ? `<button id="bStt" class="${ME.stt.on ? 'on' : ''}" title="Живые субтитры с речевыми маркерами">Субтитры</button>` : '') + '<button id="bRecV" class="hide">● Запись с разметкой</button>';
  const bs = $('#bStt'); if (bs) bs.onclick = () => { if (ME.stt.on) { ME.stt.stop(); ME.sttPref = false; } else { ME.sttPref = true; if (!X.RUN) toast('Субтитры включатся вместе с камерой'); else ME.stt.start(); } LS.set('mg-scan-stt', ME.sttPref); subsRender(); };
  $('#srcs').querySelectorAll('[data-src]').forEach(b => b.onclick = map[b.dataset.src][1]);
  $('#bStop').onclick = () => { ME.stop(); ME.stt.stop(); Q.stop(); big(''); MODES[MODE].finish && MODES[MODE].finish(); };
  const rv = $('#bRecV'); if (typeof MediaRecorder !== 'undefined') { rv.classList.remove('hide'); rv.onclick = () => { if (ME.rec) { ME.stopRec(); rv.textContent = '● Запись с разметкой'; } else if (X.RUN && X.SRC === 'cam' && ME.startRec()) rv.textContent = '■ Остановить запись'; else toast('Запись работает с живой камерой'); }; }
};
let FILE_FRAMES = true;
function pickFile(frames) { if (frames != null) FILE_FRAMES = frames; $('#fVid').click(); }
const idleGuide = (title, text) => { $('#guide').innerHTML = `<div class="sn">Режим</div><h3>${esc(title)}</h3><p>${text}</p><div class="acts"><button class="pri" id="gStart" style="padding:0 28px">Начать</button></div>`; $('#gStart').onclick = () => MODES[MODE].intro(); };

const SETS = {
  self: ['Ты доволен тем, где ты сейчас в жизни?', 'Ты сегодня кому-нибудь соврал?', 'Есть человек, на которого ты злишься?', 'Ты уверен в своём главном решении этого года?', 'Тебе легко просить о помощи?'],
  job: ['Почему ты ушёл с прошлого места?', 'Сколько ты зарабатывал там?', 'Ты когда-нибудь срывал сроки?', 'Есть ли у тебя другие предложения сейчас?', 'Что тебе не понравилось у прошлого руководителя?'],
  biz: ['Вы готовы вложить свои деньги в этот проект?', 'У вас есть другие партнёры на эту сделку?', 'Цифры, которые вы назвали, точные?', 'Вы сможете выполнить это в срок?', 'Есть то, о чём вы мне не сказали?'],
  deal: ['Это ваша лучшая цена?', 'Объект без обременений?', 'Почему продаёте?', 'Есть ещё покупатели?', 'Вы собственник?'],
  date: ['Ты сейчас свободен?', 'Когда закончились твои последние отношения?', 'Ты хочешь серьёзных отношений?', 'Ты часто бываешь в приложениях знакомств?', 'Я тебе нравлюсь?'],
  fun: ['Ты когда-нибудь ел что-то с пола?', 'Ты плакал на мультфильме?', 'Ты читаешь сообщения и не отвечаешь специально?', 'Ты гуглил себя?', 'Ты притворялся, что тебе понравился подарок?', 'Ты когда-нибудь врал, что уже в пути?', 'Ты пел в душе сегодня?']
};
const SETN = { self: 'Проверка себя', job: 'Собеседование', biz: 'Партнёр и инвестиции', deal: 'Сделка с недвижимостью', date: 'Знакомство', fun: 'Весёлые для эфира' };
const CTRL = ['Как тебя зовут?', 'В каком городе ты сейчас?', 'Какого цвета твоя одежда?'];

const MODES = {
/* ---------- 1. Эмоции ---------- */
/* ---------- Рилс-тренер ---------- */
reels: {
  name: 'Рилс-тренер', srcs: ['front', 'back', 'file'], stt: true,
  opt: LS.get('mg-reel-opt', { topic: '', plat: 'both', len: 30, subs: false, sound: false, text: false, cta: false }),
  idle() { idleGuide('Рилс-тренер: залетит или нет', 'Снимаешь ролик прямо здесь или загружаешь готовый. Система оценивает его по 10 критериям алгоритмов TikTok и Reels: хук первых 3 секунд, прогноз удержания, энергия, темп, лицо, звук, концовка, вовлечение. Выдаёт процент «залёта», что подкрутить и готовые хуки.'); },
  intro() {
    const o = this.opt;
    sheet({ title: 'Рилс-тренер', tag: 'Алгоритмы TikTok и Reels', sub: 'Главное в 2026: досмотр, особенно первые 3 секунды, и репосты. Система предсказывает, сколько зрителей уйдёт на каждой секунде, и показывает, где ролик провисает.',
      roles: [{ k: 'cam', t: 'Снять здесь', d: 'Фронтальная камера, говоришь в кадр — считываются лицо, голос и слова' }, { k: 'file', t: 'Загрузить ролик', d: 'Готовое видео: разбор покадрово + улучшенная версия' }],
      extra: `<label class="k">О чём ролик (для хуков)<input id="rlT" style="width:100%;margin:4px 0 8px" placeholder="например: квартиры в Батуми" value="${esc(o.topic)}"></label><div class="two"><label class="k">Платформа<select id="rlP" style="width:100%;margin-top:4px"><option value="both" ${o.plat === 'both' ? 'selected' : ''}>TikTok и Reels</option><option value="tt" ${o.plat === 'tt' ? 'selected' : ''}>TikTok</option><option value="ig" ${o.plat === 'ig' ? 'selected' : ''}>Instagram Reels</option></select></label><label class="k">Длина дубля (камера)<select id="rlL" style="width:100%;margin-top:4px">${[15, 30, 45, 60].map(n => `<option value="${n}" ${n === o.len ? 'selected' : ''}>до ${n} секунд</option>`).join('')}</select></label></div>
      <div class="k" style="margin-top:10px">Что будет в ролике (камера это не видит)</div>${[['subs', 'Субтитры'], ['sound', 'Трендовый звук'], ['text', 'Текст-хук на первом кадре'], ['cta', 'Призыв в подписи: «отправь другу», «сохрани»']].map(([k, n]) => `<label class="row k" style="margin:4px 0"><input type="checkbox" id="rl_${k}" ${o[k] ? 'checked' : ''} style="min-height:0;width:16px;height:16px"> ${n}</label>`).join('')}`,
      need: ['вертикально, лицо крупно', 'свет спереди'], cta: 'Поехали',
      steps: ['Снять дубль или выбрать ролик', 'Разбор по 10 критериям', 'Прогноз удержания по секундам и процент «залёта»', 'Что подкрутить + 6 готовых хуков под тему', 'Для загруженного ролика — улучшенная вертикальная версия'],
      go: async r => { o.topic = $('#rlT').value.trim(); o.plat = $('#rlP').value; o.len = +$('#rlL').value; for (const k of ['subs', 'sound', 'text', 'cta']) o[k] = $('#rl_' + k).checked; LS.set('mg-reel-opt', o); this.src = r; X.FACES = 1; X.BODY = false;
        if (r === 'file') { pickFile(true); return; } if (await camFor('self')) this.start(); } });
  },
  start() {
    const self = this, L = this.opt.len * 1000; this.res = null; $('#rlRes') && ($('#rlRes').innerHTML = '');
    const take = { k: 'take', title: 'Снимаем', tag: 'первые 3 секунды решают всё', dur: L, okText: 'Стоп', text: 'Начни сразу с главного: без «привет» и вступлений. Закончил раньше — «Готово».', say: 'Три, два, один. Мотор.',
      enter() { self.a = now(); self.startRec(); self.first = self.grab(); },
      live: t => { const s = (t - self.a) / 1000; if (s < 3.2) big(`<div class="l">хук</div><div class="v">${Math.max(0, 3 - s).toFixed(1)}</div>`); else if (s < 3.6) big(''); return `${s.toFixed(0)} с${X.ST.voice ? ' · 🎙' : ' · тишина'} · живость ${pct(self.liveNow())}%`; },
      done(t) { self.b = t; self.last = self.grab(); self.stopRec(); big(''); self.calc = { k: 'calc', title: 'Считаю…', text: 'Собираю хук, удержание, энергию и слова.', btns: [] }; Q.steps.splice(Q.i + 1, 0, self.calc); setTimeout(() => self.analyze(), 1300); } };
    take.btns = [['Готово', 'pri', () => { if (Q.cur() !== take || Q.ok) return; Q.ok = now(); take.done(Q.ok); setTimeout(() => Q.next(), 300); }]];
    Q.run([step.cam(), { k: 'ready', title: 'Готов?', text: 'Держи телефон вертикально. Первая фраза — самая сильная: вопрос, цифра или провокация.', say: 'Первая фраза — самая сильная. Готов?', btns: [['Старт', 'pri', () => Q.next()]] }, take]);
  },
  begin() { this.res = null; Q.run([{ k: 'scan', title: 'Разбираю ролик', text: 'Прохожу покадрово: лицо, эмоции, звук, склейки.', noskip: true, live: () => `${pct(MODES.video.p || 0)}% · ${fmtT(ME.vid.currentTime * 1000)} из ${fmtT((ME.vid.duration || 0) * 1000)}`, btns: [['Остановить', '', () => ME.cancelFrames()]] }]); },
  async end() {
    this.a = 0; this.b = (ME.vid.duration || 0) * 1000; this.src = 'file';
    this.first = await ME.seekThumb(100, 64); this.last = await ME.seekThumb(Math.max(0, this.b - 250), 64);
    this.analyze();
  },
  grab() { try { const c = document.createElement('canvas'); c.width = 64; c.height = Math.round(64 * ME.vid.videoHeight / ME.vid.videoWidth); c.getContext('2d').drawImage(ME.vid, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .7); } catch (e) { return null; } },
  startRec() { this.blob = null; try { if (!X.STREAM || typeof MediaRecorder === 'undefined') return; const mime = ME.clipMime(), mr = new MediaRecorder(X.STREAM, mime ? { mimeType: mime } : {}), ch = []; mr.ondataavailable = e => e.data.size && ch.push(e.data); mr.onstop = () => { const type = (mr.mimeType || 'video/webm').split(';')[0]; this.blob = new Blob(ch, { type }); this.blobExt = /mp4/.test(type) ? 'mp4' : 'webm'; const b = $('#rlDl'); if (b) b.classList.remove('hide'); }; mr.start(500); this.mr = mr; } catch (e) { this.mr = null; } },
  stopRec() { try { this.mr && this.mr.state === 'recording' && this.mr.stop(); } catch (e) {} },
  liveNow() { const fr = S() ? S().frames.slice(-30) : []; return fr.length ? mean(fr.map(f => this.lv(f, .05, .05))) : 0; },
  lv(f, rq, fq) { const emo = f.e ? 1 - f.e[7] : 0, pk = f.e ? Math.max(f.e[0], f.e[1]) : 0; return clamp(.3 * emo * 1.3 + .25 * pk * 1.5 + .2 * clamp((f.rms || 0) / rq, 0, 1) + .15 * (f.fd != null ? clamp(f.fd / fq, 0, 1) : clamp(Math.abs(f.mo || 0) / 2, 0, 1)) + .1 * clamp((f.st || 0) * 1.6, 0, 1), 0, 1); },
  async simil(a, b) { if (!a || !b) return null; const ld = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }); const [A, B] = await Promise.all([ld(a), ld(b)]); if (!A || !B) return null; const c = document.createElement('canvas'); c.width = 16; c.height = 16; const g = c.getContext('2d'); g.drawImage(A, 0, 0, 16, 16); const da = g.getImageData(0, 0, 16, 16).data; g.drawImage(B, 0, 0, 16, 16); const db = g.getImageData(0, 0, 16, 16).data; let d = 0; for (let i = 0; i < da.length; i += 4) d += Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]); return 1 - d / (256 * 3 * 255); },
  async analyze() {
    const s = S(); if (!s) return; const a = this.a, b = this.b, dur = Math.max(1, (b - a) / 1000), fr = s.frames.filter(f => f.t >= a && f.t <= b), ok = fr.filter(f => f.ok), o = this.opt;
    if (fr.length < 15) { toast('Слишком короткий ролик'); return; }
    const q95 = arr => { const v = arr.filter(x => x > 0).sort((x, y) => x - y); return v.length ? v[Math.floor(v.length * .95)] || v[v.length - 1] : .05; };
    const rq = q95(fr.map(f => f.rms || 0)) || .05, fq = q95(fr.map(f => f.fd || 0)) || .05;
    const secs = Math.ceil(dur), live = []; for (let i = 0; i < secs; i++) { const w = fr.filter(f => f.t >= a + i * 1000 && f.t < a + (i + 1) * 1000); live.push(w.length ? mean(w.map(f => this.lv(f, rq, fq))) : (live[i - 1] || 0)); }
    const ws = ME.stt.words.filter(w => w.t >= a && w.t0 <= b + 1500), A = ws.length ? ME.lingSum(ws) : null, txt = A ? A.text.toLowerCase() : '';
    const U = s.utt.filter(u => u.t1 >= a && u.t0 <= b), firstVoice = U.length ? (U[0].t0 - a) / 1000 : null;
    const cuts = fr.filter((f, i) => f.fd != null && f.fd > Math.max(.12, fq * 1.5) && (!fr[i - 1] || fr[i - 1].fd < f.fd)).map(f => (f.t - a) / 1000);
    const K = {};
    // 1. хук
    const f1 = fr.filter(f => f.t - a < 1200), faceFirst = f1.length ? f1.filter(f => f.ok).length / f1.length : 0, live3 = mean(live.slice(0, 3)), liveAll = mean(live);
    const hookW = /\b(ты|вы|тебе|вам|почему|как|никто|никогда|секрет|ошибк|стоп|не делай|вот почему|правда|топ|\d+)/.test(ws.filter(w => w.t0 - a < 3500).map(w => w.text.toLowerCase()).join(' '));
    const greet = /^(привет|всем привет|здравствуйте|хай|добрый)/.test(txt.trim());
    let hook = .3 * faceFirst + .3 * clamp(live3 / Math.max(.15, liveAll) - .3, 0, 1) + (firstVoice == null ? .1 : firstVoice < .8 ? .25 : firstVoice < 1.5 ? .15 : 0) + (cuts.some(c => c < 2) ? .1 : 0) + (hookW ? .15 : 0) - (greet ? .25 : 0) + (o.text ? .15 : 0);
    K.hook = [clamp(hook, 0, 1), 'Хук 0–3 с', [faceFirst > .7 ? 'лицо с первого кадра' : 'лица нет в начале', firstVoice == null ? 'без голоса' : `голос с ${firstVoice.toFixed(1).replace('.', ',')} с`, greet ? 'начал с «привет» — теряешь зрителя' : hookW ? 'сильные слова в начале' : ''].filter(Boolean).join(' · ')];
    // 2. удержание (модель)
    const ret = [1]; for (let i = 0; i < secs; i++) { let d = .018 + (1 - live[i]) * .05; if (i < 3) d += (1 - K.hook[0]) * .1; if (cuts.some(c => c >= i && c < i + 1)) d -= .008; ret.push(clamp(ret[i] * (1 - Math.max(.004, d)), 0, 1)); }
    const avgView = mean(ret), compl = ret[ret.length - 1], drop3 = 1 - (ret[Math.min(3, secs)] || compl);
    K.ret = [clamp((avgView - .35) / .5, 0, 1), 'Удержание', `досмотр ~${pct(avgView)}%, до конца ~${pct(compl)}%`];
    // 3. длительность
    K.len = [dur < 5 ? .5 : dur <= 35 ? 1 : dur <= 60 ? .75 : dur <= 90 ? .5 : .3, 'Длительность', `${Math.round(dur)} с${dur > 35 ? ' — длинновато для холодного старта' : ''}`];
    // 4. лицо и глаза
    if (ok.length) { const pres = ok.length / fr.length, eye = 1 - mean(ok.map(f => f.av || 0)); K.face = [clamp(pres * .5 + eye * .5, 0, 1), 'Лицо и взгляд', `лицо в кадре ${pct(pres)}%, в камеру ${pct(eye)}%`]; }
    // 5. энергия
    const expr = ok.length ? clamp(mean(EMO.slice(0, 7).map((_, i) => sd(ok.map(f => f.e[i])))) * 6, 0, 1) : 0, peaks = s.micro.filter(m => m.t >= a && m.t <= b).length + MODES.minute.runs(ok, f => f.du, 300).length, pi = fr.filter(f => f.pi).map(f => f.pi), pv = pi.length > 10 ? sd(pi) / (median(pi) || 1) : .08;
    K.energy = [clamp(expr * .45 + Math.min(1, peaks / (dur / 6)) * .3 + clamp((pv - .04) / .1, 0, 1) * .25, 0, 1), 'Энергия и эмоции', `${peaks} эмоциональных пиков, ${pv < .05 ? 'монотонный голос' : 'живая интонация'}`];
    // 6. темп
    const gaps = []; for (let i = 1; i < U.length; i++) { const g = U[i].t0 - U[i - 1].t1; if (g > 900) gaps.push([U[i - 1].t1, g]); }
    let tempo = .6, tempoTxt = ''; if (A && A.n > 5) { const wpm = A.n / (dur / 60); tempo = clamp(1 - Math.max(0, Math.abs(wpm - 175) - 25) / 80, 0, 1); tempoTxt = Math.round(wpm) + ' слов/мин'; } else if (cuts.length) { const per = dur / (cuts.length + 1); tempo = clamp(1 - Math.max(0, per - 3.5) / 6, 0, 1); tempoTxt = `склейка каждые ${per.toFixed(1).replace('.', ',')} с`; } else { const sp = fr.filter(f => f.v).length / fr.length; tempo = clamp(sp / .75, 0, 1); tempoTxt = `речь ${pct(sp)}% времени`; }
    tempo = clamp(tempo - gaps.length * .07, 0, 1); K.tempo = [tempo, 'Темп', tempoTxt + (gaps.length ? `, ${gaps.length} пауз — вырежи` : '')];
    // 7. звук
    const hasA = fr.some(f => f.rms != null), vr = fr.filter(f => f.v).length / fr.length, sil0 = firstVoice != null && firstVoice > 1.5;
    K.sound = [clamp((hasA ? clamp(vr / .6, 0, 1) * .7 : .4) + (o.sound ? .3 : 0) - (sil0 ? .2 : 0), 0, 1), 'Звук', `${hasA ? 'голос ' + pct(vr) + '% времени' : 'без звука'}${o.sound ? ', трендовый звук' : ''}${sil0 ? ', тишина в начале' : ''}`];
    // 8. концовка и луп
    const sim = await this.simil(this.first, this.last), endLive = mean(live.slice(-2));
    K.loop = [clamp((sim != null ? clamp((sim - .75) / .2, 0, 1) * .5 : .2) + clamp(endLive / Math.max(.15, liveAll), 0, 1) * .5, 0, 1), 'Концовка и луп', `${sim != null && sim > .88 ? 'конец похож на начало — хороший луп' : 'конец не зацикливается'}, ${endLive < liveAll * .6 ? 'энергия к концу падает' : 'держишь до конца'}`];
    // 9. вовлечение
    const ctaW = /(напиш|коммент|подпиш|сохрани|отправ|поделись|перешли|как думаешь|а ты|согласен|согласна|ставь|жми|ссылк)/.test(txt), qW = /(как думаешь|а ты|а вы|согласны|кто ещё|было такое)/.test(txt);
    K.engage = [clamp((ctaW ? .45 : 0) + (qW ? .3 : 0) + (o.cta ? .35 : 0) + (A ? 0 : .1), 0, 1), 'Вовлечение', [ctaW ? 'есть призыв' : 'нет призыва', qW ? 'вопрос зрителю' : '', o.cta ? 'призыв в подписи' : ''].filter(Boolean).join(', ')];
    // 10. субтитры и текст
    K.text = [(o.subs ? .6 : 0) + (o.text ? .4 : 0), 'Субтитры и текст', [o.subs ? 'субтитры есть' : 'без субтитров — 80% смотрят без звука', o.text ? 'текст-хук есть' : ''].filter(Boolean).join(', ')];
    const Wt = { hook: 2.2, ret: 2, len: .8, face: 1, energy: 1.2, tempo: 1, sound: .6, loop: .7, engage: .9, text: .5 }; if (o.plat === 'ig') { Wt.engage = 1.2; Wt.text = .7; } if (o.plat === 'tt') { Wt.ret = 2.3; Wt.sound = .8; }
    const ks = Object.keys(K), total = ks.reduce((x, k) => x + K[k][0] * Wt[k], 0) / ks.reduce((x, k) => x + Wt[k], 0);
    const viral = Math.round(clamp(4 + 88 * Math.pow(total, 1.55), 2, 95));
    // сильнейший момент и провалы
    let bestS = 0, bestV = -1; for (let i = 0; i + 3 <= secs; i++) { const v = mean(live.slice(i, i + 3)); if (v > bestV) { bestV = v; bestS = i; } }
    const holes = []; let h0 = null; live.forEach((v, i) => { if (v < liveAll * .6) { if (h0 == null) h0 = i; } else { if (h0 != null && i - h0 >= 2) holes.push([h0, i]); h0 = null; } }); if (h0 != null && secs - h0 >= 2) holes.push([h0, secs]);
    const TIP = { hook: 'Перепиши начало: первая фраза — вопрос, цифра или провокация. Без «привет». Лицо крупно с первого кадра, движение в первую секунду.', ret: 'Убирай всё, где нет новой информации: каждые 2–3 секунды должно что-то меняться — смена плана, жест, новая мысль.', len: 'Сократи до 15–35 секунд: короткий ролик, досмотренный до конца, алгоритм любит больше длинного.', face: 'Держи лицо крупно и смотри в объектив — так зритель чувствует, что ты говоришь ему.', energy: 'Больше эмоций и интонации: улыбка, удивление, акценты голосом. Ровное лицо = свайп.', tempo: 'Ускорь подачу: вырежи паузы и вдохи, говори 160–190 слов в минуту.', sound: 'Звук: убери тишину в начале, подложи трендовый звук тихо под голос.', loop: 'Сделай луп: последняя фраза должна вести обратно к первой — ролик пересмотрят.', engage: 'Добавь триггер репоста: «Отправь тому, кто…» или вопрос в конце — репосты и пересылки сейчас весят больше лайков.', text: 'Добавь субтитры и крупный текст-хук на первый кадр — большинство смотрит без звука.' };
    const tips = ks.slice().sort((x, y) => K[x][0] * Wt[x] - K[y][0] * Wt[y]).filter(k => K[k][0] < .7).slice(0, 4).map(k => TIP[k]);
    if (bestS > 1) tips.unshift(`Самый сильный момент — ${fmtT(bestS * 1000)}. Начни ролик с него, а вступление вырежи.`);
    this.res = { K, total, viral, ret, live, avgView, compl, drop3, bestS, holes, gaps, tips, dur, cuts, ws };
    big(`<div class="l">Вероятность залёта</div><div class="v" style="color:${viral >= 60 ? '#C8FF2E' : viral >= 35 ? '#F5C451' : '#FF5C5C'}">${viral}%</div><div class="l">${viral >= 70 ? 'сильный ролик' : viral >= 45 ? 'может зайти — подкрути' : 'пока слабо'}</div>`, true);
    ME.say(`Вероятность залёта ${viral} процентов. ${tips[0] || ''}`);
    const res = { k: 'res', title: `Залёт: ${viral}%`, text: esc(tips[0] || 'Сильный ролик. Публикуй и следи за досмотром в первый час.'), btns: [['Новый дубль', 'pri', () => { big(''); this.src === 'file' ? this.intro() : this.start(); }], ['Другой ролик', '', () => { big(''); this.intro(); }]] };
    const ci = Q.steps.indexOf(this.calc); if (ci >= 0) Q.steps[ci] = res; else Q.steps.push(res);
    Q.i = Q.steps.indexOf(res) - 1; Q.next();
    this.render();
    saveHist({ kind: 'Рилс-тренер', title: `Залёт ${viral}%`, sum: tips[0] || '' });
  },
  hooks() {
    const t = this.opt.topic || (this.res && this.res.ws.length ? (() => { const c = {}; ME.tokens(this.res.ws.map(w => w.text).join(' ')).filter(w => w.length > 5).forEach(w => c[w] = (c[w] || 0) + 1); return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] || 'это'; })() : 'это');
    return [`Никто не говорит правду про ${t}. Я скажу.`, `3 ошибки, из-за которых ${t} не работает`, `Если ты думаешь про ${t} — остановись на 30 секунд`, `Я потратил год, чтобы понять одну вещь про ${t}`, `${t.charAt(0).toUpperCase() + t.slice(1)}: что будет, если сделать наоборот?`, `Отправь это тому, кто до сих пор не верит в ${t}`];
  },
  render() {
    const el = $('#rlRes'), R = this.res; if (!el || !R) return;
    const K = R.K, hooks = this.hooks();
    el.innerHTML = `<div class="two"><div class="card" style="background:var(--fg);color:var(--bg);border-color:var(--fg)"><div class="k" style="color:inherit;opacity:.6">Вероятность залёта</div><div style="font:800 clamp(64px,12vw,104px)/1 var(--num);letter-spacing:-.06em;margin:6px 0;color:${R.viral >= 60 ? 'var(--ac)' : R.viral >= 35 ? '#F5C451' : '#FF5C5C'}">${R.viral}%</div><div style="font-size:14px;opacity:.8">досмотр ~${pct(R.avgView)}% · до конца ~${pct(R.compl)}% · уйдут на 3-й секунде ~${pct(R.drop3)}%</div><p style="font-size:12px;opacity:.55;margin:8px 0 0">Прогноз модели по сигналам ролика. Реальный охват решает реакция первых зрителей.</p></div>
      <div class="card" style="display:grid;place-items:center">${C.radar(Object.values(K).map(k => k[1].split(' ')[0]), Object.values(K).map(k => k[0]))}</div></div>
      <div class="sec"><h3>Прогноз удержания по секундам</h3><canvas class="ch" id="rlTL" style="height:200px"></canvas><p class="k" style="margin:6px 0 0">Лаймовая — сколько зрителей ещё смотрят. Серая — живость ролика. Красные полосы — провалы, где зритель скучает.</p></div>
      <div class="sec card"><div class="k">10 критериев</div>${C.bars(Object.values(K).map(k => [k[1], k[0], k[0] >= .7 ? 'var(--ac)' : k[0] >= .45 ? '#F5C451' : 'var(--bad)', pct(k[0])]))}<div style="margin-top:8px">${Object.values(K).map(k => `<div class="k" style="margin:3px 0"><b style="color:var(--fg)">${k[1]}:</b> ${esc(k[2])}</div>`).join('')}</div></div>
      ${R.tips.length ? `<div class="sec"><h3>Что подкрутить</h3>${R.tips.map((t, i) => `<div class="tip" style="margin-top:8px"><small>${i + 1}</small>${esc(t)}</div>`).join('')}</div>` : ''}
      ${R.holes.length || R.gaps.length ? `<div class="sec"><h3>Что вырезать</h3><div class="qs">${R.holes.map(h => `<div class="q" style="padding:10px 14px"><div><span class="k num">${fmtT(h[0] * 1000)}–${fmtT(h[1] * 1000)}</span> провал энергии — зритель свайпнет</div></div>`).join('')}${R.gaps.map(g => `<div class="q" style="padding:10px 14px"><div><span class="k num">${fmtT(g[0] - this.a)}</span> пауза ${(g[1] / 1000).toFixed(1).replace('.', ',')} с — вырежи</div></div>`).join('')}</div></div>` : ''}
      <div class="sec"><h3>Хуки для этой темы</h3><p class="k" style="margin:0 0 6px">Первая фраза ролика. Нажми, чтобы скопировать${this.src === 'file' ? ' или выбрать для улучшенной версии' : ''}.</p><div class="qs">${hooks.map((h, i) => `<button class="q" data-hk="${i}" style="text-align:left;min-height:0;font-weight:600;border-radius:18px">${esc(h)}</button>`).join('')}</div></div>
      ${R.ws.length ? `<div class="sec"><h3>Текст ролика</h3><div class="tx" style="font-size:15px">${ME.markHTML(R.ws.map(w => w.text).join(' '))}</div></div>` : ''}
      <div class="sec row">${this.src === 'file' && typeof MediaRecorder !== 'undefined' ? '<button class="pri" id="rlBuild">Сделать улучшенную версию</button>' : ''}<button id="rlDl" class="${this.blob ? '' : 'hide'}">Скачать дубль</button><button id="rlCopy">Копировать разбор</button></div><div class="sec" id="rlOut"></div>`;
    const c = $('#rlTL'), secs = R.live.length, bands = R.holes.map(h => ({ t0: h[0] * 1000, t1: h[1] * 1000, col: 'rgba(255,92,92,.22)' }));
    C.lines(c, [{ pts: R.ret.map((v, i) => [i * 1000, v]), col: '#C8FF2E', w: 3, fill: 'rgba(200,255,46,.12)', label: 'остались смотреть' }, { pts: R.live.map((v, i) => [i * 1000 + 500, v]), col: 'rgba(128,128,128,.8)', w: 1.5, label: 'живость' }], { t0: 0, t1: secs * 1000, bands, ticks: R.cuts.map(x => ({ t: x * 1000, col: cssv('--fg') })) });
    el.querySelectorAll('[data-hk]').forEach(b => b.onclick = () => { this.hk = hooks[+b.dataset.hk]; copy(this.hk); el.querySelectorAll('[data-hk]').forEach(x => x.style.borderColor = x === b ? 'var(--ac)' : ''); });
    const dl = $('#rlDl'); dl.onclick = () => this.blob && ME.download(this.blob, 'migi-dubl.' + this.blobExt);
    $('#rlCopy').onclick = () => copy(`MIGI · Рилс-тренер\nВероятность залёта: ${R.viral}%\nДосмотр ~${pct(R.avgView)}%, до конца ~${pct(R.compl)}%\n` + Object.values(K).map(k => `${k[1]}: ${pct(k[0])} — ${k[2]}`).join('\n') + '\n\nЧто подкрутить:\n' + R.tips.map((t, i) => `${i + 1}. ${t}`).join('\n') + '\n\nХуки:\n' + hooks.join('\n'));
    const bd = $('#rlBuild'); if (bd) bd.onclick = async () => {
      const t0 = R.bestS > 1 ? R.bestS * 1000 : 0, t1 = Math.min(R.dur * 1000, t0 + 60000), out = $('#rlOut');
      out.innerHTML = '<p class="k" id="rlPr">Собираю вертикальную версию…</p>';
      try { const r = await ME.renderClip({ t0, t1, mesh: false, labels: false, title: this.hk || hooks[0], titleDur: 3500, onProgress: p => { const e = $('#rlPr'); if (e) e.textContent = `Собираю вертикальную версию… ${pct(p)}%`; } });
        const url = URL.createObjectURL(r.blob); out.innerHTML = `<div class="outs" style="max-width:260px"><figure><video src="${url}" controls playsinline></video><figcaption><span>Старт с ${fmtT(t0)}, хук на экране 3,5 с</span><button id="rlSv">Скачать</button></figcaption></figure></div>`; $('#rlSv').onclick = () => ME.download(r.blob, 'migi-reel.' + r.ext);
      } catch (e) { out.innerHTML = `<p class="k">Не получилось: ${esc(e.message || e)}</p>`; }
    };
  },
  panel() { return `<div class="k">Рилс-тренер</div><h2>Залетит или нет</h2><p class="lead">Оценка по алгоритмам TikTok и Reels: хук первых 3 секунд, прогноз удержания, энергия, темп, лицо, звук, луп и вовлечение.</p><div class="card"><div class="k">Сейчас</div><div id="rlBars">${liveEmo()}</div></div><div class="sec" id="rlRes"></div>`; },
  tick() { const el = $('#rlBars'); if (el && (!this._b || performance.now() - this._b > 300)) { this._b = performance.now(); el.innerHTML = liveEmo(); } }
},

/* ---------- Уверенность ---------- */
conf: {
  name: 'Уверенность', srcs: ['front', 'back'], stt: true,
  opt: LS.get('mg-conf-opt', { scen: 'client', len: 60, script: '' }),
  SC: {
    client: ['Питч объекта клиенту', 'Где объект, чем он хорош, цена и следующий шаг.'],
    investor: ['Питч инвестору', 'Проблема, решение, цифры, сколько нужно и что получит инвестор.'],
    price: ['Назвать цену', 'Назови цену спокойно и обоснуй её. Без извинений.'],
    objection: ['Ответ на «дорого»', 'Клиент сказал «дорого». Ответь уверенно, без оправданий.'],
    self: ['Самопрезентация', 'Кто ты, что делаешь, почему с тобой стоит работать.'],
    own: ['Свой текст', 'Свой сценарий — вставь его, он будет бежать суфлёром.']
  },
  idle() { idleGuide('Тренажёр уверенности', 'Репетируешь питч клиенту или инвестору — получаешь оценку по 9 параметрам: взгляд, голос, темп, паузы, слова-паразиты, мимика, голова, моргание и «как ты называешь цену». Дубль за дублем, с графиком прогресса.'); },
  intro() {
    const o = this.opt;
    sheet({ title: 'Тренажёр уверенности', sub: 'Ставишь телефон на уровне глаз и говоришь в камеру, как будто перед тобой клиент. После каждого дубля — оценка, слабые места с временем и словами, и что исправить в следующем дубле.',
      extra: `<div class="two" style="margin:8px 0"><label class="k">Сценарий<select id="cfS" style="width:100%;margin-top:4px">${Object.entries(this.SC).map(([k, v]) => `<option value="${k}" ${k === o.scen ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></label><label class="k">Длина дубля<select id="cfL" style="width:100%;margin-top:4px">${[30, 60, 90].map(n => `<option value="${n}" ${n === o.len ? 'selected' : ''}>до ${n} секунд</option>`).join('')}</select></label></div><label class="k">Суфлёр (необязательно)<textarea id="cfT" placeholder="Вставь текст питча — он будет медленно прокручиваться на экране">${esc(o.script)}</textarea></label>`,
      need: ['телефон на уровне глаз', 'свет спереди', ME.stt.ok ? 'слова считаются автоматически' : 'без распознавания слов: темп и паразиты будут по голосу'],
      steps: ['Проверка камеры', '3 секунды спокойно', 'Дубль: говоришь питч', 'Оценка по 9 параметрам и слабые места', 'Ещё дубль — и график, как ты растёшь'],
      go: async r => { o.scen = $('#cfS').value; o.len = +$('#cfL').value; o.script = $('#cfT').value.trim(); LS.set('mg-conf-opt', o); X.FACES = 1; X.BODY = false; if (await camFor('self')) this.start(); } });
  },
  start() { this.n = 0; Q.run([step.cam(), step.still(3, 'Вдох-выдох', 'Расправь плечи, смотри в камеру. Через 3 секунды — дубль.'), this.take()]); },
  take() {
    const self = this, L = this.opt.len * 1000, sc = this.SC[this.opt.scen];
    const st = { k: 'take', title: () => `Дубль ${self.n + 1}`, tag: sc[0], dur: L, okText: 'Стоп, считаю',
      text: () => sc[1] + ' Закончил раньше — жми «Готово».',
      say: () => self.n ? 'Дубль ' + (self.n + 1) + '. Поехали.' : 'Дубль первый. Говори.',
      ui: () => self.opt.script ? `<div id="cfP" style="max-height:150px;overflow:hidden;font-size:20px;line-height:1.45;font-weight:600;border-radius:14px;padding:12px;background:var(--bg);border:1px solid var(--ln)"><div id="cfPi">${esc(self.opt.script).replace(/\n/g, '<br>')}</div></div>` : '',
      enter() { self.a = now(); self.tw = ME.stt.words.length; },
      tick(t) { const p = $('#cfPi'), box = $('#cfP'); if (p && box) { const max = Math.max(0, p.scrollHeight - box.clientHeight + 40), words = self.opt.script.split(/\s+/).length, est = Math.max(L, words / 2.4 * 1000); p.style.transform = `translateY(${-Math.min(max, max * (t - self.a) / est)}px)`; } },
      live: t => `${Math.round((t - self.a) / 1000)} с · взгляд в камеру ${pct(1 - mean(S().frames.slice(-60).map(f => f.av || 0)))}%${X.ST.voice ? ' · 🎙' : ''}`,
      done(t) { self.b = t; self.calc = { k: 'calc', title: 'Считаю дубль…', text: 'Собираю взгляд, голос, слова и мимику.', btns: [] }; Q.steps.splice(Q.i + 1, 0, self.calc); setTimeout(() => { self.score(); }, 1300); } };
    st.btns = [['Готово', 'pri', () => { if (Q.cur() !== st || Q.ok) return; Q.ok = now(); st.done(Q.ok); setTimeout(() => Q.next(), 300); }]];
    return st;
  },
  score() {
    const s = S(), a = this.a, b = this.b, fr = s.frames.filter(f => f.t >= a && f.t <= b), ok = fr.filter(f => f.ok), dur = Math.max(1, (b - a) / 1000);
    const ws = ME.stt.words.filter(w => w.t >= a && w.t0 <= b + 1500), A = ws.length ? ME.lingSum(ws) : null;
    const M = {}, ev = [], runs = MODES.minute.runs.bind(MODES.minute);
    const eye = 1 - mean(ok.map(f => f.av || 0)); M.eye = [clamp((eye - .5) / .45, 0, 1), 'Взгляд в камеру', pct(eye) + '% времени'];
    runs(ok, f => f.av, 800).forEach(r => ev.push([r.a, 'Отвёл глаза на ' + ((r.b - r.a) / 1000).toFixed(1).replace('.', ',') + ' с']));
    const vf = fr.filter(f => f.v), pi = vf.filter(f => f.pi).map(f => f.pi);
    if (ME.hasAudio() && vf.length > 20) {
      const mono = pi.length > 15 ? sd(pi) / (median(pi) || 1) : .1, rm = vf.map(f => f.rms || 0), cv = sd(rm) / (mean(rm) || 1);
      M.voice = [clamp(clamp((mono - .03) / .07, 0, 1) * .6 + clamp(1 - (cv - .45) / .6, 0, 1) * .4, 0, 1), 'Голос', mono < .05 ? 'монотонно' : mono > .2 ? 'скачет' : 'живая интонация'];
      const speak = vf.length / Math.max(1, fr.length);
      const gaps = []; const U = s.utt.filter(u => u.t1 >= a && u.t0 <= b); for (let i = 1; i < U.length; i++) { const g = U[i].t0 - U[i - 1].t1; if (g > 1600) { gaps.push(g); ev.push([U[i - 1].t1, 'Пауза ' + (g / 1000).toFixed(1).replace('.', ',') + ' с']); } }
      const ppm = gaps.length / (dur / 60); M.pause = [clamp(1 - ppm / 4, 0, 1), 'Паузы', gaps.length ? gaps.length + ' длинных' : 'без зависаний'];
      if (!A) M.tempo = [clamp(1 - Math.abs(speak - .7) / .4, 0, 1), 'Темп', pct(speak) + '% времени говоришь'];
    }
    if (A) {
      const wpm = A.n / (dur / 60); M.tempo = [clamp(1 - Math.max(0, Math.abs(wpm - 145) - 20) / 70, 0, 1), 'Темп', Math.round(wpm) + ' слов/мин'];
      const unsure = A.hedge.filter(h => /наверное|может быть|вроде|кажется|как бы|не знаю/.test(h)).length, fpm = (A.filler + unsure * 1.5) / (dur / 60);
      M.filler = [clamp(1 - fpm / 8, 0, 1), 'Слова-паразиты', A.filler + ' паразитов' + (unsure ? ', ' + unsure + ' «наверное/может быть»' : '')];
      ws.forEach(w => { if (w.m.filler >= 2) ev.push([w.t0, `Паразиты: «${w.text.slice(0, 40)}»`]); w.m.hedge.forEach(h => ev.push([w.t0, `Неуверенное «${h}»`])); });
      const PR = /цен|стоим|стоит|руб|долл|евро|лари|тысяч|млн|миллион|процент|\d/;
      ws.filter(w => PR.test(w.text.toLowerCase())).forEach(w => { const near = ok.filter(f => f.t >= w.t0 - 800 && f.t <= w.t + 800); if (!near.length) return; const av = mean(near.map(f => f.av || 0)), pr = mean(near.map(f => f.pr || 0)); const bad = av > .35 || pr > .3 || w.m.hedge.length; w.price = { bad, av, pr }; if (bad) ev.push([w.t0, `Замялся на цифре: «${w.text.slice(0, 40)}»`]); });
      const pw = ws.filter(w => w.price); if (pw.length) M.price = [1 - pw.filter(w => w.price.bad).length / pw.length, 'Цена и цифры', pw.filter(w => w.price.bad).length ? 'замялся ' + pw.filter(w => w.price.bad).length + ' из ' + pw.length : 'назвал уверенно'];
    }
    if (ok.length > 20) {
      const expr = clamp(mean(EMO.slice(0, 7).map((_, i) => sd(ok.map(f => f.e[i])))) * 6, 0, 1), sm = runs(ok, f => f.du, 400).length, st = clamp(mean(ok.map(f => f.st)) * 1.6, 0, 1);
      M.face = [clamp(.35 + expr * .5 + Math.min(.25, sm * .08) - st * .45, 0, 1), 'Мимика', (sm ? sm + ' искренних улыбок, ' : 'без улыбок, ') + (st > .5 ? 'лицо напряжено' : 'лицо свободно')];
      runs(ok, f => f.pr, 600).forEach(r => ev.push([r.a, 'Сжал губы']));
      const mo = mean(ok.map(f => Math.abs(f.mo || 0))), sh = s.heads.filter(h => h.t >= a && h.t <= b && h.k === 'shake').length;
      M.head = [clamp(1 - Math.abs(mo - .7) / 1.4 - sh * .1, 0, 1), 'Голова', mo < .3 ? 'застыл' : mo > 1.6 ? 'много суеты' : 'спокойно и живо'];
      const br = ME.blinkRate(a, b); if (br) M.blink = [clamp(1 - Math.max(0, Math.abs(br - 17) - 7) / 15, 0, 1), 'Моргание', Math.round(br) + ' в минуту'];
    }
    const W = { eye: 1.3, voice: 1.1, tempo: .9, pause: .9, filler: 1, face: .9, head: .6, blink: .5, price: 1.2 };
    const ks = Object.keys(M), total = Math.round(100 * ks.reduce((x, k) => x + M[k][0] * W[k], 0) / (ks.reduce((x, k) => x + W[k], 0) || 1));
    const TIP = { eye: 'Смотри в объектив, а не на экран: представь, что там глаза клиента. Особенно в начале и на цифрах.', voice: 'Добавь интонации: выделяй голосом главное слово в каждой фразе и опускай голос в конце утверждений.', tempo: 'Подстрой темп: 130–160 слов в минуту. Медленнее на главном, быстрее на деталях.', pause: 'Длинные зависания звучат как сомнение. Короткая пауза перед главным — сила, длинная посреди фразы — слабость.', filler: 'Меньше «ну, как бы, наверное». Вместо паразита — молчи полсекунды.', face: 'Больше живого лица: улыбнись в начале и на выгоде для клиента, расслабь брови.', head: 'Держи голову устойчиво: без застывания и без лишних покачиваний.', blink: 'Моргание выбивается из нормы — сделай вдох и замедлись.', price: 'Цену называй прямо в камеру, ровным голосом и без «наверное». После цифры — пауза и тишина.' };
    const tips = ks.sort((x, y) => M[x][0] - M[y][0]).filter(k => M[k][0] < .72).slice(0, 3).map(k => TIP[k]);
    this.n++; this.last = { total, M, ev: ev.sort((x, y) => x[0] - y[0]).slice(0, 12), tips, ws, a, b };
    const H = LS.get('mg-conf-hist', []); H.push({ at: Date.now(), scen: this.opt.scen, total, m: Object.fromEntries(Object.entries(M).map(([k, v]) => [k, +v[0].toFixed(2)])) }); LS.set('mg-conf-hist', H.slice(-60));
    big(`<div class="l">Уверенность · дубль ${this.n}</div><div class="v" style="color:${total >= 75 ? '#C8FF2E' : total >= 55 ? '#F5C451' : '#FF5C5C'}">${total}</div><div class="l">${total >= 80 ? 'железно' : total >= 65 ? 'уверенно' : total >= 50 ? 'есть над чем поработать' : 'пока неуверенно'}</div>`, true);
    ME.say(`${total} из ста. ${tips[0] || 'Отлично.'}`);
    const res = { k: 'res', title: `Дубль ${this.n}: ${total} из 100`, text: esc(tips[0] || 'Отлично держишься. Попробуй усложнить: сценарий «Ответ на дорого».'), btns: [['Ещё дубль', 'pri', () => { big(''); Q.steps.push(this.take()); Q.next(); }], ['Сменить сценарий', '', () => { big(''); this.intro(); }]] };
    const ci = Q.steps.indexOf(this.calc); if (ci >= 0) Q.steps[ci] = res; else Q.steps.push(res);
    if (Q.cur() === res) Q.render(); else { Q.i = Q.steps.indexOf(res) - 1; Q.next(); }
    this.render();
  },
  render() {
    const el = $('#cfRes'), R = this.last; if (!el || !R) return;
    const H = LS.get('mg-conf-hist', []).filter(h => h.scen === this.opt.scen).slice(-15);
    const best = Math.max(...H.map(h => h.total));
    el.innerHTML = `<div class="two"><div class="card"><div class="k">Дубль ${this.n} · ${esc(this.SC[this.opt.scen][0])}</div><div style="font:800 clamp(56px,10vw,88px)/1 var(--num);letter-spacing:-.06em;margin:6px 0;color:${R.total >= 75 ? 'var(--acT)' : R.total >= 55 ? '#F5C451' : 'var(--bad)'}">${R.total}</div><div class="k">${H.length > 1 ? `лучший результат ${best} · дублей ${H.length}` : 'первый дубль в этом сценарии'}</div></div>
      <div class="card" style="display:grid;place-items:center">${C.radar(Object.values(R.M).map(m => m[1].split(' ')[0]), Object.values(R.M).map(m => m[0]))}</div></div>
      <div class="sec card"><div class="k">Девять параметров</div>${C.bars(Object.values(R.M).map(m => [m[1], m[0], m[0] >= .72 ? 'var(--ac)' : m[0] >= .5 ? '#F5C451' : 'var(--bad)', m[2]]))}</div>
      ${R.tips.length ? `<div class="sec"><h3>Что исправить в следующем дубле</h3>${R.tips.map((t, i) => `<div class="tip" style="margin-top:8px"><small>${i + 1}</small>${esc(t)}</div>`).join('')}</div>` : ''}
      ${R.ev.length ? `<div class="sec"><h3>Слабые места</h3><div class="qs">${R.ev.map(e => `<div class="q" style="padding:10px 14px"><div><span class="k num">${fmtT(e[0] - R.a)}</span> ${esc(e[1])}</div></div>`).join('')}</div></div>` : ''}
      ${R.ws.length ? `<div class="sec"><h3>Что ты сказал</h3><div class="tx" style="font-size:15px">${R.ws.map(w => `<span style="${w.price && w.price.bad ? 'outline:2px solid var(--bad);border-radius:4px' : w.price ? 'outline:2px solid var(--ac);border-radius:4px' : ''}">${ME.markHTML(w.text)}</span>`).join(' ')}</div></div>` : ''}
      ${H.length > 1 ? `<div class="sec"><h3>Прогресс по дублям</h3><canvas class="ch" id="cfTL"></canvas></div>` : ''}`;
    if (H.length > 1) { const c = $('#cfTL'); C.lines(c, [{ pts: H.map((h, i) => [i, h.total / 100]), col: '#C8FF2E', w: 3, label: 'общий балл', fill: 'rgba(200,255,46,.12)' }, { pts: H.map((h, i) => [i, h.m.eye ?? 0]), col: cssv('--fg'), w: 1.5, label: 'взгляд' }, { pts: H.map((h, i) => [i, h.m.voice ?? 0]), col: '#F5C451', w: 1.5, label: 'голос' }], { t0: 0, t1: H.length - 1, noTime: true }); }
    saveHist({ kind: 'Уверенность', title: `${this.SC[this.opt.scen][0]} · ${R.total}/100`, sum: R.tips[0] || '' });
  },
  panel() { return `<div class="k">Уверенность</div><h2>Тренажёр питча</h2><p class="lead">Говоришь как перед клиентом — получаешь оценку, слабые места с секундами и словами, и задание на следующий дубль.</p><div class="card"><div class="k">Сейчас</div><div id="cfBars">${liveEmo()}</div></div><div class="sec" id="cfRes"></div>`; },
  tick() { const el = $('#cfBars'); if (el && (!this._b || performance.now() - this._b > 300)) { this._b = performance.now(); el.innerHTML = liveEmo(); } }
},

/* ---------- 0. Разбор минуты ---------- */
minute: {
  name: 'Разбор минуты', srcs: ['front', 'back'], stt: true,
  opt: LS.get('mg-min-opt', { len: 60, theme: 'self' }),
  TH: {
    self: ['Расскажи, как прошёл твой день', 'Что тебя сейчас больше всего беспокоит?', 'Чем ты по-настоящему гордишься?', 'Что бы ты изменил в себе, если бы мог?', 'О чём ты врёшь чаще всего?', 'Кому ты завидуешь — и почему?', 'Что ты никому не рассказываешь?', 'Каким ты будешь через пять лет?'],
    money: ['Сколько ты хочешь зарабатывать через год?', 'Ты доволен своим доходом сейчас?', 'Ты когда-нибудь занимал и не отдавал?', 'На что ты тратишь деньги, но стыдно признаться?', 'Твоё самое неудачное вложение?', 'Ты бы рискнул всем ради одной сделки?', 'Кто должен тебе денег?', 'Что для тебя значат деньги?'],
    love: ['Расскажи о человеке, который тебе важен', 'Когда ты последний раз ревновал?', 'Ты легко прощаешь?', 'Что тебя больше всего ранит в людях?', 'Ты говорил «люблю», не имея в виду?', 'Чего ты боишься в отношениях?', 'Кого ты до сих пор вспоминаешь?', 'Какой ты в ссоре?'],
    free: []
  },
  THN: { self: 'Про себя', money: 'Деньги и работа', love: 'Люди и отношения', free: 'Свободный рассказ, без вопросов' },
  idle() { idleGuide('Разбор минуты', 'Говоришь минуту в камеру, ведущий подкидывает вопросы. Потом — все моменты, где тебя «выдало» лицо, взгляд, голос или слово: с замедленным повтором, твоими словами и разбором.'); },
  intro() {
    const o = this.opt;
    sheet({ title: 'Разбор минуты', tag: 'Главный режим', sub: 'Ты просто говоришь. Система записывает каждое движение лица, взгляд, голос и слова. В конце показывает моменты, которые ты сам в себе не заметил, — в замедленном повторе.',
      roles: [{ k: 'self', t: 'Разбираю себя', d: 'Фронтальная камера, отвечай в камеру' }, { k: 'other', t: 'Разбираю другого', d: 'Основная камера на человека, он отвечает' }],
      extra: `<div class="two" style="margin:8px 0"><label class="k">Тема вопросов<select id="mnT" style="width:100%;margin-top:4px">${Object.entries(this.THN).map(([k, n]) => `<option value="${k}" ${k === o.theme ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label class="k">Длительность<select id="mnL" style="width:100%;margin-top:4px">${[60, 90, 120].map(n => `<option value="${n}" ${n === o.len ? 'selected' : ''}>${n} секунд</option>`).join('')}</select></label></div>`,
      need: ['лицо крупно, свет спереди', 'тихое место', ME.stt.ok ? 'субтитры включатся сами' : 'слова не распознаются в этом браузере — будет разбор лица и голоса'],
      steps: ['Проверка камеры', 'Норма лица: 5 секунд спокойно', 'Говоришь минуту: ведущий подкидывает вопросы каждые 12 секунд', 'Разбор: лента моментов, замедленный повтор каждого, твои слова в этот момент', 'Карточка для сторис'],
      cta: 'Понятно, начать',
      go: async r => { o.theme = $('#mnT').value; o.len = +$('#mnL').value; LS.set('mg-min-opt', o); this.role = r; X.FACES = 1; X.BODY = false; if (await camFor(r)) this.start(); } });
  },
  start() {
    this.cap = []; this.mom = []; this.segs = []; this.t1 = null; this.ev = null; this.cur = null; const r0 = $('#mnRes'); if (r0) r0.innerHTML = ''; const L = this.opt.len * 1000, th = this.TH[this.opt.theme] || [];
    const qs = th.length ? th.slice().sort(() => Math.random() - .5).slice(0, Math.max(3, Math.round(this.opt.len / 13))) : [];
    this.qs = qs;
    const self = this;
    Q.run([step.cam(), step.still(5, 'Норма лица', 'Сиди спокойно и смотри в камеру. Это точка отсчёта для всего разбора.'),
      { k: 'talk', title: 'Говори', tag: 'запись идёт', dur: L, okText: 'Время!',
        text: () => qs.length ? 'Отвечай на вопросы на экране вслух, развёрнуто. Можно уходить в сторону — главное говорить.' : 'Расскажи любую историю: о дне, о планах, о человеке. Главное — говорить.',
        say: qs.length ? 'Запись пошла. Первый вопрос.' : 'Запись пошла. Рассказывай.',
        enter() { self.recOn = true; self.t0 = now(); self.qi = -1; self.lastCap = 0; },
        tick(t) { self.capture(t); if (qs.length) { const qi = Math.min(qs.length - 1, Math.floor((t - self.t0) / (L / qs.length))); if (qi !== self.qi) self.nextQ(qi, t); } },
        live: t => `осталось ${Math.max(0, Math.ceil((L - (t - self.t0)) / 1000))} с${qs.length ? ` · вопрос ${self.qi + 1} из ${qs.length}` : ''} · моментов замечено: ${self.liveCount()}`,
        done(t) { self.recOn = false; if (self.cur) { self.cur.ta = t; } big(''); self.t1 = t; ME.stt.stop(); setTimeout(() => self.analyze(), 1200); } },
      { k: 'fin', title: 'Разбор готов', text: 'Нажимай на моменты в панели режима — каждый проиграется замедленно с разметкой и твоими словами.', btns: [['Ещё раз', 'pri', () => this.intro()], ['Карточка', '', () => { const el = $('#mnCard'); el && el.scrollIntoView({ behavior: 'smooth' }); }]] }]);
  },
  nextQ(qi, t) {
    if (this.cur) this.cur.ta = t;
    this.qi = qi; const q = this.qs[qi];
    this.cur = { kind: 'q', t0: t + Math.min(2500, 800 + q.length * 60), text: q }; S().segs.push(this.cur);
    big(`<div class="l">Вопрос ${qi + 1} из ${this.qs.length}</div><div class="v" style="font-size:clamp(18px,4vw,30px);line-height:1.15">${esc(q)}</div>`, true);
    ME.say(q);
  },
  liveCount() { const s = S(); if (!s) return 0; const a = this.t0 || 0; return s.micro.filter(m => m.t > a).length + s.heads.filter(h => h.t > a && h.k === 'shake').length + ME.stt.words.filter(w => w.t > a && w.m.hedge.length).length; },
  IDX: (() => { const set = new Set([468, 473]); for (const k of ['eyeA', 'eyeB', 'browA', 'browB', 'lipsO']) ME.CONT[k].forEach(i => set.add(i)); return [...set]; })(),
  capture(t) {
    if (!this.recOn || t - this.lastCap < 110) return; this.lastCap = t;
    const v = ME.vid; if (!v.videoWidth) return;
    const w = 360, h = Math.round(w * v.videoHeight / v.videoWidth);
    if (!this.cc) { this.cc = document.createElement('canvas'); }
    const c = this.cc; if (c.width !== w) { c.width = w; c.height = h; } const g = c.getContext('2d');
    g.save(); if (X.MIRROR) { g.translate(w, 0); g.scale(-1, 1); } g.drawImage(v, 0, 0, w, h); g.restore();
    const L = L0(), lm = L && L.lm.length > 473 ? this.IDX.map(i => [X.MIRROR ? 1 - L.lm[i].x : L.lm[i].x, L.lm[i].y]) : null;
    const rec = { t, lm, w, h }; this.cap.push(rec);
    c.toBlob(b => { rec.b = b; }, 'image/jpeg', .72);
  },
  runs(fr, cond, minMs, maxMs = 1e9) { const out = []; let a = null, last = null; for (const f of fr) { if (cond(f)) { if (a == null) a = f; last = f; } else if (a) { const d = last.t - a.t; if (d >= minMs && d <= maxMs) out.push({ a: a.t, b: last.t, fr: fr.filter(x => x.t >= a.t && x.t <= last.t) }); a = null; } } return out; },
  detect() {
    const s = S(), a = this.t0, b = this.t1, ev = [], fr = s.frames.filter(f => f.t >= a && f.t <= b && f.ok);
    const add = (t, kind, lane, label, str, part, mean_) => ev.push({ t, kind, lane, label, str, part, mean: mean_ });
    const EN = k => EMO.find(e => e[0] === k)[1].toLowerCase(), sec = ms => (ms / 1000).toFixed(1).replace('.', ',') + ' с';
    s.micro.filter(m => m.t >= a && m.t <= b).forEach(m => add(m.t - m.d / 2, 'micro', 'face', `Микровыражение: ${EN(m.k)} за ${sec(m.d)}`, NEG.has(m.k) ? 1 : .7, m.k === 'surprise' || m.k === 'fear' || m.k === 'sad' ? 'brows' : 'lips', NEG.has(m.k) ? 'Эмоция прорвалась быстрее, чем лицо успело её спрятать.' : 'Короткая вспышка эмоции — реакция на слово или мысль.'));
    const bl = s.blinks.filter(x => x.t >= a && x.t <= b); let skip = 0;
    bl.forEach((x, i) => { if (x.t < skip) return; const n = bl.filter(y => y.t >= x.t && y.t <= x.t + 2000).length; if (n >= 3) { add(x.t, 'blinkb', 'face', `Всплеск моргания: ${n} за 2 с`, .6, 'eyes', 'Так нервная система сбрасывает напряжение — часто сразу после сложного момента.'); skip = x.t + 2500; } });
    for (let i = 1; i < bl.length; i++) if (bl[i].t - bl[i - 1].t > 7000) add((bl[i].t + bl[i - 1].t) / 2, 'noblink', 'face', `Не моргал ${sec(bl[i].t - bl[i - 1].t)}`, .5, 'eyes', 'Мозг сосредоточен или контролирует себя — моргание подавлено.');
    this.runs(fr, f => f.av, 600).forEach(r => { const gx = mean(r.fr.map(f => f.gx)), gy = mean(r.fr.map(f => f.gy)); const dir = Math.abs(gx) > Math.abs(gy) * 1.2 ? (gx > 0 ? 'влево' : 'вправо') : gy < 0 ? 'вверх' : 'вниз'; add(r.a, 'gaze', 'gaze', `Отвёл взгляд ${dir} на ${sec(r.b - r.a)}`, Math.min(.8, .35 + (r.b - r.a) / 4000), 'eyes', dir === 'вниз' ? 'Взгляд вниз — уход в чувства или в неловкость.' : 'Взгляд ушёл — так ищут слова, вспоминают или избегают темы.'); });
    this.runs(fr, f => f.pr, 500).forEach(r => add(r.a, 'press', 'face', `Сжал губы на ${sec(r.b - r.a)}`, .5, 'lips', 'Сдерживание: что-то осталось несказанным.'));
    this.runs(fr, f => f.fs, 400).forEach(r => add(r.a, 'fake', 'face', 'Улыбка без участия глаз', .55, 'lips', 'Вежливая улыбка — эмоция для других, а не своя.'));
    this.runs(fr, f => f.du, 500).forEach(r => add(r.a, 'duch', 'face', 'Искренняя улыбка', .35, 'lips', 'Настоящая радость: работают и губы, и глаза.'));
    this.runs(fr, f => (f.bu || 0) > 2.2, 100, 800).forEach(r => add(r.a, 'brow', 'face', 'Вскинул брови', .5, 'brows', 'Удивление или акцент на слове.'));
    this.runs(fr, f => (f.kn || 0) > 1.8, 500).forEach(r => add(r.a, 'knit', 'face', `Свёл брови на ${sec(r.b - r.a)}`, .45, 'brows', 'Сосредоточенность или внутреннее несогласие.'));
    s.heads.filter(h => h.t >= a && h.t <= b).forEach(h => add(h.t - 600, h.k, 'face', h.k === 'shake' ? 'Покачал головой «нет»' : 'Кивнул', h.k === 'shake' ? .6 : .25, 'head', h.k === 'shake' ? 'Голова сказала «нет» — сравни со словами в этот момент.' : 'Согласие с собой или с вопросом.'));
    const bp = s.basePitch || median(fr.filter(f => f.pi).map(f => f.pi));
    if (bp) this.runs(s.frames.filter(f => f.t >= a && f.t <= b), f => f.pi && f.pi > bp * 1.15, 400).forEach(r => add(r.a, 'pitch', 'voice', 'Голос выше обычного', .5, 'lips', 'Волнение уходит в голос: связки напрягаются.'));
    s.segs.filter(x => x.kind === 'q' && x.t0 >= a).forEach(x => { ME.scoreSeg(x); if (x.lat > 2200) add(x.t0 + 300, 'pause', 'voice', `Пауза ${sec(x.lat)} перед ответом`, .6, 'eyes', 'Вопрос задел — понадобилось время собраться.'); });
    ME.stt.words.filter(w => w.t >= a && w.t0 <= b).forEach(w => { w.m.hedge.forEach(hd => add(w.t0, 'hedge', 'words', `Сказал «${hd}»`, .6, 'lips', 'Оговорка-страховка: так усиливают слова, в которых сами не до конца уверены.')); if (w.m.filler >= 3) add(w.t0, 'filler', 'words', 'Много слов-паразитов', .3, 'lips', 'Поиск слов — мысль ещё не собрана.'); });
    const st = fr.filter(f => f.st != null).sort((x, y) => y.st - x.st), pk = [];
    for (const f of st) { if (pk.length >= 2) break; if (!pk.some(p => Math.abs(p - f.t) < 6000)) pk.push(f.t); }
    pk.forEach(t => add(t, 'stress', 'face', 'Пик напряжения лица', .45, 'brows', 'Самый напряжённый момент — посмотри, о чём ты говорил.'));
    ev.sort((x, y) => x.t - y.t);
    const mom = [];
    for (const e of ev) { const m = mom[mom.length - 1]; if (m && e.t - m.t < 1200) { m.ev.push(e); m.str += e.str * .6; } else mom.push({ t: e.t, ev: [e], str: e.str }); }
    mom.forEach(m => { m.ev.sort((x, y) => y.str - x.str); m.top = m.ev[0]; m.words = ME.stt.words.filter(w => w.t0 <= m.t + 1800 && w.t >= m.t - 1800).map(w => w.text).join(' '); m.q = s.segs.filter(x => x.kind === 'q' && x.t0 - 2500 <= m.t).pop(); });
    this.ev = ev;
    return mom.sort((x, y) => y.str - x.str).slice(0, 12).sort((x, y) => x.t - y.t).map((m, i) => Object.assign(m, { i }));
  },
  metrics() {
    const s = S(), a = this.t0, b = this.t1, all = s.frames.filter(f => f.t >= a && f.t <= b), fr = all.filter(f => f.ok && f.e), dur = Math.max(1, (b - a) / 1000), M = { dur };
    const runs = this.runs.bind(this);
    M.val = fr.map(f => [f.t, f.e[0] + .5 * f.e[1] - .8 * (f.e[2] + f.e[3] + f.e[4] + f.e[5] + f.e[6])]);
    M.duch = runs(fr, f => f.du, 500); M.fake = runs(fr, f => f.fs, 400);
    M.sinc = M.duch.length + M.fake.length ? M.duch.length / (M.duch.length + M.fake.length) : null;
    M.tension = clamp(mean(fr.map(f => f.st || 0)) * 1.6, 0, 1);
    M.expr = clamp(mean(EMO.slice(0, 7).map((_, i) => sd(fr.map(f => f.e[i])))) * 6, 0, 1);
    M.eye = 1 - mean(fr.map(f => f.av || 0));
    const dirs = { 'влево': 0, 'вправо': 0, 'вверх': 0, 'вниз': 0 }; runs(fr, f => f.av, 600).forEach(r => { const gx = mean(r.fr.map(f => f.gx)), gy = mean(r.fr.map(f => f.gy)); dirs[Math.abs(gx) > Math.abs(gy) * 1.2 ? (gx > 0 ? 'влево' : 'вправо') : gy < 0 ? 'вверх' : 'вниз']++; }); M.dirs = dirs;
    M.blinkW = []; for (let t = a; t < b; t += 10000) M.blinkW.push([t, s.blinks.filter(x => x.t >= t && x.t < t + 10000).length * 6]);
    M.blinkRate = s.blinks.filter(x => x.t >= a && x.t <= b).length / (dur / 60);
    const pv = all.filter(f => f.pi).map(f => f.pi); M.pitch = all.filter(f => f.pi).map(f => [f.t, f.pi]);
    if (pv.length > 15) { const so = pv.slice().sort((x, y) => x - y); M.p10 = so[Math.floor(so.length * .1)]; M.p90 = so[Math.floor(so.length * .9)]; M.mono = sd(pv) / (median(pv) || 1); M.pmed = median(pv); }
    M.speak = all.length ? all.filter(f => f.v).length / all.length : 0;
    const U = s.utt.filter(u => u.t1 >= a && u.t0 <= b); M.pauses = []; for (let i = 1; i < U.length; i++) { const gp = U[i].t0 - U[i - 1].t1; if (gp > 1200) M.pauses.push([U[i - 1].t1, gp]); }
    const ws = ME.stt.words.filter(w => w.t >= a && w.t0 <= b + 1500); M.ws = ws; M.A = ws.length ? ME.lingSum(ws) : null; M.wpm = M.A ? M.A.n / (dur / 60) : null;
    const STOP = new Set('и в во не что он на я с со как а то все она так его но да ты к у же вы за бы по только ее мне было вот от меня еще нет о из ему теперь когда даже ну вдруг ли если уже или ни быть был него до вас нибудь опять уж вам ведь там потом себя ничего ей может они тут где есть надо ней для мы тебя их чем была сам чтоб без будто чего раз тоже себе под будет ж тогда кто этот того потому этого какой совсем ним здесь этом один почти мой тем чтобы нее сейчас были куда зачем всех никогда можно при наконец два об другой хоть после над больше тот через эти нас про всего них какая много разве три эту моя впрочем хорошо свою этой перед иногда лучше чуть том нельзя такой им более всегда конечно всю между это как бы просто очень типа короче вообще то есть там вот ещё'.split(' '));
    const fq = {}; ME.tokens(ws.map(w => w.text).join(' ')).forEach(w => { if (w.length > 2 && !STOP.has(w)) fq[w] = (fq[w] || 0) + 1; }); M.top = Object.entries(fq).sort((x, y) => y[1] - x[1]).slice(0, 18);
    const POS = /(хорош|отличн|люблю|рад|нрав|класс|счаст|кайф|супер|прекрасн|доволен|довольн|уверен|конечно|обожаю)/, NEGW = /(плохо|страшн|боюсь|ненави|грустн|устал|тяжел|бесит|злюсь|обидн|стыдн)/;
    let chk = 0, inc = []; ws.forEach(w => { const tx = w.text.toLowerCase(), win = fr.filter(f => f.t >= w.t0 - 300 && f.t <= w.t + 500); if (!win.length) return; const v = mean(win.map(f => f.e[0] + .5 * f.e[1] - .8 * (f.e[2] + f.e[3] + f.e[4] + f.e[5] + f.e[6]))), hd = s.heads.filter(h => h.t >= w.t0 - 300 && h.t <= w.t + 800);
      if (POS.test(tx)) { chk++; if (v < -.08 || hd.some(h => h.k === 'shake')) inc.push([w.t0, w.text, 'слова позитивные, а лицо — нет']); }
      else if (NEGW.test(tx)) { chk++; if (v > .35) inc.push([w.t0, w.text, 'о неприятном — с улыбкой']); }
      if (/\b(да|конечно|согласен|согласна)\b/.test(tx) && hd.some(h => h.k === 'shake')) { chk++; inc.push([w.t0, w.text, '«да» словами, «нет» головой']); }
      if (/\bнет\b/.test(tx) && hd.some(h => h.k === 'nod')) { chk++; inc.push([w.t0, w.text, '«нет» словами, кивок головой']); } });
    M.congr = chk ? clamp(1 - inc.length / chk, 0, 1) : null; M.inc = inc;
    const th = [0, 1, 2].map(k => { const x0 = a + k * (b - a) / 3, x1 = x0 + (b - a) / 3, w = fr.filter(f => f.t >= x0 && f.t < x1), aw = all.filter(f => f.t >= x0 && f.t < x1); return { expr: w.length ? clamp(mean(EMO.slice(0, 7).map((_, i) => sd(w.map(f => f.e[i])))) * 6, 0, 1) : 0, st: w.length ? clamp(mean(w.map(f => f.st || 0)) * 1.6, 0, 1) : 0, voice: aw.length ? clamp(mean(aw.map(f => f.rms || 0)) * 12, 0, 1) : 0, eye: w.length ? 1 - mean(w.map(f => f.av || 0)) : 0 }; }); M.thirds = th;
    M.hr = s.hr.filter(h => h[0] >= a && h[0] <= b);
    const pk = []; fr.slice().sort((x, y) => (y.st || 0) - (x.st || 0)).forEach(f => { if (pk.length < 3 && !pk.some(p => Math.abs(p - f.t) < 6000)) pk.push(f.t); });
    M.trig = pk.map(t => ({ t, words: ws.filter(w => w.t0 <= t + 3000 && w.t >= t - 3000).map(w => w.text).join(' '), q: s.segs.filter(x => x.kind === 'q' && x.t0 - 2500 <= t).pop() }));
    const g = ME.geoAvg(s); M.port = g ? portrait(g) : null;
    M.prof = profile(s);
    return M;
  },
  analyze() {
    const s = S(); if (!s || !this.t1) return;
    this.mom = this.detect(); const M = this.M = this.metrics(), P = M.prof;
    const qs = s.segs.filter(x => x.kind === 'q' && x.t0 >= this.t0 && x.p != null);
    const H = LS.get('mg-min-hist', []), prev = H[H.length - 1];
    const cur = { at: Date.now(), mom: this.mom.length, sinc: M.sinc, ten: M.tension, eye: M.eye, expr: M.expr, congr: M.congr, wpm: M.wpm };
    H.push(cur); LS.set('mg-min-hist', H.slice(-30));
    const el = $('#mnRes'); if (!el) return;
    const CH = this.chapters(M, qs, P, prev, H);
    this.CH = CH;
    el.innerHTML = `<div class="filmbar"><button class="pri" id="fmPlay">▶ Смотреть разбор как фильм</button><button id="fmAll">Показать всё сразу</button><span class="k">${CH.length} глав · ~${Math.round(CH.length * 6 / 60 + .5)} мин</span></div>` + CH.map((c, i) => `<section class="fb" id="fb${i}"><div class="fbh"><span class="fbn num">${String(i + 1).padStart(2, '0')}</span><div><div class="k">${esc(c.k)}</div><h3>${c.t}</h3></div></div>${c.h}${c.m ? `<div class="mean"><small>что это значит</small>${c.m}</div>` : ''}${c.a && c.a.length ? `<div class="apply"><small>как применить</small><ul>${c.a.filter(Boolean).map(x => `<li>${x}</li>`).join('')}</ul></div>` : ''}</section>`).join('');
    this.bindRes(el);
    const hd = document.querySelector('header.top'); if (hd) document.documentElement.style.setProperty('--toph', hd.offsetHeight + 'px');
    const bl = [...el.querySelectorAll('.fb')];
    bl.forEach((x, i) => setTimeout(() => { x.classList.add('on'); if (i === 3) { this.charts(); this.thumbs(); } }, 250 + i * 450));
    setTimeout(() => { this.charts(); this.thumbs(); if (P) showCard(P, 'Разбор минуты · моментов: ' + this.mom.length, $('#mnCard')); }, 300 + bl.length * 450);
    $('#fmAll').onclick = () => { this.film(false); bl.forEach(x => x.classList.add('on')); this.charts(); this.thumbs(); };
    $('#fmPlay').onclick = () => this.film(!this.filmOn);
    saveHist({ kind: 'Разбор минуты', title: this.mom.length + ' моментов', sum: CH[0].say || '' });
    ME.say(`Разбор готов. ${CH.length} глав. Нажми «смотреть как фильм», и я проведу тебя по ним.`);
  },
  async film(on) {
    this.filmOn = on; const b = $('#fmPlay'); if (b) b.textContent = on ? '■ Остановить фильм' : '▶ Смотреть разбор как фильм';
    if (!on) { try { speechSynthesis.cancel(); } catch (e) {} document.querySelectorAll('.fb.focus').forEach(x => x.classList.remove('focus')); return; }
    const tok = this.ftok = Symbol();
    for (let i = 0; i < this.CH.length; i++) {
      if (this.ftok !== tok || !this.filmOn) return;
      const el = $('#fb' + i); if (!el) return; el.classList.add('on'); document.querySelectorAll('.fb.focus').forEach(x => x.classList.remove('focus')); el.classList.add('focus');
      el.scrollIntoView({ behavior: 'smooth', block: 'start' }); if (i === 3) { this.charts(); this.thumbs(); }
      const t0 = performance.now(); await ME.sayP(this.CH[i].say || this.CH[i].t.replace(/<[^>]+>/g, ''));
      const left = 3200 - (performance.now() - t0); if (left > 0) await new Promise(r => setTimeout(r, left));
    }
    this.film(false);
  },
  bindRes(el) {
    el.querySelectorAll('[data-mm]').forEach(b => b.onclick = () => this.play(this.mom[+b.dataset.mm]));
    el.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { this.sp = +b.dataset.sp; el.querySelectorAll('[data-sp]').forEach(x => x.classList.toggle('on', x === b)); if (this.curM) this.play(this.curM); });
    const re = $('#rpRe'); if (re) re.onclick = () => this.curM && this.play(this.curM);
    const sv = $('#rpSave'); if (sv) sv.onclick = () => this.curM && this.play(this.curM, true);
    el.querySelectorAll('[data-jt]').forEach(b => b.onclick = () => { const t = +b.dataset.jt; const m = this.mom.slice().sort((x, y) => Math.abs(x.t - t) - Math.abs(y.t - t))[0]; this.play(m && Math.abs(m.t - t) < 2500 ? m : { t, top: { label: 'Момент ' + fmtT(t - this.t0), mean: '', part: '' }, ev: [], words: '' }); });
    const tl = $('#mnTL'); if (tl) tl.onclick = e => { const r = e.target.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, t = this.t0 + x * (this.t1 - this.t0); const m = this.mom.slice().sort((p, q) => Math.abs(p.t - t) - Math.abs(q.t - t))[0]; if (m) this.play(m); };
  },
  chapters(M, qs, P, prev, H) {
    const a = this.t0, b = this.t1, D = b - a, X = (t, w) => (t - a) / D * w, E = esc, AC = '#C8FF2E', BAD = '#FF5C5C', WARM = '#F5C451';
    const mob = innerWidth < 640, FS = mob ? 1.55 : 1;
    const sv = (w, h, body, lbl) => `<svg viewBox="0 0 ${w} ${h}" class="viz" role="img" aria-label="${lbl || ''}">${body}</svg>`;
    const tx = (x, y, s, fs = 12, an = 'middle', fw = 600, op = .7, fill = 'currentColor') => `<text x="${x}" y="${y}" font-size="${(fs * FS).toFixed(1)}" text-anchor="${an}" font-weight="${fw}" fill="${fill}" fill-opacity="${op}" dominant-baseline="central">${s}</text>`;
    const ring = (cx, cy, r, v, col, lab, val) => { const a2 = clamp(v || 0, 0, .999) * Math.PI * 2, x2 = cx + Math.sin(a2) * r, y2 = cy - Math.cos(a2) * r; return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="currentColor" stroke-opacity=".1" stroke-width="10"/>${v ? `<path d="M${cx} ${cy - r} A${r} ${r} 0 ${a2 > Math.PI ? 1 : 0} 1 ${x2} ${y2}" fill="none" stroke="${col}" stroke-width="10" stroke-linecap="round"/>` : ''}${tx(cx, cy - 4, val, 22, 'middle', 800, 1)}${tx(cx, cy + r + 18, lab, 12, 'middle', 600, .65)}`; };
    const qMarks = (w, h) => qs.map((q, i) => `<line x1="${X(q.t0, w)}" y1="10" x2="${X(q.t0, w)}" y2="${h - 18}" stroke="currentColor" stroke-opacity=".18" stroke-dasharray="3 4"/>${tx(X(q.t0, w) + 4, 14, 'В' + (i + 1), 10, 'start', 700, .5)}`).join('');
    const pathOf = (pts, w, h, y0, y1) => pts.map((p, i) => (i ? 'L' : 'M') + X(p[0], w).toFixed(1) + ' ' + (h - 20 - (clamp(p[1], y0, y1) - y0) / (y1 - y0) * (h - 40)).toFixed(1)).join(' ');
    const smooth = (pts, k = 8) => pts.map((p, i) => [p[0], mean(pts.slice(Math.max(0, i - k), i + k + 1).map(x => x[1]))]);
    const pc = v => v == null ? '—' : pct(v) + '%', CH = [];
    const typ = P ? P.type : ['—', ''], open = M.expr, sinc = M.sinc;
    // 1. Обложка
    CH.push({ k: 'твоя минута', t: `${E(typ[0])}<span class="mu"> · ${this.mom.length} моментов</span>`, say: `Твой тип реакций — ${typ[0]}. Я нашёл ${this.mom.length} моментов, где лицо, взгляд, голос или слово сказали больше, чем ты планировал.`,
      h: (mob ? sv(360, 330, ring(90, 70, 46, open, AC, 'открытость', pc(open)) + ring(270, 70, 46, sinc ?? 0, AC, 'искренность', pc(sinc)) + ring(90, 230, 46, M.tension, BAD, 'напряжение', pc(M.tension)) + ring(270, 230, 46, M.eye, '#5CC8FF', 'взгляд', pc(M.eye)), 'Четыре главных показателя') : sv(640, 170, ring(80, 78, 52, open, AC, 'открытость', pc(open)) + ring(240, 78, 52, sinc ?? 0, AC, 'искренность улыбки', pc(sinc)) + ring(400, 78, 52, M.tension, BAD, 'напряжение', pc(M.tension)) + ring(560, 78, 52, M.eye, '#5CC8FF', 'взгляд в камеру', pc(M.eye)), 'Четыре главных показателя')) + `<p class="lead">${E(typ[1])}</p>`,
      m: `Четыре кольца — это сжатая формула твоей минуты. Открытость показывает, насколько эмоции видны на лице. Искренность — доля настоящих улыбок среди всех. Напряжение — фон лица. Взгляд — сколько времени ты держал контакт.` });
    // 2. Эмоциональная дуга
    if (M.val.length > 20) { const sm = smooth(M.val, 10), mx = sm.reduce((p, c) => c[1] > p[1] ? c : p), mn = sm.reduce((p, c) => c[1] < p[1] ? c : p), W = 640, Hh = 200, y = v => Hh - 20 - (clamp(v, -.6, .8) + .6) / 1.4 * (Hh - 40);
      const pos = sm.map(p => [p[0], Math.max(0, p[1])]), neg = sm.map(p => [p[0], Math.min(0, p[1])]);
      const area = (pts) => pathOf(pts, W, Hh, -.6, .8) + ` L${X(pts[pts.length - 1][0], W)} ${y(0)} L${X(pts[0][0], W)} ${y(0)}Z`;
      CH.push({ k: 'эмоциональная дуга', t: 'Как менялось твоё состояние', say: `Вот твоя эмоциональная дуга. Самый светлый момент на ${Math.round((mx[0] - a) / 1000)}-й секунде, самый тяжёлый — на ${Math.round((mn[0] - a) / 1000)}-й.`,
        h: sv(W, Hh, qMarks(W, Hh) + `<line x1="0" y1="${y(0)}" x2="${W}" y2="${y(0)}" stroke="currentColor" stroke-opacity=".25"/><path d="${area(pos)}" fill="${AC}" fill-opacity=".25"/><path d="${area(neg)}" fill="${BAD}" fill-opacity=".25"/><path d="${pathOf(sm, W, Hh, -.6, .8)}" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="${X(mx[0], W)}" cy="${y(mx[1])}" r="7" fill="${AC}"/>${tx(X(mx[0], W), y(mx[1]) - 16, 'пик ' + fmtT(mx[0] - a), 11, 'middle', 700, .9)}<circle cx="${X(mn[0], W)}" cy="${y(mn[1])}" r="7" fill="${BAD}"/>${tx(X(mn[0], W), y(mn[1]) + 16, 'спад ' + fmtT(mn[0] - a), 11, 'middle', 700, .9)}${tx(4, y(.6), 'светло', 10, 'start', 600, .5)}${tx(4, y(-.45), 'тяжело', 10, 'start', 600, .5)}`, 'Эмоциональная дуга'),
        m: `Выше линии — радость и интерес, ниже — страх, гнев, грусть, напряжение. ${mx[1] - mn[1] > .5 ? 'Амплитуда большая: ты проживаешь разговор, эмоции не прячутся.' : 'Амплитуда небольшая: ты держишь ровный фон — это контроль, но и меньше живости для собеседника.'}`,
        a: [`Посмотри, о чём ты говорил на ${fmtT(mx[0] - a)} — это твоя «зажигающая» тема. Используй её в начале встреч и эфиров.`, `Спад на ${fmtT(mn[0] - a)} — точка, которую стоит прожить или проговорить отдельно.`] }); }
    // 3. Что задело
    if (qs.length) { const W = 640, rh = 46, Hh = qs.length * rh + 10, mxl = Math.max(1, ...qs.map(q => q.lat || 0));
      const rows = qs.map((q, i) => { const y0 = 8 + i * rh, col = q.p > .6 ? BAD : q.p > .38 ? WARM : AC; return `${tx(0, y0 + 10, E(q.text.length > 46 ? q.text.slice(0, 45) + '…' : q.text), 13, 'start', 700, .9)}<rect x="0" y="${y0 + 22}" width="420" height="12" rx="6" fill="currentColor" fill-opacity=".08"/><rect x="0" y="${y0 + 22}" width="${Math.max(6, q.p * 420)}" height="12" rx="6" fill="${col}"/>${tx(432, y0 + 28, pct(q.p) + '%', 13, 'start', 800, 1)}${q.lat != null ? tx(500, y0 + 28, '⏱ ' + (q.lat / 1000).toFixed(1) + ' с', 12, 'start', 600, .6) : ''}`; }).join('');
      const hot = qs.slice().sort((x, y) => y.p - x.p)[0];
      CH.push({ k: 'что задело', t: `Сильнее всего — «${E(hot.text)}»`, say: `Сильнее всего тебя задел вопрос: ${hot.text}. ${pct(hot.p)} процентов отклонения от твоей нормы.`, h: `<div class="qbars">${qs.map(q => { const col = q.p > .6 ? BAD : q.p > .38 ? WARM : AC; return `<div class="qb"><div class="qt">${E(q.text)}</div><div class="qr"><div class="qtrack"><i style="width:${Math.max(3, pct(q.p))}%;background:${col}"></i></div><b class="num">${pct(q.p)}%</b>${q.lat != null ? `<span class="k num">⏱ ${(q.lat / 1000).toFixed(1)} с</span>` : ''}</div></div>`; }).join('')}</div>` + `<p>${E(hot.text)}: ${hot.top && hot.top.length ? 'выдало — ' + hot.top.map(k => FACT[k][1].toLowerCase()).join(', ') : 'небольшие отклонения'}.</p>`,
        m: 'Процент — насколько ответ отличался от твоей нормы, снятой в начале. Высокий процент — не обязательно ложь: это значит, что тема живая, задевает, требует усилия.', a: [`Тема «${E(hot.text)}» — точка роста. Проговори её с близким или запиши мысли — напряжение уходит, когда тема названа.`, 'Время до ответа (⏱) больше 2 секунд — признак, что ответ ты собирал, а не доставал готовым.'] }); }
    // 4. Моменты + повтор
    CH.push({ k: 'ключевые моменты', t: `${this.mom.length} моментов, которые ты не заметил`, say: `Теперь ключевые моменты. Нажми на любой — он проиграется в замедлении с разметкой лица.`,
      h: `<canvas class="ch" id="mnTL" style="height:200px;cursor:pointer"></canvas><p class="k" style="margin:6px 0 10px">Дорожки: лицо, взгляд, голос, слова. Нажми на точку — проиграется момент.</p><div id="mnPlay"><div class="card" style="padding:10px"><canvas id="rpC" style="width:100%;border-radius:14px;background:#000;display:block"></canvas><div id="rpCap" style="margin-top:8px;min-height:3em"></div><div class="row" style="margin-top:6px"><span class="k">Скорость:</span>${[.25, .5, 1].map(v => `<button data-sp="${v}" class="${v === (this.sp || .25) ? 'on' : ''}" style="min-height:34px;font-size:13px">${v === 1 ? '1×' : v === .5 ? '½×' : '¼×'}</button>`).join('')}<button id="rpRe" style="min-height:34px;font-size:13px">↻ Повтор</button>${typeof MediaRecorder !== 'undefined' ? '<button id="rpSave" style="min-height:34px;font-size:13px">Сохранить момент как видео</button>' : ''}</div></div></div><div class="qs" id="mnList" style="margin-top:10px">${this.mom.map(m => this.card(m)).join('') || '<p class="k">Явных моментов не найдено — ты был удивительно ровным.</p>'}</div>` });
    // 5. Улыбка
    { const n1 = M.duch.length, n2 = M.fake.length, tot = n1 + n2, ang = tot ? n1 / tot : 0, R = 62, c = 2 * Math.PI * R, longest = Math.max(0, ...M.duch.map(r => r.b - r.a));
      CH.push({ k: 'улыбка', t: tot ? `${n1} настоящих из ${tot}` : 'Улыбок почти не было', say: tot ? `Улыбки: ${n1} настоящих и ${n2} вежливых. Искренность ${pct(ang)} процентов.` : 'Улыбок почти не было — лицо держало серьёзность.',
        h: `<div class="two" style="align-items:center">` + sv(180, 170, `<circle cx="90" cy="85" r="${R}" fill="none" stroke="${WARM}" stroke-opacity="${tot ? .8 : .15}" stroke-width="22"/>${tot ? `<circle cx="90" cy="85" r="${R}" fill="none" stroke="${AC}" stroke-width="22" stroke-dasharray="${ang * c} ${c}" transform="rotate(-90 90 85)"/>` : ''}${tx(90, 85, pc(tot ? ang : null), 22, 'middle', 800, 1)}`.replace('',''), 'Искренность улыбки'),
        m: 'Настоящая улыбка (её называют улыбкой Дюшена) поднимает щёки и собирает морщинки у глаз — её трудно подделать. Вежливая работает только губами. Люди считывают разницу за долю секунды, даже не осознавая.',
        a: [ang < .5 && tot ? 'Вежливых улыбок больше настоящих — перед встречей вспомни что-то реально смешное: глаза включатся сами.' : 'Твоя улыбка искренняя — используй её в начале разговора, это самый быстрый способ расположить.', 'Улыбайся после того, как человек договорил, а не во время — так улыбка читается как реакция на него.'] }); }
    // 6. Взгляд
    { const g = (S().gaze || []).slice(), tot = g.reduce((x, y) => x + y, 0) || 1, nm = ['↖', '↑', '↗', '←', '•', '→', '↙', '↓', '↘'], top = Object.entries(M.dirs).sort((x, y) => y[1] - x[1])[0];
      let cells = ''; g.forEach((v, i) => { const r = Math.floor(i / 3), c = i % 3, f = v / tot; cells += `<rect x="${20 + c * 62}" y="${12 + r * 50}" width="56" height="44" rx="10" fill="${AC}" fill-opacity="${.06 + f * .94}"/>${tx(48 + c * 62, 34 + r * 50, nm[i] + ' ' + pct(f), 12, 'middle', 700, f > .45 ? 1 : .8, f > .45 ? '#0B0B0D' : 'currentColor')}`; });
      const bars = Object.entries(M.dirs).map(([k, v], i) => { const mxv = Math.max(1, ...Object.values(M.dirs)); return `${tx(260, 26 + i * 30, k, 13, 'start', 700, .85)}<rect x="330" y="${18 + i * 30}" width="230" height="14" rx="7" fill="currentColor" fill-opacity=".08"/><rect x="330" y="${18 + i * 30}" width="${Math.max(4, v / mxv * 230)}" height="14" rx="7" fill="#5CC8FF"/>${tx(570, 26 + i * 30, v, 12, 'start', 700, .8)}`; }).join('');
      CH.push({ k: 'взгляд', t: `Контакт ${pc(M.eye)} времени`, say: `Взгляд. Ты держал контакт ${pct(M.eye)} процентов времени, а когда уходил — чаще всего ${top[1] ? top[0] : 'никуда'}.`,
        h: `<div class="two" style="align-items:center">${sv(230, 175, cells, 'Карта взгляда')}<div>${Object.entries(M.dirs).map(([k, v]) => { const mxv = Math.max(1, ...Object.values(M.dirs)); return `<div class="qr" style="margin:6px 0"><span style="min-width:62px">${k}</span><div class="qtrack"><i style="width:${Math.max(3, v / mxv * 100)}%;background:#5CC8FF"></i></div><b class="num">${v}</b></div>`; }).join('')}<div class="k">куда уходил взгляд, раз</div></div></div>`,
        m: `Слева — где был взгляд всю минуту (от лица смотрящего), справа — куда он уходил, когда покидал камеру. ${M.eye > .75 ? 'Контакт сильный — это читается как уверенность и интерес.' : M.eye > .5 ? 'Контакт средний: ты то с собеседником, то в себе.' : 'Взгляд часто уходит — собеседник может считать это как неуверенность или скрытность, даже если ты просто думаешь.'} Направление ухода — твоя личная привычка «думать глазами»; универсального правила «вверх-вправо = ложь» нет.`,
        a: ['На ключевых фразах — цифра, цена, обещание — смотри прямо в камеру или в глаза.', top[1] ? `Ты уходишь взглядом ${top[0]}. Знай это о себе: в переговорах делай паузу и возвращай взгляд перед ответом.` : ''] }); }
    // 7. Моргание
    if (M.blinkW.length > 1) { const W = 640, Hh = 160, mx = Math.max(40, ...M.blinkW.map(x => x[1])), y = v => Hh - 22 - v / mx * (Hh - 44), bw = (W - 20) / M.blinkW.length;
      const bars = M.blinkW.map((p, i) => `<rect x="${12 + i * bw}" y="${y(p[1])}" width="${bw - 8}" height="${Hh - 22 - y(p[1])}" rx="8" fill="${p[1] > 26 ? WARM : p[1] < 8 ? '#5CC8FF' : AC}"/>${tx(12 + i * bw + (bw - 8) / 2, Hh - 10, fmtT(p[0] - a), 10, 'middle', 600, .5)}`).join('');
      CH.push({ k: 'моргание и концентрация', t: `${Math.round(M.blinkRate)} в минуту`, say: `Моргание: ${Math.round(M.blinkRate)} раз в минуту. Норма в покое — 15–20.`,
        h: sv(W, Hh, `<rect x="0" y="${y(20)}" width="${W}" height="${y(15) - y(20)}" fill="currentColor" fill-opacity=".07"/>${tx(W - 4, y(17.5), 'норма 15–20', 10, 'end', 600, .5)}` + bars, 'Моргание по отрезкам'),
        m: `Жёлтые столбики — моргание чаще 26 в минуту: волнение, сброс напряжения. Голубые — реже 8: глубокая концентрация или самоконтроль, мозг занят. Исследования показывают: во время сложного ответа моргание подавляется, а сразу после — всплеск.`,
        a: [M.blinkRate > 26 ? 'Частое моргание — сигнал волнения. Перед важной фразой медленный выдох через рот: частота упадёт.' : M.blinkRate < 10 ? 'Ты почти не моргал — много контроля. Расслабь лоб и брови, это смягчит взгляд.' : 'Моргание в норме — ты спокоен.'] }); }
    // 8. Голос
    if (M.pitch.length > 15) { const W = 640, Hh = 180, sm = smooth(M.pitch, 4), y0 = M.p10 * .85, y1 = M.p90 * 1.15;
      CH.push({ k: 'голос', t: M.mono < .05 ? 'Голос ровный, почти монотонный' : M.mono > .2 ? 'Голос очень подвижный' : 'Живая интонация', say: `Голос. Диапазон от ${Math.round(M.p10)} до ${Math.round(M.p90)} герц. ${M.mono < .05 ? 'Интонация ровная.' : 'Интонация живая.'}`,
        h: sv(W, Hh, qMarks(W, Hh) + `<path d="${pathOf(sm, W, Hh, y0, y1)}" fill="none" stroke="${WARM}" stroke-width="2.2"/>${M.pauses.map(p => `<rect x="${X(p[0], W)}" y="${Hh - 18}" width="${Math.max(3, p[1] / D * W)}" height="8" rx="4" fill="${BAD}" fill-opacity=".7"/>`).join('')}${tx(4, 26, Math.round(y1) + ' Гц', 10, 'start', 600, .5)}${tx(4, Hh - 30, Math.round(y0) + ' Гц', 10, 'start', 600, .5)}`, 'Мелодия голоса') + `<div class="meters" style="margin-top:6px"><div class="m"><small>Диапазон</small><b>${Math.round(M.p10)}–${Math.round(M.p90)}</b><em>Гц</em></div><div class="m"><small>Интонация</small><b>${pct(clamp(M.mono / .15, 0, 1))}%</b><em>подвижность</em></div><div class="m"><small>Говорил</small><b>${pct(M.speak)}%</b><em>времени</em></div><div class="m"><small>Паузы</small><b>${M.pauses.length}</b><em>длиннее 1,2 с</em></div>${M.wpm ? `<div class="m"><small>Темп</small><b>${Math.round(M.wpm)}</b><em>слов в минуту</em></div>` : ''}</div>`,
        m: `Линия — мелодия твоего голоса, красные метки внизу — паузы. Ровная мелодия звучит спокойно, но удерживает внимание хуже; подвижная — живо и убедительно. Темп 130–160 слов в минуту воспринимается как уверенный.`,
        a: [M.mono < .06 ? 'Выделяй голосом одно ключевое слово в каждой фразе — монотонность исчезнет.' : 'Интонация живая — сохрани её, особенно в начале разговора.', M.pauses.length > 3 ? 'Длинные паузы посреди мысли читаются как неуверенность. Пауза перед главным — сила, пауза посреди фразы — слабость.' : '', M.wpm && M.wpm > 175 ? 'Ты говоришь быстро — замедлись на важном, иначе его пропустят.' : M.wpm && M.wpm < 110 ? 'Темп медленный — добавь энергии в начале фраз.' : ''] }); }
    // 9. Слова
    if (M.A && M.A.n > 8) { const W = 640, Hh = 190, mxv = M.top.length ? M.top[0][1] : 1; let x = 10, y = 34, cloud = '';
      M.top.forEach(([w, c], i) => { const fs = 14 + c / mxv * 22, wd = w.length * fs * .56 + 18; if (x + wd > W) { x = 10; y += 40; } cloud += `<text x="${x}" y="${y}" font-size="${fs}" font-weight="${700 + (i < 3 ? 100 : 0)}" fill="${i < 3 ? AC : 'currentColor'}" fill-opacity="${i < 3 ? 1 : .55 + .4 * c / mxv}">${E(w)}</text>`; x += wd; });
      const A = M.A, selfR = A.self / A.n, negR = A.neg / A.n;
      CH.push({ k: 'твой словарь', t: M.top.length ? `Главное слово — «${E(M.top[0][0])}»` : 'Твой словарь', say: M.top.length ? `Твои слова. Чаще всего ты говорил «${M.top[0][0]}».` : 'Твои слова.',
        h: sv(W, Math.min(Hh, y + 20), cloud, 'Облако слов') + `<div class="meters" style="margin-top:8px"><div class="m"><small>Слов</small><b>${A.n}</b></div><div class="m"><small>«Я» и о себе</small><b>${pct(selfR)}%</b><em>${selfR < .04 ? 'мало — дистанция' : selfR > .12 ? 'много — фокус на себе' : 'баланс'}</em></div><div class="m"><small>Отрицания</small><b>${pct(negR)}%</b></div><div class="m"><small>Оговорки</small><b>${A.hedge.length}</b><em>${E([...new Set(A.hedge)].slice(0, 2).join(', ')) || '—'}</em></div><div class="m"><small>Паразиты</small><b>${A.filler}</b></div><div class="m"><small>Детали</small><b>${A.detail}</b><em>${A.detail ? 'конкретика есть' : 'без конкретики'}</em></div></div>`,
        m: `Облако — о чём ты на самом деле говорил. Доля «я» показывает дистанцию: в исследованиях лжи люди реже говорят о себе в первом лице. Оговорки вроде «честно говоря» усиливают слова, в которых человек сам не до конца уверен. Детали — время, числа, места — делают рассказ правдоподобным.`,
        a: [A.hedge.length ? `Убери «${E(A.hedge[0])}» — без страховки фраза звучит сильнее.` : 'Оговорок нет — речь звучит уверенно.', A.filler > 3 ? 'Замени слова-паразиты паузой в полсекунды.' : '', !A.detail ? 'Добавляй конкретику: время, цифры, имена. Так тебе верят больше.' : ''] }); }
    // 10. Конгруэнтность
    if (M.congr != null) { const R = 56, c = 2 * Math.PI * R;
      CH.push({ k: 'слова и лицо', t: `Совпадение ${pc(M.congr)}`, say: `Совпадение слов и лица — ${pct(M.congr)} процентов. ${M.inc.length ? 'Были моменты, где они разошлись.' : 'Ты говоришь то, что чувствуешь.'}`,
        h: `<div class="two" style="align-items:center">` + sv(170, 150, `<circle cx="80" cy="75" r="${R}" fill="none" stroke="${BAD}" stroke-opacity=".5" stroke-width="18"/><circle cx="80" cy="75" r="${R}" fill="none" stroke="${AC}" stroke-width="18" stroke-dasharray="${M.congr * c} ${c}" transform="rotate(-90 80 75)"/>${tx(80, 75, pc(M.congr), 20, 'middle', 800, 1)}`, 'Конгруэнтность') + `<div>${M.inc.slice(0, 4).map(x => `<div class="qr" style="margin:6px 0"><b class="num">${fmtT(x[0] - a)}</b><span>«${E(x[1].slice(0, 40))}» — ${x[2]}</span></div>`).join('') || '<b>Слова, голова и лицо говорили одно и то же</b>'}</div></div>`,
        m: 'Конгруэнтность — когда слова, лицо и голова говорят одно. Расхождения — самые ценные моменты разбора: «да» с покачиванием головой, рассказ о хорошем с напряжённым лицом. Люди чувствуют такое расхождение интуитивно и перестают доверять — даже если не понимают почему.',
        a: [M.inc.length ? 'Посмотри на моменты расхождения: возможно, ты говорил «как надо», а не как есть.' : 'Высокая конгруэнтность — это то, что люди называют «ему веришь».'] }); }
    // 11. Энергия по ходу
    { const W = 640, Hh = 170, th = M.thirds, names = ['начало', 'середина', 'конец'], keys = [['expr', 'выразительность', AC], ['eye', 'взгляд', '#5CC8FF'], ['voice', 'голос', WARM], ['st', 'напряжение', BAD]];
      let s2 = ''; th.forEach((t, i) => { keys.forEach(([k, n, col], j) => { const x = 30 + i * 205 + j * 40, h = t[k] * (Hh - 50); s2 += `<rect x="${x}" y="${Hh - 30 - h}" width="30" height="${Math.max(2, h)}" rx="8" fill="${col}" fill-opacity="${k === 'st' ? .75 : 1}"/>`; }); s2 += tx(30 + i * 205 + 75, Hh - 12, names[i], 12, 'middle', 700, .7); });
      const drop = th[2].expr < th[0].expr * .7, rise = th[2].expr > th[0].expr * 1.3;
      CH.push({ k: 'энергия по ходу', t: drop ? 'К концу ты выдыхаешься' : rise ? 'Ты разгоняешься к концу' : 'Энергия ровная', say: drop ? 'Энергия по ходу: к концу ты выдыхаешься.' : rise ? 'Ты медленно разгоняешься и к концу раскрываешься.' : 'Энергию ты держишь ровно.',
        h: sv(W, Hh, s2, 'Энергия по третям') + `<div class="row k" style="gap:14px">${keys.map(([k, n, col]) => `<span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${col}"></i> ${n}</span>`).join('')}</div>`,
        m: rise ? 'Тебе нужно время на разгон: первые 20 секунд ты «прогреваешься». В коротких форматах (рилс, питч, первое знакомство) это стоит тебе внимания.' : drop ? 'Ты стартуешь ярко, но к концу энергия падает. Собеседник запоминает начало и конец — конец у тебя слабее.' : 'Энергия ровная на всём отрезке — хороший знак выносливости в разговоре.',
        a: [rise ? 'Прогревайся до разговора: 30 секунд проговори вслух что угодно перед звонком или эфиром.' : '', drop ? 'Готовь сильную финальную фразу заранее — конец должен быть ярче середины.' : ''] }); }
    // 12. Пульс
    if (M.hr.length > 3) { const W = 640, Hh = 160, v = M.hr.map(h => h[1]), lo = Math.min(...v) - 5, hi = Math.max(...v) + 5, peak = M.hr.reduce((p, c) => c[1] > p[1] ? c : p);
      CH.push({ k: 'пульс по лицу', t: `${Math.round(median(v))} уд/мин, пик ${peak[1]}`, say: `Пульс по лицу: в среднем ${Math.round(median(v))}, пик ${peak[1]} на ${Math.round((peak[0] - a) / 1000)}-й секунде.`,
        h: sv(W, Hh, qMarks(W, Hh) + `<path d="${pathOf(M.hr, W, Hh, lo, hi)}" fill="none" stroke="${BAD}" stroke-width="2.6"/><circle cx="${X(peak[0], W)}" cy="${Hh - 20 - (peak[1] - lo) / (hi - lo) * (Hh - 40)}" r="6" fill="${BAD}"/>${tx(4, 20, hi + '', 10, 'start', 600, .5)}${tx(4, Hh - 24, lo + '', 10, 'start', 600, .5)}`, 'Пульс'),
        m: 'Пульс снимается без датчиков — по микроизменениям цвета кожи лица. Точность ниже, чем у часов, но динамика видна: рост на вопросе — тема задевает тело раньше, чем ты это осознаёшь.', a: ['Если пульс растёт на определённой теме — дыши медленно (вдох 4, выдох 6) перед тем, как отвечать.'] }); }
    // 13. Карта типа
    if (P) { const W = 640, Hh = 300, px = 40 + M.expr * 260, py = 20 + M.tension * 240;
      const zones = [['Стратег', 40, 20, 'контроль · напряжение'], ['Искра', 170, 20, 'открыт · напряжён'], ['Наблюдатель', 40, 150, 'контроль · спокойствие'], ['Дипломат', 170, 150, 'открыт · спокоен']];
      CH.push({ k: 'карта реакций', t: `Ты — ${E(typ[0])}`, say: `Карта реакций. Ты — ${typ[0]}. Вторая сторона — ${P.second[0]}.`,
        h: `<div class="two">${sv(320, Hh, zones.map(z => `<rect x="${z[1]}" y="${z[2]}" width="128" height="128" rx="14" fill="currentColor" fill-opacity=".05" stroke="currentColor" stroke-opacity=".15"/>${tx(z[1] + 64, z[2] + 56, z[0], 14, 'middle', 800, .85)}${tx(z[1] + 64, z[2] + 76, z[3], 10, 'middle', 600, .5)}`).join('') + `<circle cx="${px}" cy="${py}" r="16" fill="${AC}" fill-opacity=".3"/><circle cx="${px}" cy="${py}" r="8" fill="${AC}"/>${tx(40, Hh - 6, '← контроль · выразительность →', 10, 'start', 600, .5)}`, 'Карта типа')}<div style="display:grid;place-items:center">${C.radar(EMO.slice(0, 7).map(e => e[1]), EMO.slice(0, 7).map((_, i) => clamp(P.peak[i] * .7 + P.em[i] * 1.5, 0, 1)))}</div></div><p class="lead">${E(typ[1])}</p>`,
        m: `Точка — ты на карте: по горизонтали — насколько эмоции видны, по вертикали — фон напряжения. Радар справа — какие эмоции у тебя ярче. Вторая сторона: ${E(P.second[0].toLowerCase())} — она включается, когда основной стиль не срабатывает.` }); }
    // 14. Триггеры
    if (M.trig.length) CH.push({ k: 'триггеры напряжения', t: 'О чём ты говорил, когда лицо напряглось', say: 'Триггеры. Вот что ты говорил в самые напряжённые моменты.',
      h: `<div class="qs">${M.trig.map((x, i) => `<div class="q" style="grid-template-columns:auto minmax(0,1fr)"><div class="num" style="font:800 28px var(--num);color:var(--bad)">${i + 1}</div><div><span class="k num">${fmtT(x.t - a)}${x.q ? ' · ' + E(x.q.text) : ''}</span>${x.words ? `<div class="tx">«${ME.markHTML(x.words)}»</div>` : '<p class="k" style="margin:4px 0 0">слова не распознаны</p>'}</div></div>`).join('')}</div>`,
      m: 'Это три пика напряжения лица за минуту и слова вокруг них. Если темы повторяются — это твой личный триггер: тема, которую тело переживает острее, чем ты думаешь.', a: ['Выпиши эти темы. Подготовь на каждую одну спокойную фразу — триггер теряет силу, когда ответ готов заранее.'] });
    // 15. Как тебя видят
    if (M.port) { const pt = M.port, bar = (l, r, v, lab) => `<div style="margin:10px 0"><div class="row" style="justify-content:space-between;font-size:14px"><span>${l}</span><b>${lab}</b><span>${r}</span></div><div class="pbar" style="background:linear-gradient(90deg,var(--fg),var(--ac))"><i style="left:${pct(v)}%"></i></div></div>`;
      CH.push({ k: 'как тебя видят', t: 'Первое впечатление по чертам лица', say: `Как тебя видят с первого взгляда: ${pt.warm > .6 ? 'добрым' : pt.warm < .4 ? 'строгим' : 'нейтральным'} и ${pt.dom > .6 ? 'властным' : pt.dom < .4 ? 'мягким' : 'сбалансированным'}.`,
        h: `<div class="card">${bar('Строгий', 'Добрый', pt.warm, pt.warm > .6 ? 'добрый' : pt.warm < .4 ? 'строгий' : 'нейтральный')}${bar('Мягкий', 'Властный', pt.dom, pt.dom > .6 ? 'властный' : pt.dom < .4 ? 'мягкий' : 'баланс')}${bar('Закрытый', 'Открытый', M.expr, M.expr > .6 ? 'открытый' : M.expr < .35 ? 'закрытый' : 'умеренно')}</div><div class="two" style="margin-top:10px">${pt.T.slice(0, 4).map(t => `<div class="trait"><div class="k">${E(t.title)}</div><h3>${E(t.val)}</h3>${t.seen ? `<p class="s">${E(t.seen)}</p>` : `<p>${E(t.trad)}</p>`}</div>`).join('')}</div>`,
        m: 'Первые две шкалы — по чертам лица в покое: так тебя считывают незнакомые люди за первые секунды, ещё до слов. Третья — по живой мимике за минуту. Если впечатление «строгий», а ты тёплый — это знание стоит денег: улыбнись первым.' }); }
    // 16. Рекомендации
    { const R = [];
      if (M.eye < .6) R.push(['Взгляд', 'Держи взгляд на ключевых фразах: цифра, обещание, просьба — прямо в глаза.']);
      if (sinc != null && sinc < .5) R.push(['Улыбка', 'Меньше вежливых улыбок, больше настоящих: улыбайся реакцией на человека, а не «для приличия».']);
      if (M.tension > .5) R.push(['Напряжение', 'Перед разговором — 3 медленных выдоха и расслабить лоб. Напряжение лица считывается как закрытость.']);
      if (M.expr < .35) R.push(['Открытость', 'Позволь эмоциям доходить до лица: удивляйся, смейся. Ровное лицо = меньше доверия в первые минуты.']);
      if (M.mono != null && M.mono < .06) R.push(['Голос', 'Выделяй одно слово в каждой фразе голосом — монотонность уйдёт.']);
      if (M.A && M.A.hedge.length) R.push(['Слова', `Убери оговорки «${E([...new Set(M.A.hedge)].slice(0, 2).join('», «'))}» — без них звучишь увереннее.`]);
      if (M.congr != null && M.congr < .75) R.push(['Конгруэнтность', 'Говори то, что чувствуешь: расхождения слов и лица люди считывают интуитивно.']);
      if (M.blinkRate > 26) R.push(['Волнение', 'Частое моргание — признак волнения. Замедли речь и дыхание.']);
      if (!R.length) R.push(['Сила', 'Ты держишься уверенно по всем каналам. Следующий уровень — тренажёр «Уверенность» на сложных сценариях.']);
      CH.push({ k: 'рекомендации', t: `${R.length} шагов, чтобы звучать сильнее`, say: `И главное — что сделать. ${R[0][1]}`, h: `<div class="qs">${R.map((r, i) => `<div class="tip" style="margin:0"><small>${i + 1} · ${E(r[0])}</small>${E(r[1])}</div>`).join('')}</div><div class="row" style="margin-top:10px"><button class="pri" onclick="location.hash='conf'">Тренажёр уверенности →</button><button onclick="location.hash='minute';location.reload()">Пройти ещё раз</button></div>` }); }
    // 17. Прогресс
    if (H.length > 1) { const W = 640, Hh = 170, pts = H.slice(-10), k2 = [['eye', 'взгляд', '#5CC8FF'], ['expr', 'открытость', AC], ['ten', 'напряжение', BAD]];
      const xs = i => 30 + i * (W - 60) / Math.max(1, pts.length - 1), y = v => Hh - 24 - clamp(v || 0, 0, 1) * (Hh - 44);
      const delta = (k, inv) => { if (!prev || prev[k] == null || M[k === 'ten' ? 'tension' : k] == null) return ''; const d = (M[k === 'ten' ? 'tension' : k] - prev[k]) * 100; const good = inv ? d < 0 : d > 0; return `<span style="color:${good ? 'var(--acT)' : 'var(--bad)'};font-weight:800">${d > 0 ? '▲' : '▼'} ${Math.abs(Math.round(d))}</span>`; };
      CH.push({ k: 'прогресс', t: `Разбор №${H.length}`, say: `Это твой ${H.length}-й разбор. Смотри, как ты меняешься.`,
        h: sv(W, Hh, k2.map(([k, n, col]) => `<path d="${pts.map((p, i) => (i ? 'L' : 'M') + xs(i) + ' ' + y(p[k])).join(' ')}" fill="none" stroke="${col}" stroke-width="2.6"/>${pts.map((p, i) => `<circle cx="${xs(i)}" cy="${y(p[k])}" r="4" fill="${col}"/>`).join('')}`).join('') + k2.map(([k, n, col], i) => `<circle cx="${30 + i * 130}" cy="10" r="5" fill="${col}"/>${tx(40 + i * 130, 10, n, 11, 'start', 600, .7)}`).join(''), 'Прогресс по разборам') + `<div class="meters"><div class="m"><small>Взгляд</small><b>${pc(M.eye)}</b><em>${delta('eye')} к прошлому</em></div><div class="m"><small>Открытость</small><b>${pc(M.expr)}</b><em>${delta('expr')}</em></div><div class="m"><small>Напряжение</small><b>${pc(M.tension)}</b><em>${delta('ten', true)}</em></div></div>`,
        m: 'Каждый разбор сохраняется у тебя в браузере. Проходи раз в неделю на одну тему — и через месяц увидишь, как меняется твоя подача.' }); }
    // 18. Финал
    CH.push({ k: 'финал', t: 'Карточка и полная расшифровка', say: 'Финал. Карточку можно сохранить и выложить в сторис.',
      h: `<div id="mnCard"></div>${ME.stt.words.some(w => w.t >= this.t0) ? `<details style="margin-top:12px"><summary style="cursor:pointer;font-weight:700">Полная расшифровка с вопросами</summary><div style="margin:8px 0">${LEGEND}</div><div class="tx" style="font-size:15px">${this.transcript()}</div></details>` : ''}<canvas class="ch" id="mnStream" style="margin-top:12px"></canvas><p class="k" style="margin:6px 0 0">Поток всех эмоций за минуту.</p>` });
    return CH;
  },
  card(m) {
    const ic = { face: '◉', gaze: '◎', voice: '♪', words: '❝' };
    return `<div class="q" style="grid-template-columns:96px minmax(0,1fr) auto;align-items:start"><img id="mnImg${m.i}" alt="" style="grid-column:auto;width:96px;aspect-ratio:3/4;object-fit:cover;border-radius:12px;background:#000"><div><span class="k num">${fmtT(m.t - this.t0)}${m.q ? ' · ' + esc(m.q.text.slice(0, 40)) : ''}</span><br><b>${esc(m.top.label)}</b>${m.ev.length > 1 ? `<div class="k">${m.ev.slice(1, 4).map(e => ic[e.lane] + ' ' + esc(e.label)).join(' · ')}</div>` : ''}<p style="margin:6px 0 0;font-size:14px">${esc(m.top.mean)}</p>${m.words ? `<div class="tx">«${ME.markHTML(m.words)}»</div>` : ''}</div><div><button data-mm="${m.i}" class="pri" style="min-height:40px;padding:0 14px">▶</button></div></div>`;
  },
  transcript() {
    const ws = ME.stt.words.filter(w => w.t >= this.t0), qs = S().segs.filter(x => x.kind === 'q' && x.t0 >= this.t0);
    let out = '', qi = 0;
    for (const w of ws) { while (qi < qs.length && qs[qi].t0 - 2500 <= w.t0) { out += `<div class="k" style="margin:10px 0 4px;font-weight:600">${esc(qs[qi].text)} · <span style="color:${pColor(qs[qi].p)}">${pct(qs[qi].p)}%</span></div>`; qi++; } out += `<span data-jt="${Math.round(w.t0)}" style="cursor:pointer">${ME.markHTML(w.text)}</span> `; }
    return out;
  },
  frameAt(t) { let best = null, d = 1e9; for (const c of this.cap) { const x = Math.abs(c.t - t); if (x < d && c.b) { d = x; best = c; } } return best; },
  thumbs() { for (const m of this.mom) { const f = this.frameAt(m.t), im = $('#mnImg' + m.i); if (f && im) im.src = URL.createObjectURL(f.b); } },
  async play(m, save) {
    if (!m) return; this.curM = m; const tok = this.tok = Symbol();
    const c = $('#rpC'); if (!c) return; $('#mnPlay').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    const fr = this.cap.filter(x => x.b && x.t >= m.t - 1600 && x.t <= m.t + 1900); if (!fr.length) return;
    const w = fr[0].w, h = fr[0].h; c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0);
    $('#rpCap').innerHTML = `<b>${esc(m.top.label)}</b> <span class="k num">${fmtT(m.t - this.t0)}</span>${m.top.mean ? `<div class="k">${esc(m.top.mean)}</div>` : ''}${m.words ? `<div class="tx">«${ME.markHTML(m.words)}»</div>` : ''}`;
    const idx = this.IDX, pos = i => idx.indexOf(i);
    const part = m.top.part, hi = { eyes: ['eyeA', 'eyeB'], brows: ['browA', 'browB'], lips: ['lipsO'], head: ['browA', 'browB', 'eyeA', 'eyeB', 'lipsO'] }[part] || [];
    let rec = null, ch = [];
    if (save) { try { const mime = ME.clipMime(); rec = new MediaRecorder(c.captureStream(30), mime ? { mimeType: mime } : {}); rec.ondataavailable = e => e.data.size && ch.push(e.data); rec.onstop = () => { const type = (rec.mimeType || 'video/webm').split(';')[0]; ME.download(new Blob(ch, { type }), `migi-moment-${fmtT(m.t - this.t0).replace(':', '-')}.${/mp4/.test(type) ? 'mp4' : 'webm'}`); toast('Момент сохранён'); }; rec.start(200); } catch (e) { rec = null; toast('Запись недоступна'); } }
    const sp = this.sp || .25;
    for (const f of fr) {
      if (this.tok !== tok) { if (rec) rec.stop(); return; }
      let img; try { img = await createImageBitmap(f.b); } catch (e) { img = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = URL.createObjectURL(f.b); }); }
      g.drawImage(img, 0, 0, w, h);
      if (f.lm) {
        for (const k of ['eyeA', 'eyeB', 'browA', 'browB', 'lipsO']) { const on = hi.includes(k) && Math.abs(f.t - m.t) < 900; g.beginPath(); ME.CONT[k].forEach((i, n) => { const p = f.lm[pos(i)]; n ? g.lineTo(p[0] * w, p[1] * h) : g.moveTo(p[0] * w, p[1] * h); }); g.strokeStyle = on ? '#FF5C5C' : 'rgba(200,255,46,.85)'; g.lineWidth = on ? 2.6 : 1.2; g.stroke(); }
        for (const i of [468, 473]) { const p = f.lm[pos(i)]; g.beginPath(); g.arc(p[0] * w, p[1] * h, 2.6, 0, 7); g.fillStyle = '#C8FF2E'; g.fill(); }
      }
      const near = Math.abs(f.t - m.t) < 450;
      g.fillStyle = 'rgba(11,11,13,.75)'; g.fillRect(0, h - 26, w, 26); g.fillStyle = near ? '#FF5C5C' : '#EDEDE6'; g.font = '600 12px Geist, sans-serif'; g.textBaseline = 'middle';
      g.fillText((near ? '● ' : '') + m.top.label, 8, h - 13); g.fillStyle = '#C8FF2E'; g.textAlign = 'right'; g.fillText(fmtT(f.t - this.t0) + ' · ' + (sp === 1 ? '1×' : sp === .5 ? '½×' : '¼×'), w - 8, h - 13); g.textAlign = 'left';
      g.fillStyle = '#C8FF2E'; g.fillRect(0, 0, w * (f.t - fr[0].t) / ((fr[fr.length - 1].t - fr[0].t) || 1), 3);
      const nx = fr[fr.indexOf(f) + 1]; await new Promise(r => setTimeout(r, nx ? (nx.t - f.t) / sp : 600));
    }
    if (rec) setTimeout(() => rec.stop(), 300);
  },
  panel() { return `<div class="k">Разбор минуты</div><h2>То, что ты в себе не замечаешь</h2><p class="lead">Минута разговора — и полный разбор: каждый момент, где лицо, взгляд, голос или слово сказали больше, чем ты хотел. С замедленным повтором.</p>
    <div class="card"><div class="k">Сейчас</div><div id="mnBars">${liveEmo()}</div></div><div class="sec" id="mnRes"></div>`; },
  tick() { const el = $('#mnBars'); if (el && (!this._b || performance.now() - this._b > 300)) { this._b = performance.now(); el.innerHTML = liveEmo(); } },
  onWords() { },
  charts() {
    const s = S(); if (!s || !this.t1) return; const c = $('#mnTL'); if (c && this.ev) {
      const [g, w, h] = prep(c), a = this.t0, b = this.t1, lanes = [['face', 'лицо'], ['gaze', 'взгляд'], ['voice', 'голос'], ['words', 'слова']], top = 14, lh = (h - top - 22) / 4, X = t => 56 + (t - a) / (b - a) * (w - 64);
      const mu = cssv('--mu'), ln = cssv('--ln'), fg = cssv('--fg');
      lanes.forEach(([k, n], i) => { const y = top + i * lh + lh / 2; g.strokeStyle = ln; g.beginPath(); g.moveTo(56, y); g.lineTo(w - 8, y); g.stroke(); g.fillStyle = mu; g.font = '11px Geist,sans-serif'; g.fillText(n, 6, y + 4); });
      g.beginPath(); s.frames.filter(f => f.t >= a && f.t <= b && f.st != null).forEach((f, i) => { const x = X(f.t), y = top + 4 * lh - Math.min(1, f.st * 1.6) * lh * 4 * .9; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.strokeStyle = 'rgba(128,128,128,.35)'; g.lineWidth = 1.2; g.stroke();
      s.segs.filter(x => x.kind === 'q' && x.t0 >= a).forEach(x => { g.fillStyle = 'rgba(128,128,128,.12)'; g.fillRect(X(x.t0), top, 1.5, lh * 4); });
      const col = { face: '#C8FF2E', gaze: '#5CC8FF', voice: '#F5C451', words: '#FF8AD8' };
      this.ev.forEach(e => { const i = lanes.findIndex(l => l[0] === e.lane), y = top + i * lh + lh / 2; g.beginPath(); g.arc(X(e.t), y, 3 + e.str * 4, 0, 7); g.fillStyle = col[e.lane]; g.globalAlpha = .85; g.fill(); g.globalAlpha = 1; });
      this.mom.forEach(m => { g.fillStyle = fg; g.font = '700 10px Geist Mono,monospace'; g.fillText(String(m.i + 1), X(m.t) - 3, top - 3); });
      g.fillStyle = mu; g.font = '11px Geist Mono,monospace'; g.fillText('0:00', 56, h - 4); const e2 = fmtT(b - a); g.fillText(e2, w - 8 - g.measureText(e2).width, h - 4);
    }
    C.stream($('#mnStream'), s.frames, this.t0, this.t1);
  }
},

emo: {
  name: 'Эмоции', srcs: ['front', 'back', 'file'],
  idle() { idleGuide('Эмоции и отпечаток', 'Камера считывает 8 эмоций в реальном времени. За 2 минуты пройдёшь калибровку-челлендж и получишь свой эмоциональный отпечаток — карточку для сторис.'); },
  intro() {
    sheet({ title: 'Эмоции и отпечаток', sub: 'Ведущий проведёт по шагам: сначала норма твоего лица, потом короткий челлендж, потом свободный режим и карточка.', roles: [{ k: 'self', t: 'Я в кадре', d: 'Фронтальная камера, телефон перед тобой' }, { k: 'other', t: 'Считываю другого', d: 'Основная камера на человека' }], need: ['свет спереди', 'лицо крупно', '2 минуты'],
      steps: ['Поставить камеру — проверю свет и лицо', 'Замереть на 5 секунд — это твоя норма', 'Челлендж: улыбка, удивление, гнев, грусть, взгляд, моргание', 'Свободный режим с живым графиком', 'Карточка «Эмоциональный отпечаток»'],
      go: async r => { if (await camFor(r)) this.start(); } });
  },
  start() {
    Q.run([step.cam(), step.still(5), step.task('smile'), step.task('brows'), step.task('frown'), step.task('sad'), step.task('left'), step.task('right'), step.task('blink'),
      { k: 'free', title: 'Свободный режим', text: 'Говори, вспоминай, реагируй. В панели режима — живой поток эмоций. Когда наиграешься — собери отпечаток.', say: 'Калибровка пройдена. Теперь свободный режим. Говори и реагируй, а я считываю.', btns: [['Собрать отпечаток', 'pri', () => Q.next()]] },
      { k: 'fin', title: 'Твой отпечаток готов', text: 'Ниже разбор и карточка. Можно начать заново или перейти в детектор.', say: 'Готово. Твой эмоциональный отпечаток собран.', enter: () => this.finish(), btns: [['Ещё раз', '', () => this.start()], ['В детектор', 'pri', () => go('det')]] }]);
  },
  panel() { return `<div class="k">Эмоции</div><h2>Что видит камера</h2><p class="lead">Восемь эмоций каждый кадр, поток за последние 30 секунд и вспышки микровыражений.</p>
    <div class="card"><div class="k">Сейчас</div><div id="eBars">${liveEmo()}</div></div>
    <div class="sec"><h3>Поток эмоций</h3><canvas class="ch" id="eStream"></canvas><div class="row k" style="margin-top:6px">${EMO.slice(0, 7).map(e => `<span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${e[2]}"></i> ${e[1]}</span>`).join('')}</div></div>
    <div class="sec" id="eRes"></div>`; },
  tick() { const el = $('#eBars'); if (el) el.innerHTML = liveEmo(); },
  charts() { const s = S(); if (!s || !s.frames.length) return; const t1 = s.frames[s.frames.length - 1].t; C.stream($('#eStream'), s.frames, Math.max(0, t1 - 30000), Math.max(t1, 1000)); },
  finish() {
    const s = S(), P = s && profile(s), el = $('#eRes'); if (!el) return;
    if (!P) { el.innerHTML = '<p class="card">Мало данных: лицо было видно меньше пары секунд.</p>'; return; }
    el.innerHTML = `<h3>Разбор</h3>${profileHTML(P)}<div class="sec" id="eCard"></div>`; showCard(P, 'Эмоциональный отпечаток', $('#eCard'));
    saveHist({ kind: 'Эмоции', title: P.type[0], sum: `напряжение ${pct(P.st)}%, выразительность ${pct(P.expr)}%` });
  }
},

/* ---------- 2. Детектор ---------- */
det: {
  name: 'Детектор', srcs: ['front', 'back', 'screen', 'file'], stt: true,
  idle() { idleGuide('Детектор: вероятность неправды', 'Калибровка на честных ответах, потом твои вопросы. На каждый ответ — процент и что его выдало. Можно проверить себя (вопросы задаёт ведущий голосом) или другого человека.'); },
  intro() {
    const self = this;
    sheet({ title: 'Детектор', sub: 'Алгоритм сравнивает каждый ответ с нормой этого человека по 16 признакам: моргание, задержка ответа, голос, взгляд, губы, микровыражения, пульс, руки.',
      roles: [{ k: 'self', t: 'Проверить себя', d: 'Фронтальная камера. Ведущий сам читает вопросы вслух — ты отвечаешь в камеру.' }, { k: 'other', t: 'Проверить другого', d: 'Основная камера на человека. Вопросы на экране — ты читаешь их вслух, человек отвечает.' }, { k: 'meet', t: 'По видеосвязи', d: 'С компьютера: захват окна Zoom или Meet с собеседником.' }],
      extra: `<div class="k" style="margin-top:8px">Набор вопросов</div><select id="shSet" style="width:100%;margin:6px 0">${Object.entries(SETN).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}<option value="own">Свои вопросы</option></select><textarea id="shOwn" class="hide" placeholder="Каждый вопрос с новой строки"></textarea><label class="row k" style="margin:6px 0"><input type="checkbox" id="shBody" style="min-height:0;width:16px;height:16px"> Учитывать тело (руки, поза) — нужен человек в кадре по пояс</label>`,
      bind: box => { box.querySelector('#shSet').onchange = e => box.querySelector('#shOwn').classList.toggle('hide', e.target.value !== 'own'); },
      need: ['лицо крупно', 'тихое место', '3–5 минут', ME.stt.ok ? 'субтитры со словами — включатся сами' : 'субтитры: нужен Chrome или Safari'],
      steps: ['Проверка камеры и света', 'Норма: 6 секунд спокойно', 'Три контрольных вопроса — отвечать честно', 'Твои вопросы по одному: процент сразу после ответа', 'Итог с графиками; можно отметить, где была правда — алгоритм учится'],
      go: async r => {
        const set = $('#shSet') ? $('#shSet').value : 'self'; const own = ($('#shOwn') ? $('#shOwn').value : '').split('\n').map(x => x.trim()).filter(Boolean);
        self.qs = set === 'own' && own.length ? own : SETS[set] || SETS.self; self.role = r; self.bodyOpt = $('#shBody') && $('#shBody').checked;
        if (r === 'meet') { X.FACES = 1; X.BODY = false; if (await ME.startScreen()) self.start(); } else { X.FACES = 1; if (await camFor(r)) self.start(); }
      } });
  },
  start() {
    const selfR = this.role === 'self', who = selfR ? 'Отвечай' : 'Пусть человек отвечает';
    const steps = [step.cam(selfR ? 'Лицо' : 'Лицо человека'), step.still(6, 'Норма лица', (selfR ? 'Сиди спокойно' : 'Попроси человека сидеть спокойно') + ' и смотреть в камеру 6 секунд.', 'Сиди спокойно и смотри в камеру.')];
    CTRL.forEach((q, i) => steps.push(Object.assign(askStep({ text: q, kind: 'ctrl', self: selfR, show: false, yesno: false, onDone: () => { if (i === 2) { const s = S(), cs = s.segs.filter(x => x.kind === 'ctrl'); s.cal = { t0: Math.min(s.cal ? s.cal.t0 : Infinity, cs[0].t0), t1: cs[cs.length - 1].ta, arr: [], done: true }; } } }), { title: `Контрольный ${i + 1} из 3`, tag: who + ' честно' })));
    this.qs.forEach((q, i) => steps.push(Object.assign(askStep({ text: q, self: selfR, onDone: seg => { bigP(seg.p, verdictWord(seg.p), true); if (!selfR) ME.whisper(pct(seg.p) + ' процентов'); setTimeout(() => { ME.scoreSeg(seg); this.list(); }, 1600); this.list(); } }), { title: `Вопрос ${i + 1} из ${this.qs.length}`, tag: 'проверка' })));
    steps.push({ k: 'fin', title: 'Итог', text: 'Отметь в списке ответов, где на самом деле была правда, а где нет — так алгоритм учится на твоих людях.', say: 'Готово. Смотри итог.', enter: () => this.finish(), btns: [['Ещё вопрос', '', () => this.more()], ['Копировать отчёт', '', () => copy(report('детектор'))], ['Заново', 'pri', () => this.intro()]] });
    Q.run(steps);
  },
  more() {
    const el = $('#guide');
    el.innerHTML = `<h3>Свой вопрос</h3><input id="mQ" style="width:100%" placeholder="Напиши вопрос"><div class="acts"><button class="pri" id="mGo">Задать</button></div>`;
    $('#mGo').onclick = () => { const v = $('#mQ').value.trim(); if (!v) return; Q.steps.splice(Q.i, 0, Object.assign(askStep({ text: v, self: this.role === 'self', onDone: seg => { bigP(seg.p, verdictWord(seg.p), true); this.list(); } }), { title: 'Дополнительный вопрос', tag: 'проверка' })); Q.i--; Q.next(); };
  },
  panel() { return `<div class="k">Детектор</div><h2>Вероятность неправды</h2><p class="lead">Процент — насколько ответ отличается от нормы этого человека. Ниже — что именно повлияло.</p>
    <div class="meters" id="dM"></div>
    <div class="sec"><h3>Лента</h3><canvas class="ch" id="dTL"></canvas><p class="k" style="margin:6px 0 0">Линия — напряжение лица; полосы — ответы (цвет по проценту); штрихи снизу — моргания; точки сверху — микровыражения.</p></div>
    <div class="sec"><h3>Ответы</h3>${ME.stt.ok ? `<div style="margin-bottom:8px">${LEGEND}</div>` : ''}<div class="row" style="margin-bottom:8px"><label class="row k"><input type="checkbox" id="dWh" ${ME.whisperOn ? 'checked' : ''} style="min-height:0;width:16px;height:16px"> 🎧 Шептать процент в наушник после ответа</label></div><div class="qs" id="dList"><p class="k">Ответы появятся здесь.</p></div></div>
    <div class="sec" id="dMat"></div>
    <div class="sec card"><div class="k">Алгоритм MIGI Veritas</div><p style="margin:6px 0">Обучен на ${ME.model().n} размеченных ответах${ME.model().n ? `, попаданий ${pct(ME.model().hit / ME.model().n)}%` : ''}.</p><button id="dReset" style="font-size:13px;min-height:36px">Сбросить обучение</button></div>`; },
  bindPanel() { $('#dReset').onclick = () => { ME.resetModel(); toast('Веса сброшены'); }; $('#dWh').onchange = e => { ME.whisperOn = e.target.checked; LS.set('mg-scan-whisper', ME.whisperOn); if (ME.whisperOn) { ME.whisper('Проверка. Слышишь меня?'); toast('Только с наушниками: иначе голос попадёт в микрофон'); } }; },
  list() {
    const el = $('#dList'), s = S(); if (!el || !s) return; const qs = s.segs.filter(x => x.kind !== 'ctrl' && x.p != null);
    el.innerHTML = qs.length ? qs.slice().reverse().map(x => segCard(x, { label: true })).join('') : '<p class="k">Ответы появятся здесь.</p>';
    bindLabels(el, () => this.list());
    const m = $('#dMat'); if (m && qs.length) m.innerHTML = `<h3>Карта признаков</h3><p class="k" style="margin:0 0 6px">Чем краснее клетка, тем сильнее признак сработал в ответе с этим номером.</p>${factorMatrix(qs)}`;
  },
  tick(t) {
    const el = $('#dM'), s = S(); if (!el || !s) return; if (this._m && t - this._m < 400) return; this._m = t;
    el.innerHTML = [['Пульс', X.ST.hrv ? Math.round(X.ST.hrv) : '…', s.baseHr ? 'норма ' + Math.round(s.baseHr) : 'уд/мин'], ['Моргания', Math.round(ME.blinkRate(t - 30000, t)) || '—', 'в минуту'], ['Напряжение', pct(Math.min(1, s.tr[0].stress * 1.6)) + '%', 'лицо'], ['Голос', (() => { const r = s.frames.slice(-60).filter(f => f.pi).map(f => f.pi); return r.length ? Math.round(median(r)) : '—'; })(), s.basePitch ? 'норма ' + Math.round(s.basePitch) + ' Гц' : 'Гц'], ['Микро', s.micro.length, 'вспышки'], ['Кивки / нет', s.heads.filter(h => h.k === 'nod').length + '/' + s.heads.filter(h => h.k === 'shake').length, 'голова']].map(([a, b, c]) => `<div class="m"><small>${a}</small><b>${b}</b><em>${c}</em></div>`).join('');
  },
  charts() {
    const s = S(); if (!s || !s.frames.length) return; const t1 = s.frames[s.frames.length - 1].t, t0 = X.SRC === 'file' ? 0 : Math.max(0, t1 - 90000);
    C.lines($('#dTL'), [{ pts: s.frames.filter(f => f.st != null).map(f => [f.t, Math.min(1, f.st * 1.6)]), col: cssv('--fg'), label: 'напряжение' }, { pts: s.hr.map(h => [h[0], (h[1] - 50) / 80]), col: '#FF5C5C', w: 1.5, label: 'пульс' }],
      { t0, t1: Math.max(t1, t0 + 10000), bands: s.segs.filter(x => x.ta).map(x => ({ t0: x.t0, t1: x.ta, col: x.kind === 'ctrl' ? 'rgba(128,128,128,.18)' : x.p > .6 ? 'rgba(255,92,92,.28)' : x.p > .38 ? 'rgba(245,196,81,.28)' : 'rgba(200,255,46,.25)' })), ticks: s.blinks.map(b => ({ t: b.t, col: cssv('--mu') })), dots: s.micro.map(m => ({ t: m.t, col: EMO.find(e => e[0] === m.k)[2] })) });
  },
  finish() {
    this.list(); const s = S(); if (!s) return; const qs = s.segs.filter(x => x.kind === 'q' && x.p != null);
    if (qs.length) saveHist({ kind: 'Детектор', title: qs[0].text, sum: qs.map(x => pct(x.p) + '%').join(' · '), segs: qs.map(x => ({ text: x.text, p: x.p })) });
  }
},

/* ---------- 3. Клиент ---------- */
client: {
  name: 'Клиент', srcs: ['back', 'front', 'screen', 'file'], bodyOpt: true, stt: true,
  idle() { idleGuide('Переговоры с клиентом', 'Подсказчик на встрече: интерес, согласие, сомнение и напряжение клиента в реальном времени. Отмечаешь тему — «цена», «условия», — и видишь, как он на неё отреагировал.'); },
  intro() {
    sheet({ title: 'Клиент', sub: 'Положи телефон на стол основной камерой на клиента или захвати окно созвона. Система не говорит «врёт», она показывает, где интерес растёт, а где появляется сопротивление.',
      roles: [{ k: 'other', t: 'Встреча вживую', d: 'Телефон стоит на столе, камера на клиента' }, { k: 'meet', t: 'Созвон Zoom / Meet', d: 'С компьютера: захват окна с клиентом' }, { k: 'self', t: 'Тренировка', d: 'Фронтальная камера: потренируй питч на себе' }],
      need: ['лицо клиента крупно', 'плечи в кадре — для позы', '20 секунд на норму'],
      steps: ['Проверка: вижу лицо клиента', '20 секунд обычного разговора — норма клиента', 'Встреча: четыре шкалы и живые подсказки', 'Нажимаешь тему, когда её озвучиваешь — видишь реакцию', 'Отчёт: реакция на каждую тему и рекомендации'],
      go: async r => { this.role = r; X.FACES = 1; X.BODY = true; if (r === 'meet') { X.BODY = false; if (await ME.startScreen()) this.start(); } else if (await camFor(r)) this.start(); } });
  },
  start() {
    this.m = { I: .5, A: .3, D: .2, T: .2, hist: [], topics: [], tipAt: 0, tip: '' };
    Q.run([step.cam('Лицо клиента'), { k: 'base', title: 'Норма клиента', text: 'Поговорите 20 секунд о нейтральном: как добрались, как дела. Не о деле.', say: '', dur: 20000, enter: calStart, done: calEnd, okText: 'Норма снята', live: () => 'идёт калибровка…' },
      { k: 'live', title: 'Встреча идёт', text: 'Когда озвучиваешь важную тему — нажми её кнопку в панели режима. Подсказки появятся сами.', btns: [['Завершить встречу', 'pri', () => Q.next()]] },
      { k: 'fin', title: 'Отчёт по встрече', text: 'Реакция на темы и рекомендации — в панели режима.', enter: () => this.finish(), btns: [['Новая встреча', 'pri', () => this.intro()], ['Копировать', '', () => copy(this.txt || '')]] }]);
    this.renderTopics();
  },
  panel() { return `<div class="k">Клиент</div><h2>Пульс переговоров</h2><p class="lead">Интерес, согласие, сомнение и напряжение клиента — относительно его собственной нормы.</p>
    <div class="card" style="margin-bottom:10px"><label class="row" style="justify-content:space-between;gap:10px"><span><b>🎧 Подсказки в наушник</b><br><span class="k">Ведущий тихо скажет: «сомнение», «согласие — предлагай». Клиент не слышит, если ты в наушниках.</span></span><input type="checkbox" id="cWh" ${ME.whisperOn ? 'checked' : ''} style="min-height:0;width:22px;height:22px;accent-color:#C8FF2E"></label></div>
    <div class="gauges" id="cG"></div><div class="tip" id="cTip"><small>Подсказка</small>Начни встречу — подсказки появятся здесь.</div>
    <div class="sec"><h3>Темы</h3><p class="k" style="margin:0 0 6px">Нажимай в момент, когда говоришь об этом. Реакция считается 8 секунд.</p><div class="topics" id="cT"></div><div class="row" style="margin-top:6px"><input id="cOwn" placeholder="Своя тема" style="flex:1"><button id="cAdd">Отметить</button></div></div>
    <div class="sec"><h3>Динамика встречи</h3><canvas class="ch" id="cTL"></canvas></div>
    <div class="sec"><h3>Реакция на темы</h3><div id="cR"><p class="k">Отметь хотя бы одну тему.</p></div></div><div class="sec" id="cRep"></div>`; },
  bindPanel() { this.renderTopics(); $('#cWh').onchange = e => { ME.whisperOn = e.target.checked; LS.set('mg-scan-whisper', ME.whisperOn); if (ME.whisperOn) { ME.whisper('Подсказки включены'); toast('Надень наушники: без них голос услышит клиент и микрофон'); } }; $('#cAdd').onclick = () => { const v = $('#cOwn').value.trim(); if (v) { this.mark(v); $('#cOwn').value = ''; } }; },
  renderTopics() { const el = $('#cT'); if (!el) return; el.innerHTML = ['Цена', 'Предложение', 'Сроки', 'Условия', 'Гарантии', 'Конкуренты', 'Следующий шаг', 'Решение'].map(n => `<button data-tp="${n}">${n}</button>`).join(''); el.querySelectorAll('[data-tp]').forEach(b => b.onclick = () => this.mark(b.dataset.tp)); },
  mark(name) { if (!X.RUN || !this.m) { toast('Сначала начни встречу'); return; } const t = now(); this.m.topics.push({ name, t0: t, t1: t + 8000, pre: this.snap(t - 8000, t) }); toast('Отмечено: ' + name); },
  snap(a, b) { const h = this.m.hist.filter(x => x[0] >= a && x[0] <= b); return h.length ? { I: mean(h.map(x => x[1])), A: mean(h.map(x => x[2])), D: mean(h.map(x => x[3])) } : { I: this.m.I, A: this.m.A, D: this.m.D }; },
  tick(t) {
    const m = this.m, s = S(), L = L0(); if (!m || !s || !L) return;
    const win = s.frames.slice(-90).filter(f => f.ok), av = mean(win.map(f => f.av || 0));
    const nods = s.heads.filter(h => h.k === 'nod' && t - h.t < 6000).length, shakes = s.heads.filter(h => h.k === 'shake' && t - h.t < 6000).length;
    const b = s.body.last, e = L.E.e;
    const I = clamp(.35 * (1 - av) + .25 * e.joy + .12 * e.surprise + .15 * Math.min(1, nods * .5) + .1 * (b && b.lean > .1 ? 1 : 0) + .1 * (1 - e.neutral), 0, 1);
    const A = clamp(.4 * Math.min(1, nods * .5) + .35 * mean(win.map(f => f.du || 0)) * 3 + .25 * (b ? b.open : .5), 0, 1);
    const D = clamp(.25 * mean(win.map(f => f.pr || 0)) * 2 + .2 * clamp((L.E.knitT || 0) / 2, 0, 1) + .2 * e.contempt * 3 + .15 * Math.min(1, shakes) + .1 * av + .1 * (b ? b.hf : 0), 0, 1);
    const T = clamp(s.tr[0].stress * 1.6, 0, 1);
    m.I += (I - m.I) * .05; m.A += (A - m.A) * .05; m.D += (D - m.D) * .05; m.T += (T - m.T) * .05;
    if (!m.lh || t - m.lh > 250) { m.lh = t; m.hist.push([t, m.I, m.A, m.D, m.T]); }
    for (const tp of m.topics) if (!tp.done && t >= tp.t1) { tp.done = true; const po = this.snap(tp.t0, tp.t1); const mic = s.micro.filter(x => x.t >= tp.t0 && x.t <= tp.t1 && NEG.has(x.k)).length; tp.react = clamp((po.I - tp.pre.I) + (po.A - tp.pre.A) - (po.D - tp.pre.D) * 1.3 - mic * .12, -1, 1); tp.post = po; tp.mic = mic; this.reacts(); ME.whisper(tp.name + ': ' + (tp.react > .08 ? 'позитив' : tp.react < -.08 ? 'сопротивление' : 'ровно')); m.whAt = t; }
    if (t - m.tipAt > 3000) { m.tipAt = t; const tip = m.D > .45 ? ['Сомнение', 'Спроси прямо: «Что вас смущает?» — и замолчи.'] : m.T > .55 ? ['Напряжение', 'Снизь давление: сделай паузу, расскажи историю, предложи воду.'] : m.I < .35 ? ['Интерес падает', 'Задай вопрос о его задаче — верни внимание к нему.'] : m.A > .5 ? ['Согласие', 'Хороший момент: зафиксируй договорённость и предложи следующий шаг.'] : m.I > .6 ? ['Интерес высокий', 'Продолжай в том же направлении, добавь конкретику и цифры.'] : ['Нейтрально', 'Задавай открытые вопросы, наблюдай за реакцией на темы.'];
      if (s.micro.length && t - s.micro[s.micro.length - 1].t < 3000 && NEG.has(s.micro[s.micro.length - 1].k)) tip.splice(0, 2, 'Мелькнула негативная эмоция', 'Последняя фраза задела. Уточни: «Как вам такой вариант?»');
      const el = $('#cTip'); if (el) el.innerHTML = `<small>${esc(tip[0])}</small>${esc(tip[1])}`;
      const WH = { 'Сомнение': 'Сомнение. Спроси, что смущает.', 'Напряжение': 'Напряжение. Сделай паузу.', 'Интерес падает': 'Интерес падает. Задай вопрос.', 'Согласие': 'Согласие. Предлагай шаг.', 'Интерес высокий': 'Интерес высокий.', 'Мелькнула негативная эмоция': 'Задело. Уточни.' };
      if (WH[tip[0]] && (tip[0] !== m.lastWh || t - (m.whAt || 0) > 25000) && t - (m.whAt || 0) > 8000 && Q.cur() && Q.cur().k === 'live') { m.lastWh = tip[0]; m.whAt = t; ME.whisper(WH[tip[0]]); } }
    if (!m.lg || t - m.lg > 400) { m.lg = t; const g = $('#cG'); if (g) g.innerHTML = C.gauge(m.I, 'Интерес', '', 'var(--ac)') + C.gauge(m.A, 'Согласие', '', 'var(--ac)') + C.gauge(m.D, 'Сомнение', '', 'var(--bad)') + C.gauge(m.T, 'Напряжение', '', '#F5C451'); }
  },
  reacts() { const el = $('#cR'); if (!el) return; const tp = this.m.topics.filter(x => x.done); el.innerHTML = tp.length ? C.bars(tp.map(x => [x.name, x.react, null, x.react > .08 ? 'позитив' : x.react < -.08 ? 'против' : 'ровно']), true) : '<p class="k">Реакция появится через 8 секунд после отметки.</p>'; },
  charts() { const m = this.m; if (!m || !m.hist.length) return; const t1 = m.hist[m.hist.length - 1][0], t0 = Math.max(0, t1 - 180000); C.lines($('#cTL'), [{ pts: m.hist.map(h => [h[0], h[1]]), col: '#C8FF2E', w: 2.4, label: 'интерес' }, { pts: m.hist.map(h => [h[0], h[2]]), col: cssv('--fg'), label: 'согласие' }, { pts: m.hist.map(h => [h[0], h[3]]), col: '#FF5C5C', label: 'сомнение' }], { t0, t1: Math.max(t1, t0 + 10000), bands: m.topics.map(x => ({ t0: x.t0, t1: x.t1, col: 'rgba(128,128,128,.14)', label: x.name })) }); },
  finish() {
    const m = this.m, el = $('#cRep'); if (!m || !el || !m.hist.length) return;
    const tp = m.topics.filter(x => x.done).sort((a, b) => b.react - a.react), best = tp[0], worst = tp[tp.length - 1];
    const aI = mean(m.hist.map(h => h[1])), aD = mean(m.hist.map(h => h[3])), aA = mean(m.hist.map(h => h[2]));
    const rec = [];
    if (worst && worst.react < -.05) rec.push(`Сопротивление на теме «${worst.name}». Подготовь аргументы и вопрос «что для вас важно здесь?».`);
    if (best && best.react > .05) rec.push(`Лучше всего зашла тема «${best.name}». Начни следующую встречу с неё.`);
    if (aD > .4) rec.push('В целом много сомнения: клиенту не хватает доверия или конкретики. Дай кейсы и цифры.');
    if (aI < .4) rec.push('Интерес был невысоким — больше спрашивай о его задачах, меньше рассказывай о себе.');
    if (aA > .45) rec.push('Сигналов согласия много — можно переходить к предложению и срокам.');
    if (!rec.length) rec.push('Встреча прошла ровно. Отмечай больше тем — так видно, что работает.');
    this.txt = `MIGI · Встреча с клиентом ${new Date().toLocaleString('ru')}\nИнтерес ${pct(aI)}%, согласие ${pct(aA)}%, сомнение ${pct(aD)}%\n` + tp.map(x => `${x.name}: ${x.react > .08 ? 'позитив' : x.react < -.08 ? 'сопротивление' : 'ровно'} (${Math.round(x.react * 100)})`).join('\n') + '\n\n' + rec.join('\n');
    el.innerHTML = `<h3>Итог встречи</h3><div class="meters"><div class="m"><small>Средний интерес</small><b>${pct(aI)}%</b></div><div class="m"><small>Согласие</small><b>${pct(aA)}%</b></div><div class="m"><small>Сомнение</small><b>${pct(aD)}%</b></div><div class="m"><small>Тем отмечено</small><b>${tp.length}</b></div></div><div class="card" style="margin-top:10px"><div class="k">Рекомендации</div><ul style="margin:6px 0 0;padding-left:18px">${rec.map(r => `<li>${esc(r)}</li>`).join('')}</ul></div>`;
    saveHist({ kind: 'Клиент', title: 'Встреча · ' + tp.length + ' тем', sum: `интерес ${pct(aI)}%, сомнение ${pct(aD)}%` });
  }
},

/* ---------- 4. Эфир ---------- */
live: {
  name: 'Эфир', srcs: ['front', 'back'], stt: true,
  idle() { idleGuide('Шоу для прямого эфира', 'Сценарий для TikTok: калибровка-челлендж на глазах у зрителей, вопросы из чата с большим вердиктом на экране, история на правдоподобие и финальная карточка.'); },
  intro() {
    sheet({ title: 'Эфир', sub: 'Ведущий голосом ведёт шоу, на экране крупные вердикты. Для эфира с компьютера: TikTok LIVE Studio → захват окна браузера, кнопка «Сцена» сделает кадр вертикальным.',
      roles: [{ k: 'self', t: 'Я в кадре', d: 'Отвечаю на вопросы зрителей сам' }, { k: 'other', t: 'Гость в кадре', d: 'Камера на гостя, вопросы задаю я' }],
      need: ['свет спереди', 'тишина вокруг', 'включи звук ведущего 🔊'],
      steps: ['Приветствие и проверка камеры', 'Челлендж: улыбка, удивление, взгляд, моргание — с галочками на экране', 'Норма: 5 секунд спокойно', 'Вопросы из чата: читаешь вопрос — отвечаешь — большой вердикт', 'История на правдоподобие, 30 секунд', 'Финал: счёт эфира и карточка'],
      go: async r => { this.role = r; X.FACES = 1; X.BODY = false; if (await camFor(r)) this.start(); } });
  },
  start() {
    this.score = []; const st = $('#stage'); st.classList.add('tall');
    Q.run([{ k: 'hi', title: 'Привет, эфир!', text: 'Скажи зрителям, что сейчас детектор MIGI будет считывать тебя в реальном времени. Нажми, когда готов.', say: 'Привет, эфир! Детектор MIGI включён. Сейчас проверим, можно ли тебя считать.', btns: [['Поехали', 'pri', () => Q.next()]] },
      step.cam(), step.task('smile'), step.task('brows'), step.task('left'), step.task('right'), step.task('blink'), step.still(5, 'Замри на 5 секунд', 'Это твоя норма. Не двигайся, смотри в камеру.'),
      this.chatStep(),
      { k: 'fin', title: 'Финал эфира', text: 'Счёт и карточка — в панели режима. Покажи её зрителям.', say: 'Эфир окончен. Вот твой итог.', enter: () => this.finish(), btns: [['Ещё раунд', 'pri', () => { Q.steps.splice(Q.i, 0, this.chatStep()); Q.i--; Q.next(); }]] }]);
  },
  chatStep() {
    const self = this; const st = { k: 'chat', title: 'Вопрос из чата', tag: 'раунд', text: 'Впиши вопрос зрителя или возьми случайный. Потом нажми «Отвечаю» и отвечай.' };
    st.ui = () => `<div class="row"><input id="lvQ" style="flex:1" placeholder="Вопрос зрителя" value="${esc(self.q || '')}"><button id="lvR">Случайный</button></div>`;
    st.bind = g => { g.querySelector('#lvR').onclick = () => { const a = SETS.fun; self.q = a[Math.floor(Math.random() * a.length)]; g.querySelector('#lvQ').value = self.q; }; };
    st.btns = [['Отвечаю', 'pri', () => { const v = ($('#lvQ').value || '').trim(); if (!v) { toast('Впиши вопрос'); return; } self.q = ''; const a = askStep({ text: v, self: self.role === 'self', yesno: false, onDone: seg => { self.score.push(seg); bigP(seg.p, verdictWord(seg.p).toUpperCase(), true); ME.say(verdictWord(seg.p) + '. ' + pct(seg.p) + ' процентов.'); self.list(); } }); a.title = 'Отвечай'; a.tag = 'раунд ' + (self.score.length + 1); const after = { k: 'after', title: 'Что дальше?', text: 'Ещё вопрос, история на правдоподобие или финал.', btns: [['Ещё вопрос', 'pri', () => { Q.steps.splice(Q.i + 1, 0, self.chatStep()); Q.next(); }], ['История 30 с', '', () => { Q.steps.splice(Q.i + 1, 0, self.storyStep()); Q.next(); }], ['Финал', '', () => Q.jump('fin')]] }; Q.steps.splice(Q.i + 1, 0, a, after); Q.next(); }], ['История 30 с', '', () => { Q.steps.splice(Q.i + 1, 0, self.storyStep()); Q.next(); }], ['Финал', '', () => Q.jump('fin')]];
    return st;
  },
  storyStep() {
    const self = this; const st = { k: 'story', title: 'История на правдоподобие', text: 'Расскажи историю из жизни — правдивую или выдуманную. Зрители гадают, а система считает 30 секунд.', say: 'Рассказывай историю. У тебя тридцать секунд.', dur: 30000, okText: 'Время!' };
    st.enter = () => { st.seg = { kind: 'q', t0: now(), text: 'История' }; S().segs.push(st.seg); };
    st.live = t => { if (t - (st._lt || 0) < 400) return null; st._lt = t; const tmp = ME.scoreSeg({ ...st.seg, ta: t }); bigP(tmp.p, 'история'); return `осталось ${Math.max(0, Math.ceil((30000 - (t - st.seg.t0)) / 1000))} с`; };
    const after = { k: 'after2', title: 'Что дальше?', btns: [['Вопрос из чата', 'pri', () => { Q.steps.splice(Q.i + 1, 0, self.chatStep()); Q.next(); }], ['Финал', '', () => Q.jump('fin')]] };
    st.done = () => { st.seg.ta = now(); ME.scoreSeg(st.seg); self.score.push(st.seg); bigP(st.seg.p, verdictWord(st.seg.p).toUpperCase(), true); ME.say('История: ' + verdictWord(st.seg.p).toLowerCase()); self.list(); Q.steps.splice(Q.i + 1, 0, after); };
    return st;
  },
  panel() { return `<div class="k">Эфир</div><h2>Шоу-режим</h2><p class="lead">Крупный вердикт на экране, голос ведущего и счёт эфира.</p>
    <div class="row"><button id="lvScene" class="inv">Сцена на весь экран</button><button id="lvVert">Вертикальный кадр</button></div>
    <div class="sec card"><div class="k">Сейчас</div><div id="lvBars">${liveEmo()}</div></div>
    <div class="sec"><h3>Раунды</h3><div class="qs" id="lvList"><p class="k">Раунды появятся здесь.</p></div></div><div class="sec" id="lvRes"></div>`; },
  bindPanel() {
    $('#lvScene').onclick = () => { const st = $('#stage'); try { st.requestFullscreen ? st.requestFullscreen() : st.webkitRequestFullscreen(); } catch (e) { toast('Полный экран недоступен'); } };
    $('#lvVert').onclick = () => $('#stage').classList.toggle('tall');
  },
  tick() { const el = $('#lvBars'); if (el && (!this._b || performance.now() - this._b > 300)) { this._b = performance.now(); el.innerHTML = liveEmo(); } },
  list() { const el = $('#lvList'); if (!el) return; el.innerHTML = this.score.length ? this.score.slice().reverse().map(x => segCard(x, { label: true })).join('') : '<p class="k">Раунды появятся здесь.</p>'; bindLabels(el, () => this.list()); },
  finish() {
    const s = S(), P = s && profile(s), el = $('#lvRes'); if (!el) return;
    const sc = this.score; const avg = sc.length ? mean(sc.map(x => x.p)) : 0;
    el.innerHTML = `<h3>Счёт эфира</h3><div class="meters"><div class="m"><small>Раундов</small><b>${sc.length}</b></div><div class="m"><small>Средний процент</small><b>${pct(avg)}%</b></div><div class="m"><small>Похоже на правду</small><b>${sc.filter(x => x.p <= .38).length}</b></div><div class="m"><small>Похоже на ложь</small><b>${sc.filter(x => x.p > .6).length}</b></div></div>${sc.length ? `<div class="card" style="margin-top:10px">${C.bars(sc.map((x, i) => [(i + 1) + '. ' + (x.text || '').slice(0, 18), x.p, x.p > .6 ? 'var(--bad)' : x.p > .38 ? '#F5C451' : 'var(--ac)']))}</div>` : ''}<div class="sec" id="lvCard"></div>`;
    if (P) showCard(P, 'Итог эфира', $('#lvCard'));
    saveHist({ kind: 'Эфир', title: sc.length + ' раундов', sum: 'средний ' + pct(avg) + '%' });
  }
},

/* ---------- 5. Тело ---------- */
body: {
  name: 'Тело', srcs: ['back', 'front', 'file'], body: true,
  idle() { idleGuide('Язык тела', 'Скелет в реальном времени: открытая или закрытая поза, руки у лица, жесты, наклон к собеседнику, пожимание плечами.'); },
  intro() {
    sheet({ title: 'Язык тела', sub: 'Поставь телефон так, чтобы человек был виден минимум по пояс. Система строит скелет из 33 точек и считывает позу.',
      roles: [{ k: 'other', t: 'Считываю другого', d: 'Основная камера, человек в 1,5–2 метрах' }, { k: 'self', t: 'Себя', d: 'Фронтальная камера, отойди от телефона' }],
      need: ['видно плечи и руки', '1,5–2 метра', 'модель тела ≈ 12 МБ'],
      steps: ['Отойти — проверю, что видны плечи и руки', 'Норма позы: 5 секунд спокойно', 'Калибровка: скрестить руки, коснуться лица, пожестикулировать', 'Живой режим со шкалами', 'Разбор позы'],
      go: async r => { X.FACES = 1; X.BODY = true; if (await camFor(r)) this.start(); } });
  },
  start() {
    Q.run([step.body(), step.still(5, 'Стой спокойно 5 секунд', 'Руки свободно, смотри в камеру. Это норма позы.'), step.bodyTask('cross'), step.bodyTask('touch'), step.bodyTask('gest'),
      { k: 'free', title: 'Живой режим', text: 'Общайся как обычно. В панели режима — открытость, жесты, касания лица.', say: 'Калибровка тела пройдена.', btns: [['Разбор', 'pri', () => Q.next()]] },
      { k: 'fin', title: 'Разбор позы', enter: () => this.finish(), btns: [['Заново', 'pri', () => this.intro()]] }]);
  },
  panel() { return `<div class="k">Тело</div><h2>Язык тела</h2><p class="lead">Поза, руки и жесты — сигналы, которые человек контролирует хуже, чем лицо.</p><div class="gauges" id="bG"></div><div class="sec"><h3>Динамика позы</h3><canvas class="ch" id="bTL"></canvas><p class="k" style="margin:6px 0 0">Линия — открытость позы; красные полосы — скрещённые руки; штрихи снизу — касания лица.</p></div><div class="sec" id="bRes"></div>`; },
  tick(t) {
    if (this._g && t - this._g < 400) return; this._g = t; const s = S(), b = s && s.body.last, g = $('#bG'); if (!g) return;
    const dur = s.frames.length ? (s.frames[s.frames.length - 1].t - s.frames[0].t) / 60000 : 0;
    g.innerHTML = C.gauge(b ? b.open : 0, 'Открытость', b ? (b.crossed ? 'руки скрещены' : b.hidden ? 'кисти спрятаны' : 'открыта') : 'нет тела') + C.gauge(clamp((b ? b.ge : 0) * 4, 0, 1), 'Жестикуляция', (dur > .1 ? Math.round(s.body.gest / dur) : 0) + ' жестов/мин') + C.gauge(clamp(s.body.touches.length / 10, 0, 1), 'Касания лица', s.body.touches.length + ' раз', 'var(--bad)') + C.gauge(b ? (b.lean + 1) / 2 : .5, 'Наклон', b ? (b.lean > .15 ? 'к собеседнику' : b.lean < -.15 ? 'отстраняется' : 'ровно') : '—', cssv('--fg'));
  },
  charts() { const s = S(); if (!s) return; const fr = s.frames.filter(f => f.b); if (!fr.length) return; const t1 = fr[fr.length - 1].t, t0 = X.SRC === 'file' ? 0 : Math.max(0, t1 - 90000); const bands = []; let st = null; for (const f of fr) { if (f.b[1] && st == null) st = f.t; if (!f.b[1] && st != null) { bands.push({ t0: st, t1: f.t, col: 'rgba(255,92,92,.25)' }); st = null; } } C.lines($('#bTL'), [{ pts: fr.map(f => [f.t, f.b[0]]), col: '#C8FF2E', w: 2.4, label: 'открытость', fill: 'rgba(200,255,46,.12)' }], { t0, t1: Math.max(t1, t0 + 10000), bands, ticks: s.body.touches.map(x => ({ t: x.t, col: '#FF5C5C' })) }); },
  finish() { const el = $('#bRes'); if (el) el.innerHTML = bodyReport(S()); }
},

/* ---------- 6. Видео ---------- */
video: {
  name: 'Видео', srcs: ['file'], bodyOpt: true,
  idle() { idleGuide('Разбор любого видео', 'Загрузи интервью, переговоры, сторис или запись, где человек что-то делает. Покадровый разбор лица, тела и голоса, ключевые моменты с кадрами и полный отчёт с графиками.'); },
  intro() {
    sheet({ title: 'Разбор видео', sub: 'Покадровый режим проходит ролик кадр за кадром — точнее и не зависит от скорости телефона. Звук для голоса и пауз берётся из файла.',
      roles: [{ k: 'frames', t: 'Покадрово (точно)', d: '8–12 кадров в секунду, можно оставить вкладку и ждать' }, { k: 'live', t: 'В реальном времени', d: 'Видео играет со звуком, можно ставить метки вопросов' }],
      extra: `<label class="row k" style="margin:8px 0"><input type="checkbox" id="shB" checked style="min-height:0;width:16px;height:16px"> Анализировать тело (если человек виден по пояс)</label>`,
      need: ['MP4 или MOV', 'лицо видно хотя бы иногда'],
      steps: ['Выбрать файл', 'Разбор с прогрессом', 'Итог: графики эмоций, напряжения, пульса, позы', 'Ключевые моменты с кадрами', 'Фрагменты речи с процентами'],
      cta: 'Выбрать видео', go: r => { X.FACES = 1; X.BODY = $('#shB') ? $('#shB').checked : false; this.bodyOn = X.BODY; pickFile(r === 'frames'); } });
  },
  begin(frames) {
    if (frames) Q.run([{ k: 'scan', title: 'Разбираю видео покадрово', text: 'Можно не смотреть — я сообщу, когда закончу.', noskip: true, live: () => `${pct(this.p || 0)}% · ${fmtT(ME.vid.currentTime * 1000)} из ${fmtT((ME.vid.duration || 0) * 1000)}`, btns: [['Остановить', '', () => ME.cancelFrames()]] }, { k: 'fin', title: 'Разбор готов', text: 'Отчёт в панели режима. Ниже кадры ключевых моментов.', btns: [['Другое видео', 'pri', () => this.intro()], ['Копировать отчёт', '', () => copy(this.txt || report('видео'))]] }]);
    else Q.run([{ k: 'play', title: 'Видео играет', text: 'Если в ролике задают вопросы — ставь метки: «Вопрос» после вопроса, «Ответ» когда ответили.', btns: [['Вопрос', 'pri', () => this.mq()], ['Ответ', '', () => this.ma()], ['Пауза', '', () => ME.vid.paused ? ME.vid.play() : ME.vid.pause()]] }, { k: 'fin', title: 'Разбор готов', text: 'Отчёт в панели режима.', btns: [['Другое видео', 'pri', () => this.intro()], ['Копировать отчёт', '', () => copy(this.txt || report('видео'))]] }]);
  },
  mq() { this.cur = { kind: 'q', t0: now(), text: 'Метка ' + (S().segs.length + 1) }; S().segs.push(this.cur); toast('Метка вопроса'); },
  ma() { if (!this.cur) return; this.cur.ta = now(); ME.scoreSeg(this.cur); this.cur = null; toast('Ответ отмечен'); },
  panel() { return `<div class="k">Видео</div><h2>Покадровый разбор</h2><p class="lead">Лицо, голос и тело по всему ролику.</p><div id="vSum"><div class="card"><p class="k" style="margin:0">Отчёт появится после разбора.</p></div></div>
    <div class="sec"><h3>Поток эмоций</h3><canvas class="ch" id="vStream"></canvas></div>
    <div class="sec"><h3>Напряжение и пульс</h3><canvas class="ch" id="vTL"></canvas></div>
    <div class="sec hide" id="vBodyS"><h3>Открытость позы</h3><canvas class="ch" id="vBody"></canvas></div>
    <div class="sec" id="vMore"></div>`; },
  charts() {
    const s = S(); if (!s || !s.frames.length) return; const t1 = Math.max(1000, s.frames[s.frames.length - 1].t);
    C.stream($('#vStream'), s.frames, 0, t1);
    C.lines($('#vTL'), [{ pts: s.frames.filter(f => f.st != null).map(f => [f.t, Math.min(1, f.st * 1.6)]), col: cssv('--fg'), label: 'напряжение' }, { pts: s.hr.map(h => [h[0], (h[1] - 50) / 80]), col: '#FF5C5C', w: 1.5, label: 'пульс' }], { t0: 0, t1, bands: s.segs.filter(x => x.p != null).map(x => ({ t0: x.t0, t1: x.ta, col: x.p > .6 ? 'rgba(255,92,92,.25)' : x.p > .38 ? 'rgba(245,196,81,.25)' : 'rgba(200,255,46,.2)' })), ticks: s.blinks.map(b => ({ t: b.t, col: cssv('--mu') })), dots: s.micro.map(m => ({ t: m.t, col: EMO.find(e => e[0] === m.k)[2] })) });
    const fb = s.frames.filter(f => f.b); $('#vBodyS') && $('#vBodyS').classList.toggle('hide', !fb.length);
    if (fb.length) C.lines($('#vBody'), [{ pts: fb.map(f => [f.t, f.b[0]]), col: '#C8FF2E', w: 2.4, fill: 'rgba(200,255,46,.12)', label: 'открытость' }], { t0: 0, t1, ticks: s.body.touches.map(x => ({ t: x.t, col: '#FF5C5C' })) });
  },
  async analyze() {
    const s = S(); if (!s || s.frames.length < 20) { $('#vSum').innerHTML = '<p class="card">Лицо почти не найдено в ролике.</p>'; return; }
    if (!s.segs.length) {
      const U = s.utt.filter(u => u.t1 - u.t0 > 900);
      if (U.length) U.slice(0, 40).forEach((u, i) => s.segs.push({ kind: 'utt', t0: Math.max(0, u.t0 - 1200), ta: u.t1, text: 'Фрагмент ' + (i + 1) + ' · ' + fmtT(u.t0) }));
      else { const end = s.frames[s.frames.length - 1].t; for (let a = 0; a + 3000 < end && s.segs.length < 40; a += 6000) s.segs.push({ kind: 'utt', t0: a, ta: Math.min(end, a + 6000), text: 'Отрезок ' + fmtT(a) }); }
    }
    s.segs.forEach(x => { if (!x.ta) x.ta = x.t0 + 6000; ME.scoreSeg(x); });
    const P = profile(s), fr = s.frames, okR = fr.filter(f => f.ok).length / fr.length, dur = fr[fr.length - 1].t;
    // ключевые моменты
    const moments = []; const pick = (t, why) => { if (!moments.some(m => Math.abs(m.t - t) < 2500)) moments.push({ t, why }); };
    fr.filter(f => f.st != null).sort((a, b) => b.st - a.st).slice(0, 40).forEach(f => moments.length < 3 && pick(f.t, 'пик напряжения'));
    s.micro.filter(m => NEG.has(m.k)).slice(0, 3).forEach(m => pick(m.t, 'микро: ' + EMO.find(e => e[0] === m.k)[1].toLowerCase()));
    const jp = fr.filter(f => f.e).sort((a, b) => b.e[0] - a.e[0])[0]; if (jp) pick(jp.t, 'пик радости');
    s.body.touches.slice(0, 2).forEach(x => pick(x.t, 'рука у лица'));
    moments.sort((a, b) => a.t - b.t);
    for (const m of moments.slice(0, 8)) m.img = await ME.seekThumb(m.t);
    const top = s.segs.filter(x => x.p != null).sort((a, b) => b.p - a.p);
    for (const x of top.slice(0, 3)) x.img = await ME.seekThumb((x.t0 + x.ta) / 2, 320);
    const hr = s.hr.length ? Math.round(median(s.hr.map(h => h[1]))) : null;
    $('#vSum').innerHTML = `<div class="meters"><div class="m"><small>Длительность</small><b>${fmtT(dur)}</b></div><div class="m"><small>Лицо в кадре</small><b>${pct(okR)}%</b></div><div class="m"><small>Фрагментов</small><b>${s.segs.length}</b></div><div class="m"><small>Макс. процент</small><b>${top[0] ? pct(top[0].p) : 0}%</b></div><div class="m"><small>Пульс</small><b>${hr || '—'}</b></div><div class="m"><small>Микровыражения</small><b>${s.micro.length}</b></div></div>`;
    $('#vMore').innerHTML = `${moments.length ? `<h3>Ключевые моменты</h3><div class="thumbs">${moments.map(m => `<figure>${m.img ? `<img src="${m.img}" alt="">` : ''}<figcaption><b class="num">${fmtT(m.t)}</b> · ${esc(m.why)}</figcaption></figure>`).join('')}</div>` : ''}
      ${P ? `<div class="sec"><h3>Профиль человека в ролике</h3>${profileHTML(P)}</div>` : ''}
      <div class="sec"><h3>Карта взгляда</h3>${C.heat(s.gaze, false)}<p class="k">Направления от лица человека в кадре.</p></div>
      ${this.bodyOn && fr.some(f => f.b) ? `<div class="sec"><h3>Тело</h3>${bodyReport(s)}</div>` : ''}
      <div class="sec"><h3>Фрагменты речи</h3><p class="k" style="margin:0 0 6px">Каждый фрагмент сравнивается с нормой этого же человека в ролике.</p><div class="qs" id="vSegs">${top.map(x => segCard(x, { label: true })).join('')}</div></div>`;
    bindLabels($('#vSegs'), () => this.analyze());
    this.charts();
    this.txt = report('видео') + (P ? `\nТип реакций: ${P.type[0]}. Напряжение ${pct(P.st)}%, моргания ${Math.round(P.br)}/мин.` : '');
    saveHist({ kind: 'Видео', title: 'Ролик ' + fmtT(dur), sum: 'макс. ' + (top[0] ? pct(top[0].p) : 0) + '%, фрагментов ' + s.segs.length });
    if (Q.cur() && Q.cur().k !== 'fin') Q.jump('fin');
    toast('Разбор видео готов');
  },
  end() { this.analyze(); }
},

/* ---------- 7. Двое в кадре ---------- */
pair: {
  name: 'Двое в кадре', srcs: ['front', 'back', 'file'], faces: 2,
  SUB: {
    talk: ['Разговор', 'Резонанс, кто ведёт, кто сколько говорит, перебивания, внимание друг к другу.'],
    compat: ['Совместимость', 'Ведущий задаёт 8 вопросов паре. Совпали реакции или разошлись — и итоговый процент.'],
    empathy: ['Эмпатия', 'Каждый по 30 секунд рассказывает историю. Кто лучше чувствует другого, пока слушает?'],
    duel: ['Дуэль покерфейс', '40 секунд провокаций. Кто первым выдаст эмоцию — проиграл.']
  },
  Q8: ['Кто из вас чаще уступает в споре?', 'Представьте: месяц отпуска только вдвоём.', 'Кто первым идёт мириться?', 'Деньги: копить или тратить?', 'Кто из вас ревнивее?', 'Вспомните первое впечатление друг о друге.', 'Общий бизнес — да или нет?', 'Кто в вашей паре главный?'],
  PROV: ['Вспомните самый неловкий момент вместе', 'Представьте, что вы выиграли миллион', 'Кто-то из вас храпит', 'Скажите друг другу комплимент', 'Посмотрите друг другу в глаза', 'Представьте лимон во рту', 'Вспомните бывших', 'Кто из вас лучше целуется?'],
  idle() { idleGuide('Двое в кадре', 'Четыре режима для двоих: разговор с резонансом и долей речи, совместимость по вопросам, тест на эмпатию и дуэль покерфейс. Для пар, партнёров, переговоров и эфиров.'); },
  intro() {
    sheet({ title: 'Двое в кадре', tag: 'Режим для двоих', sub: 'Сядьте рядом, оба лица в кадре примерно одного размера. Система подпишет вас как A и B прямо на видео.',
      roles: Object.entries(this.SUB).map(([k, v]) => ({ k, t: v[0], d: v[1] })),
      extra: `<div class="k" style="margin-top:8px">Камера</div><select id="prC" style="width:100%;margin:6px 0"><option value="self">Фронтальная — мы оба смотрим в экран</option><option value="other">Основная — снимаю пару со стороны</option></select>`,
      need: ['оба лица в кадре', 'свет спереди', '1–3 минуты'], cta: 'Начать',
      go: async r => { this.sub = r; const cam = $('#prC').value; X.FACES = 2; X.BODY = false; if (await camFor(cam)) this.start(); } });
  },
  reset() { this.st = { tA: 0, tB: 0, both: 0, n: 0, lookA: 0, lookB: 0, intr: [], mir: 0, talkA: false, talkB: false, hist: [], lastA: 0, lastB: 0, pa: false, pb: false }; this.res = null; const r = $('#prRes'); if (r) r.innerHTML = ''; },
  two() { return { k: 'two', title: 'Сядьте рядом', text: 'Оба лица в кадре, примерно одного размера. На видео появятся метки A и B.', say: 'Сядьте рядом, чтобы оба лица были в кадре.', auto: () => S().tr[0].last && S().tr[1].last, hold: 1200, okText: 'Вижу двоих', live: () => (S().tr[0].last ? 1 : 0) + (S().tr[1].last ? 1 : 0) + ' из 2 лиц' }; },
  start() {
    this.reset(); const self = this, sub = this.sub || 'talk';
    if (sub === 'talk') Q.run([this.two(), { k: 'norm', title: 'Поговорите 20 секунд', text: 'О чём угодно: как прошёл день. Это норма каждого.', say: 'Поговорите двадцать секунд о чём угодно.', dur: 20000, okText: 'Норма снята' },
      { k: 'live', title: 'Разговор идёт', text: 'Обсуждайте что хотите: спорьте, шутите, договаривайтесь. В панели режима — резонанс, кто ведёт и кто сколько говорит.', btns: [['Итог разговора', 'pri', () => Q.next()]] },
      { k: 'fin', title: 'Итог разговора', enter: () => this.finTalk(), btns: [['Другой режим', 'pri', () => this.intro()]] }]);
    if (sub === 'compat') {
      const qs = this.Q8.map((q, i) => ({ k: 'cq', title: `Вопрос ${i + 1} из 8`, tag: 'совместимость', ui: () => `<div class="qbig">${esc(q)}</div>`, text: 'Просто реагируйте и отвечайте вслух — как есть.', say: q, dur: 9000, okText: 'Записал',
        enter() { this.t0 = now(); big(`<div class="l">Вопрос ${i + 1} из 8</div><div class="v" style="font-size:clamp(18px,4vw,30px);line-height:1.15">${esc(q)}</div>`, true); },
        done(t) { self.cqs = self.cqs || []; self.cqs.push(self.window(this.t0 + 1500, t, q)); } }));
      this.cqs = [];
      Q.run([this.two(), step.still(4, 'Замрите на 4 секунды', 'Оба смотрите в камеру, лица спокойные.'), ...qs, { k: 'fin', title: 'Ваша совместимость', enter: () => { big(''); this.finCompat(); }, btns: [['Другой режим', 'pri', () => this.intro()]] }]);
    }
    if (sub === 'empathy') {
      const part = (who, other) => ({ k: 'em' + who, title: `${who} рассказывает, ${other} слушает`, tag: '30 секунд', text: `${who}: расскажи историю, которая тебя тронула или разозлила. ${other}: просто слушай и смотри на ${who}.`, say: `${who} рассказывает, ${other} слушает. Поехали.`, dur: 30000, okText: 'Время', enter() { this.t0 = now(); big(`<div class="l">Говорит</div><div class="v">${who}</div><div class="l">${other} слушает</div>`, true); }, done(t) { self.emp = self.emp || {}; self.emp[who] = [this.t0, t]; } });
      this.emp = {};
      Q.run([this.two(), step.still(4, 'Замрите на 4 секунды', 'Оба смотрите в камеру.'), part('A', 'B'), part('B', 'A'), { k: 'fin', title: 'Кто лучше чувствует', enter: () => { big(''); this.finEmp(); }, btns: [['Другой режим', 'pri', () => this.intro()]] }]);
    }
    if (sub === 'duel') {
      let leak = [0, 0], n = 0, m0 = [0, 0];
      Q.run([this.two(), step.still(4, 'Каменные лица', 'Оба максимально нейтральны. Через 4 секунды начнутся провокации.'),
        { k: 'duel', title: 'Дуэль!', tag: '40 секунд', dur: 40000, say: 'Дуэль началась. Держите лица.', enter: () => { m0 = [S().tr[0].micro.length, S().tr[1].micro.length]; self.t0 = now(); },
          live: t => { const i = Math.floor((t - self.t0) / 5000) % self.PROV.length; if (i !== self.pi) { self.pi = i; big(`<div class="v" style="font-size:clamp(18px,4vw,30px);line-height:1.15">${esc(self.PROV[i])}</div>`); ME.say(self.PROV[i]); } const s = S(); [0, 1].forEach(k => { const L = s.tr[k].last; if (L && Math.max(...EMO.slice(0, 7).map(([e]) => L.E.e[e])) > .45) leak[k]++; }); n++; return `прорывы: A ${pct(leak[0] / Math.max(1, n))}% · B ${pct(leak[1] / Math.max(1, n))}%`; },
          done: () => { const s = S(), sc = [0, 1].map(k => Math.round(clamp(100 - leak[k] / Math.max(1, n) * 160 - (s.tr[k].micro.length - m0[k]) * 5, 0, 100))); self.duelRes = sc; const w = sc[0] === sc[1] ? 'Ничья' : sc[0] > sc[1] ? 'Победил A' : 'Победил B'; big(`<div class="l">${w}</div><div class="v">${sc[0]} : ${sc[1]}</div>`, true); ME.say(w); } },
        { k: 'fin', title: 'Итог дуэли', enter: () => this.finDuel(), btns: [['Реванш', 'pri', () => this.start()], ['Другой режим', '', () => this.intro()]] }]);
    }
  },
  tick(t) {
    const s = S(), st = this.st; if (!s || !st) return; const a = s.tr[0].last, b = s.tr[1].last;
    if (a && b) {
      const ja = a.E.e.joy > .5, jb = b.E.e.joy > .5; if (ja && !st.pa) st.lastA = t; if (jb && !st.pb) st.lastB = t; if ((ja && !st.pa && t - st.lastB < 1500) || (jb && !st.pb && t - st.lastA < 1500)) st.mir++; st.pa = ja; st.pb = jb;
      const talk = tr => { const se = tr.series.slice(-14).map(x => x[5]); return se.length > 8 && sd(se) > .55; };
      const ta = talk(s.tr[0]), tb = talk(s.tr[1]);
      if (ta && !st.talkA && st.talkB) st.intr.push({ t, who: 'A' }); if (tb && !st.talkB && st.talkA) st.intr.push({ t, who: 'B' });
      st.talkA = ta; st.talkB = tb; st.n++; if (ta) st.tA++; if (tb) st.tB++; if (ta && tb) st.both++;
      if (a.dx > .18) st.lookA++; if (b.dx < -.18) st.lookB++;
    }
    if (!this._h || t - this._h > 300) {
      this._h = t; const sy = ME.sync(); st.hist.push([t, sy, a ? a.E.e.joy : null, b ? b.E.e.joy : null]);
      const g = $('#pG'); if (g) { const lag = ME.leader(), tot = Math.max(1, st.tA + st.tB); g.innerHTML = C.gauge(sy, 'Резонанс') + C.gauge(st.tA / tot, 'Доля речи A', 'B — ' + pct(st.tB / tot) + '%', cssv('--fg')) + C.gauge(clamp(st.mir / 8, 0, 1), 'Зеркальные улыбки', st.mir + ' раз', '#F5C451') + `<div class="gauge"><div class="k">Ведёт</div><b style="margin:18px 0 6px;font-size:28px">${lag > 2 ? 'A' : lag < -2 ? 'B' : '='}</b><small>${lag > 2 ? 'B подстраивается под A' : lag < -2 ? 'A подстраивается под B' : 'на равных'}</small></div>`; }
    }
  },
  window(a, b, q) {
    const s = S(), A = s.tr[0].series.filter(x => x[0] >= a && x[0] <= b), B = s.tr[1].series.filter(x => x[0] >= a && x[0] <= b);
    const n = Math.min(A.length, B.length), A2 = A.slice(-n), B2 = B.slice(-n);
    const cs = n > 8 ? Math.max(0, ME.corr(A2.map(x => x[4]), B2.map(x => x[4]))) : 0, ce = n > 8 ? Math.max(0, ME.corr(A2.map(x => x[7]), B2.map(x => x[7]))) : 0;
    const both = n ? A2.filter((x, i) => x[1] > .45 && B2[i][1] > .45).length / n : 0, look = n ? A2.filter((x, i) => x[6] > .18 && B2[i][6] < -.18).length / n : 0;
    const ea = mean(A2.map(x => x[7])), eb = mean(B2.map(x => x[7]));
    const v = clamp(cs * .35 + ce * .25 + both * 1.2 + look * .8 + (1 - Math.min(1, Math.abs(ea - eb) * 3)) * .2, 0, 1);
    return { q, v, both, look, ea, eb };
  },
  finTalk() {
    const st = this.st, el = $('#prRes'); if (!el) return; const tot = Math.max(1, st.tA + st.tB), avg = mean(st.hist.slice(-400).map(x => x[1])), lag = ME.leader();
    const la = st.lookA / Math.max(1, st.n), lb = st.lookB / Math.max(1, st.n), ia = st.intr.filter(x => x.who === 'A').length, ib = st.intr.filter(x => x.who === 'B').length;
    const notes = [];
    notes.push(avg > .6 ? 'Сильный резонанс: вы реагируете синхронно, разговор течёт.' : avg > .35 ? 'Хороший контакт, но местами каждый в своём ритме.' : 'Пока каждый в своём ритме — нет общей волны.');
    if (Math.abs(st.tA - st.tB) / tot > .3) notes.push(`${st.tA > st.tB ? 'A' : 'B'} говорит заметно больше (${pct(Math.max(st.tA, st.tB) / tot)}%). Для баланса второму стоит задавать больше вопросов.`);
    if (ia + ib >= 3) notes.push(`Перебиваний: A — ${ia}, B — ${ib}. ${ia > ib ? 'A' : 'B'} чаще входит в чужую речь.`);
    if (Math.abs(la - lb) > .15) notes.push(`${la > lb ? 'A' : 'B'} чаще смотрит на собеседника — внимательнее слушает.`);
    if (lag > 2 || lag < -2) notes.push(`Эмоциональный лидер — ${lag > 2 ? 'A' : 'B'}: второй подхватывает его улыбки с задержкой.`);
    el.innerHTML = `<div class="card" style="background:var(--fg);color:var(--bg)"><div class="k" style="color:inherit;opacity:.6">Резонанс разговора</div><div style="font:800 clamp(56px,10vw,88px)/1 var(--num);letter-spacing:-.06em;margin:6px 0">${pct(avg)}%</div><ul style="margin:0;padding-left:18px">${notes.map(n => `<li style="margin:4px 0">${esc(n)}</li>`).join('')}</ul></div>
    <div class="sec card">${C.bars([['Говорит A', st.tA / tot, 'var(--ac)'], ['Говорит B', st.tB / tot, cssv('--fg')], ['Смотрит на B', la * 2, 'var(--ac)', pct(la)], ['Смотрит на A', lb * 2, cssv('--fg'), pct(lb)], ['Перебивает A', ia / 10, 'var(--bad)', ia], ['Перебивает B', ib / 10, 'var(--bad)', ib], ['Зеркальные улыбки', st.mir / 10, '#F5C451', st.mir]])}</div>`;
    saveHist({ kind: 'Двое · разговор', title: 'Резонанс ' + pct(avg) + '%', sum: `речь A ${pct(st.tA / tot)}% / B ${pct(st.tB / tot)}%` });
  },
  finCompat() {
    const el = $('#prRes'); if (!el || !this.cqs.length) return; const tot = mean(this.cqs.map(x => x.v)), P = pct(clamp(tot * 1.25, 0, 1));
    const word = P >= 75 ? 'Вы на одной волне' : P >= 55 ? 'Хорошая совместимость' : P >= 35 ? 'Разные, но интересные друг другу' : 'Противоположности';
    const best = this.cqs.slice().sort((a, b) => b.v - a.v)[0], worst = this.cqs.slice().sort((a, b) => a.v - b.v)[0];
    el.innerHTML = `<div class="card" style="background:var(--ac);color:var(--onac);border-color:var(--ac)"><div class="k" style="color:inherit;opacity:.7">Совместимость по реакциям</div><div style="font:800 clamp(64px,12vw,104px)/1 var(--num);letter-spacing:-.06em;margin:6px 0">${P}%</div><b style="font-size:20px">${word}</b><p style="margin:8px 0 0">Сильнее всего совпали на «${esc(best.q)}». Разошлись на «${esc(worst.q)}».</p></div>
    <div class="sec card"><div class="k">По вопросам</div>${C.bars(this.cqs.map(x => [x.q.length > 30 ? x.q.slice(0, 29) + '…' : x.q, clamp(x.v * 1.25, 0, 1), x.v > .5 ? 'var(--ac)' : x.v > .3 ? '#F5C451' : 'var(--bad)', x.v > .5 ? 'совпали' : x.v > .3 ? 'частично' : 'разошлись']))}</div>
    <p class="k">Считаются синхронность улыбок и эмоций, общие улыбки и взгляды друг на друга во время каждого вопроса.</p>`;
    ME.say(`Ваша совместимость ${P} процентов. ${word}.`);
    saveHist({ kind: 'Двое · совместимость', title: P + '%', sum: word });
  },
  finEmp() {
    const el = $('#prRes'), s = S(); if (!el || !this.emp.A || !this.emp.B) return;
    const score = (spk, lst, [a, b]) => { const S1 = s.tr[spk].series.filter(x => x[0] >= a && x[0] <= b), S2 = s.tr[lst].series.filter(x => x[0] >= a && x[0] <= b); const n = Math.min(S1.length, S2.length); if (n < 20) return 0; const x = S1.slice(-n).map(v => v[7]), y = S2.slice(-n).map(v => v[7]); let best = 0; for (let l = 0; l <= 12; l++) best = Math.max(best, ME.corr(x.slice(0, n - l), y.slice(l))); const nods = s.tr[lst].heads.filter(h => h.k === 'nod' && h.t >= a && h.t <= b).length, look = S2.filter(v => lst === 0 ? v[6] > .18 : v[6] < -.18).length / S2.length; return clamp(Math.max(0, best) * .55 + Math.min(1, nods / 4) * .2 + look * .4, 0, 1); };
    const eB = score(0, 1, this.emp.A), eA = score(1, 0, this.emp.B), w = Math.abs(eA - eB) < .05 ? 'Оба чувствуете друг друга одинаково' : eA > eB ? 'A — более эмпатичный слушатель' : 'B — более эмпатичный слушатель';
    el.innerHTML = `<div class="two"><div class="card"><div class="k">Эмпатия A</div><div style="font:800 64px/1 var(--num)">${pct(eA)}</div><p class="k">пока слушал B</p></div><div class="card"><div class="k">Эмпатия B</div><div style="font:800 64px/1 var(--num)">${pct(eB)}</div><p class="k">пока слушал A</p></div></div><div class="tip">${esc(w)}<small>Считается, насколько эмоции слушателя повторяли эмоции рассказчика, кивки и взгляд на рассказчика.</small></div>`;
    ME.say(w); saveHist({ kind: 'Двое · эмпатия', title: w, sum: `A ${pct(eA)} · B ${pct(eB)}` });
  },
  finDuel() { const el = $('#prRes'), sc = this.duelRes; if (!el || !sc) return; el.innerHTML = `<div class="card" style="text-align:center"><div class="k">Дуэль покерфейс</div><div style="font:800 clamp(56px,12vw,96px)/1 var(--num);margin:8px 0">${sc[0]} : ${sc[1]}</div><b>${sc[0] === sc[1] ? 'Ничья' : sc[0] > sc[1] ? 'Каменное лицо — у A' : 'Каменное лицо — у B'}</b></div>`; saveHist({ kind: 'Двое · дуэль', title: sc.join(' : '), sum: '' }); },
  panel() { return `<div class="k">Двое в кадре</div><h2>Резонанс двоих</h2><p class="lead">Синхронность мимики, кто ведёт, кто сколько говорит и кто кого слушает.</p><div class="gauges" id="pG"></div><div class="sec"><h3>Улыбки A и B</h3><canvas class="ch" id="pTL"></canvas></div><div class="sec" id="prRes"></div>`; },
  charts() { const h = this.st && this.st.hist; if (!h || !h.length) return; const t1 = h[h.length - 1][0], t0 = Math.max(0, t1 - 60000); C.lines($('#pTL'), [{ pts: h.filter(x => x[2] != null).map(x => [x[0], x[2]]), col: '#C8FF2E', w: 2.4, label: 'A' }, { pts: h.filter(x => x[3] != null).map(x => [x[0], x[3]]), col: cssv('--fg'), label: 'B' }, { pts: h.map(x => [x[0], x[1]]), col: '#F5C451', w: 1.5, label: 'резонанс' }], { t0, t1: Math.max(t1, t0 + 10000), dots: (this.st.intr || []).map(x => ({ t: x.t, col: '#FF5C5C' })) }); },
  finish() { if (this.sub === 'talk') this.finTalk(); }
},

/* ---------- 8. Портрет ---------- */
face: {
  name: 'Портрет', srcs: ['front', 'photo'],
  idle() { idleGuide('Портрет по чертам лица', 'Брови, глаза, губы, пропорции и симметрия: что говорит традиция чтения лица и как такое лицо считывают окружающие.'); },
  intro() {
    sheet({ title: 'Портрет по лицу', sub: 'Лучше всего — нейтральное лицо анфас, ровный свет, волосы не закрывают брови.', roles: [{ k: 'self', t: 'Камера', d: 'Фронтальная, 5 секунд' }, { k: 'photo', t: 'Фото', d: 'Своё или чужое' }], steps: ['Проверка лица', '4 секунды нейтрального лица', 'Радар и 14 черт'],
      go: async r => { if (r === 'photo') { $('#fPic').click(); return; } X.FACES = 1; X.BODY = false; if (await camFor(r)) this.start(); } });
  },
  start() { Q.run([step.cam(), step.still(4, 'Нейтральное лицо', 'Без улыбки, анфас, смотри в камеру.'), { k: 'fin', title: 'Портрет готов', text: 'Радар и черты — в панели режима.', enter: () => this.show(ME.geoAvg(S())), btns: [['Заново', 'pri', () => this.intro()]] }]); },
  panel() { return `<div class="k">Портрет</div><h2>Черты лица</h2><p class="lead">Две линии чтения: традиция физиогномики и исследования первого впечатления.</p><div id="fRes"><div class="card"><p class="k" style="margin:0">Портрет появится после съёмки или загрузки фото.</p></div></div>`; },
  show(g) { const el = $('#fRes'); if (!el) return; if (!g) { el.innerHTML = '<p class="card">Не удалось снять нейтральное лицо анфас. Попробуй ещё раз.</p>'; return; } el.innerHTML = portraitHTML(portrait(g)); saveHist({ kind: 'Портрет', title: 'Портрет по лицу', sum: '' }); }
},

/* ---------- 9. Игры ---------- */
games: {
  name: 'Игры', srcs: ['front', 'back'],
  idle() { idleGuide('Игры', 'Две правды и ложь, покерфейс и зеркало эмоций. Хорошо заходят в эфире и в компании.'); },
  intro() {
    const st = LS.get('mg-scan-games', { tt: [0, 0], poker: 0, mirror: 0 });
    sheet({ title: 'Игры', sub: `Угадано в «Двух правдах»: ${st.tt[0]} из ${st.tt[1]} · рекорд покерфейса: ${st.poker} · зеркала: ${st.mirror}`,
      roles: [{ k: 'tt', t: 'Две правды и ложь', d: 'Скажи три факта о себе, один ложный. Угадаю какой.' }, { k: 'poker', t: 'Покерфейс', d: '45 секунд провокаций. Удержи лицо.' }, { k: 'mirror', t: 'Зеркало эмоций', d: 'Покажи эмоцию, которую назову. 60 секунд.' }],
      need: ['фронтальная камера', 'свет спереди'], cta: 'Играть',
      go: async r => { X.FACES = 1; X.BODY = false; if (await camFor('self')) this[r](); } });
  },
  tt() {
    const segs = [], mk = i => Object.assign(askStep({ text: `Утверждение ${i} из 3`, self: false, show: false, yesno: false, btn: 'Говорю', onDone: seg => segs.push(seg) }), { title: `Скажи утверждение ${i}`, tag: 'одно из трёх — ложь', text: () => 'Нажми «Говорю», скажи утверждение вслух и замолчи.' });
    Q.run([step.cam(), step.still(8, 'Норма: 8 секунд', 'Скажи вслух своё имя и что ел сегодня. Правду.'), mk(1), mk(2), mk(3),
      { k: 'rev', title: 'Мой ответ', enter: () => { const ps = segs.map(s => s.p), g = ps.indexOf(Math.max(...ps)); this.guess = g; this.segs = segs; bigP(ps[g], 'ложь — №' + (g + 1), true); ME.say('Я думаю, ложь — номер ' + (g + 1)); }, text: () => `Я думаю, ложь — №${(this.guess ?? 0) + 1}. А где была на самом деле?`, btns: [1, 2, 3].map(i => ['№' + i, i === 1 ? 'pri' : '', () => { const li = i - 1; this.segs.forEach((s, j) => { s.label = j === li ? 1 : 0; ME.learn(s.c, s.label); }); const st = LS.get('mg-scan-games', { tt: [0, 0], poker: 0, mirror: 0 }); st.tt[1]++; if (li === this.guess) st.tt[0]++; LS.set('mg-scan-games', st); toast(li === this.guess ? 'Угадал! Алгоритм стал точнее' : 'Не угадал — алгоритм учёл ошибку'); saveHist({ kind: 'Две правды и ложь', title: li === this.guess ? 'Угадано' : 'Не угадано', sum: this.segs.map(s => pct(s.p) + '%').join(' · ') }); big(''); this.intro(); }]) }]);
    this.showList = () => { const el = $('#gRes'); if (el) el.innerHTML = `<div class="qs">${segs.map(s => segCard(s)).join('')}</div>`; };
  },
  poker() {
    const PR = ['Вспомни самый неловкий момент в школе', 'Представь, что зарплату подняли вдвое', 'Кто-то съел твою еду из холодильника', 'Вспомни бывшего', 'Тебе написал человек, который нравится', 'Представь лимон во рту', 'Тебя хвалят при всех', 'Ты захлопнул дверь, а ключи внутри'];
    let leak = 0, n = 0, m0 = 0;
    Q.run([step.cam(), step.still(4, 'Каменное лицо', 'Сделай максимально нейтральное лицо.'), { k: 'pk', title: 'Держи лицо', dur: 45000, enter: () => { m0 = S().micro.length; }, ui: () => '<div class="qbig" id="pkP">…</div>', say: 'Держи лицо сорок пять секунд.', live: t => { const i = Math.floor((t - Q.at) / 5500) % PR.length; const el = $('#pkP'); if (el && el.textContent !== PR[i]) { el.textContent = PR[i]; big(`<div class="v" style="font-size:clamp(18px,4vw,30px)">${esc(PR[i])}</div>`); } const L = L0(); if (L) { n++; if (Math.max(...EMO.slice(0, 7).map(([k]) => L.E.e[k])) > .45) leak++; } return `прорывы эмоций: ${pct(leak / Math.max(1, n))}%`; },
      done: () => { const mic = S().micro.length - m0, sc = Math.round(clamp(100 - leak / Math.max(1, n) * 160 - mic * 4, 0, 100)); const st = LS.get('mg-scan-games', { tt: [0, 0], poker: 0, mirror: 0 }); st.poker = Math.max(st.poker, sc); LS.set('mg-scan-games', st); big(`<div class="l">Покерфейс</div><div class="v">${sc}/100</div>`, true); ME.say('Твой счёт ' + sc); saveHist({ kind: 'Покерфейс', title: sc + ' / 100', sum: 'микровыражений ' + mic }); } },
      { k: 'end', title: 'Готово', text: 'Счёт на экране. Сыграем ещё?', btns: [['Ещё игра', 'pri', () => { big(''); this.intro(); }]] }]);
  },
  mirror() {
    const pool = EMO.filter(e => !['neutral', 'contempt'].includes(e[0])); let score = 0, target = pool[0];
    const pickT = () => { target = pool[Math.floor(Math.random() * pool.length)]; big(`<div class="l">Покажи</div><div class="v" style="color:${target[2]}">${target[1]}</div>`, true); ME.say(target[1]); };
    let hold = 0;
    Q.run([step.cam(), step.still(4), { k: 'mr', title: 'Зеркало эмоций', text: 'Покажи эмоцию с экрана и удержи секунду.', dur: 60000, enter: pickT, live: () => { const L = L0(); if (L && L.E.e[target[0]] > .5) { hold++; if (hold > 12) { score++; hold = 0; toast('+1'); pickT(); } } else hold = Math.max(0, hold - 1); return 'очки: ' + score; }, done: () => { const st = LS.get('mg-scan-games', { tt: [0, 0], poker: 0, mirror: 0 }); st.mirror = Math.max(st.mirror, score); LS.set('mg-scan-games', st); big(`<div class="l">Зеркало</div><div class="v">${score}</div>`, true); } },
      { k: 'end', title: 'Готово', btns: [['Ещё игра', 'pri', () => { big(''); this.intro(); }]] }]);
  },
  panel() { return `<div class="k">Игры</div><h2>Проверь алгоритм</h2><p class="lead">Каждая отметка «где была ложь» обучает алгоритм.</p><div class="card"><div class="k">Сейчас</div><div id="gBars">${liveEmo()}</div></div><div class="sec" id="gRes"></div>`; },
  tick() { const el = $('#gBars'); if (el && (!this._b || performance.now() - this._b > 300)) { this._b = performance.now(); el.innerHTML = liveEmo(); } }
},

/* ---------- 10. Клипы ---------- */
clips: {
  name: 'Клипы', srcs: ['file'],
  opt: LS.get('mg-clip-opt', { n: 5, len: 12, mesh: true, labels: true }),
  idle() { idleGuide('Нарезка клипов', 'Загрузи любое видео — эфир, интервью, влог, тренировку. Система найдёт самые живые моменты: смех, удивление, напряжение, громкие и динамичные места — и нарежет вертикальные клипы 9:16 с разметкой лица для TikTok и Reels.'); },
  intro() {
    const o = this.opt;
    sheet({ title: 'Нарезка клипов', sub: 'Сначала система проходит видео покадрово и ищет моменты. Потом ты выбираешь, какие нарезать, и получаешь готовые вертикальные ролики со звуком.',
      extra: `<div class="two" style="margin:8px 0"><label class="k">Сколько клипов<select id="clN" style="width:100%;margin-top:4px">${[3, 5, 8, 10].map(n => `<option ${n === o.n ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label class="k">Длина клипа<select id="clL" style="width:100%;margin-top:4px">${[8, 12, 15, 20, 30].map(n => `<option value="${n}" ${n === o.len ? 'selected' : ''}>${n} секунд</option>`).join('')}</select></label></div>
      <label class="row k"><input type="checkbox" id="clM" ${o.mesh ? 'checked' : ''} style="min-height:0;width:16px;height:16px"> Разметка лица на клипе</label><label class="row k" style="margin-top:6px"><input type="checkbox" id="clLb" ${o.labels ? 'checked' : ''} style="min-height:0;width:16px;height:16px"> Подпись момента и эмоция на экране</label>`,
      need: ['любое видео до ~10 минут', 'MP4 или MOV', typeof MediaRecorder === 'undefined' ? '⚠ этот браузер не умеет записывать видео' : 'клипы сохраняются в ' + (/mp4/.test(ME.clipMime()) ? 'MP4' : 'WebM')],
      steps: ['Выбрать видео', 'Поиск живых моментов: лицо, эмоции, звук, движение', 'Выбрать моменты, посмотреть превью', 'Нарезка вертикальных клипов 9:16', 'Скачать по одному или все'],
      cta: 'Выбрать видео',
      go: () => { o.n = +$('#clN').value; o.len = +$('#clL').value; o.mesh = $('#clM').checked; o.labels = $('#clLb').checked; LS.set('mg-clip-opt', o); X.FACES = 1; X.BODY = false; pickFile(true); } });
  },
  begin() {
    this.cl = []; this.out = []; $('#clList') && ($('#clList').innerHTML = ''); $('#clOut') && ($('#clOut').innerHTML = '');
    Q.run([{ k: 'scan', title: 'Ищу живые моменты', text: 'Прохожу видео покадрово: эмоции, звук, движение. Можно не смотреть.', noskip: true, live: () => `${pct(MODES.video.p || 0)}% · ${fmtT(ME.vid.currentTime * 1000)} из ${fmtT((ME.vid.duration || 0) * 1000)}`, btns: [['Остановить и искать', '', () => ME.cancelFrames()]] },
      { k: 'pick', title: 'Моменты найдены', text: 'Отметь в панели режима, какие нарезать. «Смотреть» — превью прямо в кадре.', btns: [['Нарезать выбранные', 'pri', () => this.render()], ['Настройки', '', () => this.intro()]] },
      { k: 'rend', title: 'Нарезаю клипы', text: 'Каждый клип записывается в реальном времени — не сворачивай вкладку.', noskip: true, live: () => this.status || '', btns: [] },
      { k: 'fin', title: 'Клипы готовы', text: 'Смотри и скачивай в панели режима.', btns: [['Скачать все', 'pri', () => this.dlAll()], ['Другое видео', '', () => this.intro()]] }]);
  },
  end() { this.find(); Q.jump('pick'); },
  find() {
    const s = S(); if (!s || !s.frames.length) return;
    const fr = s.frames, dur = Math.max(fr[fr.length - 1].t, (ME.vid.duration || 0) * 1000), L = Math.min(this.opt.len * 1000, dur);
    const q95 = a => { const b = a.filter(x => x > 0).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length * .95)] || b[b.length - 1] : 1; };
    const rq = q95(fr.map(f => f.rms || 0)) || 1, fq = q95(fr.map(f => f.fd || 0)) || 1;
    this.rq = rq; this.fq = fq;
    const sc = fr.map(f => { const emo = f.e ? 1 - f.e[7] : 0, pk = f.e ? Math.max(f.e[0], f.e[1]) : 0; return .3 * emo + .25 * pk + .2 * clamp((f.rms || 0) / rq, 0, 1) + .15 * clamp((f.fd || 0) / fq, 0, 1) + .1 * clamp((f.st || 0) * 1.6, 0, 1); });
    this.sc = fr.map((f, i) => [f.t, sc[i]]);
    if (!s.segs.length) { s.utt.filter(u => u.t1 - u.t0 > 900).slice(0, 60).forEach(u => s.segs.push({ kind: 'utt', t0: Math.max(0, u.t0 - 1200), ta: u.t1, text: 'Фрагмент ' + fmtT(u.t0) })); s.segs.forEach(x => ME.scoreSeg(x)); }
    const win = (a, b) => { let sum = 0, n = 0; for (let i = 0; i < fr.length; i++) if (fr[i].t >= a && fr[i].t < b) { sum += sc[i]; n++; } let v = n ? sum / n : 0; v += s.micro.filter(m => m.t >= a && m.t < b && NEG.has(m.k)).length * .04; const hp = s.segs.filter(x => x.p > .6 && x.t0 < b && x.ta > a).length; v += hp * .08; return v; };
    const cand = []; for (let a = 0; a + L <= dur + 1; a += 500) cand.push([a, win(a, a + L)]);
    if (!cand.length) cand.push([0, win(0, dur)]);
    cand.sort((x, y) => y[1] - x[1]);
    const pick = [];
    for (const [a, v] of cand) { if (pick.length >= this.opt.n) break; if (pick.some(p => a < p.t1 + 1000 && a + L > p.t0 - 1000)) continue; let t0 = a; const u = s.utt.find(u => u.t0 >= a - 2000 && u.t0 <= a + 1500); if (u) t0 = clamp(u.t0 - 300, 0, Math.max(0, dur - L)); pick.push({ t0, t1: t0 + L, v }); }
    this.cl = pick.sort((a, b) => a.t0 - b.t0).map((c, i) => Object.assign(c, this.reason(c), { on: true, i }));
    this.list(); this.charts(); this.thumbs();
  },
  reason(c) {
    const s = S(), fr = s.frames.filter(f => f.t >= c.t0 && f.t < c.t1), avg = i => mean(fr.filter(f => f.e).map(f => f.e[i]));
    const seg = s.segs.filter(x => x.p != null && x.t0 < c.t1 && x.ta > c.t0).sort((a, b) => b.p - a.p)[0];
    const r = [[avg(0) * 1.6, 'Смех и радость', '#F5C451'], [avg(1) * 1.8, 'Удивление', '#5CC8FF'], [mean(fr.map(f => (f.st || 0) * 1.6)) * .9, 'Напряжение', '#FF5C5C'], [s.micro.filter(m => m.t >= c.t0 && m.t < c.t1).length * .18, 'Эмоциональный всплеск', '#A98BFF'], [(seg && seg.p > .55 ? seg.p : 0), seg ? 'Похоже на ложь · ' + pct(seg.p) + '%' : '', '#FF5C5C'], [mean(fr.map(f => f.rms || 0)) / (this.rq || 1) * .45, 'Громкий момент', '#EDEDE6'], [mean(fr.map(f => f.fd || 0)) / (this.fq || 1) * .4, 'Динамика', '#C8FF2E']].filter(x => x[1]).sort((a, b) => b[0] - a[0])[0];
    return { why: r[1], col: r[2], chip: seg && seg.p > .55 ? 'Похоже на ложь ' + pct(seg.p) + '%' : '' };
  },
  async thumbs() { for (const c of this.cl) { if (c.img) continue; c.img = await ME.seekThumb((c.t0 + c.t1) / 2, 200); const im = $('#clImg' + c.i); if (im && c.img) im.src = c.img; } },
  list() {
    const el = $('#clList'); if (!el) return;
    el.innerHTML = this.cl.length ? this.cl.map(c => `<div class="clip${c.on ? '' : ' off'}"><img id="clImg${c.i}" alt="" ${c.img ? `src="${c.img}"` : ''}><div><div class="k num">${fmtT(c.t0)}–${fmtT(c.t1)} · живость ${pct(clamp(c.v * 1.6, 0, 1))}</div><h4>${esc(c.why)}</h4><div class="row"><button data-cv="${c.i}">▶ Смотреть</button><button data-ct="${c.i}" class="${c.on ? 'on' : ''}">${c.on ? '✓ В нарезке' : 'Добавить'}</button><button data-cm="${c.i}" title="Сдвинуть на 2 секунды раньше">−2 с</button><button data-cp="${c.i}" title="Сдвинуть на 2 секунды позже">+2 с</button></div></div></div>`).join('') : '<p class="k">Моменты появятся после поиска.</p>';
    el.querySelectorAll('[data-ct]').forEach(b => b.onclick = () => { const c = this.cl[+b.dataset.ct]; c.on = !c.on; this.list(); });
    el.querySelectorAll('[data-cv]').forEach(b => b.onclick = () => this.preview(this.cl[+b.dataset.cv]));
    const shift = (i, d) => { const c = this.cl[i], dur = (ME.vid.duration || 0) * 1000, L = c.t1 - c.t0; c.t0 = clamp(c.t0 + d, 0, Math.max(0, dur - L)); c.t1 = c.t0 + L; c.img = null; this.list(); this.charts(); this.thumbs(); };
    el.querySelectorAll('[data-cm]').forEach(b => b.onclick = () => shift(+b.dataset.cm, -2000));
    el.querySelectorAll('[data-cp]').forEach(b => b.onclick = () => shift(+b.dataset.cp, 2000));
  },
  async preview(c) {
    const v = ME.vid; v.muted = false; ME.ov.getContext('2d').clearRect(0, 0, ME.ov.width, ME.ov.height);
    await new Promise(r => { v.onseeked = r; v.currentTime = c.t0 / 1000; });
    const stop = () => { if (v.currentTime * 1000 >= c.t1) { v.pause(); v.removeEventListener('timeupdate', stop); } };
    v.addEventListener('timeupdate', stop); try { await v.play(); } catch (e) { v.muted = true; v.play(); }
    big(`<div class="l">${fmtT(c.t0)}–${fmtT(c.t1)}</div><div class="v" style="font-size:clamp(18px,4vw,28px)">${esc(c.why)}</div>`);
  },
  async render() {
    const sel = this.cl.filter(c => c.on); if (!sel.length) { toast('Отметь хотя бы один момент'); return; }
    if (typeof MediaRecorder === 'undefined') { toast('Этот браузер не умеет записывать видео'); return; }
    Q.jump('rend'); big(''); this.out = [];
    for (let k = 0; k < sel.length; k++) {
      const c = sel[k]; this.status = `Клип ${k + 1} из ${sel.length} · ${esc(c.why)}`;
      try {
        const r = await ME.renderClip({ t0: c.t0, t1: c.t1, mesh: this.opt.mesh, labels: this.opt.labels, title: this.opt.labels ? c.why : '', sub: this.opt.labels ? 'момент ' + fmtT(c.t0) : '', chip: c.chip, chipCol: '#FF5C5C', onProgress: p => { this.status = `Клип ${k + 1} из ${sel.length} · ${esc(c.why)} · ${pct(p)}%`; $('#prog').style.width = ((k + p) / sel.length * 100) + '%'; } });
        this.out.push({ c, ...r, url: URL.createObjectURL(r.blob) }); this.outs();
      } catch (e) { toast('Ошибка нарезки: ' + (e.message || e)); break; }
    }
    $('#prog').style.width = '0'; this.status = '';
    saveHist({ kind: 'Клипы', title: this.out.length + ' клипов', sum: this.out.map(o => o.c.why).join(' · ') });
    Q.jump('fin'); toast('Клипы готовы');
  },
  outs() {
    const el = $('#clOut'); if (!el) return;
    el.innerHTML = this.out.length ? `<h3>Готовые клипы</h3><div class="outs">${this.out.map((o, i) => `<figure><video src="${o.url}" controls playsinline preload="metadata"></video><figcaption><span>${esc(o.c.why)}<br><span class="k num">${fmtT(o.c.t0)} · ${(o.blob.size / 1048576).toFixed(1)} МБ</span></span><button data-dl="${i}">Скачать</button></figcaption></figure>`).join('')}</div><p class="k">На iPhone: открой клип, нажми «Поделиться» → «Сохранить видео».</p>` : '';
    el.querySelectorAll('[data-dl]').forEach(b => b.onclick = () => { const o = this.out[+b.dataset.dl]; ME.download(o.blob, `migi-klip-${+b.dataset.dl + 1}.${o.ext}`); });
  },
  dlAll() { this.out.forEach((o, i) => setTimeout(() => ME.download(o.blob, `migi-klip-${i + 1}.${o.ext}`), i * 600)); },
  panel() { return `<div class="k">Клипы</div><h2>Нарезка живых моментов</h2><p class="lead">Система оценивает каждую секунду видео по эмоциям, звуку, движению и напряжению — и выбирает лучшие отрезки для вертикальных клипов.</p>
    <div class="sec"><h3>Живость видео</h3><canvas class="ch" id="clTL"></canvas><p class="k" style="margin:6px 0 0">Линия — насколько «живой» каждый момент; лаймовые полосы — выбранные клипы.</p></div>
    <div class="sec"><h3>Моменты</h3><div class="clips" id="clList"><p class="k">Моменты появятся после поиска.</p></div></div><div class="sec" id="clOut"></div>`; },
  charts() {
    const s = S(); if (!s || !s.frames.length) return; const fr = s.frames, t1 = Math.max(1000, fr[fr.length - 1].t);
    let pts = this.sc; if (!pts) { const rq = Math.max(...fr.map(f => f.rms || 0)) || 1, fq = Math.max(...fr.map(f => f.fd || 0)) || 1; pts = fr.map(f => [f.t, .3 * (f.e ? 1 - f.e[7] : 0) + .25 * (f.e ? Math.max(f.e[0], f.e[1]) : 0) + .2 * (f.rms || 0) / rq + .15 * (f.fd || 0) / fq]); }
    const sm = pts.map((p, i) => [p[0], mean(pts.slice(Math.max(0, i - 6), i + 7).map(x => x[1]))]);
    C.lines($('#clTL'), [{ pts: sm, col: '#C8FF2E', w: 2.2, fill: 'rgba(200,255,46,.12)', label: 'живость' }], { t0: 0, t1, y1: Math.max(.3, ...sm.map(p => p[1])) * 1.1, bands: (this.cl || []).filter(c => c.on).map((c, i) => ({ t0: c.t0, t1: c.t1, col: 'rgba(200,255,46,.22)', label: String(i + 1) })) });
  }
},

/* ---------- 11. Сессии ---------- */
hist: {
  name: 'Сессии', srcs: [],
  idle() { $('#guide').innerHTML = `<div class="sn">Архив</div><h3>Сессии</h3><p>Итоги хранятся только в этом браузере. Видео не сохраняется.</p>`; },
  intro() {},
  panel() {
    const H = LS.get('mg-scan-hist', []); const by = {}; H.forEach(h => by[h.kind] = (by[h.kind] || 0) + 1);
    return `<div class="k">Сессии</div><h2>История</h2>${H.length ? `<div class="card" style="margin-bottom:10px">${C.bars(Object.entries(by).map(([k, v]) => [k, v / Math.max(...Object.values(by)), 'var(--ac)', v]))}</div><div class="qs">${H.map((h, i) => `<div class="q"><div><b>${esc(h.title)}</b><br><span class="k">${esc(h.kind)} · ${new Date(h.at).toLocaleString('ru')}</span></div><div><button data-del="${i}" aria-label="Удалить" style="min-height:36px">✕</button></div><div class="f">${esc(h.sum || '')}${h.segs ? '<br>' + h.segs.map(s => esc(s.text || '') + ' — ' + (s.p != null ? pct(s.p) + '%' : '—')).join('<br>') : ''}</div></div>`).join('')}</div>` : '<p class="k">Пока пусто.</p>'}`;
  },
  bindPanel() { panel.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { const H = LS.get('mg-scan-hist', []); H.splice(+b.dataset.del, 1); LS.set('mg-scan-hist', H); go('hist'); }); }
},

/* ---------- 11. Метод ---------- */
how: {
  name: 'Метод', srcs: [],
  idle() { $('#guide').innerHTML = `<div class="sn">Метод</div><h3>Как это работает</h3><p>478 точек лица, 33 точки тела, голос и цвет кожи — сравниваются с нормой конкретного человека.</p>`; },
  intro() {},
  panel() {
    const M = ME.model();
    const RES = [['подтверждается', 'Моргание', 'Во время лжи моргание подавляется, после — всплеск (Leal, Vrij, 2008).'], ['подтверждается', 'Когнитивная нагрузка', 'Ложь требует больше усилий: длиннее задержка ответа, медленнее речь.'], ['слабая связь', 'Голос и зрачки', 'По мета-анализу DePaulo (2003) у лжецов чуть выше тон. Зрачок веб-камера не видит.'], ['слабая связь', 'Напряжение', 'Лжецы в среднем напряжённее, но и честный нервничает. Поэтому только сравнение с нормой.'], ['спорно', 'Микровыражения', 'Бывают и у честных; работают только в сумме.'], ['не подтверждается', 'Взгляд «вверх-вправо»', 'Wiseman и др. (2012): связи нет. Карта взгляда есть, в процент не входит.'], ['интерпретация', 'Характер по лицу', 'Связи черт лица с характером наука не находит, но первые впечатления устойчивы. В портрете слои разделены.'], ['точность людей', '54%', 'Bond и DePaulo (2006), 206 исследований: люди угадывают ложь почти как монетка.']];
    const SRC = [['Leal, Vrij (2008). Blinking during and after lying', 'https://researchportal.port.ac.uk/en/publications/blinking-during-and-after-lying/'], ['Wiseman и др. (2012). The Eyes Don’t Have It', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3394779'], ['DePaulo и др. (2003). Cues to Deception', 'https://smg.media.mit.edu/library/DePauloEtAl.Cues%20to%20Deception.pdf'], ['Hartwig, Bond (2011). Why do lie-catchers fail?', 'https://pubmed.ncbi.nlm.nih.gov/21707129/'], ['Spence и др. (2012). Pitch, latency and speech rate', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3498872']];
    return `<div class="k">Метод</div><h2>MIGI Veritas</h2><p class="lead">Камера даёт точки лица и тела, микрофон — голос, кожа — пульс. На калибровке снимается норма. Каждый ответ сравнивается с нормой по 16 признакам, отклонения складываются с весами в вероятность. Веса учатся на твоих отметках.</p>
    <div class="card"><div class="k">Веса признаков сейчас · обучено на ${M.n} ответах</div>${C.bars(FACT.map((f, i) => [f[1].length > 26 ? f[1].slice(0, 25) + '…' : f[1], M.w[i] / 2.5, 'var(--ac)', M.w[i].toFixed(2)]))}</div>
    <div class="sec scroll"><table><thead><tr><th>Признак</th><th>Что меряем</th></tr></thead><tbody>${FACT.map(f => `<tr><td>${f[1]}</td><td class="mu">${f[3]}</td></tr>`).join('')}</tbody></table></div>
    <div class="sec"><h3>Что подтверждают исследования</h3><div class="two">${RES.map(r => `<div class="trait"><div class="k">${r[0]}</div><h3>${r[1]}</h3><p>${r[2]}</p></div>`).join('')}</div></div>
    <div class="sec"><h3>Источники</h3><ul class="src">${SRC.map(([n, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${n}</a></li>`).join('')}</ul></div>`;
  }
}
};

function bodyReport(s) {
  const fr = s.frames.filter(f => f.b); if (!fr.length) return '<p class="card">Тело не было видно.</p>';
  const open = mean(fr.map(f => f.b[0])), cr = mean(fr.map(f => f.b[1])), hid = mean(fr.map(f => f.b[3])), lean = mean(fr.map(f => f.b[5])), sh = mean(fr.map(f => f.b[6]));
  const dur = (fr[fr.length - 1].t - fr[0].t) / 60000 || 1, gpm = s.body.gest / dur, tpm = s.body.touches.length / dur;
  const out = [];
  out.push(open > .65 ? ['Открытая поза', 'Человек расслаблен и доступен для контакта.'] : open < .45 ? ['Закрытая поза', 'Много защиты: руки скрещены или спрятаны. Нужна безопасность и доверие.'] : ['Смешанная поза', 'Открытость то появляется, то пропадает — следи, на каких темах.']);
  if (cr > .2) out.push(['Скрещённые руки ' + pct(cr) + '% времени', 'Защита или холод. Иногда просто удобство — смотри, совпадает ли с темами.']);
  if (hid > .3) out.push(['Кисти спрятаны', 'Руки в карманах или за спиной — меньше открытости и спонтанности.']);
  out.push(gpm > 12 ? ['Активная жестикуляция', Math.round(gpm) + ' жестов в минуту: вовлечённость, эмоциональность, желание убедить.'] : gpm < 3 ? ['Мало жестов', 'Сдержанность или контроль себя.'] : ['Умеренные жесты', Math.round(gpm) + ' в минуту — спокойная вовлечённость.']);
  if (tpm > 2) out.push(['Руки к лицу ' + Math.round(tpm) + '/мин', 'Самоуспокоение: дискомфорт, сомнение или поиск слов.']);
  if (Math.abs(lean) > .12) out.push([lean > 0 ? 'Наклон вперёд' : 'Отклонение назад', lean > 0 ? 'Интерес и вовлечённость.' : 'Дистанция, оценка, сомнение.']);
  if (sh > .25) out.push(['Плечи приподняты', 'Напряжение или неуверенность в сказанном.']);
  return `<div class="meters"><div class="m"><small>Открытость</small><b>${pct(open)}%</b></div><div class="m"><small>Жесты</small><b>${Math.round(gpm)}</b><em>в минуту</em></div><div class="m"><small>Касания лица</small><b>${s.body.touches.length}</b></div><div class="m"><small>Руки скрещены</small><b>${pct(cr)}%</b></div></div><div class="two" style="margin-top:10px">${out.map(([a, b]) => `<div class="trait"><h3>${esc(a)}</h3><p>${esc(b)}</p></div>`).join('')}</div>`;
}

/* ================= НАВИГАЦИЯ ================= */
const ORDER = ['minute', 'conf', 'reels', 'emo', 'det', 'client', 'live', 'clips', 'body', 'video', 'pair', 'face', 'games', 'hist', 'how'];
$('#modes').innerHTML = ORDER.map(k => `<button data-m="${k}">${MODES[k].name}</button>`).join('');
$('#modes').querySelectorAll('button').forEach(b => b.onclick = () => go(b.dataset.m));
function go(m, auto) {
  if (!MODES[m]) m = 'emo';
  if (m !== MODE || !auto) { ME.stop(); ME.stt.stop(); Q.stop(); big(''); $('#stage').classList.remove('tall'); $('#empty').classList.remove('hide'); ME.ov.getContext('2d').clearRect(0, 0, ME.ov.width, ME.ov.height); $('#hud').innerHTML = ''; $('#prog').style.width = '0'; X.S = null; }
  MODE = m; const M = MODES[m];
  $('#modes').querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.m === m); if (b.dataset.m === m) b.scrollIntoView({ block: 'nearest', inline: 'center' }); });
  panel.innerHTML = M.panel(); M.bindPanel && M.bindPanel();
  srcBtns(M.srcs); $('#srcs').classList.toggle('hide', !M.srcs.length); $('#layers').classList.toggle('hide', !M.srcs.length); note('');
  M.idle();
  if (location.hash.slice(1) !== m) history.replaceState(null, '', '#' + m);
  if (auto && M.intro && M.srcs.length) M.intro();
}
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h !== MODE && MODES[h]) go(h); });

/* ---------- хуки движка ---------- */
let chAt = 0;
ME.hooks.frame = (t, rec) => {
  hud(); Q.tick(t); const M = MODES[MODE]; M.tick && M.tick(t, rec);
  const n = performance.now(); if (n - chAt > 900) { chAt = n; M.charts && M.charts(); }
};
ME.hooks.progress = p => { MODES.video.p = p; if (MODE === 'reels') { $('#prog').style.width = (p * 100) + '%'; const L = $('#gLive'); if (L) L.textContent = `${pct(p)}% · ${fmtT(ME.vid.currentTime * 1000)} из ${fmtT((ME.vid.duration || 0) * 1000)}`; return; } if (MODE === 'clips') { $('#prog').style.width = (p * 100) + '%'; const L = $('#gLive'); if (L) L.textContent = `${pct(p)}% · ${fmtT(ME.vid.currentTime * 1000)} из ${fmtT((ME.vid.duration || 0) * 1000)}`; const n = performance.now(); if (n - chAt > 1500) { chAt = n; MODES.clips.charts(); } return; } $('#prog').style.width = (p * 100) + '%'; const L = $('#gLive'); if (L) L.textContent = `${pct(p)}% · ${fmtT(ME.vid.currentTime * 1000)} из ${fmtT((ME.vid.duration || 0) * 1000)}`; const n = performance.now(); if (n - chAt > 1500) { chAt = n; MODES.video.charts(); } };
ME.hooks.end = kind => { const M = MODES[MODE]; if (M.end) M.end(kind); else if (kind === 'file' && M.finish) M.finish(); $('#prog').style.width = '0'; };

/* ---------- файлы ---------- */
const fin = document.createElement('div'); fin.innerHTML = '<input type="file" id="fVid" accept="video/*" class="hide"><input type="file" id="fPic" accept="image/*" class="hide">'; document.body.appendChild(fin);
$('#fVid').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (!['video', 'clips', 'reels', 'det', 'client', 'body', 'pair', 'emo'].includes(MODE)) go('video');
  X.FACES = MODES[MODE].faces || 1; if (MODE === 'body') X.BODY = true;
  if (MODE === 'clips' || MODE === 'reels') { MODES[MODE].begin(); await ME.startFile(f, true); }
  else if (MODE === 'video') { MODES.video.begin(FILE_FRAMES); await ME.startFile(f, FILE_FRAMES); }
  else { await ME.startFile(f, false); MODES[MODE].start && MODES[MODE].start(); }
};
$('#fPic').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (MODE !== 'face') go('face');
  const g = await ME.photo(f); if (!g) { toast('Лицо на фото не найдено'); return; }
  MODES.face.show(g); $('#guide').innerHTML = `<div class="sn">Готово</div><h3>Портрет по фото</h3><p>Разбор в панели режима.</p><div class="acts"><button class="pri" id="gAg">Другое фото</button></div>`; $('#gAg').onclick = () => $('#fPic').click();
};
window.addEventListener('resize', () => redraw());

/* ---------- старт ---------- */
const h0 = location.hash.slice(1);
go(MODES[h0] ? h0 : 'minute');
if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) note('Живая камера в этом окне недоступна. Используй режим «Видео» — он разберёт любой ролик.');
try { speechSynthesis.getVoices(); } catch (e) {}
})();
