/* MIGI · Считывание — движок и интерфейс.
   Лицо: MediaPipe Face Mesh (478 точек с радужкой), локально из папки mp/.
   Всё считается на устройстве. */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sig = x => 1 / (1 + Math.exp(-x));
const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
const median = a => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))); };
const pct = x => Math.round(x * 100);
let toastT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }

/* ================= ТЕМА ================= */
(() => { const th = LS.get('mg-scan-theme', ''); if (th) document.documentElement.dataset.theme = th; })();
$('#thBtn').onclick = () => { const r = document.documentElement, n = r.dataset.theme === 'light' ? 'dark' : 'light'; r.dataset.theme = n; LS.set('mg-scan-theme', n); };

/* ================= ГЕОМЕТРИЯ ЛИЦА ================= */
const EYE_A = [33, 160, 158, 133, 153, 144], EYE_B = [362, 385, 387, 263, 373, 380];
const CONT = {
  eyeA: [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7, 33],
  eyeB: [263, 466, 388, 387, 386, 385, 384, 398, 362, 382, 381, 380, 374, 373, 390, 249, 263],
  browA: [70, 63, 105, 66, 107], browB: [300, 293, 334, 296, 336],
  lipsO: [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146, 61],
  lipsI: [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95, 78],
  oval: [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 10],
  nose: [168, 6, 197, 195, 5, 4, 1, 2]
};
function frameOf(lm, W, H) {
  const px = i => [lm[i].x * W, lm[i].y * H];
  const a = px(33), b = px(263);
  const O = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let ex = [b[0] - a[0], b[1] - a[1]]; const D = Math.hypot(ex[0], ex[1]) || 1; ex = [ex[0] / D, ex[1] / D];
  const ey = [-ex[1], ex[0]];
  const F = i => { const p = px(i), d = [p[0] - O[0], p[1] - O[1]]; return { x: (d[0] * ex[0] + d[1] * ex[1]) / D, y: (d[0] * ey[0] + d[1] * ey[1]) / D }; };
  return { px, F, D, O, roll: Math.atan2(ex[1], ex[0]) };
}
function earOf(px, idx) {
  const p = idx.map(px), d = (u, v) => Math.hypot(u[0] - v[0], u[1] - v[1]);
  return (d(p[1], p[5]) + d(p[2], p[4])) / (2 * d(p[0], p[3]) || 1);
}
function extract(lm, W, H) {
  const G = frameOf(lm, W, H), F = G.F;
  const ear = (earOf(G.px, EYE_A) + earOf(G.px, EYE_B)) / 2;
  const browH = ((F(159).y - F(105).y) + (F(386).y - F(334).y)) / 2;
  const browIn = ((F(133).y - F(107).y) + (F(362).y - F(336).y)) / 2;
  const knit = F(336).x - F(107).x;
  const m = (F(13).y + F(14).y) / 2;
  const cL = m - F(61).y, cR = m - F(291).y;
  const mouthOpen = F(14).y - F(13).y;
  const lipThick = (F(13).y - F(0).y) + (F(17).y - F(14).y);
  const phil = F(0).y - F(2).y;
  const mouthW = F(291).x - F(61).x;
  const yaw = F(1).x, pitch = F(1).y;
  const cA = { x: (F(33).x + F(133).x) / 2, y: (F(159).y + F(145).y) / 2 }, wA = (F(133).x - F(33).x) || 1;
  const cB = { x: (F(362).x + F(263).x) / 2, y: (F(386).y + F(374).y) / 2 }, wB = (F(263).x - F(362).x) || 1;
  const gxr = ((F(468).x - cA.x) / wA + (F(473).x - cB.x) / wB) / 2;
  const gyr = ((F(468).y - cA.y) / wA + (F(473).y - cB.y) / wB) / 2;
  const gx = gxr * 3 + yaw * 1.4, gy = gyr * 3 + pitch * 1.1;
  const lowerLid = ((F(145).y - F(133).y) + (F(374).y - F(362).y)) / 2;
  return { G, ear, browH, browIn, knit, cL, cR, mouthOpen, lipThick, phil, mouthW, yaw, pitch, roll: G.roll, gx, gy, lowerLid };
}
const KEYS = ['ear', 'browH', 'browIn', 'knit', 'cL', 'cR', 'mouthOpen', 'lipThick', 'phil', 'mouthW', 'gx', 'gy', 'yaw', 'pitch', 'lowerLid'];
const MINSD = { ear: .018, browH: .012, browIn: .012, knit: .012, cL: .01, cR: .01, mouthOpen: .015, lipThick: .01, phil: .01, mouthW: .015, gx: .07, gy: .07, yaw: .04, pitch: .04, lowerLid: .008 };
function buildBase(arr) {
  const B = { med: {}, sd: {}, n: arr.length };
  for (const k of KEYS) { const v = arr.map(f => f[k]); B.med[k] = median(v); const mad = median(v.map(x => Math.abs(x - B.med[k]))) * 1.48; B.sd[k] = Math.max(mad, MINSD[k]); }
  return B;
}
const zOf = (B, F, k) => clamp((F[k] - B.med[k]) / B.sd[k], -4, 4);

/* Статичная геометрия для портрета по лицу */
function geo(lm, W, H) {
  const { F } = frameOf(lm, W, H);
  const eyeW = ((F(133).x - F(33).x) + (F(263).x - F(362).x)) / 2;
  const browLine = (F(105).y + F(334).y) / 2;
  const faceH = F(152).y - F(10).y, faceW = F(454).x - F(234).x;
  const arch = (i, o, p1, p2) => ((F(i).y + F(o).y) / 2 - Math.min(F(p1).y, F(p2).y)) / eyeW;
  const mid = x => Math.abs(x - (F(1).x + F(168).x) / 2);
  const pairs = [[33, 263], [61, 291], [234, 454], [105, 334], [172, 397], [133, 362]];
  return {
    spacing: (F(362).x - F(133).x) / eyeW,
    eyeOpen: (((F(145).y - F(159).y) + (F(374).y - F(386).y)) / 2) / eyeW,
    eyeTilt: (((F(133).y - F(33).y) + (F(362).y - F(263).y)) / 2) / eyeW,
    browHeight: (((F(159).y - F(105).y) + (F(386).y - F(334).y)) / 2) / eyeW,
    browSlant: (((F(70).y - F(107).y) + (F(300).y - F(336).y)) / 2) / eyeW,
    browArch: (arch(107, 70, 63, 105) + arch(336, 300, 293, 334)) / 2,
    browGap: (F(336).x - F(107).x) / eyeW,
    browThick: (((F(52).y - F(105).y) + (F(282).y - F(334).y)) / 2) / eyeW,
    forehead: (browLine - F(10).y) / faceH,
    nose: (F(2).y - F(168).y) / faceH,
    lower: (F(152).y - F(2).y) / faceH,
    faceWH: faceW / faceH,
    fwhr: faceW / ((F(0).y - browLine) || 1),
    jaw: (F(397).x - F(172).x) / faceW,
    mouthRel: (F(291).x - F(61).x) / ((F(473).x - F(468).x) || 1),
    lipFull: ((F(13).y - F(0).y) + (F(17).y - F(14).y)) / ((F(291).x - F(61).x) || 1),
    lipRatio: (F(13).y - F(0).y) / ((F(17).y - F(14).y) || 1),
    corner: ((((F(13).y + F(14).y) / 2 - F(61).y) + ((F(13).y + F(14).y) / 2 - F(291).y)) / 2) / ((F(291).x - F(61).x) || 1),
    asym: mean(pairs.map(([l, r]) => Math.abs(mid(F(l).x) - mid(F(r).x)) + Math.abs(F(l).y - F(r).y) * .5))
  };
}

/* ================= ЭМОЦИИ ================= */
const EMO = [
  ['joy', 'Радость', '#f3cd7d'], ['surprise', 'Удивление', '#8fe3ff'], ['fear', 'Страх', '#b69cff'], ['anger', 'Гнев', '#ff7a7a'],
  ['sad', 'Грусть', '#7fa6ff'], ['disgust', 'Отвращение', '#9ad17a'], ['contempt', 'Презрение', '#ff9ec7'], ['neutral', 'Спокойствие', '#c9d3e6']
];
const NEG = new Set(['fear', 'anger', 'sad', 'disgust', 'contempt']);
function emotions(z) {
  const smile = (z.cL + z.cR) / 2, asym = z.cL - z.cR;
  const eyeN = -z.ear, eyeW = z.ear, browUp = z.browH, browIn = z.browIn, knitT = -z.knit, browDn = -z.browH;
  const jaw = z.mouthOpen, press = -z.lipThick, lipR = -z.phil, stretch = z.mouthW, lid = -z.lowerLid;
  const e = {
    joy: sig(1.15 * smile + .35 * Math.max(0, lid) - 2.1),
    surprise: sig(.8 * browUp + .55 * eyeW + .55 * jaw - 2.7),
    fear: sig(.75 * browIn + .55 * eyeW + .45 * stretch + .25 * knitT - .5 * Math.max(0, smile) - 2.9),
    anger: sig(.8 * knitT + .5 * browDn + .6 * press + .3 * eyeN - .4 * Math.max(0, smile) - 2.7),
    sad: sig(.8 * browIn - .7 * smile + .25 * knitT - .3 * jaw - 2.7),
    disgust: sig(.95 * lipR + .4 * knitT + .25 * eyeN - 2.5),
    contempt: Math.abs(asym) > 1.1 ? sig(1.1 * Math.abs(asym) + .2 * Math.abs(smile) - 2.6) : 0
  };
  e.neutral = clamp(1 - Math.max(...Object.values(e)) * 1.15, 0, 1);
  const duch = smile > 1.2 && lid > .8, fake = smile > 1.4 && lid < .3 && eyeN < .4;
  return { e, smile, asym, press, knitT, duch, fake };
}

/* ================= ФАКТОРЫ АЛГОРИТМА ================= */
const FACT = [
  ['blinkSupp', 'Подавление моргания во время ответа', .55],
  ['blinkReb', 'Всплеск моргания сразу после ответа', .5],
  ['latency', 'Задержка перед ответом', .45],
  ['pitch', 'Голос выше обычного', .4],
  ['avert', 'Отведение взгляда сильнее базы', .25],
  ['motion', 'Застывание или суета головы', .3],
  ['press', 'Сжатые губы', .35],
  ['micro', 'Микровыражения страха, гнева, презрения', .5],
  ['contempt', 'Односторонняя улыбка', .35],
  ['fake', 'Улыбка без участия глаз', .3],
  ['hr', 'Пульс выше базы', .35],
  ['incong', 'Голова говорит не то, что слова', .9],
  ['stress', 'Общее напряжение лица', .3],
  ['gazeVar', 'Бегающий взгляд', .2]
];
const W0 = { w: FACT.map(f => f[2]), b: -1.6, n: 0, hit: 0 };
let MODEL = LS.get('mg-scan-w', null);
if (!MODEL || !Array.isArray(MODEL.w) || MODEL.w.length !== FACT.length) MODEL = JSON.parse(JSON.stringify(W0));
const predict = c => clamp(sig(MODEL.b + c.reduce((s, x, i) => s + x * MODEL.w[i], 0)), .03, .97);
function learn(c, y) {
  const p = sig(MODEL.b + c.reduce((s, x, i) => s + x * MODEL.w[i], 0)), g = y - p, lr = .08;
  MODEL.w = MODEL.w.map((w, i) => clamp(w + lr * g * c[i], 0, 2.5)); MODEL.b = clamp(MODEL.b + lr * g, -4, 1);
  MODEL.n++; if ((p > .5) === !!y) MODEL.hit++;
  LS.set('mg-scan-w', MODEL);
}

/* ================= СЕССИЯ ================= */
let S = null;
function newSession(kind) {
  S = { id: Date.now().toString(36), kind, src: SRC, t0: Date.now(), frames: [], blinks: [], micro: [], heads: [], utt: [], segs: [],
    pre: [], base: null, frozen: false, cal: null, geoN: 0, geoSum: null, gaze: new Array(9).fill(0), hr: [], last: null };
  ST = { eyeClosed: false, closedAt: 0, emoOn: {}, prevPts: null, moEMA: 0, moArr: [], stress: 0, yawH: [], pitchH: [], voice: false, vOn: 0, vOff: 0, noise: .004, rgb: [], hrv: 0, hrAt: 0, hrQ: 0 };
  return S;
}
let ST = null;

/* ================= ИСТОЧНИКИ ================= */
const vid = $('#vid'), pic = $('#pic'), ov = $('#ov'), ctx = ov.getContext('2d');
let SRC = null, STREAM = null, FACING = 'user', MIRROR = false, RUN = false, BUSY = false, T0 = 0, FM = null, FM_READY = false;
let PHOTO_CB = null, CAM_OK = null;
const now = () => SRC === 'file' ? vid.currentTime * 1000 : performance.now() - T0;

