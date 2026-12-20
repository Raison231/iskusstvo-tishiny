/* MIGI · Считывание 2.0 — движок.
   Лицо: MediaPipe Face Mesh (478 точек, радужка, до двух лиц). Тело: MediaPipe Pose (33 точки).
   Всё считается на устройстве. Глобальный объект: window.ME */
(() => {
'use strict';
const ME = window.ME = {};
/* ---------- утилиты ---------- */
const $ = ME.$ = s => document.querySelector(s);
ME.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS = ME.LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const clamp = ME.clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sig = ME.sig = x => 1 / (1 + Math.exp(-x));
const mean = ME.mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
const median = ME.median = a => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const sd = ME.sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))); };
ME.pct = x => Math.round((x || 0) * 100);
ME.fmtT = ms => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function corr(a, b) { const n = Math.min(a.length, b.length); if (n < 8) return 0; const x = a.slice(-n), y = b.slice(-n), mx = mean(x), my = mean(y); let s = 0, sx = 0, sy = 0; for (let i = 0; i < n; i++) { const dx = x[i] - mx, dy = y[i] - my; s += dx * dy; sx += dx * dx; sy += dy * dy; } return sx && sy ? s / Math.sqrt(sx * sy) : 0; }
ME.corr = corr;

/* ---------- геометрия лица ---------- */
const EYE_A = [33, 160, 158, 133, 153, 144], EYE_B = [362, 385, 387, 263, 373, 380];
const CONT = ME.CONT = {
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
function earOf(px, idx) { const p = idx.map(px), d = (u, v) => Math.hypot(u[0] - v[0], u[1] - v[1]); return (d(p[1], p[5]) + d(p[2], p[4])) / (2 * d(p[0], p[3]) || 1); }
function extract(lm, W, H) {
  const G = frameOf(lm, W, H), F = G.F;
  const ear = (earOf(G.px, EYE_A) + earOf(G.px, EYE_B)) / 2;
  const m = (F(13).y + F(14).y) / 2;
  const cA = { x: (F(33).x + F(133).x) / 2, y: (F(159).y + F(145).y) / 2 }, wA = (F(133).x - F(33).x) || 1;
  const cB = { x: (F(362).x + F(263).x) / 2, y: (F(386).y + F(374).y) / 2 }, wB = (F(263).x - F(362).x) || 1;
  const hasIris = lm.length > 473;
  const gxr = hasIris ? ((F(468).x - cA.x) / wA + (F(473).x - cB.x) / wB) / 2 : 0;
  const gyr = hasIris ? ((F(468).y - cA.y) / wA + (F(473).y - cB.y) / wB) / 2 : 0;
  const yaw = F(1).x, pitch = F(1).y;
  return {
    G, ear, yaw, pitch, roll: G.roll,
    browH: ((F(159).y - F(105).y) + (F(386).y - F(334).y)) / 2,
    browIn: ((F(133).y - F(107).y) + (F(362).y - F(336).y)) / 2,
    knit: F(336).x - F(107).x,
    cL: m - F(61).y, cR: m - F(291).y,
    mouthOpen: F(14).y - F(13).y,
    lipThick: (F(13).y - F(0).y) + (F(17).y - F(14).y),
    phil: F(0).y - F(2).y,
    mouthW: F(291).x - F(61).x,
    gx: gxr * 3 + yaw * 1.4, gy: gyr * 3 + pitch * 1.1,
    lowerLid: ((F(145).y - F(133).y) + (F(374).y - F(362).y)) / 2
  };
}
const KEYS = ME.KEYS = ['ear', 'browH', 'browIn', 'knit', 'cL', 'cR', 'mouthOpen', 'lipThick', 'phil', 'mouthW', 'gx', 'gy', 'yaw', 'pitch', 'lowerLid'];
const MINSD = { ear: .018, browH: .012, browIn: .012, knit: .012, cL: .01, cR: .01, mouthOpen: .015, lipThick: .01, phil: .01, mouthW: .015, gx: .07, gy: .07, yaw: .04, pitch: .04, lowerLid: .008 };
function buildBase(arr) {
  const B = { med: {}, sd: {}, n: arr.length };
  for (const k of KEYS) { const v = arr.map(f => f[k]); B.med[k] = median(v); const mad = median(v.map(x => Math.abs(x - B.med[k]))) * 1.48; B.sd[k] = Math.max(mad, MINSD[k]); }
  return B;
}
ME.buildBase = buildBase;
const zOf = (B, F, k) => clamp((F[k] - B.med[k]) / B.sd[k], -4, 4);

function geo(lm, W, H) {
  const { F } = frameOf(lm, W, H);
  const eyeW = ((F(133).x - F(33).x) + (F(263).x - F(362).x)) / 2;
  const browLine = (F(105).y + F(334).y) / 2;
  const faceH = F(152).y - F(10).y, faceW = F(454).x - F(234).x;
  const arch = (i, o, p1, p2) => ((F(i).y + F(o).y) / 2 - Math.min(F(p1).y, F(p2).y)) / eyeW;
  const mid = x => Math.abs(x - (F(1).x + F(168).x) / 2);
  const pairs = [[33, 263], [61, 291], [234, 454], [105, 334], [172, 397], [133, 362]];
  const pupil = lm.length > 473 ? (F(473).x - F(468).x) : (F(362).x + F(263).x - F(33).x - F(133).x) / 2;
  return {
    spacing: (F(362).x - F(133).x) / eyeW,
    eyeOpen: (((F(145).y - F(159).y) + (F(374).y - F(386).y)) / 2) / eyeW,
    eyeTilt: (((F(133).y - F(33).y) + (F(362).y - F(263).y)) / 2) / eyeW,
    browHeight: (((F(159).y - F(105).y) + (F(386).y - F(334).y)) / 2) / eyeW,
    browSlant: (((F(70).y - F(107).y) + (F(300).y - F(336).y)) / 2) / eyeW,
    browArch: (arch(107, 70, 63, 105) + arch(336, 300, 293, 334)) / 2,
    browGap: (F(336).x - F(107).x) / eyeW,
    forehead: (browLine - F(10).y) / faceH,
    nose: (F(2).y - F(168).y) / faceH,
    faceWH: faceW / faceH,
    fwhr: faceW / ((F(0).y - browLine) || 1),
    jaw: (F(397).x - F(172).x) / faceW,
    mouthRel: (F(291).x - F(61).x) / (pupil || 1),
    lipFull: ((F(13).y - F(0).y) + (F(17).y - F(14).y)) / ((F(291).x - F(61).x) || 1),
    corner: ((((F(13).y + F(14).y) / 2 - F(61).y) + ((F(13).y + F(14).y) / 2 - F(291).y)) / 2) / ((F(291).x - F(61).x) || 1),
    asym: mean(pairs.map(([l, r]) => Math.abs(mid(F(l).x) - mid(F(r).x)) + Math.abs(F(l).y - F(r).y) * .5))
  };
}
ME.geo = geo;

/* ---------- эмоции ---------- */
const EMO = ME.EMO = [
  ['joy', 'Радость', '#F5C451'], ['surprise', 'Удивление', '#5CC8FF'], ['fear', 'Страх', '#A98BFF'], ['anger', 'Гнев', '#FF5C5C'],
  ['sad', 'Грусть', '#5C7CFF'], ['disgust', 'Отвращение', '#7BD389'], ['contempt', 'Презрение', '#FF8AD8'], ['neutral', 'Спокойствие', '#9A9A92']
];
const NEG = ME.NEG = new Set(['fear', 'anger', 'sad', 'disgust', 'contempt']);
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
  return { e, smile, asym, press, knitT, browUp, duch: smile > 1.2 && lid > .8, fake: smile > 1.4 && lid < .3 && eyeN < .4 };
}
ME.emotions = emotions;
ME.top = e => EMO.map(([k, n, c]) => [e[k], n, c, k]).sort((x, y) => y[0] - x[0])[0];

/* ---------- алгоритм вероятности ---------- */
const FACT = ME.FACT = [
  ['blinkSupp', 'Подавление моргания во время ответа', .55, 'частота моргания во время ответа против базы'],
  ['blinkReb', 'Всплеск моргания сразу после ответа', .5, 'моргания 4 с после ответа против базы'],
  ['latency', 'Задержка перед ответом', .45, 'от конца вопроса до начала речи (микрофон)'],
  ['pitch', 'Голос выше обычного', .4, 'медианная высота голоса против базы'],
  ['avert', 'Отведение взгляда сильнее нормы', .25, 'доля кадров, где взгляд за пределами нормы'],
  ['motion', 'Застывание или суета головы', .3, 'сила движения головы'],
  ['press', 'Сжатые губы', .35, 'доля кадров со сжатыми губами'],
  ['micro', 'Микровыражения страха, гнева, презрения', .5, 'вспышки эмоций короче 0,5 с'],
  ['contempt', 'Односторонняя улыбка', .35, 'один уголок рта выше другого'],
  ['fake', 'Улыбка без участия глаз', .3, 'губы улыбаются, нижние веки не поднимаются'],
  ['hr', 'Пульс выше базы', .35, 'пульс по цвету кожи лица (rPPG)'],
  ['incong', 'Голова говорит не то, что слова', .9, 'на «да» качает головой, на «нет» кивает'],
  ['stress', 'Общее напряжение лица', .3, 'брови сведены, губы сжаты, суета'],
  ['gazeVar', 'Бегающий взгляд', .2, 'разброс направления взгляда против базы'],
  ['touch', 'Руки к лицу', .35, 'касания лица, шеи, рта (нужно тело в кадре)'],
  ['closed', 'Закрытая поза', .25, 'скрещённые руки или спрятанные кисти'],
  ['words', 'Речевые маркеры', .45, 'мало «я», много отрицаний, «честно говоря», нет деталей, повтор вопроса (субтитры)']
];
const W0 = () => ({ w: FACT.map(f => f[2]), b: -1.6, n: 0, hit: 0 });
let MODEL = LS.get('mg-scan-w', null);
if (!MODEL || !Array.isArray(MODEL.w)) MODEL = W0();
if (MODEL.w.length < FACT.length) MODEL.w = MODEL.w.concat(FACT.slice(MODEL.w.length).map(f => f[2]));
ME.model = () => MODEL;
ME.resetModel = () => { MODEL = W0(); LS.set('mg-scan-w', MODEL); };
const predict = c => clamp(sig(MODEL.b + c.reduce((s, x, i) => s + x * MODEL.w[i], 0)), .03, .97);
ME.learn = (c, y) => {
  const p = sig(MODEL.b + c.reduce((s, x, i) => s + x * MODEL.w[i], 0)), g = y - p, lr = .08;
  MODEL.w = MODEL.w.map((w, i) => clamp(w + lr * g * (c[i] || 0), 0, 2.5)); MODEL.b = clamp(MODEL.b + lr * g, -4, 1);
  MODEL.n++; if ((p > .5) === !!y) MODEL.hit++;
  LS.set('mg-scan-w', MODEL);
};

/* ---------- состояние ---------- */
const X = ME.X = { S: null, SRC: null, MIRROR: false, RUN: false, FACES: 1, BODY: false, FRAME_MODE: false, T0: 0, STREAM: null, FACING: 'user' };
const vid = ME.vid = $('#vid'), pic = ME.pic = $('#pic'), ov = ME.ov = $('#ov'), ctx = ov.getContext('2d');
ME.hooks = { frame: null, end: null, note: null, toast: null };
const note = m => ME.hooks.note && ME.hooks.note(m);
const toast = m => ME.hooks.toast && ME.hooks.toast(m);
function newTrack() {
  return { pre: [], base: null, frozen: false, eyeClosed: false, closedAt: 0, emoOn: {}, prevPts: null, moArr: [], stress: 0, yawH: [], pitchH: [], last: null, blinks: [], micro: [], heads: [], gazeSum: new Array(9).fill(0), series: [] };
}
ME.newSession = kind => {
  X.S = { id: Date.now().toString(36), kind, t0: Date.now(), frames: [], utt: [], segs: [], marks: [], tr: [newTrack(), newTrack()], hr: [], geoN: 0, geoSum: null, cal: null, body: { touches: [], gest: 0, last: null, base: null, pre: [] }, thumbs: [] };
  const S = X.S; S.blinks = S.tr[0].blinks; S.micro = S.tr[0].micro; S.heads = S.tr[0].heads; S.gaze = S.tr[0].gazeSum;
  X.ST = { voice: false, vOn: 0, vOff: 0, noise: .004, rgb: [], hrv: 0, hrAt: 0, hrQ: 0 };
  if (ME.stt) ME.stt.reset();
  return S;
};
ME.now = () => X.SRC === 'file' ? vid.currentTime * 1000 : performance.now() - X.T0;

/* ---------- загрузка моделей ---------- */
function blobsOf(A) { const B = {}; for (const [n, b64] of Object.entries(A)) { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); B[n] = URL.createObjectURL(new Blob([u])); } return B; }
const EMPTY = URL.createObjectURL(new Blob([]));
function loadScript(src) { return new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = src; sc.onload = ok; sc.onerror = () => no(new Error('не загрузился ' + src)); document.head.appendChild(sc); }); }
let FM = null, PS = null, FM_P = null, PS_P = null, _faces = null, _pose = null;
ME.loading = null;
function showLoad(on, txt) { const L = $('#load'); if (!L) return; L.classList.toggle('hide', !on); if (txt) $('#loadT').textContent = txt; }
async function withProgress(txt, fn) {
  showLoad(true, txt); const P = $('#loadP'); let k = 0; const iv = setInterval(() => { k = Math.min(95, k + (100 - k) * .05); if (P) P.style.width = k + '%'; }, 200);
  try { return await fn(); } finally { clearInterval(iv); if (P) P.style.width = '100%'; setTimeout(() => showLoad(false), 200); }
}
ME.ensureFM = () => FM_P || (FM_P = withProgress('Загружаю модель лица…', async () => {
  if (typeof FaceMesh !== 'function') await loadScript((window.ME_BASE || '') + 'mp/face_mesh.js');
  if (!window.MP_ASSETS) await loadScript((window.ME_BASE || '') + 'mp/assets.js');
  const BL = blobsOf(window.MP_ASSETS);
  FM = new FaceMesh({ locateFile: f => BL[f] || (/\.(data|binarypb)$/.test(f) ? EMPTY : (window.ME_BASE || '') + 'mp/' + f) });
  FM.setOptions({ maxNumFaces: 2, refineLandmarks: true, minDetectionConfidence: .5, minTrackingConfidence: .5, selfieMode: false });
  FM.onResults(r => { _faces = r.multiFaceLandmarks || []; });
  await FM.initialize(); return true;
}).catch(e => { FM_P = null; toast('Модель лица не загрузилась: ' + (e.message || e)); return false; }));
ME.ensurePose = () => PS_P || (PS_P = withProgress('Загружаю модель тела…', async () => {
  if (typeof Pose !== 'function') await loadScript((window.ME_BASE || '') + 'mpp/pose.js');
  if (!window.MPP_ASSETS) await loadScript((window.ME_BASE || '') + 'mpp/assets.js');
  const BL = blobsOf(window.MPP_ASSETS);
  PS = new Pose({ locateFile: f => BL[f] || (/\.(data|binarypb|tflite)$/.test(f) ? EMPTY : (window.ME_BASE || '') + 'mpp/' + f) });
  PS.setOptions({ modelComplexity: 0, smoothLandmarks: true, minDetectionConfidence: .5, minTrackingConfidence: .5, selfieMode: false });
  PS.onResults(r => { _pose = r.poseLandmarks || null; });
  await PS.initialize(); return true;
}).catch(e => { PS_P = null; toast('Модель тела не загрузилась: ' + (e.message || e)); return false; }));

async function prep() { if (!await ME.ensureFM()) return false; if (X.BODY && !await ME.ensurePose()) X.BODY = false; return true; }