async function ensureFM() {
  if (FM_READY) return true;
  const L = $('#load'), P = $('#loadP'); L.classList.remove('hide');
  let k = 0; const iv = setInterval(() => { k = Math.min(95, k + (100 - k) * .06); P.style.width = k + '%'; }, 200);
  try {
    if (typeof FaceMesh !== 'function') throw new Error('нет библиотеки');
    if (!window.MP_ASSETS) await new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = 'mp/assets.js'; sc.onload = ok; sc.onerror = () => no(new Error('нет файлов модели')); document.head.appendChild(sc); });
    const BL = {};
    for (const [n, b64] of Object.entries(window.MP_ASSETS)) { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); BL[n] = URL.createObjectURL(new Blob([u])); }
    const EMPTY = URL.createObjectURL(new Blob([]));
    FM = new FaceMesh({ locateFile: f => BL[f] || (/\.(data|binarypb)$/.test(f) ? EMPTY : 'mp/' + f) });
    FM.setOptions({ maxNumFaces: 1, refineLandmarks: true, minDetectionConfidence: .5, minTrackingConfidence: .5, selfieMode: false });
    FM.onResults(onResults);
    await FM.initialize();
    FM_READY = true;
  } catch (e) { toast('Модель лица не загрузилась: ' + (e.message || e)); }
  clearInterval(iv); P.style.width = '100%'; setTimeout(() => L.classList.add('hide'), 250);
  return FM_READY;
}

async function startCam() {
  if (!await ensureFM()) return;
  stopAll();
  try {
    let st;
    try { st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: FACING, width: { ideal: 640 }, height: { ideal: 480 } }, audio: { echoCancellation: true, noiseSuppression: false } }); }
    catch (e) { st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: FACING } }); }
    STREAM = st; CAM_OK = true; SRC = 'cam'; MIRROR = FACING === 'user';
    vid.srcObject = st; vid.muted = true; await vid.play();
    setupAudio(st);
    T0 = performance.now(); begin();
    note(st.getAudioTracks().length ? 'Камера и микрофон включены. Голос тоже считывается.' : 'Камера включена без микрофона: голосовые признаки выключены.');
  } catch (e) {
    CAM_OK = false;
    note('Живая камера здесь недоступна (браузер или страница не дают доступ). Нажми «Снять видео»: телефон запишет ролик, и я разберу его с разметкой. Живой режим работает на сайте проекта.');
    toast('Камера недоступна — используй «Снять видео»');
    $('#bRec').classList.add('pri');
  }
}
function startFile(file) {
  if (!file) return;
  ensureFM().then(ok => {
    if (!ok) return;
    stopAll();
    SRC = 'file'; MIRROR = false; vid.srcObject = null; vid.src = URL.createObjectURL(file); vid.muted = false; vid.controls = false;
    vid.onloadeddata = () => { setupAudio(null); begin(); vid.play().catch(() => { vid.muted = true; vid.play(); }); };
    vid.onended = () => { RUN = false; MODES[MODE].fileEnd?.(); refreshAll(); $('#bStop').classList.add('hide'); };
    note('Разбираю видео в реальном времени. Можно ставить метки «Вопрос» и «Ответ» по ходу.');
  });
}
function begin() {
  pic.classList.add('hide'); vid.classList.remove('hide'); $('#empty').classList.add('hide');
  vid.classList.toggle('mir', MIRROR);
  newSession(MODE); RUN = true; $('#bStop').classList.remove('hide');
  MODES[MODE].begin?.(); loop();
}
function stopAll() {
  RUN = false;
  if (STREAM) { STREAM.getTracks().forEach(t => t.stop()); STREAM = null; }
  if (SRC === 'file') { vid.pause(); }
  if (REC) stopRec();
  $('#bStop').classList.add('hide');
}
async function loop() {
  if (!RUN) return;
  if (vid.readyState >= 2 && !BUSY && (SRC === 'cam' || !vid.paused)) {
    BUSY = true;
    try { await FM.send({ image: vid }); } catch (e) {}
    BUSY = false;
  }
  requestAnimationFrame(loop);
}
function onResults(res) {
  const lm = res.multiFaceLandmarks && res.multiFaceLandmarks[0];
  if (PHOTO_CB) { const cb = PHOTO_CB; PHOTO_CB = null; cb(lm); return; }
  if (!RUN || !S) return;
  process(lm, now());
}

/* ================= ЗВУК ================= */
let AC = null, AN = null, ABUF = null, MEDIA_SRC = null;
function setupAudio(stream) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    AN = AC.createAnalyser(); AN.fftSize = 2048; ABUF = new Float32Array(AN.fftSize);
    if (stream) { if (!stream.getAudioTracks().length) { AN = null; return; } AC.createMediaStreamSource(stream).connect(AN); }
    else { if (!MEDIA_SRC) MEDIA_SRC = AC.createMediaElementSource(vid); MEDIA_SRC.disconnect(); MEDIA_SRC.connect(AN); MEDIA_SRC.connect(AC.destination); }
  } catch (e) { AN = null; }
}
function audioSample() {
  if (!AN) return null;
  AN.getFloatTimeDomainData(ABUF);
  let r = 0; for (let i = 0; i < ABUF.length; i++) r += ABUF[i] * ABUF[i]; r = Math.sqrt(r / ABUF.length);
  let pitch = 0;
  if (r > .008) {
    const sr = AC.sampleRate, minL = Math.floor(sr / 380), maxL = Math.floor(sr / 70), N = 1024;
    let best = 0, bl = 0, e0 = 0; for (let i = 0; i < N; i++) e0 += ABUF[i] * ABUF[i];
    for (let l = minL; l <= maxL; l++) { let c = 0; for (let i = 0; i < N; i++) c += ABUF[i] * ABUF[i + l]; if (c > best) { best = c; bl = l; } }
    if (bl && best / (e0 || 1) > .45) pitch = sr / bl;
  }
  return { r, pitch };
}

/* ================= ОБРАБОТКА КАДРА ================= */
function process(lm, t) {
  const rec = { t, ok: 0 };
  const a = audioSample();
  if (a) {
    ST.noise = a.r < ST.noise ? ST.noise * .9 + a.r * .1 : ST.noise * .999 + a.r * .001;
    const on = a.r > Math.max(.012, ST.noise * 3.2);
    if (on) { ST.vOff = 0; if (!ST.voice) { if (!ST.vOn) ST.vOn = t; if (t - ST.vOn > 120) { ST.voice = true; S.utt.push({ t0: ST.vOn, t1: t }); } } else S.utt[S.utt.length - 1].t1 = t; }
    else { ST.vOn = 0; if (ST.voice) { if (!ST.vOff) ST.vOff = t; if (t - ST.vOff > 450) ST.voice = false; } }
    rec.v = ST.voice ? 1 : 0; rec.rms = +a.r.toFixed(4); if (a.pitch && ST.voice) rec.pi = Math.round(a.pitch);
  }
  if (lm) {
    const W = vid.videoWidth || pic.naturalWidth, H = vid.videoHeight || pic.naturalHeight;
    const F = extract(lm, W, H);
    rec.ok = 1;
    // движение головы
    const pts = [1, 33, 263, 61, 291, 152, 10].map(i => [lm[i].x * W, lm[i].y * H]);
    let mo = 0; if (ST.prevPts) mo = mean(pts.map((p, i) => Math.hypot(p[0] - ST.prevPts[i][0], p[1] - ST.prevPts[i][1]))) / F.G.D;
    ST.prevPts = pts; ST.moArr.push(mo); if (ST.moArr.length > 600) ST.moArr.shift();
    ST.moEMA = ST.moEMA * .8 + mo * .2;
    // база
    if (!S.base) { S.pre.push(F); if (S.pre.length >= 45) S.base = buildBase(S.pre); }
    else if (!S.frozen) { for (const k of KEYS) S.base.med[k] += (F[k] - S.base.med[k]) * .004; }
    if (S.cal && t <= S.cal.t1) S.cal.arr.push(F);
    const B = S.base || buildBase([F]);
    const z = {}; for (const k of KEYS) z[k] = zOf(B, F, k);
    const E = emotions(z);
    // моргание
    const thr = S.base ? B.med.ear * .68 : .19;
    if (F.ear < thr) { if (!ST.eyeClosed) { ST.eyeClosed = true; ST.closedAt = t; } }
    else if (ST.eyeClosed) { ST.eyeClosed = false; const d = t - ST.closedAt; if (d >= 40 && d <= 600) { S.blinks.push({ t, d: Math.round(d) }); ST.blinkFlash = t; } }
    // взгляд
    const dx = F.gx - B.med.gx, dy = F.gy - B.med.gy;
    const av = Math.abs(dx) > .38 || Math.abs(dy) > .32 ? 1 : 0;
    const zx = dx < -.22 ? 0 : dx > .22 ? 2 : 1, zy = dy < -.2 ? 0 : dy > .2 ? 2 : 1;
    S.gaze[zy * 3 + zx]++;
    // микровыражения
    for (const [k] of EMO) {
      if (k === 'neutral') continue;
      const v = E.e[k], s = ST.emoOn[k];
      if (!s && v > .55) ST.emoOn[k] = t;
      else if (s && v < .35) { const d = t - s; ST.emoOn[k] = 0; if (d >= 60 && d <= 500) { S.micro.push({ t, k, d: Math.round(d) }); ST.microFlash = { t, k }; } }
    }
    // кивок / покачивание
    ST.yawH.push([t, F.yaw]); ST.pitchH.push([t, F.pitch]);
    while (ST.yawH.length && t - ST.yawH[0][0] > 1500) ST.yawH.shift();
    while (ST.pitchH.length && t - ST.pitchH[0][0] > 1500) ST.pitchH.shift();
    const osc = h => { let n = 0, dir = 0, ext = h.length ? h[0][1] : 0, amp = 0; for (const [, v] of h) { const d = v - ext; if (dir >= 0 && d < -.025) { if (dir > 0) n++; dir = -1; amp = Math.max(amp, Math.abs(d)); ext = v; } else if (dir <= 0 && d > .025) { if (dir < 0) n++; dir = 1; amp = Math.max(amp, Math.abs(d)); ext = v; } else if ((dir > 0 && v > ext) || (dir < 0 && v < ext) || !dir) ext = v; } return n >= 2 && amp > .035; };
    const lastH = S.heads[S.heads.length - 1];
    if (!lastH || t - lastH.t > 1200) { if (osc(ST.yawH)) S.heads.push({ t, k: 'shake' }); else if (osc(ST.pitchH)) S.heads.push({ t, k: 'nod' }); }
    // пульс по лицу
    rppgSample(lm, W, H, F.G.D, t);
    // напряжение
    const moZ = ST.moArr.length > 60 ? (mo - median(ST.moArr)) / (sd(ST.moArr) || .002) : 0;
    const br = blinkRate(t - 20000, t), brDev = clamp(Math.abs(br - 17) / 17, 0, 1);
    const hrDev = ST.hrv && S.baseHr ? clamp((ST.hrv - S.baseHr) / 15, 0, 1) : 0;
    const raw = .26 * sig(E.knitT * 1.2 - 1.2) + .2 * sig(E.press * 1.2 - 1.2) + .14 * av + .12 * sig(Math.abs(moZ) - 1.5) + .14 * brDev + .08 * hrDev + .06 * (E.e.fear + E.e.anger);
    ST.stress = ST.stress * .94 + raw * .06;
    // геометрия для портрета
    if (Math.abs(F.yaw) < .1 && Math.abs(F.roll) < .12 && E.e.neutral > .5 && !ST.eyeClosed) {
      const g = geo(lm, W, H);
      if (!S.geoSum) S.geoSum = Object.fromEntries(Object.keys(g).map(k => [k, 0]));
      for (const k in g) S.geoSum[k] += g[k]; S.geoN++;
    }
    Object.assign(rec, { ear: +F.ear.toFixed(3), gx: +dx.toFixed(3), gy: +dy.toFixed(3), av, mo: +moZ.toFixed(2), pr: E.press > 1.3 ? 1 : 0, fs: E.fake ? 1 : 0, du: E.duch ? 1 : 0, ct: +E.e.contempt.toFixed(2), st: +ST.stress.toFixed(3), e: EMO.map(([k]) => +E.e[k].toFixed(2)), yaw: +F.yaw.toFixed(3) });
    if (ST.hrv) rec.hr = Math.round(ST.hrv);
    S.last = { F, E, lm, W, H, z, av, zone: zy * 3 + zx };
  } else S.last = null;
  S.frames.push(rec);
  draw();
  tick(t);
}
function blinkRate(a, b) { if (!S) return 0; const n = S.blinks.filter(x => x.t >= a && x.t <= b).length; const ok = S.frames.length ? Math.min(b, S.frames[S.frames.length - 1].t) - Math.max(a, S.frames[0].t) : 0; return ok > 3000 ? n / (ok / 60000) : 0; }