/* ---------- источники ---------- */
ME.startCam = async (facing) => {
  if (facing) X.FACING = facing;
  if (!await prep()) return false;
  ME.stop();
  try {
    let st;
    try { st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: X.FACING, width: { ideal: 960 }, height: { ideal: 720 } }, audio: X.NOAUDIO ? false : { echoCancellation: true, noiseSuppression: false } }); }
    catch (e) { st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: X.FACING } }); }
    X.STREAM = st; X.SRC = 'cam'; X.MIRROR = X.FACING === 'user';
    vid.srcObject = st; vid.muted = true; await vid.play();
    setupAudio(st); X.T0 = performance.now(); begin();
    note(st.getAudioTracks().length ? 'Камера и микрофон включены.' : 'Камера включена без микрофона: голосовые признаки выключены.');
    return true;
  } catch (e) {
    note('Камера недоступна. Проверь разрешение в настройках браузера или нажми «Видео» и сними ролик.');
    toast('Нет доступа к камере'); return false;
  }
};
ME.startScreen = async () => {
  if (!await prep()) return false;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) { toast('Захват экрана есть только на компьютере'); return false; }
  ME.stop();
  try {
    const st = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
    X.STREAM = st; X.SRC = 'cam'; X.MIRROR = false; vid.srcObject = st; vid.muted = true; await vid.play();
    setupAudio(st); X.T0 = performance.now(); begin();
    st.getVideoTracks()[0].onended = () => ME.stop(true);
    note('Захватываю окно созвона. Собеседник должен быть крупно в кадре.'); return true;
  } catch (e) { toast('Захват экрана отменён'); return false; }
};
ME.startFile = async (file, frames) => {
  if (!file || !await prep()) return false;
  ME.stop();
  X.SRC = 'file'; X.MIRROR = false; vid.srcObject = null; vid.src = URL.createObjectURL(file); X.FILE = file;
  await new Promise(r => { vid.onloadeddata = r; vid.load(); });
  if (frames) { vid.muted = true; await frameScan(file); return true; }
  vid.muted = false; setupAudio(null); begin();
  vid.onended = () => { X.RUN = false; ME.hooks.end && ME.hooks.end('file'); };
  try { await vid.play(); } catch (e) { vid.muted = true; await vid.play(); }
  note('Разбираю видео в реальном времени.');
  return true;
};
ME.photo = async (file) => {
  if (!await ME.ensureFM()) return null;
  ME.stop(); X.SRC = 'photo'; X.MIRROR = false;
  pic.src = URL.createObjectURL(file); await pic.decode().catch(() => {});
  pic.classList.remove('hide'); vid.classList.add('hide'); $('#empty') && $('#empty').classList.add('hide');
  _faces = null; await FM.send({ image: pic });
  const lm = _faces && _faces[0]; if (!lm) return null;
  ME.newSession('photo');
  const W = pic.naturalWidth, H = pic.naturalHeight;
  X.S.tr[0].last = { F: extract(lm, W, H), E: emotions(Object.fromEntries(KEYS.map(k => [k, 0]))), lm, W, H, av: 0, dx: 0, dy: 0, zone: 4 };
  draw(true);
  return geo(lm, W, H);
};
function begin() {
  pic.classList.add('hide'); vid.classList.remove('hide'); const e = $('#empty'); if (e) e.classList.add('hide');
  vid.classList.toggle('mir', X.MIRROR);
  ME.newSession('live'); X.RUN = true; loop();
}
ME.stop = (fromTrack) => {
  const was = X.RUN; X.RUN = false; X.FRAME_STOP = true;
  if (X.STREAM) { X.STREAM.getTracks().forEach(t => t.stop()); X.STREAM = null; }
  if (X.SRC === 'file') vid.pause();
  if (ME.rec) ME.stopRec();
  if (fromTrack && was) ME.hooks.end && ME.hooks.end('stop');
};
let BUSY = false;
async function step(img) {
  _faces = null; _pose = null;
  try { await FM.send({ image: img }); } catch (e) {}
  if (X.BODY && PS) { try { await PS.send({ image: img }); } catch (e) {} }
}
async function loop() {
  if (!X.RUN) return;
  if (vid.readyState >= 2 && !BUSY && (X.SRC === 'cam' || !vid.paused)) {
    BUSY = true; await step(vid); BUSY = false;
    if (X.RUN) process(_faces, _pose, ME.now());
  }
  requestAnimationFrame(loop);
}

/* ---------- покадровый разбор ---------- */
async function frameScan(file) {
  ME.newSession('frames'); X.RUN = false; X.FRAME_STOP = false; X.FRAME_MODE = true;
  pic.classList.add('hide'); vid.classList.remove('hide'); const e = $('#empty'); if (e) e.classList.add('hide');
  OFF = null;
  try { OFF = await decodeAudio(file); } catch (err) { OFF = null; }
  const dur = vid.duration || 0, fps = dur > 240 ? 5 : dur > 90 ? 8 : 12, stepS = 1 / fps;
  const prog = ME.hooks.progress;
  for (let t = 0; t < dur && !X.FRAME_STOP; t += stepS) {
    await new Promise(r => { vid.onseeked = r; vid.currentTime = Math.min(t, dur - .01); });
    await step(vid);
    X._fd = frameDiff();
    process(_faces, _pose, t * 1000);
    if (prog) prog(t / dur);
    if ((t * fps) % 6 < 1) await new Promise(r => setTimeout(r, 0));
  }
  X.FRAME_MODE = false; X._fd = null; FD_PREV = null; OFF = null; if (prog) prog(1);
  ME.hooks.end && ME.hooks.end('frames');
}
ME.cancelFrames = () => { X.FRAME_STOP = true; };
const fdc = document.createElement('canvas'); fdc.width = 32; fdc.height = 18; const fdg = fdc.getContext('2d', { willReadFrequently: true }); let FD_PREV = null;
function frameDiff() {
  try { fdg.drawImage(vid, 0, 0, 32, 18); const d = fdg.getImageData(0, 0, 32, 18).data, cur = new Uint8Array(576); for (let i = 0; i < 576; i++) cur[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
    let s = 0; if (FD_PREV) for (let i = 0; i < 576; i++) s += Math.abs(cur[i] - FD_PREV[i]); FD_PREV = cur; return +(s / 576 / 255).toFixed(4); } catch (e) { return 0; }
}
ME.seekThumb = async (t, w = 240) => {
  if (X.SRC !== 'file') return null;
  await new Promise(r => { vid.onseeked = r; vid.currentTime = t / 1000; });
  const c = document.createElement('canvas'), W = vid.videoWidth, H = vid.videoHeight; c.width = w; c.height = Math.round(w * H / W);
  const g = c.getContext('2d'); g.drawImage(vid, 0, 0, c.width, c.height);
  try { return c.toDataURL('image/jpeg', .75); } catch (e) { return null; }
};

/* ---------- звук ---------- */
let AC = null, AN = null, ABUF = null, MEDIA_SRC = null, OFF = null;
function setupAudio(stream) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    AN = AC.createAnalyser(); AN.fftSize = 2048; ABUF = new Float32Array(AN.fftSize);
    if (stream) { if (!stream.getAudioTracks().length) { AN = null; return; } AC.createMediaStreamSource(stream).connect(AN); }
    else { if (!MEDIA_SRC) MEDIA_SRC = AC.createMediaElementSource(vid); MEDIA_SRC.disconnect(); MEDIA_SRC.connect(AN); MEDIA_SRC.connect(AC.destination); }
  } catch (e) { AN = null; }
}
ME.hasAudio = () => !!AN || !!OFF;
function pitchOf(buf, sr, off) {
  const minL = Math.floor(sr / 380), maxL = Math.floor(sr / 70), N = 1024; let best = 0, bl = 0, e0 = 0;
  for (let i = 0; i < N; i++) e0 += buf[off + i] * buf[off + i];
  for (let l = minL; l <= maxL; l += 1) { let c = 0; for (let i = 0; i < N; i += 2) c += buf[off + i] * buf[off + i + l]; if (c > best) { best = c; bl = l; } }
  return bl && best * 2 / (e0 || 1) > .45 ? sr / bl : 0;
}
async function decodeAudio(file) {
  AC = AC || new (window.AudioContext || window.webkitAudioContext)();
  const ab = await file.arrayBuffer(), buf = await AC.decodeAudioData(ab);
  const d = buf.getChannelData(0), sr = buf.sampleRate, hop = Math.floor(sr * .05), out = [];
  for (let o = 0; o + 2048 < d.length; o += hop) {
    let r = 0; for (let i = 0; i < 2048; i += 2) r += d[o + i] * d[o + i]; r = Math.sqrt(r / 1024);
    out.push([r, r > .008 ? pitchOf(d, sr, o) : 0]);
  }
  return { hop: .05, a: out };
}
function audioSample(t) {
  if (OFF) { const i = Math.floor(t / 1000 / OFF.hop); const v = OFF.a[clamp(i, 0, OFF.a.length - 1)]; return v ? { r: v[0], pitch: v[1] } : null; }
  if (!AN) return null;
  AN.getFloatTimeDomainData(ABUF);
  let r = 0; for (let i = 0; i < ABUF.length; i++) r += ABUF[i] * ABUF[i]; r = Math.sqrt(r / ABUF.length);
  return { r, pitch: r > .008 ? pitchOf(ABUF, AC.sampleRate, 0) : 0 };
}

/* ---------- тело ---------- */
function bodyFeat(P, t) {
  const B = X.S.body; if (!P) { B.last = null; return null; }
  const v = i => P[i] && (P[i].visibility ?? 1);
  if (v(11) < .5 || v(12) < .5) { B.last = null; return null; }
  const p = i => P[i], sw = Math.hypot(p(11).x - p(12).x, p(11).y - p(12).y) || .01;
  const mx = (p(11).x + p(12).x) / 2, sy = (p(11).y + p(12).y) / 2;
  const hipY = v(23) > .4 && v(24) > .4 ? (p(23).y + p(24).y) / 2 : sy + sw * 1.4;
  const wl = p(15), wr = p(16), nose = p(0);
  const chest = w => w.y > sy - sw * .1 && w.y < hipY;
  const crossed = v(15) > .5 && v(16) > .5 && chest(wl) && chest(wr) && (wl.x - mx) * (p(11).x - mx) < 0 && (wr.x - mx) * (p(12).x - mx) < 0 ? 1 : 0;
  const near = i => v(i) > .5 && Math.hypot(p(i).x - nose.x, p(i).y - nose.y) < sw * .55;
  const hf = near(15) || near(16) || near(19) || near(20) ? 1 : 0;
  const hidden = v(15) < .3 && v(16) < .3 ? 1 : 0;
  let ge = 0; if (B.prev) ge = (Math.hypot(wl.x - B.prev[0], wl.y - B.prev[1]) + Math.hypot(wr.x - B.prev[2], wr.y - B.prev[3])) / sw;
  B.prev = [wl.x, wl.y, wr.x, wr.y];
  B.geE = (B.geE || 0) * .85 + ge * .15;
  if (B.geE > .06 && !B.inG) { B.inG = true; B.gest++; } else if (B.geE < .02) B.inG = false;
  if (hf && !B.hfOn) { B.touches.push({ t }); } B.hfOn = hf;
  const shrug = (nose.y - sy) / sw, tilt = Math.atan2(p(12).y - p(11).y, p(12).x - p(11).x);
  if (!B.base) { B.pre.push([sw, shrug]); if (B.pre.length > 40) B.base = { sw: median(B.pre.map(x => x[0])), sh: median(B.pre.map(x => x[1])) }; }
  const lean = B.base ? clamp((sw / B.base.sw - 1) * 4, -1, 1) : 0;
  const sh = B.base ? clamp((B.base.sh - shrug) * 6, -1, 1) : 0;
  const open = clamp(.75 - crossed * .45 - hidden * .25 - hf * .15 + Math.min(.3, B.geE * 3) + (lean > .15 ? .05 : 0), 0, 1);
  B.last = { P, crossed, hf, hidden, ge: B.geE, lean, sh, tilt, open, sw };
  return B.last;
}

/* ---------- пульс (rPPG, CHROM) ---------- */
const rc = document.createElement('canvas'); rc.width = 12; rc.height = 12; const rctx = rc.getContext('2d', { willReadFrequently: true });
function rppgSample(lm, W, H, D, t) {
  if (!vid.videoWidth) return;
  const ST = X.ST; let r = 0, g = 0, b = 0, n = 0;
  try {
    for (const [i, s] of [[151, .3], [205, .2], [425, .2]]) {
      const cx = lm[i].x * W, cy = lm[i].y * H, w = s * D;
      rctx.drawImage(vid, cx - w / 2, cy - w / 2, w, w, 0, 0, 12, 12);
      const d = rctx.getImageData(0, 0, 12, 12).data;
      for (let k = 0; k < d.length; k += 4) { r += d[k]; g += d[k + 1]; b += d[k + 2]; n++; }
    }
  } catch (e) { return; }
  ST.lum = (r + g + b) / 3 / n;
  ST.rgb.push([t, r / n, g / n, b / n]);
  while (ST.rgb.length && t - ST.rgb[0][0] > 12000) ST.rgb.shift();
  if (t - ST.hrAt > 1000 && ST.rgb.length > 60 && t - ST.rgb[0][0] > 7000) { ST.hrAt = t; estimateHR(); }
}
function estimateHR() {
  const ST = X.ST, A = ST.rgb, fs = 15, t0 = A[0][0], t1 = A[A.length - 1][0], N = Math.floor((t1 - t0) / 1000 * fs);
  if (N < 90) return;
  const R = [], G = [], Bc = []; let j = 0;
  for (let i = 0; i < N; i++) { const tt = t0 + i * 1000 / fs; while (j < A.length - 2 && A[j + 1][0] < tt) j++; const a = A[j], c = A[j + 1], u = clamp((tt - a[0]) / ((c[0] - a[0]) || 1), 0, 1); R.push(a[1] + (c[1] - a[1]) * u); G.push(a[2] + (c[2] - a[2]) * u); Bc.push(a[3] + (c[3] - a[3]) * u); }
  const mr = mean(R), mg = mean(G), mb = mean(Bc);
  const Xs = R.map((r, i) => 3 * r / mr - 2 * G[i] / mg), Ys = R.map((r, i) => 1.5 * r / mr + G[i] / mg - 1.5 * Bc[i] / mb);
  const al = sd(Xs) / (sd(Ys) || 1); let s = Xs.map((x, i) => x - al * Ys[i]);
  s = s.map((v, i) => { let a = 0, c = 0; for (let q = Math.max(0, i - fs); q <= Math.min(s.length - 1, i + fs); q++) { a += s[q]; c++; } return v - a / c; });
  s = s.map((v, i) => v * (.5 - .5 * Math.cos(2 * Math.PI * i / (s.length - 1))));
  let best = 0, bb = 0, tot = 0, cnt = 0;
  for (let bpm = 48; bpm <= 180; bpm++) { const f = bpm / 60; let re = 0, im = 0; for (let i = 0; i < s.length; i++) { const w = 2 * Math.PI * f * i / fs; re += s[i] * Math.cos(w); im += s[i] * Math.sin(w); } const p = re * re + im * im; tot += p; cnt++; if (p > best) { best = p; bb = bpm; } }
  const snr = best / (tot / cnt); ST.hrQ = snr;
  if (snr > 3.2) { ST.hrv = ST.hrv ? ST.hrv * .7 + bb * .3 : bb; X.S.hr.push([A[A.length - 1][0], Math.round(ST.hrv)]); }
}