/* ---------- пульс (rPPG, метод CHROM) ---------- */
const rc = document.createElement('canvas'); rc.width = 12; rc.height = 12; const rctx = rc.getContext('2d', { willReadFrequently: true });
function rppgSample(lm, W, H, D, t) {
  if (SRC === null || !vid.videoWidth) return;
  const rois = [[151, .3], [205, .2], [425, .2]]; let r = 0, g = 0, b = 0, n = 0;
  try {
    for (const [i, s] of rois) {
      const cx = lm[i].x * W, cy = lm[i].y * H, w = s * D;
      rctx.drawImage(vid, cx - w / 2, cy - w / 2, w, w, 0, 0, 12, 12);
      const d = rctx.getImageData(0, 0, 12, 12).data;
      for (let k = 0; k < d.length; k += 4) { r += d[k]; g += d[k + 1]; b += d[k + 2]; n++; }
    }
  } catch (e) { return; }
  ST.rgb.push([t, r / n, g / n, b / n]);
  while (ST.rgb.length && t - ST.rgb[0][0] > 12000) ST.rgb.shift();
  if (t - ST.hrAt > 1000 && ST.rgb.length > 90 && t - ST.rgb[0][0] > 7000) { ST.hrAt = t; estimateHR(); }
}
function estimateHR() {
  const A = ST.rgb, fs = 15, t0 = A[0][0], t1 = A[A.length - 1][0], N = Math.floor((t1 - t0) / 1000 * fs);
  if (N < 90) return;
  const R = [], G = [], Bc = []; let j = 0;
  for (let i = 0; i < N; i++) { const tt = t0 + i * 1000 / fs; while (j < A.length - 2 && A[j + 1][0] < tt) j++; const a = A[j], c = A[j + 1], u = clamp((tt - a[0]) / ((c[0] - a[0]) || 1), 0, 1); R.push(a[1] + (c[1] - a[1]) * u); G.push(a[2] + (c[2] - a[2]) * u); Bc.push(a[3] + (c[3] - a[3]) * u); }
  const mr = mean(R), mg = mean(G), mb = mean(Bc);
  const X = R.map((r, i) => 3 * r / mr - 2 * G[i] / mg), Y = R.map((r, i) => 1.5 * r / mr + G[i] / mg - 1.5 * Bc[i] / mb);
  const al = sd(X) / (sd(Y) || 1); let s = X.map((x, i) => x - al * Y[i]);
  const k = fs; s = s.map((v, i) => { let a = 0, c = 0; for (let q = Math.max(0, i - k); q <= Math.min(s.length - 1, i + k); q++) { a += s[q]; c++; } return v - a / c; });
  s = s.map((v, i) => v * (.5 - .5 * Math.cos(2 * Math.PI * i / (s.length - 1))));
  let best = 0, bb = 0, tot = 0, cnt = 0;
  for (let bpm = 48; bpm <= 180; bpm++) { const f = bpm / 60; let re = 0, im = 0; for (let i = 0; i < s.length; i++) { const w = 2 * Math.PI * f * i / fs; re += s[i] * Math.cos(w); im += s[i] * Math.sin(w); } const p = re * re + im * im; tot += p; cnt++; if (p > best) { best = p; bb = bpm; } }
  const snr = best / (tot / cnt);
  ST.hrQ = snr;
  if (snr > 3.2) { ST.hrv = ST.hrv ? ST.hrv * .7 + bb * .3 : bb; S.hr.push([ST.rgb[ST.rgb.length - 1][0], Math.round(ST.hrv)]); }
}

/* ================= ОВЕРЛЕЙ ================= */
const LAYERS = [['mesh', 'Сетка', 1], ['gaze', 'Взгляд', 1], ['emo', 'Эмоция', 1], ['head', 'Оси головы', 0], ['heat', 'Карта взгляда', 1]];
const LON = LS.get('mg-scan-layers', Object.fromEntries(LAYERS.map(l => [l[0], !!l[2]])));
$('#layers').innerHTML = LAYERS.map(([k, n]) => `<label><input type="checkbox" id="ly-${k}" ${LON[k] ? 'checked' : ''}>${n}</label>`).join('');
LAYERS.forEach(([k]) => { $('#ly-' + k).onchange = e => { LON[k] = e.target.checked; LS.set('mg-scan-layers', LON); }; });
function draw() {
  const W = vid.videoWidth || pic.naturalWidth || 640, H = vid.videoHeight || pic.naturalHeight || 480;
  if (ov.width !== W || ov.height !== H) { ov.width = W; ov.height = H; }
  ctx.clearRect(0, 0, W, H);
  const L = S && S.last; if (!L) { hudUpdate(); return; }
  const lm = L.lm, sc = W / 640;
  const P = i => [MIRROR ? W - lm[i].x * W : lm[i].x * W, lm[i].y * H];
  const poly = (ids, col, lw) => { ctx.beginPath(); ids.forEach((i, k) => { const p = P(i); k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.strokeStyle = col; ctx.lineWidth = lw * sc; ctx.stroke(); };
  const t = S.frames.length ? S.frames[S.frames.length - 1].t : 0;
  if (LON.mesh) {
    ctx.fillStyle = 'rgba(143,227,255,.45)';
    for (let i = 0; i < 468; i += 2) { const p = P(i); ctx.fillRect(p[0] - .8 * sc, p[1] - .8 * sc, 1.6 * sc, 1.6 * sc); }
    poly(CONT.oval, 'rgba(143,227,255,.35)', 1);
    poly(CONT.browA, 'rgba(243,205,125,.9)', 2); poly(CONT.browB, 'rgba(243,205,125,.9)', 2);
    poly(CONT.lipsO, 'rgba(255,158,199,.85)', 1.6); poly(CONT.lipsI, 'rgba(255,158,199,.5)', 1);
    poly(CONT.nose, 'rgba(143,227,255,.5)', 1);
  }
  const blinkOn = ST.blinkFlash && t - ST.blinkFlash < 180;
  poly(CONT.eyeA, blinkOn ? '#fff' : 'rgba(143,227,255,.95)', blinkOn ? 3 : 1.6); poly(CONT.eyeB, blinkOn ? '#fff' : 'rgba(143,227,255,.95)', blinkOn ? 3 : 1.6);
  if (LON.gaze) {
    for (const [c, a, b] of [[468, 33, 133], [473, 362, 263]]) {
      const p = P(c), r = Math.hypot(P(a)[0] - P(b)[0], P(a)[1] - P(b)[1]) * .22;
      ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.strokeStyle = '#f3cd7d'; ctx.lineWidth = 2 * sc; ctx.stroke();
      ctx.beginPath(); ctx.arc(p[0], p[1], r * .35, 0, 7); ctx.fillStyle = '#f3cd7d'; ctx.fill();
      const gx = (MIRROR ? -1 : 1) * (L.F.gx - (S.base ? S.base.med.gx : 0)), gy = L.F.gy - (S.base ? S.base.med.gy : 0), len = 90 * sc;
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + gx * len, p[1] + gy * len); ctx.strokeStyle = L.av ? '#ff9ec7' : 'rgba(243,205,125,.85)'; ctx.lineWidth = 2.4 * sc; ctx.stroke();
    }
  }
  if (LON.head) {
    const n = P(1), D = L.F.G.D, a = L.F.roll * (MIRROR ? -1 : 1);
    const ax = [[Math.cos(a), Math.sin(a), '#ff7a7a'], [-Math.sin(a), Math.cos(a), '#7ee0a8']];
    for (const [x, y, c] of ax) { ctx.beginPath(); ctx.moveTo(n[0], n[1]); ctx.lineTo(n[0] + x * D * .6, n[1] + y * D * .6); ctx.strokeStyle = c; ctx.lineWidth = 2 * sc; ctx.stroke(); }
    ctx.beginPath(); ctx.arc(n[0] + (MIRROR ? -1 : 1) * L.F.yaw * D * 2, n[1] + (L.F.pitch - (S.base ? S.base.med.pitch : L.F.pitch)) * D * 2, 5 * sc, 0, 7); ctx.fillStyle = '#8fe3ff'; ctx.fill();
  }
  if (LON.emo) {
    const top = EMO.map(([k, n, c]) => [L.E.e[k], n, c]).sort((x, y) => y[0] - x[0])[0];
    const p = P(10); const txt = `${top[1]} ${pct(top[0])}%`;
    ctx.font = `700 ${Math.round(16 * sc)}px Onest, sans-serif`; const w = ctx.measureText(txt).width + 18 * sc;
    ctx.fillStyle = 'rgba(5,8,20,.78)'; rr(p[0] - w / 2, p[1] - 38 * sc, w, 26 * sc, 13 * sc); ctx.fill();
    ctx.fillStyle = top[2]; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, p[0], p[1] - 25 * sc);
    if (ST.microFlash && t - ST.microFlash.t < 1100) {
      const m = EMO.find(e => e[0] === ST.microFlash.k); const c = P(152); const tx = 'микро: ' + m[1].toLowerCase();
      const w2 = ctx.measureText(tx).width + 18 * sc; ctx.fillStyle = 'rgba(255,122,122,.9)'; rr(c[0] - w2 / 2, c[1] + 10 * sc, w2, 26 * sc, 13 * sc); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(tx, c[0], c[1] + 23 * sc);
    }
  }
  if (LON.heat) {
    const tot = S.gaze.reduce((a, b) => a + b, 0) || 1, s = 18 * sc, x0 = W - s * 3 - 12 * sc, y0 = H - s * 3 - 12 * sc;
    for (let i = 0; i < 9; i++) { const c = MIRROR ? 2 - i % 3 : i % 3, r = Math.floor(i / 3); ctx.fillStyle = `rgba(243,205,125,${.08 + .9 * S.gaze[i] / tot})`; ctx.fillRect(x0 + c * s, y0 + r * s, s - 2, s - 2); }
    const zc = MIRROR ? 2 - L.zone % 3 : L.zone % 3, zr = Math.floor(L.zone / 3); ctx.strokeStyle = '#8fe3ff'; ctx.lineWidth = 2; ctx.strokeRect(x0 + zc * s, y0 + zr * s, s - 2, s - 2);
  }
  hudUpdate();
}
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

/* ---------- HUD и живая панель ---------- */
let hudAt = 0, fpsN = 0, fpsAt = 0, FPS = 0;
const ZN = ['вверх-вправо', 'вверх', 'вверх-влево', 'вправо', 'центр', 'влево', 'вниз-вправо', 'вниз', 'вниз-влево'];
function hudUpdate() {
  const n = performance.now(); fpsN++; if (n - fpsAt > 1000) { FPS = fpsN; fpsN = 0; fpsAt = n; }
  if (n - hudAt < 220) return; hudAt = n;
  if (!S) return;
  const t = S.frames.length ? S.frames[S.frames.length - 1].t : 0, L = S.last;
  const ch = [];
  ch.push(`<span class="chip">${L ? '● лицо' : '○ ищу лицо'} <i>${FPS} к/с</i></span>`);
  ch.push(`<span class="chip">Пульс <i>${ST.hrv ? Math.round(ST.hrv) : '…'}</i></span>`);
  ch.push(`<span class="chip">Моргания <i>${Math.round(blinkRate(t - 30000, t)) || '…'}/мин</i></span>`);
  if (L) ch.push(`<span class="chip">Взгляд <i>${ZN[L.zone]}</i></span>`);
  ch.push(`<span class="chip">Напряжение <i>${pct(ST.stress)}%</i></span>`);
  if (AN) ch.push(`<span class="chip">${ST.voice ? '🎙 говорит' : 'тишина'}</span>`);
  $('#hud').innerHTML = ch.join('');
  sideLive();
}
function sideLive() {
  const el = $('#liveBars'); if (!el || !S) return;
  const L = S.last, t = S.frames.length ? S.frames[S.frames.length - 1].t : 0;
  el.innerHTML = EMO.map(([k, n, c]) => { const v = L ? L.E.e[k] : 0; return `<div class="b"><span>${n}</span><span class="t"><i style="width:${pct(v)}%;--c:${c}"></i></span><span>${pct(v)}</span></div>`; }).join('');
  const recent = S.frames.slice(-60).filter(f => f.pi).map(f => f.pi);
  const m = [
    ['Пульс', ST.hrv ? Math.round(ST.hrv) + ' уд/мин' : 'считаю…', ST.hrQ ? 'качество ' + (ST.hrQ > 5 ? 'хорошее' : ST.hrQ > 3.2 ? 'среднее' : 'слабое') : 'нужно 8 с без движения'],
    ['Моргания', (Math.round(blinkRate(t - 30000, t)) || '—') + '/мин', 'норма в покое 15–20'],
    ['Взгляд в сторону', pct(mean(S.frames.slice(-150).map(f => f.av || 0))) + '%', 'за последние 5 с'],
    ['Голос', recent.length ? Math.round(median(recent)) + ' Гц' : AN ? '—' : 'нет микрофона', S.basePitch ? 'база ' + Math.round(S.basePitch) + ' Гц' : 'высота тона'],
    ['Микровыражения', S.micro.length, S.micro.length ? 'последнее: ' + EMO.find(e => e[0] === S.micro[S.micro.length - 1].k)[1].toLowerCase() : 'вспышки до 0,5 с'],
    ['Кивки / «нет»', S.heads.filter(h => h.k === 'nod').length + ' / ' + S.heads.filter(h => h.k === 'shake').length, 'движения головы']
  ];
  $('#liveM').innerHTML = m.map(([a, b, c]) => `<div class="m"><small>${a}</small><b>${b}</b><br><em>${c}</em></div>`).join('');
}

/* ---------- лента времени ---------- */
function drawTL() {
  const c = $('#tl'); if (!c || !S || !S.frames.length) return;
  const w = c.clientWidth, h = c.clientHeight, dpr = devicePixelRatio || 1; c.width = w * dpr; c.height = h * dpr;
  const g = c.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, w, h);
  const fr = S.frames, tEnd = fr[fr.length - 1].t, span = SRC === 'file' ? Math.max(tEnd, 1000) : 60000, tS = SRC === 'file' ? 0 : Math.max(0, tEnd - span);
  const X = t => (t - tS) / span * w;
  const ink = getComputedStyle(document.body).color;
  for (const s of S.segs) { if (s.p == null) continue; g.fillStyle = `rgba(${s.p > .6 ? '255,122,122' : s.p > .4 ? '243,205,125' : '126,224,168'},.22)`; g.fillRect(X(s.t0), 0, Math.max(2, X(s.ta) - X(s.t0)), h); }
  g.fillStyle = 'rgba(143,227,255,.18)'; for (const u of S.utt) if (u.t1 > tS) g.fillRect(X(u.t0), h - 18, Math.max(1, X(u.t1) - X(u.t0)), 6);
  g.beginPath(); let first = true; for (const f of fr) { if (f.t < tS || f.st == null) continue; const x = X(f.t), y = h - 22 - f.st * (h - 34) * 1.6; first ? g.moveTo(x, y) : g.lineTo(x, y); first = false; } g.strokeStyle = '#f3cd7d'; g.lineWidth = 2; g.stroke();
  g.strokeStyle = 'rgba(143,227,255,.9)'; g.lineWidth = 1; for (const f of fr) if (f.av && f.t >= tS) { g.beginPath(); g.moveTo(X(f.t), 4); g.lineTo(X(f.t), 9); g.stroke(); }
  g.fillStyle = ink; for (const b of S.blinks) if (b.t >= tS) g.fillRect(X(b.t) - 1, h - 10, 2, 8);
  for (const m of S.micro) if (m.t >= tS) { g.beginPath(); g.arc(X(m.t), 16, 4, 0, 7); g.fillStyle = EMO.find(e => e[0] === m.k)[2]; g.fill(); }
  g.font = '11px Onest,sans-serif'; g.fillStyle = 'rgba(128,140,160,.9)'; g.fillText('напряжение', 6, 24); g.fillText('моргания', 6, h - 12);
}

/* ================= ОЦЕНКА ОТВЕТА ================= */
function baseWindow() {
  if (S.cal && S.cal.done) return [S.cal.t0, S.cal.t1];
  const fr = S.frames; return [fr.length ? fr[0].t : 0, fr.length ? fr[fr.length - 1].t : 0];
}
function inWin(a, b) { return S.frames.filter(f => f.t >= a && f.t <= b); }
function fracOf(arr, k) { const v = arr.filter(f => f.ok); return v.length ? mean(v.map(f => f[k] || 0)) : 0; }
function scoreSeg(seg) {
  const [b0, b1] = baseWindow(), tA = seg.ta || (S.frames.length ? S.frames[S.frames.length - 1].t : seg.t0);
  const D = inWin(seg.t0, tA), P = inWin(tA, tA + 4000), Bf = inWin(b0, b1).filter(f => !S.segs.some(s => s !== seg && s.kind !== 'ctrl' && f.t >= s.t0 && f.t <= (s.ta || 0) + 4000));
  const dur = tA - seg.t0;
  const baseRate = blinkRate(b0, b1) || 17, rD = blinkRate(seg.t0, tA), rP = blinkRate(tA, tA + 4000);
  const c = new Array(FACT.length).fill(0);
  const nB = S.blinks.filter(x => x.t >= b0 && x.t <= b1).length;
  if (dur > 1800 && nB >= 2) c[0] = clamp((baseRate - rD) / Math.max(baseRate, 8), 0, 1) * 2;
  if (P.length > 30 && nB >= 2) c[1] = clamp((rP - baseRate) / Math.max(baseRate, 8), 0, 1.4) * 1.4;
  const u = S.utt.find(x => x.t0 >= seg.t0 - 200 && x.t0 <= tA + 1500);
  if (u && AN) { seg.lat = Math.round(u.t0 - seg.t0); const ctrl = S.segs.filter(s => s.kind === 'ctrl' && s.lat != null).map(s => s.lat); const bl = ctrl.length ? median(ctrl) : 900; c[2] = clamp((seg.lat - bl) / 800, 0, 2.5); }
  const pD = D.filter(f => f.pi).map(f => f.pi), pB = Bf.filter(f => f.pi).map(f => f.pi);
  if (pD.length > 8 && pB.length > 8) { const mb = median(pB); c[3] = clamp((median(pD) - mb) / (mb * .05), 0, 2); }
  c[4] = clamp((fracOf(D, 'av') - fracOf(Bf, 'av')) / .25, 0, 2);
  const mD = D.filter(f => f.ok).map(f => f.mo || 0); if (mD.length > 10) c[5] = clamp((Math.abs(mean(mD)) - .45) / 1.2, 0, 2);
  c[6] = clamp((fracOf(D, 'pr') - fracOf(Bf, 'pr')) / .2, 0, 2);
  c[7] = Math.min(3, S.micro.filter(m => m.t >= seg.t0 && m.t <= tA + 1000 && NEG.has(m.k)).length * 1.1);
  c[8] = clamp((fracOf(D, 'ct') - fracOf(Bf, 'ct')) / .12, 0, 2);
  c[9] = clamp((fracOf(D, 'fs') - fracOf(Bf, 'fs')) / .2, 0, 2);
  const hD = S.hr.filter(h => h[0] >= seg.t0 && h[0] <= tA + 3000).map(h => h[1]), hB = S.hr.filter(h => h[0] >= b0 && h[0] <= b1).map(h => h[1]);
  if (hD.length && hB.length) c[10] = clamp((mean(hD) - mean(hB)) / 7, 0, 2);
  const hd = S.heads.filter(h => h.t >= seg.t0 && h.t <= tA + 1500);
  if (seg.answer === 'yes' && hd.some(h => h.k === 'shake')) c[11] = 2.5;
  if (seg.answer === 'no' && hd.some(h => h.k === 'nod')) c[11] = 2.5;
  c[12] = clamp((fracOf(D, 'st') - fracOf(Bf, 'st')) / .1, 0, 2);
  const gv = a => { const v = a.filter(f => f.ok); return v.length > 10 ? sd(v.map(f => f.gx)) + sd(v.map(f => f.gy)) : 0; };
  const gB = gv(Bf); if (gB) c[13] = clamp((gv(D) - gB) / (gB + .05), 0, 2);
  const okF = D.length ? D.filter(f => f.ok).length / D.length : 0, bDur = (b1 - b0) / 1000;
  seg.q = okF > .85 && bDur >= 15 ? 'высокая' : okF > .6 && bDur >= 8 ? 'средняя' : 'низкая';
  seg.c = c.map(x => +x.toFixed(2)); seg.p = predict(c);
  seg.top = c.map((x, i) => [x * MODEL.w[i], i]).filter(x => x[0] > .15).sort((a, b) => b[0] - a[0]).slice(0, 4).map(x => x[1]);
  return seg;
}
const pLabel = p => p > .7 ? 'высокая' : p > .5 ? 'повышенная' : p > .3 ? 'умеренная' : 'низкая';
const pColor = p => p > .6 ? 'var(--bad)' : p > .4 ? 'var(--gold)' : 'var(--ok)';
function verdict(p, sub) {
  $('#verd').innerHTML = p == null ? '' : `<div class="vbox"><div style="font-size:12px;opacity:.75">Вероятность неправды</div><b style="color:${p > .6 ? '#ff7a7a' : p > .4 ? '#f3cd7d' : '#7ee0a8'}">${pct(p)}%</b><div style="font-size:12px;opacity:.8">${esc(sub || '')}</div></div>`;
}
function segCard(s, i, opts = {}) {
  const f = s.top && s.top.length ? s.top.map(k => FACT[k][1]).join(' · ') : 'отклонений от базы почти нет';
  const lab = s.label == null ? '' : s.label ? '<span class="pill" style="border-color:var(--bad)">отмечено: неправда</span>' : '<span class="pill" style="border-color:var(--ok)">отмечено: правда</span>';
  return `<div class="q"><div><b>${esc(s.text || (s.kind === 'ctrl' ? 'Контрольный вопрос' : s.kind === 'utt' ? 'Фрагмент речи' : 'Вопрос ' + (S.segs.filter(x => x.kind === 'q').indexOf(s) + 1)))}</b><br><span class="hint">${s.kind === 'ctrl' ? 'калибровка · ' : ''}${fmtT(s.t0)}${s.lat != null ? ' · задержка ответа ' + (s.lat / 1000).toFixed(1) + ' с' : ''} · достоверность замера ${s.q || '—'}</span></div>
  <div class="p" style="color:${pColor(s.p)}">${s.p == null ? '…' : pct(s.p) + '%'}</div>
  <div class="f">${s.kind === 'ctrl' ? 'Используется как база.' : 'Что повлияло: ' + esc(f)} ${lab}</div>
  ${opts.label && s.kind !== 'ctrl' ? `<div class="lbl"><span class="hint">Как было на самом деле? Алгоритм учится:</span><button data-lb="${i}" data-y="0">Правда</button><button data-lb="${i}" data-y="1">Неправда</button></div>` : ''}</div>`;
}
function bindLabels(root, after) {
  root.querySelectorAll('[data-lb]').forEach(b => b.onclick = () => {
    const s = S.segs[+b.dataset.lb]; if (!s || !s.c) return;
    if (s.label != null) { toast('Уже отмечено'); return; }
    s.label = +b.dataset.y; learn(s.c, s.label); toast('Учтено. Алгоритм обучен на ' + MODEL.n + ' ответах'); after && after();
  });
}
const fmtT = ms => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