/* ---------- обработка кадра ---------- */
function faceStep(tr, lm, W, H, t, main) {
  const S = X.S, F = extract(lm, W, H);
  const pts = [1, 33, 263, 61, 291, 152, 10].map(i => [lm[i].x * W, lm[i].y * H]);
  let mo = 0; if (tr.prevPts) mo = mean(pts.map((p, i) => Math.hypot(p[0] - tr.prevPts[i][0], p[1] - tr.prevPts[i][1]))) / F.G.D;
  tr.prevPts = pts; tr.moArr.push(mo); if (tr.moArr.length > 600) tr.moArr.shift();
  if (!tr.base) { tr.pre.push(F); if (tr.pre.length >= 45) tr.base = buildBase(tr.pre); }
  else if (!tr.frozen) { for (const k of KEYS) tr.base.med[k] += (F[k] - tr.base.med[k]) * .004; }
  if (main && S.cal && !S.cal.done && t >= S.cal.t0) S.cal.arr.push(F);
  const B = tr.base || buildBase([F]);
  const z = {}; for (const k of KEYS) z[k] = zOf(B, F, k);
  const E = emotions(z);
  const thr = tr.base ? B.med.ear * .68 : .19;
  if (F.ear < thr) { if (!tr.eyeClosed) { tr.eyeClosed = true; tr.closedAt = t; } }
  else if (tr.eyeClosed) { tr.eyeClosed = false; const d = t - tr.closedAt; if (d >= 40 && d <= 600) { tr.blinks.push({ t, d: Math.round(d) }); tr.blinkFlash = t; } }
  const dx = F.gx - B.med.gx, dy = F.gy - B.med.gy;
  const av = Math.abs(dx) > .38 || Math.abs(dy) > .32 ? 1 : 0;
  const zx = dx < -.22 ? 0 : dx > .22 ? 2 : 1, zy = dy < -.2 ? 0 : dy > .2 ? 2 : 1;
  tr.gazeSum[zy * 3 + zx]++;
  for (const [k] of EMO) {
    if (k === 'neutral') continue;
    const v = E.e[k], s = tr.emoOn[k];
    if (!s && v > .55) tr.emoOn[k] = t;
    else if (s && v < .35) { const d = t - s; tr.emoOn[k] = 0; if (d >= 60 && d <= 500) { tr.micro.push({ t, k, d: Math.round(d) }); tr.microFlash = { t, k }; } }
  }
  tr.yawH.push([t, F.yaw]); tr.pitchH.push([t, F.pitch]);
  while (tr.yawH.length && t - tr.yawH[0][0] > 1500) tr.yawH.shift();
  while (tr.pitchH.length && t - tr.pitchH[0][0] > 1500) tr.pitchH.shift();
  const osc = h => { let n = 0, dir = 0, ext = h.length ? h[0][1] : 0, amp = 0; for (const [, v] of h) { const d = v - ext; if (dir >= 0 && d < -.025) { if (dir > 0) n++; dir = -1; amp = Math.max(amp, Math.abs(d)); ext = v; } else if (dir <= 0 && d > .025) { if (dir < 0) n++; dir = 1; amp = Math.max(amp, Math.abs(d)); ext = v; } else if ((dir > 0 && v > ext) || (dir < 0 && v < ext) || !dir) ext = v; } return n >= 2 && amp > .035; };
  const lastH = tr.heads[tr.heads.length - 1];
  if (!lastH || t - lastH.t > 1200) { if (osc(tr.yawH)) tr.heads.push({ t, k: 'shake' }); else if (osc(tr.pitchH)) tr.heads.push({ t, k: 'nod' }); }
  const moZ = tr.moArr.length > 60 ? (mo - median(tr.moArr)) / (sd(tr.moArr) || .002) : 0;
  const br = rateOf(tr.blinks, t - 20000, t), brDev = br ? clamp(Math.abs(br - 17) / 17, 0, 1) : 0;
  const hrDev = main && X.ST.hrv && S.baseHr ? clamp((X.ST.hrv - S.baseHr) / 15, 0, 1) : 0;
  const raw = .26 * sig(E.knitT * 1.2 - 1.2) + .2 * sig(E.press * 1.2 - 1.2) + .14 * av + .12 * sig(Math.abs(moZ) - 1.5) + .14 * brDev + .08 * hrDev + .06 * (E.e.fear + E.e.anger);
  tr.stress = tr.stress * .94 + raw * .06;
  tr.series.push([t, E.e.joy, E.e.surprise, mo, E.smile, z.mouthOpen, dx, Math.max(E.e.joy, E.e.surprise, E.e.fear, E.e.anger, E.e.sad, E.e.disgust, E.e.contempt)]); if (tr.series.length > 2400) tr.series.shift();
  tr.last = { F, E, lm, W, H, z, av, dx, dy, zone: zy * 3 + zx, moZ, mo };
  return tr.last;
}
function rateOf(arr, a, b) { const S = X.S; if (!S || !S.frames.length) return 0; const n = arr.filter(x => x.t >= a && x.t <= b).length; const ok = Math.min(b, S.frames[S.frames.length - 1].t) - Math.max(a, S.frames[0].t); return ok > 3000 ? n / (ok / 60000) : 0; }
ME.blinkRate = (a, b) => rateOf(X.S ? X.S.blinks : [], a, b);
function process(faces, pose, t) {
  const S = X.S; if (!S) return;
  const ST = X.ST, rec = { t, ok: 0 }; if (X._fd != null) rec.fd = X._fd;
  const a = audioSample(t);
  if (a) {
    ST.noise = a.r < ST.noise ? ST.noise * .9 + a.r * .1 : ST.noise * .999 + a.r * .001;
    const on = a.r > Math.max(.012, ST.noise * 3.2);
    if (on) { ST.vOff = 0; if (!ST.voice) { if (!ST.vOn) ST.vOn = t; if (t - ST.vOn > 120) { ST.voice = true; S.utt.push({ t0: ST.vOn, t1: t }); } } else S.utt[S.utt.length - 1].t1 = t; }
    else { ST.vOn = 0; if (ST.voice) { if (!ST.vOff) ST.vOff = t; if (t - ST.vOff > 450) ST.voice = false; } }
    rec.v = ST.voice ? 1 : 0; rec.rms = +a.r.toFixed(4); if (a.pitch && ST.voice) rec.pi = Math.round(a.pitch);
    ST.silence = ST.voice ? 0 : (ST.vOff ? t - ST.vOff : (ST.silence || 0));
  }
  const W = vid.videoWidth || pic.naturalWidth, H = vid.videoHeight || pic.naturalHeight;
  let fs = (faces || []).filter(f => f && f.length > 400 && f[1] && f[454]).slice(0, X.FACES);
  if (fs.length === 2) fs.sort((p, q) => p[1].x - q[1].x);
  if (X.FACES === 1 && fs.length) {
    const L = faceStep(S.tr[0], fs[0], W, H, t, true);
    rec.ok = 1;
    rppgSample(fs[0], W, H, L.F.G.D, t);
    const E = L.E;
    if (Math.abs(L.F.yaw) < .1 && Math.abs(L.F.roll) < .12 && E.e.neutral > .5 && !S.tr[0].eyeClosed) {
      const g = geo(fs[0], W, H);
      if (!S.geoSum) S.geoSum = Object.fromEntries(Object.keys(g).map(k => [k, 0]));
      for (const k in g) S.geoSum[k] += g[k]; S.geoN++;
    }
    Object.assign(rec, { ear: +L.F.ear.toFixed(3), gx: +L.dx.toFixed(3), gy: +L.dy.toFixed(3), av: L.av, mo: +L.moZ.toFixed(2), pr: E.press > 1.3 ? 1 : 0, fs: E.fake ? 1 : 0, du: E.duch ? 1 : 0, ct: +E.e.contempt.toFixed(2), st: +S.tr[0].stress.toFixed(3), e: EMO.map(([k]) => +E.e[k].toFixed(2)), sm: +E.smile.toFixed(2), bu: +E.browUp.toFixed(2), kn: +E.knitT.toFixed(2) });
    if (ST.hrv) rec.hr = Math.round(ST.hrv);
  } else if (X.FACES === 2) {
    S.tr[0].last = S.tr[1].last = null;
    fs.forEach((lm, i) => faceStep(S.tr[i], lm, W, H, t, i === 0));
    rec.ok = fs.length;
    rec.e2 = fs.map((_, i) => +S.tr[i].last.E.e.joy.toFixed(2));
  } else S.tr[0].last = null;
  if (X.BODY) { const b = bodyFeat(pose, t); if (b) rec.b = [+b.open.toFixed(2), b.crossed, b.hf, b.hidden, +b.ge.toFixed(3), +b.lean.toFixed(2), +b.sh.toFixed(2)]; }
  S.frames.push(rec);
  draw();
  ME.hooks.frame && ME.hooks.frame(t, rec);
}