/* ================= ПОРТРЕТ ПО ЛИЦУ ================= */
function portrait(g, sess) {
  const T = [];
  const add = (title, val, trad, seen) => T.push({ title, val, trad, seen });
  const bh = g.browHeight, bs = g.browSlant, ba = g.browArch, bg = g.browGap;
  add('Высота бровей', bh > .62 ? 'высоко над глазами' : bh < .48 ? 'низко, близко к глазам' : 'средняя',
    bh > .62 ? 'Держит дистанцию, сначала присматривается, избирателен в близости. Любит пространство и свободу.' : bh < .48 ? 'Напор и прямота: решает быстро, говорит что думает, легко берёт инициативу.' : 'Баланс между открытостью и осторожностью.',
    bh > .62 ? 'Люди считывают как открытого и доброжелательного, но немного удивлённого.' : bh < .48 ? 'Люди считывают как более серьёзного, сильного и сосредоточенного.' : 'Нейтральное первое впечатление.');
  add('Наклон бровей', bs > .05 ? 'внутренние концы выше' : bs < -.05 ? 'внутренние концы ниже' : 'ровные',
    bs > .05 ? 'Чувствительность и сопереживание, тонко ловит чужие эмоции.' : bs < -.05 ? 'Воля, контроль, требовательность к себе и другим.' : 'Ровный характер, умеет держать эмоции в рамке.',
    bs > .05 ? 'Читается как мягкий, иногда как грустный или уставший.' : bs < -.05 ? 'Читается как строгий, даже когда спокоен.' : 'Читается как спокойный.');
  add('Изгиб бровей', ba > .1 ? 'дугой' : ba < .05 ? 'прямые' : 'с мягким изломом',
    ba > .1 ? 'Эмоциональность, артистизм, живая реакция на людей.' : ba < .05 ? 'Логика и факты, решает головой, ценит ясность.' : 'Лидерская жилка: умеет и чувствовать, и управлять.',
    ba > .1 ? 'Выразительное лицо, эмоции видны сразу.' : ba < .05 ? 'Сдержанное лицо, эмоции читаются труднее.' : 'Собранный и уверенный вид.');
  add('Расстояние между бровями', bg > 1.2 ? 'широкое' : bg < .95 ? 'узкое' : 'среднее',
    bg > 1.2 ? 'Терпимость, широта взглядов, легко прощает.' : bg < .95 ? 'Концентрация и нетерпение: держит фокус, но быстро заводится.' : 'Умеет сосредоточиться без лишнего напряжения.',
    bg < .95 ? 'Добавляет лицу впечатление сосредоточенности.' : 'Добавляет лицу впечатление спокойствия.');
  add('Посадка глаз', g.spacing > 1.12 ? 'широко' : g.spacing < .92 ? 'близко' : 'обычно',
    g.spacing > 1.12 ? 'Широкий взгляд на жизнь, свобода, видит картину целиком.' : g.spacing < .92 ? 'Фокус на деталях, глубина, внимательность к мелочам.' : 'Видит и целое, и детали.',
    g.spacing > 1.12 ? 'Читается как открытый, мечтательный.' : g.spacing < .92 ? 'Читается как внимательный и сосредоточенный.' : '—');
  add('Уголки глаз', g.eyeTilt > .06 ? 'приподняты к вискам' : g.eyeTilt < -.03 ? 'опущены к вискам' : 'ровные',
    g.eyeTilt > .06 ? 'Оптимизм, азарт, легко загорается.' : g.eyeTilt < -.03 ? 'Мягкость, доброта, умеет слушать.' : 'Устойчивое настроение.',
    g.eyeTilt < -.03 ? 'Читается как добрый, иногда уставший.' : 'Нейтрально.');
  add('Открытость глаз', g.eyeOpen > .36 ? 'большие, открытые' : g.eyeOpen < .26 ? 'узкие, прищур' : 'средние',
    g.eyeOpen > .36 ? 'Доверчивость и восприимчивость, впитывает мир.' : g.eyeOpen < .26 ? 'Проницательность, осторожность, сначала оценивает.' : 'Баланс доверия и осторожности.',
    g.eyeOpen > .36 ? 'Читается моложе и искреннее.' : g.eyeOpen < .26 ? 'Читается как оценивающий взгляд.' : '—');
  add('Лоб', g.forehead > .36 ? 'высокий' : g.forehead < .28 ? 'невысокий' : 'средний',
    g.forehead > .36 ? 'Аналитик и стратег, думает наперёд.' : g.forehead < .28 ? 'Практик: учится делом, а не теорией.' : 'Сочетает план и действие.', '—');
  add('Губы', g.lipFull > .34 ? 'полные' : g.lipFull < .22 ? 'тонкие' : 'средние',
    g.lipFull > .34 ? 'Чувственность, щедрость, тепло в отношениях.' : g.lipFull < .22 ? 'Сдержанность, точность, держит слово.' : 'Тепло без лишней открытости.',
    g.lipFull > .34 ? 'Читается теплее.' : '—');
  add('Ширина рта', g.mouthRel > 1.08 ? 'широкий' : g.mouthRel < .92 ? 'небольшой' : 'средний',
    g.mouthRel > 1.08 ? 'Общительность, любит сцену и людей.' : g.mouthRel < .92 ? 'Избирательность в общении, ценит узкий круг.' : 'Умеет и говорить, и слушать.', '—');
  add('Уголки рта в покое', g.corner > .03 ? 'вверх' : g.corner < -.03 ? 'вниз' : 'ровно',
    g.corner > .03 ? 'Природный оптимизм.' : g.corner < -.03 ? 'Серьёзность, требовательность, опыт.' : 'Спокойствие.',
    g.corner > .03 ? 'Главный признак, по которому лицо считывают как доброе и надёжное.' : g.corner < -.03 ? 'Лицо считывают как недовольное, даже когда человек спокоен.' : 'Нейтрально.');
  add('Ширина лица (fWHR)', g.fwhr > 1.95 ? 'широкое' : g.fwhr < 1.75 ? 'узкое' : 'среднее',
    g.fwhr > 1.95 ? 'Сила, напор, соревновательность.' : g.fwhr < 1.75 ? 'Тонкость, дипломатия, гибкость.' : 'Баланс силы и гибкости.',
    g.fwhr > 1.95 ? 'В исследованиях широкое лицо люди чаще считывают как доминантное и напористое.' : g.fwhr < 1.75 ? 'Считывается как мягкий, неагрессивный.' : '—');
  add('Челюсть', g.jaw > .78 ? 'широкая' : g.jaw < .7 ? 'узкая, V-образная' : 'средняя',
    g.jaw > .78 ? 'Упорство, доводит до конца.' : g.jaw < .7 ? 'Гибкость, быстрые решения, интуиция.' : 'Упорство с гибкостью.', g.jaw > .78 ? 'Читается как волевой.' : '—');
  add('Форма лица', g.faceWH > .92 ? 'широкое, круглое или квадратное' : g.faceWH < .8 ? 'вытянутое' : 'овальное',
    g.faceWH > .92 ? 'Земля и Вода: практичность, надёжность, забота.' : g.faceWH < .8 ? 'Дерево: рост, идеи, амбиции.' : 'Металл: порядок, вкус, чувство меры.', '—');
  add('Симметрия', g.asym < .03 ? 'высокая' : g.asym < .055 ? 'обычная' : 'заметная асимметрия',
    g.asym < .03 ? 'Цельность, внутреннее равновесие.' : 'Две стороны натуры: публичная и личная заметно отличаются.',
    g.asym < .03 ? 'Симметричные лица считывают как более здоровые и привлекательные.' : '—');
  const warm = clamp(.5 + g.corner * 4 + bs * 1.2 + (bh - .55) * 1.2 - Math.max(0, .95 - bg) * .8 + (g.eyeTilt < -.03 ? .05 : 0), 0, 1);
  const dom = clamp(.5 + (g.fwhr - 1.85) * 1.6 - (bh - .55) * 1.4 + (g.jaw - .74) * 2 - bs * 1.5, 0, 1);
  let exprs = null, gazeSt = null;
  if (sess && sess.frames.length > 60) {
    const ok = sess.frames.filter(f => f.ok && f.e);
    exprs = clamp(mean(EMO.slice(0, 7).map((_, i) => sd(ok.map(f => f.e[i])))) * 6, 0, 1);
    gazeSt = 1 - clamp(mean(ok.map(f => f.av)) * 2.5, 0, 1);
  }
  return { T, warm, dom, exprs, gazeSt };
}
function portraitHTML(P) {
  const gz = (l, r, v, n) => `<div style="margin:10px 0"><div class="row" style="justify-content:space-between;font-size:14px"><span>${l}</span><b>${n}</b><span>${r}</span></div><div class="gauge"><i style="left:${pct(v)}%"></i></div></div>`;
  return `<div class="card" style="margin-bottom:12px"><span class="k">общее впечатление по лицу</span>
  ${gz('Строгий', 'Добрый', P.warm, P.warm > .6 ? 'добрый' : P.warm < .4 ? 'строгий' : 'нейтральный')}
  ${gz('Мягкий', 'Властный', P.dom, P.dom > .6 ? 'властный' : P.dom < .4 ? 'мягкий' : 'баланс')}
  ${P.exprs != null ? gz('Закрытый', 'Открытый', P.exprs, P.exprs > .6 ? 'эмоции на лице' : P.exprs < .35 ? 'держит лицо' : 'умеренно') : ''}
  ${P.gazeSt != null ? gz('Бегающий взгляд', 'Прямой взгляд', P.gazeSt, P.gazeSt > .7 ? 'прямой' : P.gazeSt < .4 ? 'ускользающий' : 'обычный') : ''}
  <p class="hint" style="margin:6px 0 0">Шкала «как считывают» опирается на исследования первого впечатления; строка «по традиции» — на школы чтения лица (физиогномика, мянь сян). Это интерпретация, а не диагноз.</p></div>
  <div class="grid2">${P.T.map(t => `<div class="trait"><span class="k">${esc(t.title)}</span><h3>${esc(t.val)}</h3><p>${esc(t.trad)}</p>${t.seen && t.seen !== '—' ? `<p class="src2">Как считывают люди: ${esc(t.seen)}</p>` : ''}</div>`).join('')}</div>`;
}
function geoAvg(sess) { if (!sess || !sess.geoN) return null; const o = {}; for (const k in sess.geoSum) o[k] = sess.geoSum[k] / sess.geoN; return o; }

/* ================= ТИП РЕАКЦИЙ (быстрый разбор) ================= */
function reactionType(sess) {
  const ok = sess.frames.filter(f => f.ok && f.e); if (ok.length < 30) return null;
  const em = EMO.map((_, i) => mean(ok.map(f => f.e[i])));
  const expr = clamp(mean(EMO.slice(0, 7).map((_, i) => sd(ok.map(f => f.e[i])))) * 6, 0, 1);
  const av = mean(ok.map(f => f.av)), mo = mean(ok.map(f => Math.abs(f.mo || 0))), st = mean(ok.map(f => f.st));
  const dur = (ok[ok.length - 1].t - ok[0].t) / 60000, br = dur > .1 ? sess.blinks.length / dur : 0;
  const types = [
    ['Наблюдатель', 'Сначала смотрит, потом действует. Лицо спокойное, взгляд держит. Эмоции внутри, наружу выходит немного.', (1 - expr) * 1.2 + (1 - av) * .8],
    ['Дипломат', 'Тёплый и располагающий, мягко подстраивается под собеседника, улыбается легко.', em[0] * 3 + expr * .6],
    ['Стратег', 'Собран, контролирует лицо и тело, думает на несколько шагов вперёд. Напряжение держит внутри.', (1 - expr) + st * 2 + (1 - mo / 1.5) * .5],
    ['Искра', 'Живой и быстрый: всё сразу видно по лицу, много движения, реагирует мгновенно.', expr * 1.4 + mo * .6 + br / 40],
    ['Борец', 'Прямой, напористый, в моменте сосредоточен и готов спорить.', em[3] * 4 + st * 1.5],
    ['Чувствующий', 'Тонко реагирует на атмосферу, переживания легко отражаются в бровях и глазах.', (em[4] + em[2]) * 3 + expr * .4]
  ].sort((a, b) => b[2] - a[2]);
  return { type: types[0], second: types[1], em, expr, av, br, st, mo };
}

/* ================= РЕЖИМЫ ================= */
let MODE = 'quick';
const side = $('#side'), panel = $('#panel');
const liveSide = (extra = '') => `<div class="card"><span class="k">эмоции сейчас</span><div class="bars" id="liveBars" style="margin-top:6px"></div></div><div class="meters" id="liveM" style="margin-top:10px"></div>${extra}`;
const needSrc = () => { if (!RUN) { toast('Сначала включи камеру или загрузи видео'); return true; } return false; };

const QSETS = {
  base: ['Как тебя зовут?', 'В каком городе ты сейчас?', 'Какого цвета твоя одежда?'],
  self: ['Ты доволен тем, где ты сейчас в жизни?', 'Ты сегодня кому-нибудь соврал?', 'Есть человек, на которого ты злишься?', 'Ты уверен в своём главном решении этого года?', 'Тебе легко просить о помощи?'],
  job: ['Почему ты ушёл с прошлого места?', 'Сколько ты зарабатывал там?', 'Ты когда-нибудь срывал сроки?', 'Есть ли у тебя другие предложения сейчас?', 'Что тебе не понравилось у прошлого руководителя?'],
  biz: ['Вы готовы вложить свои деньги в этот проект?', 'У вас есть другие партнёры на эту сделку?', 'Цифры, которые вы назвали, точные?', 'Вы сможете выполнить это в срок?', 'Есть то, о чём вы мне не сказали?'],
  date: ['Ты сейчас свободен?', 'Когда закончились твои последние отношения?', 'Ты хочешь серьёзных отношений?', 'Ты часто бываешь в таких приложениях?', 'Я тебе нравлюсь?'],
  deal: ['Это ваша лучшая цена?', 'Объект без обременений?', 'Почему продаёте?', 'Есть ещё покупатели?', 'Вы собственник?']
};
const QSET_N = { self: 'Проверка себя', job: 'Собеседование', biz: 'Партнёр и инвестиции', date: 'Знакомство', deal: 'Сделка с недвижимостью' };

const MODES = {
  /* ---------- 1. Быстрое считывание ---------- */
  quick: {
    name: 'Считать себя',
    open() {
      side.innerHTML = liveSide();
      panel.innerHTML = `<h2>Считывание за 20 секунд</h2><p class="lead">Смотри в камеру и расскажи, как прошёл твой день. Система снимет базовую линию лица, взгляда, моргания, пульса и голоса и соберёт разбор: эмоциональный фон, напряжение, тип реакций и портрет по чертам лица.</p>
      <div class="ctl"><button class="pri" id="qGo">Начать 20 секунд</button><button id="qPro">Профессиональный режим →</button></div><canvas id="tl"></canvas><div id="qRes"></div>`;
      $('#qGo').onclick = () => { if (needSrc()) return; newSession('quick'); this.until = now() + 20000; this.on = true; toast('Говори свободно, смотри в камеру'); };
      $('#qPro').onclick = () => go('det');
    },
    tick(t) {
      if (!this.on) return; const left = this.until - t; $('#prog').style.width = clamp(100 - left / 200, 0, 100) + '%';
      if (left <= 0) { this.on = false; $('#prog').style.width = '0'; this.report(); }
    },
    fileEnd() { if (S && S.frames.length > 60) this.report(); },
    report() {
      const R = reactionType(S); const G = geoAvg(S); const el = $('#qRes'); if (!el) return;
      if (!R) { el.innerHTML = '<p class="card">Лицо почти не было видно. Сядь лицом к свету и попробуй ещё раз.</p>'; return; }
      const em = EMO.map(([k, n, c], i) => [n, R.em[i], c]).filter(x => x[0] !== 'Спокойствие').sort((a, b) => b[1] - a[1]);
      const hr = S.hr.length ? Math.round(median(S.hr.map(h => h[1]))) : null;
      const P = G ? portrait(G, S) : null;
      el.innerHTML = `<div class="grid2" style="margin-top:14px"><div class="card"><span class="k">тип реакций</span><div class="big" style="margin:6px 0">${R.type[0]}</div><p>${R.type[1]}</p><p class="hint">Вторая сторона: ${R.second[0].toLowerCase()}.</p></div>
      <div class="card"><span class="k">состояние в моменте</span><div class="meters" style="margin-top:8px"><div class="m"><small>Напряжение</small><b>${pct(R.st * 1.6 > 1 ? 1 : R.st * 1.6)}%</b></div><div class="m"><small>Моргания</small><b>${Math.round(R.br)}/мин</b><br><em>${R.br > 26 ? 'выше нормы: волнение' : R.br < 10 ? 'ниже нормы: концентрация' : 'в норме'}</em></div><div class="m"><small>Взгляд</small><b>${R.av < .15 ? 'прямой' : R.av < .35 ? 'гибкий' : 'уходит'}</b></div><div class="m"><small>Пульс</small><b>${hr || '—'}</b></div><div class="m"><small>Выразительность</small><b>${pct(R.expr)}%</b></div><div class="m"><small>Микровыражения</small><b>${S.micro.length}</b></div></div></div></div>
      <div class="card" style="margin-top:12px"><span class="k">эмоциональный фон</span><div class="bars">${em.slice(0, 5).map(([n, v, c]) => `<div class="b"><span>${n}</span><span class="t"><i style="width:${clamp(pct(v) * 2, 0, 100)}%;--c:${c}"></i></span><span>${pct(v)}</span></div>`).join('')}</div></div>
      <h2 style="margin-top:22px">Портрет по лицу</h2>${P ? portraitHTML(P) : '<p class="hint">Для портрета нужно 2–3 секунды спокойного лица анфас.</p>'}
      <div class="ctl"><button id="qCopy">Копировать разбор</button><button class="pri" id="qPro2">Перейти к детектору</button></div>`;
      $('#qCopy').onclick = () => copy(`MIGI · Считывание\nТип реакций: ${R.type[0]} — ${R.type[1]}\nНапряжение: ${pct(Math.min(1, R.st * 1.6))}%, моргания ${Math.round(R.br)}/мин, пульс ${hr || '—'}\nФон: ${em.slice(0, 3).map(x => x[0] + ' ' + pct(x[1]) + '%').join(', ')}\n` + (P ? P.T.map(t => `${t.title}: ${t.val} — ${t.trad}`).join('\n') : ''));
      $('#qPro2').onclick = () => go('det');
      saveHist({ kind: 'Быстрое считывание', title: R.type[0], sum: `напряжение ${pct(Math.min(1, R.st * 1.6))}%, моргания ${Math.round(R.br)}/мин` });
      drawTL();
    }
  },

  /* ---------- 2. Детектор (профессиональный протокол) ---------- */
  det: {
    name: 'Детектор',
    open() {
      side.innerHTML = liveSide(`<div class="card" style="margin-top:10px"><span class="k">алгоритм MIGI Veritas</span><p style="margin:6px 0 0;font-size:14px">Обучен на ${MODEL.n} размеченных ответах${MODEL.n ? `, попаданий ${pct(MODEL.hit / MODEL.n)}%` : ''}. Каждый раз, когда ты отмечаешь «правда» или «неправда», веса подстраиваются.</p><button id="dReset" style="margin-top:8px;font-size:13px">Сбросить обучение</button></div>`);
      $('#dReset').onclick = () => { MODEL = JSON.parse(JSON.stringify(W0)); LS.set('mg-scan-w', MODEL); toast('Веса сброшены'); this.open(); };
      const sets = Object.entries(QSET_N).map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
      panel.innerHTML = `<h2>Детектор: вероятность неправды</h2>
      <p class="lead">Три шага. Сначала калибровка: человек честно отвечает на простые вопросы, и система запоминает его норму. Потом задаёшь настоящие вопросы и отмечаешь начало и конец ответа. Алгоритм сравнивает каждый ответ с нормой этого человека по 14 признакам и выдаёт вероятность.</p>
      <div class="card"><span class="k">шаг 1 · калибровка</span><p style="margin:6px 0">Задай по очереди: ${QSETS.base.map(q => '«' + q + '»').join(', ')}. Человек отвечает честно. 20 секунд.</p><div class="ctl"><button class="pri" id="dCal">Начать калибровку</button><span class="hint" id="dCalS">${S && S.cal && S.cal.done ? 'База снята ✓' : 'База не снята'}</span></div></div>
      <div class="card" style="margin-top:10px"><span class="k">шаг 2 · вопросы</span>
      <div class="ctl"><select id="dSet" aria-label="Набор вопросов"><option value="">Свой вопрос</option>${sets}</select><input class="qin" id="dQ" placeholder="Текст вопроса (необязательно)"></div>
      <p class="hint" style="margin:0">Кнопки «Вопрос задан» и «Ответ закончен» — прямо под видео. Нажимай «Вопрос задан» в момент, когда договорил вопрос. «Ответ закончен» — когда человек замолчал. Если есть микрофон, задержку ответа система измерит сама.</p></div>
      <h3 style="margin:18px 0 6px">Лента</h3><canvas id="tl"></canvas>
      <h3 style="margin:18px 0 6px">Шаг 3 · ответы</h3><div class="qs" id="dList"></div><div class="ctl"><button id="dCopy">Копировать отчёт</button><button id="dSave">Сохранить сессию</button><button id="dRecV" class="hide">● Запись с разметкой</button></div>`;
      this.ans = '';
      $('#qbar').innerHTML = `<button class="hot" id="dAsk">▶ Вопрос задан</button><button id="dEnd" disabled>■ Ответ закончен</button><span class="hint">ответ:</span><button data-ans="yes">Да</button><button data-ans="no">Нет</button><button data-ans="" class="on">Рассказ</button>`;
      const qb = $('#qbar');
      qb.querySelectorAll('[data-ans]').forEach(b => b.onclick = () => { this.ans = b.dataset.ans; qb.querySelectorAll('[data-ans]').forEach(x => x.classList.toggle('on', x === b)); });
      if (0) panel.querySelectorAll('[data-ans]').forEach(b => b.onclick = () => { this.ans = b.dataset.ans; panel.querySelectorAll('[data-ans]').forEach(x => x.classList.toggle('on', x === b)); });
      $('#dSet').onchange = e => { const k = e.target.value; this.qi = 0; this.set = k; $('#dQ').value = k ? QSETS[k][0] : ''; };
      $('#dCal').onclick = () => { if (needSrc()) return; const t = now(); S.cal = { t0: t, t1: t + 20000, arr: [], done: false }; S.segs.push({ kind: 'ctrl', t0: t, ta: t + 20000, text: 'Калибровка: ' + QSETS.base.join(' / ') }); toast('Калибровка: задавай простые вопросы'); };
      $('#dAsk').onclick = () => { if (needSrc()) return; if (!S.cal || !S.cal.done) toast('Без калибровки точность ниже'); this.cur = { kind: 'q', t0: now(), text: $('#dQ').value.trim(), answer: this.ans || null }; S.segs.push(this.cur); $('#dEnd').disabled = false; $('#dAsk').disabled = true; };
      $('#dEnd').onclick = () => this.endQ();
      $('#dCopy').onclick = () => copy(report());
      $('#dSave').onclick = () => { saveHist({ kind: 'Детектор', title: (S.segs.filter(s => s.kind === 'q')[0] || {}).text || 'Сессия вопросов', sum: S.segs.filter(s => s.kind === 'q').map(s => pct(s.p || 0) + '%').join(' · '), segs: S.segs.filter(s => s.kind === 'q').map(s => ({ text: s.text, p: s.p, label: s.label })) }); toast('Сохранено в «Сессии»'); };
      if (typeof MediaRecorder !== 'undefined' && SRC === 'cam') { $('#dRecV').classList.remove('hide'); $('#dRecV').onclick = () => REC ? stopRec() : startRec(); }
      this.list();
    },
    begin() { this.cur = null; },
    endQ() {
      if (!this.cur) return; this.cur.ta = now(); scoreSeg(this.cur); this.cur = null; $('#dEnd').disabled = true; $('#dAsk').disabled = false;
      if (this.set) { this.qi = (this.qi || 0) + 1; $('#dQ').value = QSETS[this.set][this.qi] || ''; } else $('#dQ').value = '';
      this.list();
    },
    list() {
      const el = $('#dList'); if (!el) return; if (!S) { el.innerHTML = '<p class="hint">Пока пусто.</p>'; return; }
      el.innerHTML = S.segs.map((s, i) => [s, i]).filter(([s]) => s.kind !== 'ctrl' || s.p != null).map(([s, i]) => segCard(s, i, { label: true })).reverse().join('') || '<p class="hint">Пока пусто.</p>';
      bindLabels(el, () => this.list());
    },
    tick(t) {
      if (S.cal && !S.cal.done) {
        $('#prog').style.width = clamp((t - S.cal.t0) / 200, 0, 100) + '%';
        if (t >= S.cal.t1) { S.cal.done = true; if (S.cal.arr.length > 60) { S.base = buildBase(S.cal.arr); S.frozen = true; } const hb = S.hr.filter(h => h[0] >= S.cal.t0).map(h => h[1]); if (hb.length) S.baseHr = mean(hb); const pb = inWin(S.cal.t0, S.cal.t1).filter(f => f.pi).map(f => f.pi); if (pb.length) S.basePitch = median(pb); $('#prog').style.width = '0'; const s = $('#dCalS'); if (s) s.textContent = 'База снята ✓'; toast('База снята. Задавай вопросы'); }
      }
      if (this.cur) { if (!this._at || t - this._at > 500) { this._at = t; const tmp = scoreSeg({ ...this.cur, ta: t }); verdict(tmp.p, 'идёт ответ · ' + (tmp.top.length ? FACT[tmp.top[0]][1].toLowerCase() : 'всё в норме')); } if (t - this.cur.t0 > 30000) this.endQ(); }
      else { const l = S.segs.filter(s => s.kind === 'q' && s.p != null).pop(); verdict(l ? l.p : null, l ? 'последний ответ · ' + pLabel(l.p) : ''); }
      if (!this._tl || t - this._tl > 500) { this._tl = t; drawTL(); }
    },
    fileEnd() { this.list(); drawTL(); }
  },

  /* ---------- 3. Разбор видео ---------- */
  vid: {
    name: 'Разбор видео',
    open() {
      side.innerHTML = liveSide();
      panel.innerHTML = `<h2>Разбор видео</h2><p class="lead">Загрузи запись интервью, разговора или своё видео. Система идёт по ролику, рисует разметку и сама режет речь на фрагменты: каждый фрагмент сравнивается с нормой человека в этом же ролике. По ходу можно ставить свои метки вопросов — клавиши Q и A или кнопки ниже.</p>
      <div class="ctl"><button class="pri" id="vUp">Загрузить видео</button><button id="vRec">Снять на телефон</button><button id="vQ">Q · вопрос</button><button id="vA">A · ответ закончен</button><button id="vPause">Пауза</button></div>
      <canvas id="tl"></canvas><div id="vRes"></div>`;
      $('#vUp').onclick = () => $('#fVid').click(); $('#vRec').onclick = () => $('#fRec').click();
      $('#qbar').innerHTML = '<button class="hot" id="vQ2">Q · вопрос</button><button id="vA2">A · ответ закончен</button>';
      $('#vQ2').onclick = $('#vQ').onclick = () => this.mq(); $('#vA2').onclick = $('#vA').onclick = () => this.ma();
      $('#vPause').onclick = () => { if (SRC !== 'file') return; vid.paused ? vid.play() : vid.pause(); };
    },
    mq() { if (needSrc()) return; this.cur = { kind: 'q', t0: now(), text: 'Метка ' + (S.segs.length + 1) }; S.segs.push(this.cur); toast('Метка вопроса'); },
    ma() { if (!this.cur) return; this.cur.ta = now(); scoreSeg(this.cur); this.cur = null; toast('Ответ отмечен'); },
    tick(t) {
      if (SRC === 'file' && vid.duration) $('#prog').style.width = (vid.currentTime / vid.duration * 100) + '%';
      if (!this._tl || t - this._tl > 700) { this._tl = t; drawTL(); }
      if (this.cur) { if (!this._at || t - this._at > 600) { this._at = t; verdict(scoreSeg({ ...this.cur, ta: t }).p, 'идёт ответ'); } }
    },
    fileEnd() { this.analyze(); },
    analyze() {
      if (!S || S.frames.length < 60) return;
      if (!S.segs.length) {
        const U = S.utt.filter(u => u.t1 - u.t0 > 900);
        if (U.length) U.forEach((u, i) => S.segs.push({ kind: 'utt', t0: Math.max(0, u.t0 - 1200), ta: u.t1, text: 'Фрагмент ' + (i + 1) + ' · ' + fmtT(u.t0) }));
        else { const end = S.frames[S.frames.length - 1].t; for (let a = 0; a + 4000 < end; a += 6000) S.segs.push({ kind: 'utt', t0: a, ta: a + 6000, text: 'Отрезок ' + fmtT(a) }); }
      }
      S.segs.forEach(s => { if (!s.ta) s.ta = s.t0 + 6000; scoreSeg(s); });
      const top = S.segs.filter(s => s.p != null).sort((a, b) => b.p - a.p);
      $('#vRes').innerHTML = `<div class="card" style="margin-top:12px"><span class="k">итог по ролику</span><p style="margin:6px 0">Фрагментов: ${S.segs.length}. Самый напряжённый — <b>${esc(top[0] ? top[0].text : '—')}</b> (${top[0] ? pct(top[0].p) : 0}%). Средняя вероятность ${pct(mean(top.map(s => s.p)))}%.</p><p class="hint" style="margin:0">Нажми на «Правда/Неправда», если знаешь ответ: алгоритм учится.</p></div><div class="qs">${S.segs.map((s, i) => segCard(s, i, { label: true })).join('')}</div><div class="ctl"><button id="vCopy">Копировать отчёт</button></div>`;
      bindLabels($('#vRes'), () => this.analyze()); $('#vCopy').onclick = () => copy(report());
      saveHist({ kind: 'Разбор видео', title: 'Видео · ' + S.segs.length + ' фрагм.', sum: 'макс. ' + (top[0] ? pct(top[0].p) : 0) + '%', segs: S.segs.map(s => ({ text: s.text, p: s.p, label: s.label })) });
      drawTL();
    }
  },

  /* ---------- 4. Портрет по лицу ---------- */
  face: {
    name: 'Лицо',
    open() {
      side.innerHTML = `<div class="card"><span class="k">как снять</span><p style="margin:6px 0 0">Анфас, ровный свет, лицо расслаблено, без улыбки, волосы не закрывают брови. Можно загрузить фото другого человека.</p></div>`;
      panel.innerHTML = `<h2>Портрет по чертам лица</h2><p class="lead">Брови, глаза, губы, пропорции и симметрия: что о характере говорит традиция чтения лица и как такое лицо считывают окружающие при первом впечатлении.</p>
      <div class="ctl"><button class="pri" id="fPicB">Загрузить фото</button><button id="fSnap">Снимок с камеры или видео</button></div><div id="fRes"></div>`;
      $('#fPicB').onclick = () => $('#fPic').click();
      $('#fSnap').onclick = () => { if (needSrc()) return; const G = geoAvg(S); if (!G) { toast('Посмотри прямо в камеру 2–3 секунды с нейтральным лицом'); return; } $('#fRes').innerHTML = portraitHTML(portrait(G, S)); };
    }
  },

  /* ---------- 5. Игры ---------- */
  games: {
    name: 'Игры',
    open() {
      side.innerHTML = liveSide();
      const st = LS.get('mg-scan-games', { tt: [0, 0], poker: 0, mirror: 0 });
      panel.innerHTML = `<h2>Игры</h2><p class="lead">Проверь алгоритм на себе и друзьях.</p><div class="grid2">
      <div class="trait"><span class="k">две правды и ложь</span><h3>Угадаю, где ты соврал</h3><p>Скажи три утверждения о себе, одно ложное. Система выберет, где ложь.</p><p class="hint">Счёт: угадано ${st.tt[0]} из ${st.tt[1]}</p><button class="pri" id="gTT">Играть</button></div>
      <div class="trait"><span class="k">покерфейс</span><h3>Удержи лицо 45 секунд</h3><p>На экране будут провокации. Чем меньше эмоций прорвётся, тем выше счёт.</p><p class="hint">Рекорд: ${st.poker}</p><button id="gPk">Играть</button></div>
      <div class="trait"><span class="k">зеркало эмоций</span><h3>Покажи эмоцию</h3><p>Система называет эмоцию — изобрази её и удержи секунду. 60 секунд.</p><p class="hint">Рекорд: ${st.mirror}</p><button id="gMr">Играть</button></div></div><div id="gBox" style="margin-top:14px"></div>`;
      $('#gTT').onclick = () => { if (!needSrc()) this.tt(); };
      $('#gPk').onclick = () => { if (!needSrc()) this.poker(); };
      $('#gMr').onclick = () => { if (!needSrc()) this.mirror(); };
    },
    tt() {
      newSession('games'); this.g = { k: 'tt', step: 0, segs: [] };
      const box = $('#gBox');
      const stage = () => {
        const s = this.g.step;
        if (s === 0) { box.innerHTML = `<div class="card"><b>Сначала 10 секунд базы.</b> Скажи своё имя, город и что ел сегодня. Говори правду.</div>`; S.cal = { t0: now(), t1: now() + 10000, arr: [], done: false }; this.g.wait = S.cal.t1; this.g.next = () => { S.cal.done = true; if (S.cal.arr.length > 40) { S.base = buildBase(S.cal.arr); S.frozen = true; } this.g.step = 1; stage(); }; }
        else if (s <= 3) { box.innerHTML = `<div class="card"><b>Утверждение ${s} из 3.</b> Нажми и скажи его вслух. Одно из трёх — ложь.<div class="ctl"><button class="hot" id="ttGo">▶ Говорю (6 с)</button></div></div>`; $('#ttGo').onclick = () => { const t = now(); const sg = { kind: 'q', t0: t, ta: t + 6000, text: 'Утверждение ' + s }; S.segs.push(sg); this.g.segs.push(sg); this.g.wait = t + 9500; this.g.next = () => { this.g.step++; stage(); }; box.innerHTML = '<div class="card"><b>Говори…</b></div>'; }; }
        else {
          this.g.segs.forEach(scoreSeg); const ps = this.g.segs.map(s => s.p), guess = ps.indexOf(Math.max(...ps));
          box.innerHTML = `<div class="card"><span class="k">мой ответ</span><div class="big" style="margin:6px 0">Ложь — №${guess + 1}</div><div class="qs">${this.g.segs.map((s, i) => segCard(s, S.segs.indexOf(s))).join('')}</div><p>А где была ложь на самом деле?</p><div class="ctl">${[0, 1, 2].map(i => `<button data-tt="${i}">№${i + 1}</button>`).join('')}</div></div>`;
          box.querySelectorAll('[data-tt]').forEach(b => b.onclick = () => {
            const li = +b.dataset.tt; this.g.segs.forEach((s, i) => { s.label = i === li ? 1 : 0; learn(s.c, s.label); });
            const st = LS.get('mg-scan-games', { tt: [0, 0], poker: 0, mirror: 0 }); st.tt[1]++; if (li === guess) st.tt[0]++; LS.set('mg-scan-games', st);
            toast(li === guess ? 'Угадал! Алгоритм стал точнее' : 'Не угадал — алгоритм учёл ошибку'); saveHist({ kind: 'Две правды и ложь', title: li === guess ? 'Угадано' : 'Не угадано', sum: ps.map(p => pct(p) + '%').join(' · ') }); this.open();
          });
        }
      };
      stage();
    },
    poker() {
      newSession('games'); const PR = ['Вспомни самый неловкий момент в школе', 'Представь, что тебе подняли зарплату вдвое', 'Кто-то съел твою еду из холодильника', 'Вспомни бывшего', 'Тебе только что написал человек, который нравится', 'Представь лимон во рту', 'Тебя хвалят при всех', 'Ты забыл ключи, а дверь захлопнулась'];
      this.g = { k: 'poker', t0: now(), end: now() + 45000, leak: 0, n: 0, pi: -1 }; $('#gBox').innerHTML = `<div class="card"><span class="k">держи лицо</span><div class="big" id="pkP" style="margin:8px 0">Приготовься…</div><p class="hint" id="pkS"></p></div>`; this.g.PR = PR;
    },
    mirror() {
      newSession('games'); this.g = { k: 'mirror', end: now() + 60000, score: 0, target: null, hold: 0 }; $('#gBox').innerHTML = `<div class="card"><span class="k">покажи</span><div class="big" id="mrT" style="margin:8px 0">…</div><p class="hint" id="mrS">Очки: 0</p></div>`; this.nextT();
    },
    nextT() { const pool = EMO.filter(e => e[0] !== 'neutral' && e[0] !== 'contempt'); this.g.target = pool[Math.floor(Math.random() * pool.length)]; this.g.hold = 0; const el = $('#mrT'); if (el) { el.textContent = this.g.target[1]; el.style.color = this.g.target[2]; } },
    tick(t) {
      const g = this.g; if (!g) return;
      if (g.k === 'tt' && g.wait) { $('#prog').style.width = '100%'; if (t >= g.wait) { g.wait = 0; $('#prog').style.width = '0'; g.next(); } }
      if (g.k === 'poker') {
        if (t > g.end) { const sc = Math.round(clamp(100 - g.leak / Math.max(1, g.n) * 160 - S.micro.length * 4, 0, 100)); const st = LS.get('mg-scan-games', { tt: [0, 0], poker: 0, mirror: 0 }); st.poker = Math.max(st.poker, sc); LS.set('mg-scan-games', st); $('#gBox').innerHTML = `<div class="card"><span class="k">результат</span><div class="big">${sc} / 100</div><p>${sc > 80 ? 'Каменное лицо. С тобой опасно играть.' : sc > 55 ? 'Хороший контроль, но пара эмоций проскочила.' : 'Лицо выдаёт тебя — для близких это плюс.'} Микровыражений: ${S.micro.length}.</p></div>`; this.g = null; saveHist({ kind: 'Покерфейс', title: sc + ' / 100', sum: 'микровыражений ' + S.micro.length }); return; }
        const pi = Math.floor((t - g.t0) / 5500); if (pi !== g.pi) { g.pi = pi; const el = $('#pkP'); if (el) el.textContent = g.PR[pi % g.PR.length]; }
        const L = S.last; if (L) { g.n++; if (Math.max(...EMO.slice(0, 7).map(([k]) => L.E.e[k])) > .45) g.leak++; }
        const s = $('#pkS'); if (s) s.textContent = `Осталось ${Math.ceil((g.end - t) / 1000)} с · прорывы ${pct(g.leak / Math.max(1, g.n))}%`;
      }
      if (g.k === 'mirror') {
        if (t > g.end) { const st = LS.get('mg-scan-games', { tt: [0, 0], poker: 0, mirror: 0 }); st.mirror = Math.max(st.mirror, g.score); LS.set('mg-scan-games', st); $('#gBox').innerHTML = `<div class="card"><span class="k">результат</span><div class="big">${g.score} очк.</div><p>Чем больше очков, тем точнее ты управляешь лицом.</p></div>`; this.g = null; return; }
        const L = S.last; if (L && L.E.e[g.target[0]] > .55) { g.hold += 1; if (g.hold > 12) { g.score++; toast('Есть! +1'); this.nextT(); } } else g.hold = Math.max(0, g.hold - 1);
        const s = $('#mrS'); if (s) s.textContent = `Очки: ${g.score} · осталось ${Math.ceil((g.end - t) / 1000)} с`;
      }
    }
  },

  /* ---------- 6. Сессии ---------- */
  hist: {
    name: 'Сессии',
    open() {
      side.innerHTML = `<div class="card"><span class="k">где хранится</span><p style="margin:6px 0 0">Только в этом браузере. Видео не сохраняется — только итоги.</p></div>`;
      const H = LS.get('mg-scan-hist', []);
      panel.innerHTML = `<h2>Сессии</h2>${H.length ? `<div class="qs">${H.map((h, i) => `<div class="q"><div><b>${esc(h.title)}</b><br><span class="hint">${esc(h.kind)} · ${new Date(h.at).toLocaleString('ru')}</span></div><div><button data-del="${i}" aria-label="Удалить">✕</button></div><div class="f">${esc(h.sum || '')}${h.segs ? '<br>' + h.segs.map(s => esc(s.text || '') + ' — ' + (s.p != null ? pct(s.p) + '%' : '—') + (s.label != null ? (s.label ? ' (неправда)' : ' (правда)') : '')).join('<br>') : ''}</div></div>`).join('')}</div>` : '<p class="hint">Пока пусто. Пройди быстрый разбор или детектор.</p>'}`;
      panel.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { H.splice(+b.dataset.del, 1); LS.set('mg-scan-hist', H); this.open(); });
    }
  },

  /* ---------- 7. Как это работает ---------- */
  how: {
    name: 'Как работает',
    open() {
      side.innerHTML = `<div class="card"><span class="k">точность</span><p style="margin:6px 0 0">Люди без приборов угадывают ложь в 54% случаев — почти как монетка (Bond и DePaulo, 2006, 206 исследований). Поэтому алгоритм не ищет «жест лжеца», а сравнивает человека с ним самим и учится на твоих отметках.</p></div>`;
      panel.innerHTML = `<h2>Как считает MIGI Veritas</h2><p class="lead">Камера даёт 478 точек лица, включая радужку. Из них каждый кадр считаются признаки, на калибровке снимается норма человека, и каждый ответ сравнивается с этой нормой. Отклонения складываются с весами в вероятность. Веса стартуют с наших значений и подстраиваются под каждую твою отметку «правда / неправда».</p>
      <div class="scroll"><table><thead><tr><th>Признак</th><th>Что меряем</th><th>Вес сейчас</th></tr></thead><tbody>${FACT.map((f, i) => `<tr><td>${f[1]}</td><td class="hint">${HOWF[i]}</td><td>${MODEL.w[i].toFixed(2)}</td></tr>`).join('')}</tbody></table></div>
      <h3 style="margin:22px 0 8px">Что подтверждают исследования, а что нет</h3><div class="grid2">${RES.map(r => `<div class="trait"><span class="k">${r[0]}</span><h3>${r[1]}</h3><p>${r[2]}</p></div>`).join('')}</div>
      <h3 style="margin:22px 0 8px">Что ещё считывается</h3><ul>${EXTRA.map(x => `<li>${x}</li>`).join('')}</ul>
      <h3 style="margin:22px 0 8px">Источники</h3><ul class="src-list">${SRCS.map(([n, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${n}</a></li>`).join('')}</ul>`;
    }
  }
};
const HOWF = ['частота моргания во время ответа против базы', 'частота моргания 4 с после ответа против базы', 'время от конца вопроса до начала речи (микрофон)', 'медианная высота голоса против базы', 'доля кадров, где взгляд ушёл за пределы нормы', 'сила движения головы: застывание или суета', 'доля кадров со сжатыми губами', 'вспышки эмоций короче 0,5 с', 'один уголок рта выше другого', 'губы улыбаются, а нижние веки не поднимаются', 'пульс по цвету кожи лица (rPPG)', 'на «да» качает головой, на «нет» кивает', 'брови сведены, губы сжаты, суета — в сумме', 'разброс направления взгляда против базы'];
const RES = [
  ['подтверждается', 'Моргание', 'Во время лжи моргание подавляется, а сразу после — всплеск (Leal и Vrij, 2008). Отсюда два наших самых весомых признака.'],
  ['подтверждается', 'Когнитивная нагрузка', 'Ложь требует больше умственных усилий: длиннее паузы и задержка ответа, медленнее речь. У правдивых этого нет.'],
  ['слабая связь', 'Голос и зрачки', 'В мета-анализе DePaulo (2003) у лжецов чуть выше тон голоса и шире зрачки. Зрачок веб-камера не видит, голос меряем.'],
  ['слабая связь', 'Напряжение', 'Лжецы в среднем выглядят напряжённее, но и честный человек на допросе нервничает. Поэтому только сравнение с базой.'],
  ['спорно', 'Микровыражения', 'Короткие вспышки эмоций бывают и у честных; как сигнал работают только в сумме с другими.'],
  ['не подтверждается', 'Направление взгляда (НЛП)', 'Схема «вверх-вправо = врёт» проверена в трёх исследованиях (Wiseman и др., 2012) и не сработала. Карту взгляда показываем, но в вероятность не включаем.'],
  ['не подтверждается', 'Взгляд в глаза', 'Лжецы не отводят глаза чаще. Учитываем только отклонение от собственной нормы человека.'],
  ['интерпретация', 'Характер по чертам лица', 'Наука не находит связи черт лица с характером, но находит устойчивые первые впечатления: опущенные уголки рта — «строгий», широкое лицо — «властный». В портрете оба слоя разделены.']
];
const EXTRA = ['Эмоции каждый кадр: радость, удивление, страх, гнев, грусть, отвращение, презрение, спокойствие', 'Искренняя улыбка (с нижними веками) против вежливой', 'Пульс по лицу без датчиков, по микроизменениям цвета кожи', 'Кивки и покачивания головой, их противоречие словам', 'Карта взгляда 3×3 и направление в реальном времени', 'Частота моргания и норма 15–20 в минуту', 'Задержка ответа и паузы, высота голоса', 'Тип реакций: Наблюдатель, Дипломат, Стратег, Искра, Борец, Чувствующий', 'Портрет по 15 чертам лица и шкалы «добрый–строгий», «мягкий–властный»', 'Самообучение: веса алгоритма меняются по твоим отметкам'];
const SRCS = [
  ['Leal, Vrij (2008). Blinking during and after lying', 'https://researchportal.port.ac.uk/en/publications/blinking-during-and-after-lying/'],
  ['Wiseman и др. (2012). The Eyes Don’t Have It: Lie Detection and NLP', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3394779'],
  ['DePaulo и др. (2003). Cues to Deception', 'https://smg.media.mit.edu/library/DePauloEtAl.Cues%20to%20Deception.pdf'],
  ['Hartwig, Bond (2011). Why do lie-catchers fail?', 'https://pubmed.ncbi.nlm.nih.gov/21707129/'],
  ['Spence и др. (2012). Pitch, latency and speech rate as cues to deception', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3498872'],
  ['Marchak (2013). Detecting false intent using eye blink measures', 'https://www.frontiersin.org/articles/10.3389/fpsyg.2013.00736/pdf']
];

/* ================= ОТЧЁТ, ИСТОРИЯ, КОПИРОВАНИЕ ================= */
function report() {
  if (!S) return '';
  const q = S.segs.filter(s => s.p != null && s.kind !== 'ctrl');
  return `MIGI · Считывание — отчёт ${new Date().toLocaleString('ru')}\nКалибровка: ${S.cal && S.cal.done ? 'да' : 'нет'}\n\n` + q.map((s, i) => `${i + 1}. ${s.text || 'Вопрос'} — вероятность неправды ${pct(s.p)}% (${pLabel(s.p)}), замер: ${s.q}${s.lat != null ? ', задержка ' + (s.lat / 1000).toFixed(1) + ' с' : ''}\n   ${s.top.length ? s.top.map(k => FACT[k][1]).join('; ') : 'отклонений почти нет'}${s.label != null ? '\n   Отмечено: ' + (s.label ? 'неправда' : 'правда') : ''}`).join('\n') + '\n\nОценка алгоритма по отклонению от нормы человека, не доказательство.';
}
function saveHist(h) { const H = LS.get('mg-scan-hist', []); H.unshift({ at: Date.now(), ...h }); LS.set('mg-scan-hist', H.slice(0, 40)); }
function copy(txt) {
  const done = () => toast('Скопировано');
  try { navigator.clipboard.writeText(txt).then(done, fb); } catch (e) { fb(); }
  function fb() { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('Не удалось скопировать'); } ta.remove(); }
}

/* ---------- запись видео с разметкой (на сайте проекта) ---------- */
let REC = null;
function startRec() {
  try {
    const W = ov.width, H = ov.height, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const stream = c.captureStream(25); if (STREAM) STREAM.getAudioTracks().forEach(t => stream.addTrack(t));
    const mr = new MediaRecorder(stream); const ch = []; mr.ondataavailable = e => e.data.size && ch.push(e.data);
    mr.onstop = () => { const b = new Blob(ch, { type: 'video/webm' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'migi-scan-' + Date.now() + '.webm'; document.body.appendChild(a); a.click(); a.remove(); toast('Видео с разметкой сохранено'); };
    const paint = () => { if (!REC) return; g.save(); if (MIRROR) { g.translate(W, 0); g.scale(-1, 1); } g.drawImage(vid, 0, 0, W, H); g.restore(); g.drawImage(ov, 0, 0); requestAnimationFrame(paint); };
    REC = mr; mr.start(); paint(); const b = $('#dRecV'); if (b) b.textContent = '■ Остановить запись';
  } catch (e) { toast('Запись недоступна в этом браузере'); REC = null; }
}
function stopRec() { try { REC.stop(); } catch (e) {} REC = null; const b = $('#dRecV'); if (b) b.textContent = '● Запись с разметкой'; }

/* ================= НАВИГАЦИЯ ================= */
const ORDER = ['quick', 'det', 'vid', 'face', 'games', 'hist', 'how'];
$('#tabs').innerHTML = ORDER.map(k => `<button data-m="${k}">${MODES[k].name}</button>`).join('');
$('#tabs').querySelectorAll('button').forEach(b => b.onclick = () => go(b.dataset.m));
function go(m) {
  if (!MODES[m]) m = 'quick'; MODE = m;
  $('#tabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
  verdict(null); $('#prog').style.width = '0'; $('#qbar').innerHTML = '';
  MODES[m].open();
  if (location.hash.slice(1) !== m) history.replaceState(null, '', '#' + m);
  if (m === 'det' || m === 'vid') setTimeout(drawTL, 50);
}
function tick(t) { const M = MODES[MODE]; if (M.tick) M.tick(t); }
function refreshAll() { const M = MODES[MODE]; if (M.list) M.list(); drawTL(); }
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h !== MODE && MODES[h]) go(h); });
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (MODE === 'vid') { if (e.key === 'q' || e.key === 'й') MODES.vid.mq(); if (e.key === 'a' || e.key === 'ф') MODES.vid.ma(); } if (MODE === 'det' && e.key === ' ') { e.preventDefault(); MODES.det.cur ? MODES.det.endQ() : $('#dAsk') && $('#dAsk').click(); } });
const ro = new ResizeObserver(() => drawTL()); ro.observe(document.body);

/* ---------- кнопки источника ---------- */
function note(m) { $('#note').textContent = m; }
$('#bCam').onclick = () => startCam();
$('#bFlip').onclick = () => { FACING = FACING === 'user' ? 'environment' : 'user'; if (SRC === 'cam') startCam(); else toast(FACING === 'user' ? 'Будет фронтальная камера' : 'Будет основная камера'); };
$('#bRec').onclick = () => $('#fRec').click();
$('#bFile').onclick = () => $('#fVid').click();
$('#bStop').onclick = () => { stopAll(); if (MODE === 'vid') MODES.vid.analyze(); if (MODE === 'quick' && MODES.quick.on) { MODES.quick.on = false; MODES.quick.report(); } };
$('#fRec').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) { if (MODE !== 'vid' && MODE !== 'quick') go('vid'); startFile(f); } };
$('#fVid').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) { if (MODE !== 'vid' && MODE !== 'quick') go('vid'); startFile(f); } };
$('#fPic').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (!await ensureFM()) return;
  stopAll(); SRC = 'photo'; MIRROR = false;
  pic.src = URL.createObjectURL(f); await pic.decode().catch(() => {});
  pic.classList.remove('hide'); vid.classList.add('hide'); $('#empty').classList.add('hide');
  PHOTO_CB = lm => {
    const W = pic.naturalWidth, H = pic.naturalHeight;
    if (!lm) { toast('Лицо на фото не найдено'); return; }
    newSession('face'); S.last = { F: extract(lm, W, H), E: emotions(Object.fromEntries(KEYS.map(k => [k, 0]))), lm, W, H, z: {}, av: 0, zone: 4 };
    const save = LON.heat; LON.heat = false; draw(); LON.heat = save;
    if (MODE !== 'face') go('face');
    $('#fRes').innerHTML = portraitHTML(portrait(geo(lm, W, H), null));
  };
  try { await FM.send({ image: pic }); } catch (err) { PHOTO_CB = null; toast('Не удалось разобрать фото'); }
};

go(location.hash.slice(1) || 'quick');
if (!/github\.io$|localhost|127\.0\.0\.1/.test(location.hostname)) $('.logo').removeAttribute('href');
if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) note('Живая камера в этом окне недоступна. «Снять видео» откроет камеру телефона и разберёт запись.');
})();