/* ---------- оверлей ---------- */
ME.LON = LS.get('mg-scan-layers2', { mesh: 1, gaze: 1, emo: 1, head: 0, heat: 1, body: 1 });
const POSE_E = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [24, 26], [25, 27], [26, 28], [15, 19], [16, 20]];
function draw(force) {
  const ph = X.SRC === 'photo', W = (ph ? pic.naturalWidth : vid.videoWidth) || 640, H = (ph ? pic.naturalHeight : vid.videoHeight) || 480;
  if (ov.width !== W || ov.height !== H) { ov.width = W; ov.height = H; }
  ctx.clearRect(0, 0, W, H);
  const S = X.S; if (!S) return;
  const LON = ME.LON, sc = Math.max(W, H) / 800, M = X.MIRROR;
  const T = S.frames.length ? S.frames[S.frames.length - 1].t : 0;
  const B = S.body.last;
  if (B && LON.body) {
    const P = i => [M ? W - B.P[i].x * W : B.P[i].x * W, B.P[i].y * H];
    ctx.lineCap = 'round';
    for (const [a, b] of POSE_E) { if ((B.P[a].visibility ?? 1) < .4 || (B.P[b].visibility ?? 1) < .4) continue; const p = P(a), q = P(b); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.strokeStyle = B.crossed ? 'rgba(255,92,92,.9)' : 'rgba(200,255,46,.85)'; ctx.lineWidth = 4 * sc; ctx.stroke(); }
    for (const i of [11, 12, 13, 14, 15, 16, 23, 24]) { if ((B.P[i].visibility ?? 1) < .4) continue; const p = P(i); ctx.beginPath(); ctx.arc(p[0], p[1], 5 * sc, 0, 7); ctx.fillStyle = '#0B0B0D'; ctx.fill(); ctx.lineWidth = 2 * sc; ctx.strokeStyle = '#C8FF2E'; ctx.stroke(); }
    if (B.hf) { const p = P(0); label(p[0], p[1] + 60 * sc, 'рука у лица', '#FF5C5C', sc); }
  }
  const tracks = X.FACES === 2 ? [0, 1] : [0];
  for (const ti of tracks) {
    const tr = S.tr[ti], L = tr.last; if (!L) continue;
    const lm = L.lm, Wd = L.W || W, Hd = L.H || H;
    const P = i => [M ? Wd - lm[i].x * Wd : lm[i].x * Wd, lm[i].y * Hd];
    const poly = (ids, col, lw) => { ctx.beginPath(); ids.forEach((i, k) => { const p = P(i); k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.strokeStyle = col; ctx.lineWidth = lw * sc; ctx.stroke(); };
    if (LON.mesh) {
      ctx.fillStyle = 'rgba(237,237,230,.55)';
      for (let i = 0; i < 468; i += 2) { const p = P(i); ctx.fillRect(p[0] - sc, p[1] - sc, 2 * sc, 2 * sc); }
      poly(CONT.oval, 'rgba(237,237,230,.35)', 1);
      poly(CONT.browA, '#C8FF2E', 2.4); poly(CONT.browB, '#C8FF2E', 2.4);
      poly(CONT.lipsO, 'rgba(200,255,46,.9)', 1.8); poly(CONT.nose, 'rgba(237,237,230,.5)', 1);
    }
    const blinkOn = tr.blinkFlash && T - tr.blinkFlash < 180;
    poly(CONT.eyeA, blinkOn ? '#FFFFFF' : 'rgba(200,255,46,.95)', blinkOn ? 3.4 : 1.8); poly(CONT.eyeB, blinkOn ? '#FFFFFF' : 'rgba(200,255,46,.95)', blinkOn ? 3.4 : 1.8);
    if (LON.gaze && lm.length > 473) {
      for (const [c, a, b] of [[468, 33, 133], [473, 362, 263]]) {
        const p = P(c), r = Math.hypot(P(a)[0] - P(b)[0], P(a)[1] - P(b)[1]) * .22;
        ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2 * sc; ctx.stroke();
        ctx.beginPath(); ctx.arc(p[0], p[1], r * .38, 0, 7); ctx.fillStyle = '#C8FF2E'; ctx.fill();
        const len = 110 * sc; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + (M ? -1 : 1) * L.dx * len, p[1] + L.dy * len); ctx.strokeStyle = L.av ? '#FF5C5C' : 'rgba(200,255,46,.9)'; ctx.lineWidth = 2.6 * sc; ctx.stroke();
      }
    }
    if (LON.head) {
      const n = P(1), D = L.F.G.D, a = L.F.roll * (M ? -1 : 1);
      for (const [x, y, c] of [[Math.cos(a), Math.sin(a), '#FF5C5C'], [-Math.sin(a), Math.cos(a), '#C8FF2E']]) { ctx.beginPath(); ctx.moveTo(n[0], n[1]); ctx.lineTo(n[0] + x * D * .6, n[1] + y * D * .6); ctx.strokeStyle = c; ctx.lineWidth = 2 * sc; ctx.stroke(); }
    }
    if (LON.emo) {
      const tp = ME.top(L.E.e), p = P(10);
      label(p[0], p[1] - 30 * sc, (X.FACES === 2 ? (ti ? 'B · ' : 'A · ') : '') + `${tp[1]} ${ME.pct(tp[0])}%`, tp[2], sc);
      if (tr.microFlash && T - tr.microFlash.t < 1100) { const m = EMO.find(e => e[0] === tr.microFlash.k), c = P(152); label(c[0], c[1] + 26 * sc, 'микро: ' + m[1].toLowerCase(), '#FF5C5C', sc, true); }
    }
    if (LON.heat && ti === 0 && X.FACES === 1) {
      const tot = tr.gazeSum.reduce((a, b) => a + b, 0) || 1, s = 20 * sc, x0 = W - s * 3 - 14 * sc, y0 = H - s * 3 - 14 * sc;
      for (let i = 0; i < 9; i++) { const c = M ? 2 - i % 3 : i % 3, r = Math.floor(i / 3); ctx.fillStyle = `rgba(200,255,46,${.08 + .9 * tr.gazeSum[i] / tot})`; ctx.fillRect(x0 + c * s, y0 + r * s, s - 2, s - 2); }
      const zc = M ? 2 - L.zone % 3 : L.zone % 3, zr = Math.floor(L.zone / 3); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.strokeRect(x0 + zc * s, y0 + zr * s, s - 2, s - 2);
    }
  }
  if (X.FACES === 2 && S.tr[0].last && S.tr[1].last) {
    const a = S.tr[0].last, b = S.tr[1].last, pa = [M ? W - a.lm[1].x * W : a.lm[1].x * W, a.lm[1].y * H], pb = [M ? W - b.lm[1].x * W : b.lm[1].x * W, b.lm[1].y * H];
    const sy = ME.sync ? ME.sync() : 0;
    ctx.setLineDash([6 * sc, 8 * sc]); ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.strokeStyle = `rgba(200,255,46,${.3 + .7 * sy})`; ctx.lineWidth = 3 * sc; ctx.stroke(); ctx.setLineDash([]);
    label((pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2 - 20 * sc, 'резонанс ' + ME.pct(sy) + '%', '#C8FF2E', sc);
  }
}
ME.draw = draw;
function label(x, y, txt, col, sc, filled) {
  ctx.font = `600 ${Math.round(15 * sc)}px Geist, Onest, sans-serif`; const w = ctx.measureText(txt).width + 20 * sc, h = 28 * sc;
  ctx.fillStyle = filled ? col : 'rgba(11,11,13,.82)'; rr(x - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
  if (!filled) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x - w / 2 + 12 * sc, y, 4 * sc, 0, 7); ctx.fill(); }
  ctx.fillStyle = filled ? '#0B0B0D' : '#EDEDE6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x + (filled ? 0 : 6 * sc), y + 1);
}
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

/* ---------- синхронность пары ---------- */
ME.sync = () => {
  const S = X.S; if (!S) return 0; const a = S.tr[0].series, b = S.tr[1].series; if (a.length < 30 || b.length < 30) return 0;
  const n = Math.min(a.length, b.length, 300);
  const A = a.slice(-n), Bs = b.slice(-n);
  const cj = corr(A.map(x => x[4]), Bs.map(x => x[4])), cs = corr(A.map(x => x[2]), Bs.map(x => x[2])), cm = corr(A.map(x => x[3]), Bs.map(x => x[3]));
  return clamp((Math.max(0, cj) * .5 + Math.max(0, cs) * .25 + Math.max(0, cm) * .25) * 1.4, 0, 1);
};
ME.leader = () => {
  const S = X.S; const a = S.tr[0].series.map(x => x[4]), b = S.tr[1].series.map(x => x[4]); const n = Math.min(a.length, b.length); if (n < 60) return 0;
  const A = a.slice(-n), B = b.slice(-n); let best = 0, lag = 0;
  for (let l = -25; l <= 25; l++) { const x = [], y = []; for (let i = Math.max(0, -l); i < n - Math.max(0, l); i++) { x.push(A[i]); y.push(B[i + l]); } const c = corr(x, y); if (c > best) { best = c; lag = l; } }
  return lag;
};

/* ---------- оценка ответа ---------- */
ME.inWin = (a, b) => X.S.frames.filter(f => f.t >= a && f.t <= b);
function baseWindow() { const S = X.S; if (S.cal && S.cal.done) return [S.cal.t0, S.cal.t1]; const fr = S.frames; return [fr.length ? fr[0].t : 0, fr.length ? fr[fr.length - 1].t : 0]; }
const fracOf = (arr, k) => { const v = arr.filter(f => f.ok); return v.length ? mean(v.map(f => f[k] || 0)) : 0; };
const bfrac = (arr, i) => { const v = arr.filter(f => f.b); return v.length ? mean(v.map(f => f.b[i])) : null; };
ME.scoreSeg = seg => {
  const S = X.S;
  const [b0, b1] = baseWindow(), tA = seg.ta || (S.frames.length ? S.frames[S.frames.length - 1].t : seg.t0);
  const inW = ME.inWin, D = inW(seg.t0, tA), P = inW(tA, tA + 4000);
  const Bf = inW(b0, b1).filter(f => !S.segs.some(s => s !== seg && s.kind !== 'ctrl' && f.t >= s.t0 && f.t <= (s.ta || 0) + 4000));
  const dur = tA - seg.t0, nB = S.blinks.filter(x => x.t >= b0 && x.t <= b1).length;
  const baseRate = rateOf(S.blinks, b0, b1) || 17, rD = rateOf(S.blinks, seg.t0, tA), rP = rateOf(S.blinks, tA, tA + 4000);
  const c = new Array(FACT.length).fill(0);
  if (dur > 1800 && nB >= 2) c[0] = clamp((baseRate - rD) / Math.max(baseRate, 8), 0, 1) * 2;
  if (P.length > 30 && nB >= 2) c[1] = clamp((rP - baseRate) / Math.max(baseRate, 8), 0, 1.4) * 1.4;
  const u = S.utt.find(x => x.t0 >= seg.t0 - 200 && x.t0 <= tA + 1500);
  if (u && ME.hasAudio()) { seg.lat = Math.round(Math.max(0, u.t0 - seg.t0)); const ctrl = S.segs.filter(s => s.kind === 'ctrl' && s.lat != null).map(s => s.lat); const bl = ctrl.length ? median(ctrl) : 900; c[2] = clamp((seg.lat - bl) / 800, 0, 2.5); }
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
  const tD = S.body.touches.filter(x => x.t >= seg.t0 && x.t <= tA + 1500).length; if (X.BODY) c[14] = Math.min(2, tD * 1.2);
  const cD = bfrac(D, 1), cB = bfrac(Bf, 1), hDn = bfrac(D, 3), hBn = bfrac(Bf, 3);
  if (cD != null && cB != null) c[15] = clamp(((cD - cB) + (hDn - hBn) * .6) / .3, 0, 2);
  if (ME.stt && ME.stt.words.length) {
    const ws = ME.stt.words.filter(w => w.t >= seg.t0 && w.t0 <= tA + 1500);
    if (ws.length) {
      const A = ME.lingSum(ws), bw = ME.stt.words.filter(w => w.t >= b0 && w.t <= b1 && !(w.t >= seg.t0 && w.t <= tA + 1500)), Bs = bw.length ? ME.lingSum(bw) : null;
      const baseSelf = Bs && Bs.n > 6 ? Bs.self / Bs.n : .08, baseNeg = Bs && Bs.n > 6 ? Bs.neg / Bs.n : .05;
      let v = 0;
      if (A.n >= 5) v += clamp((baseSelf - A.self / A.n) / .05, 0, 1) * .5;
      if (A.n >= 4) v += clamp((A.neg / A.n - baseNeg) / .05, 0, 1) * .45;
      v += Math.min(2, A.hedge.length) * .55 + (A.n > 10 && !A.detail ? .35 : 0) + Math.min(.4, A.filler * .1);
      const qw = new Set(ME.tokens(seg.text || '').filter(w => w.length > 2)); if (qw.size && A.n < 14) { const ov = ME.tokens(A.text).filter(w => qw.has(w)).length / qw.size; if (ov > .5) { v += .5; A.echo = 1; } }
      c[16] = clamp(v, 0, 2.5); seg.tx = A.text; seg.ling = A;
    }
  }
  const okF = D.length ? D.filter(f => f.ok).length / D.length : 0, bDur = (b1 - b0) / 1000;
  seg.q = okF > .85 && bDur >= 12 ? 'высокая' : okF > .6 && bDur >= 6 ? 'средняя' : 'низкая';
  seg.c = c.map(x => +x.toFixed(2)); seg.p = predict(c);
  seg.top = c.map((x, i) => [x * MODEL.w[i], i]).filter(x => x[0] > .15).sort((a, b) => b[0] - a[0]).slice(0, 4).map(x => x[1]);
  return seg;
};
ME.geoAvg = S => { if (!S || !S.geoN) return null; const o = {}; for (const k in S.geoSum) o[k] = S.geoSum[k] / S.geoN; return o; };

/* ---------- запись с разметкой ---------- */
ME.rec = null;
ME.startRec = () => {
  try {
    const W = ov.width, H = ov.height, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const stream = c.captureStream(25); if (X.STREAM) X.STREAM.getAudioTracks().forEach(t => stream.addTrack(t));
    const mr = new MediaRecorder(stream); const ch = []; mr.ondataavailable = e => e.data.size && ch.push(e.data);
    mr.onstop = () => { const b = new Blob(ch, { type: 'video/webm' }); ME.download(b, 'migi-scan-' + Date.now() + '.webm'); toast('Видео с разметкой сохранено'); };
    const paint = () => { if (ME.rec !== mr) return; g.save(); if (X.MIRROR) { g.translate(W, 0); g.scale(-1, 1); } g.drawImage(vid, 0, 0, W, H); g.restore(); g.drawImage(ov, 0, 0); requestAnimationFrame(paint); };
    ME.rec = mr; mr.start(); paint(); return true;
  } catch (e) { toast('Запись недоступна в этом браузере'); ME.rec = null; return false; }
};
ME.stopRec = () => { try { ME.rec && ME.rec.stop(); } catch (e) {} ME.rec = null; };
ME.download = (blob, name) => { try { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { toast('Скачивание недоступно'); } };

/* ---------- голос ведущего ---------- */
ME.voiceOn = LS.get('mg-scan-tts', true);
ME.say = txt => {
  if (!ME.voiceOn || !window.speechSynthesis || !txt) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt); u.lang = 'ru-RU'; u.rate = 1.04; const v = speechSynthesis.getVoices().find(v => /^ru/i.test(v.lang)); if (v) u.voice = v; speechSynthesis.speak(u); } catch (e) {}
};

/* ---------- речь в текст и речевые маркеры ---------- */
const SELF = new Set(['я', 'меня', 'мне', 'мной', 'мой', 'моя', 'моё', 'мое', 'мои', 'моих', 'моим', 'моему', 'моей', 'мою', 'сам', 'сама']);
const NEGW = new Set(['не', 'нет', 'никогда', 'ни', 'ничего', 'никто', 'нигде', 'никак', 'ничем', 'никого', 'нисколько']);
const FILL = new Set(['э', 'ээ', 'эм', 'ммм', 'ну', 'короче', 'типа', 'вот', 'значит']);
const HEDGE = ['честно говоря', 'если честно', 'по правде', 'клянусь', 'поверь', 'поверьте', 'на самом деле', 'вообще-то', 'как бы', 'наверное', 'может быть', 'не помню', 'не знаю', 'вроде', 'кажется', 'насколько я помню', 'зачем мне', 'с чего бы', 'я бы никогда', 'честное слово', 'стопроцентно', 'абсолютно точно', 'чем угодно'];
const DETAIL = /\d|час|минут|утр|вечер|ночь|вчера|сегодня|завтра|понедельник|вторник|среда|среду|четверг|пятниц|суббот|воскресен|январ|феврал|март|апрел|мая|май|июн|июл|август|сентябр|октябр|ноябр|декабр|улиц|метро|дом|офис|кафе|магазин/;
ME.tokens = txt => String(txt || '').toLowerCase().replace(/ё/g, 'е').match(/[a-zа-я0-9-]+/g) || [];
ME.ling = txt => {
  const low = ' ' + String(txt).toLowerCase().replace(/ё/g, 'е') + ' ', tk = ME.tokens(txt);
  const r = { text: txt, n: tk.length, self: 0, neg: 0, filler: 0, detail: 0, hedge: [] };
  for (const w of tk) { if (SELF.has(w)) r.self++; if (NEGW.has(w)) r.neg++; if (FILL.has(w)) r.filler++; if (DETAIL.test(w)) r.detail++; }
  for (const h of HEDGE) if (low.includes(' ' + h.replace(/ё/g, 'е') + ' ') || low.includes(' ' + h.replace(/ё/g, 'е') + ',')) r.hedge.push(h);
  return r;
};
ME.lingSum = ws => { const A = { text: ws.map(w => w.text).join(' '), n: 0, self: 0, neg: 0, filler: 0, detail: 0, hedge: [] }; for (const w of ws) { const m = w.m; A.n += m.n; A.self += m.self; A.neg += m.neg; A.filler += m.filler; A.detail += m.detail; A.hedge.push(...m.hedge); } return A; };
ME.markHTML = txt => {
  let h = ME.esc(txt);
  for (const p of HEDGE) h = h.replace(new RegExp('(^|[\\s,.!?])(' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?=[\\s,.!?]|$)', 'gi'), '$1<mark class="mh">$2</mark>');
  return h.replace(/(^|[\s,.!?>])([А-Яа-яЁёA-Za-z0-9-]+)(?=[\s,.!?<]|$)/g, (m, a, w) => { const l = w.toLowerCase(); const k = SELF.has(l) ? 'ms' : NEGW.has(l) ? 'mn' : FILL.has(l) ? 'mf' : DETAIL.test(l) ? 'md' : ''; return a + (k ? `<span class="${k}">${w}</span>` : w); });
};
ME.stt = (() => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const o = { ok: !!SR, on: false, words: [], interim: '', rec: null, err: '' };
  o.start = () => {
    if (!SR || o.on) return o.on;
    try {
      const r = new SR(); r.lang = 'ru-RU'; r.continuous = true; r.interimResults = true;
      r.onresult = e => { let im = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const res = e.results[i], txt = res[0].transcript.trim(); if (res.isFinal) { if (txt) { const t = ME.now(); const w = { t, t0: o.t0 != null ? o.t0 : t - ME.tokens(txt).length * 330, text: txt, m: ME.ling(txt) }; o.words.push(w); o.t0 = null; o.onfinal && o.onfinal(w); } } else { im += txt + ' '; if (o.t0 == null) o.t0 = ME.now(); } } o.interim = im.trim(); o.onupdate && o.onupdate(); };
      r.onend = () => { if (o.on) setTimeout(() => { try { r.start(); } catch (e) {} }, 250); };
      r.onerror = e => { if (/not-allowed|service-not-allowed|audio-capture/.test(e.error)) { o.on = false; o.err = e.error; o.onupdate && o.onupdate(); } };
      o.rec = r; o.on = true; o.err = ''; r.start();
    } catch (e) { o.on = false; o.err = String(e.message || e); }
    o.onupdate && o.onupdate(); return o.on;
  };
  o.stop = () => { o.on = false; try { o.rec && o.rec.stop(); } catch (e) {} o.interim = ''; o.onupdate && o.onupdate(); };
  o.reset = () => { o.words = []; o.interim = ''; o.t0 = null; };
  return o;
})();

/* ---------- шёпот в наушник ---------- */
ME.whisperOn = LS.get('mg-scan-whisper', false);
ME.whisper = txt => {
  if (!ME.whisperOn || !window.speechSynthesis || !txt) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt); u.lang = 'ru-RU'; u.rate = 1.15; u.volume = .7; const v = speechSynthesis.getVoices().find(v => /^ru/i.test(v.lang)); if (v) u.voice = v; speechSynthesis.speak(u); } catch (e) {}
};

/* ---------- рендер вертикального клипа ---------- */
ME.clipMime = () => { try { return ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m)) || ''; } catch (e) { return ''; } };
ME.renderClip = o => new Promise(async (resolve, reject) => {
  try {
    if (X.SRC !== 'file' || typeof MediaRecorder === 'undefined') throw new Error('Нарезка работает с загруженным видео в браузере с MediaRecorder');
    X.RUN = false; X.RENDER = true;
    const W = o.W || 720, H = o.H || 1280, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') await AC.resume();
    if (!MEDIA_SRC) MEDIA_SRC = AC.createMediaElementSource(vid);
    const dest = AC.createMediaStreamDestination(); try { MEDIA_SRC.disconnect(); } catch (e) {} MEDIA_SRC.connect(dest);
    const stream = c.captureStream(30); dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
    const mime = ME.clipMime(), mr = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 5e6 } : {}), ch = [];
    mr.ondataavailable = e => e.data.size && ch.push(e.data);
    await new Promise(r => { vid.onseeked = r; vid.currentTime = o.t0 / 1000; });
    vid.muted = false;
    const base = X.S && X.S.tr[0].base; let cx = o.cx != null ? o.cx : .5, cy = .45, lm = null, busy = false, emo = null, tick = 0;
    const done = () => { vid.pause(); X.RENDER = false; try { MEDIA_SRC.disconnect(); } catch (e) {} if (AN) MEDIA_SRC.connect(AN); const type = (mr.mimeType || mime || 'video/webm').split(';')[0]; resolve({ blob: new Blob(ch, { type }), type, ext: /mp4/.test(type) ? 'mp4' : 'webm' }); };
    mr.onstop = done;
    const vw = vid.videoWidth, vh = vid.videoHeight, sc = Math.max(W / vw, H / vh), dw = vw * sc, dh = vh * sc;
    const draw = () => {
      const t = vid.currentTime * 1000;
      if (t >= o.t1 || vid.ended) { if (mr.state === 'recording') mr.stop(); return; }
      if (!busy && FM && o.face !== false) { busy = true; _faces = null; FM.send({ image: vid }).then(() => { lm = _faces && _faces[0] || null; if (lm) { cx += (lm[1].x - cx) * .12; cy += (lm[1].y - cy) * .12; if (base) { const F = extract(lm, vw, vh), z = {}; for (const k of KEYS) z[k] = zOf(base, F, k); emo = emotions(z); } } busy = false; }).catch(() => { busy = false; }); }
      let dx = W / 2 - cx * dw; dx = clamp(dx, W - dw, 0); let dy = H * .42 - cy * dh; dy = clamp(dy, H - dh, 0);
      g.fillStyle = '#0B0B0D'; g.fillRect(0, 0, W, H); g.drawImage(vid, dx, dy, dw, dh);
      const P = i => [dx + lm[i].x * dw, dy + lm[i].y * dh];
      if (lm && o.mesh) {
        g.fillStyle = 'rgba(237,237,230,.55)'; for (let i = 0; i < 468; i += 3) { const p = P(i); g.fillRect(p[0] - 1.2, p[1] - 1.2, 2.4, 2.4); }
        const pl = (ids, col, w) => { g.beginPath(); ids.forEach((i, k) => { const p = P(i); k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
        pl(CONT.browA, '#C8FF2E', 3); pl(CONT.browB, '#C8FF2E', 3); pl(CONT.eyeA, '#C8FF2E', 2); pl(CONT.eyeB, '#C8FF2E', 2); pl(CONT.lipsO, 'rgba(200,255,46,.9)', 2.4);
        if (lm.length > 473) for (const i of [468, 473]) { const p = P(i); g.beginPath(); g.arc(p[0], p[1], 5, 0, 7); g.fillStyle = '#C8FF2E'; g.fill(); }
      }
      const gr = g.createLinearGradient(0, 0, 0, 300); gr.addColorStop(0, 'rgba(11,11,13,.85)'); gr.addColorStop(1, 'rgba(11,11,13,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, 300);
      g.fillStyle = '#C8FF2E'; g.beginPath(); g.arc(58, 74, 16, 0, 7); g.fill(); g.fillStyle = '#0B0B0D'; g.beginPath(); g.arc(58, 74, 6, 0, 7); g.fill();
      g.fillStyle = '#EDEDE6'; g.font = '700 30px Geist, sans-serif'; g.textBaseline = 'middle'; g.fillText('MIGI · Считывание', 86, 75);
      if (o.title && (!o.titleDur || t - o.t0 < o.titleDur)) { g.font = '800 56px Geist, sans-serif'; wrapT(g, o.title, 40, 160, W - 80, 62); }
      if (o.sub) { g.globalAlpha = .7; g.font = '500 28px Geist, sans-serif'; g.fillText(o.sub, 40, 250); g.globalAlpha = 1; }
      if (o.labels) {
        const chips = [];
        if (emo) { const tp = ME.top(emo.e); chips.push([tp[1] + ' ' + Math.round(tp[0] * 100) + '%', tp[2]]); }
        if (o.chip) chips.push([o.chip, o.chipCol || '#C8FF2E']);
        let y = H - 120; for (const [txt, col] of chips.reverse()) { g.font = '700 34px Geist, sans-serif'; const w = g.measureText(txt).width + 64; g.fillStyle = 'rgba(11,11,13,.82)'; rrg(g, 40, y - 32, w, 64, 32); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(68, y, 9, 0, 7); g.fill(); g.fillStyle = '#EDEDE6'; g.fillText(txt, 88, y + 2); y -= 80; }
      }
      const pr = clamp((t - o.t0) / (o.t1 - o.t0), 0, 1); g.fillStyle = 'rgba(237,237,230,.2)'; g.fillRect(40, H - 40, W - 80, 6); g.fillStyle = '#C8FF2E'; g.fillRect(40, H - 40, (W - 80) * pr, 6);
      if (o.onProgress && (tick++ % 6 === 0)) o.onProgress(pr);
      requestAnimationFrame(draw);
    };
    mr.start(250); await vid.play(); draw();
  } catch (e) { X.RENDER = false; reject(e); }
});
function wrapT(g, txt, x, y, w, lh) { const ws = String(txt).split(' '); let line = ''; for (const wd of ws) { const t = line ? line + ' ' + wd : wd; if (g.measureText(t).width > w && line) { g.fillText(line, x, y); y += lh; line = wd; } else line = t; } g.fillText(line, x, y); }
function rrg(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
})();
