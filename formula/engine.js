/* Движок «Формулы»: любая картинка → штрихи → одна непрерывная линия → ряд Фурье → вращающиеся круги.
   Без библиотек. Работает и в браузере, и в node (проверки). */
export const M = 32768 // отсчётов на линию; гармоник доступно M/2 = 16384

/* ---------- быстрое преобразование Фурье (основание 2, на месте) ---------- */
const TW = new Map()
function twiddle (n) { let t = TW.get(n); if (!t) { t = [new Float64Array(n / 2), new Float64Array(n / 2)]; for (let i = 0; i < n / 2; i++) { t[0][i] = Math.cos(2 * Math.PI * i / n); t[1][i] = Math.sin(2 * Math.PI * i / n) } TW.set(n, t) } return t }
export function fft (re, im, inv) {
  const n = re.length, [c, s] = twiddle(n), sg = inv ? 1 : -1
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t } }
  for (let L = 2; L <= n; L <<= 1) { const h = L >> 1, st = n / L
    for (let i = 0; i < n; i += L) for (let k = 0, w = 0; k < h; k++, w += st) { const a = i + k, b = a + h, wr = c[w], wi = sg * s[w], x = re[b] * wr - im[b] * wi, y = re[b] * wi + im[b] * wr; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y } }
  if (!inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n }
}
export const analyse = f => { const re = Float64Array.from(f.x), im = Float64Array.from(f.y); fft(re, im, false); return { re, im } }
// Кривая, которую рисуют первые N гармоник
export function synth (C, N, n = M) {
  const re = new Float64Array(n), im = new Float64Array(n), m = C.re.length, q = Math.min(N, n / 2, m / 2)
  for (let k = 0; k <= q; k++) { if (k < m / 2 || k === 0) { re[k % n] = C.re[k]; im[k % n] = C.im[k] } if (k) { re[n - k] = C.re[m - k]; im[n - k] = C.im[m - k] } }
  fft(re, im, true); return { x: re, y: im }
}
// Средняя ошибка в процентах от размера фигуры
export function error (f, c) { let s = 0; const r = f.x.length / c.x.length; for (let i = 0; i < c.x.length; i++) s += Math.hypot(f.x[i * r] - c.x[i], f.y[i * r] - c.y[i]); return s / c.x.length / f.size * 100 }
// Две вещественные цепи: x(t) = Σ A·cos(2πkt + φ), то же для y. Сортировка по размеру круга.
export function chains (C, N, top = 90) {
  const m = C.re.length, X = [], Y = []
  for (let k = 1; k <= Math.min(N, m / 2 - 1); k++) { const p = C.re[k], q = C.im[k], u = C.re[m - k], v = C.im[m - k], xr = p + u, xi = q - v, yr = q + v, yi = u - p; X.push([k, Math.hypot(xr, xi), Math.atan2(xi, xr)]); Y.push([k, Math.hypot(yr, yi), Math.atan2(yi, yr)]) }
  const s = a => a.sort((a, b) => b[1] - a[1]).slice(0, top); return { x: s(X), y: s(Y), x0: C.re[0], y0: C.im[0] }
}
// Одна цепь: z(t) = Σ c·e^(2πikt), k от −N до N
export function chain1 (C, N, top = 140) {
  const m = C.re.length, a = []; for (let k = 1; k <= Math.min(N, m / 2 - 1); k++) for (const j of [k, m - k]) a.push([j === k ? k : -k, Math.hypot(C.re[j], C.im[j]), Math.atan2(C.im[j], C.re[j])])
  return a.sort((p, q) => q[1] - p[1]).slice(0, top)
}

/* ---------- штрихи → одна непрерывная замкнутая линия ---------- */
const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
function resample (s, st) { const o = [s[0]]; let r = st; for (let i = 1; i < s.length; i++) { let a = s[i - 1]; const b = s[i]; let d = len(a, b); while (d >= r) { const k = r / d; a = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; o.push(a); d = len(a, b); r = st } r -= d } const e = s[s.length - 1]; if (len(o[o.length - 1], e) > st * 0.25 || o.length < 2) o.push(e); return o }
/* Штрихи соединяются самыми короткими мостиками (минимальное остовное дерево), потом перо обходит дерево и возвращается в начало.
   Открытый штрих проходится туда и обратно, замкнутый — один раз. */
export function oneLine (strokes, name = '') {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, L = 0; strokes = strokes.filter(s => s.length > 1)
  for (const s of strokes) for (let i = 0; i < s.length; i++) { const p = s[i]; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); if (i) L += len(p, s[i - 1]) }
  if (!strokes.length || !(L > 0)) return null
  const st = Math.max(L / 7000, Math.max(x1 - x0, y1 - y0) / 700), S = strokes.map(s => { const c = len(s[0], s[s.length - 1]) < st * 0.6 && s.length > 3; const r = resample(s, st); if (c && r.length > 3) { r.pop(); r.closed = true } return r })
  const px = [], py = [], own = [], ix = []; S.forEach((s, i) => s.forEach((p, j) => { px.push(p[0]); py.push(p[1]); own.push(i); ix.push(j) }))
  const P = px.length, best = new Float64Array(P).fill(1e18), from = new Int32Array(P), inn = new Uint8Array(S.length), first = []; { let o = 0; for (const s of S) { first.push(o); o += s.length } }
  const kids = S.map(() => new Map()); let cur = S.reduce((m, s, i) => s.length > S[m].length ? i : m, 0); const root = cur; const left = Int32Array.from({ length: P }, (_, i) => i); let nl = P
  for (let n = 1; n <= S.length; n++) { inn[cur] = 1; const a = first[cur], b = a + S[cur].length; let bi = -1, bd = 1e18, w = 0
    for (let q = 0; q < nl; q++) { const i = left[q]; if (inn[own[i]]) continue; left[w++] = i; const X = px[i], Y = py[i]; let d = best[i], f = from[i]; for (let j = a; j < b; j++) { const u = px[j] - X, v = py[j] - Y, e = u * u + v * v; if (e < d) { d = e; f = j } } best[i] = d; from[i] = f; if (d < bd) { bd = d; bi = i } } nl = w
    if (bi < 0) break; const f = from[bi], m = kids[own[f]]; if (!m.has(ix[f])) m.set(ix[f], []); m.get(ix[f]).push([own[bi], ix[bi]]); cur = own[bi] }
  const out = [], up = []; const push = (p, u) => { out.push(p); up.push(u) }
  // обход без рекурсии: стек кадров {штрих, порядок точек, позиция}
  const order = (i, e) => { const n = S[i].length, a = []; if (S[i].closed) for (let k = 0; k <= n; k++) a.push((e + k) % n); else { const near = e < n - 1 - e ? -1 : 1; const go = d => { for (let k = e; k >= 0 && k < n; k += d) a.push(k); for (let k = (d > 0 ? n - 2 : 1); d > 0 ? k >= e : k <= e; k -= d) a.push(k) }; go(near); go(-near) } return a }
  const stack = [{ i: root, a: order(root, 0), k: 0, seen: new Set(), ch: null }]
  while (stack.length) { const f = stack[stack.length - 1]; if (f.ch && f.ch.length) { const [i, e] = f.ch.pop(); f.jump = true; stack.push({ i, a: order(i, e), k: 0, seen: new Set(), ch: null, enter: true }); continue }
    if (f.ch) { f.ch = null; if (f.jump) { push(S[f.i][f.a[f.k]], 1); f.jump = false } f.k++; if (f.k < f.a.length) { /* дальше */ } }
    if (f.k >= f.a.length) { stack.pop(); continue }
    const j = f.a[f.k]; push(S[f.i][j], f.enter ? 1 : 0); f.enter = false; f.ch = !f.seen.has(j) && kids[f.i].has(j) ? kids[f.i].get(j).slice() : []; f.seen.add(j) }
  // равномерные отсчёты по длине
  push(out[0], 0); let T = 0; const cum = [0]; for (let i = 1; i < out.length; i++) { T += len(out[i], out[i - 1]); cum.push(T) }
  const f = { name, x: new Float64Array(M), y: new Float64Array(M), up: new Uint8Array(M), length: T, strokes: S.length }; let i = 1
  const sx = (x0 + x1) / 2, sy = (y0 + y1) / 2, k = 2 / Math.max(x1 - x0, y1 - y0, 1e-9)
  for (let q = 0; q < M; q++) { const d = q / M * T; while (i < out.length - 1 && cum[i] < d) i++; const a = out[i - 1], b = out[i], r = cum[i] > cum[i - 1] ? (d - cum[i - 1]) / (cum[i] - cum[i - 1]) : 0; f.x[q] = (a[0] + (b[0] - a[0]) * r - sx) * k; f.y[q] = (a[1] + (b[1] - a[1]) * r - sy) * k; f.up[q] = up[i] && len(a, b) > st * 1.6 ? 1 : 0 }
  return bounds(f)
}
export function bounds (f) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < f.x.length; i++) { a = Math.min(a, f.x[i]); b = Math.max(b, f.x[i]); c = Math.min(c, f.y[i]); d = Math.max(d, f.y[i]) } f.box = [a, c, b, d]; f.size = Math.hypot(b - a, d - c); return f }

/* ---------- картинка → штрихи ---------- */
function blur (g, w, h, s) { const r = Math.ceil(s * 2.6), k = []; let q = 0; for (let i = -r; i <= r; i++) { const v = Math.exp(-i * i / (2 * s * s)); k.push(v); q += v } const t = new Float32Array(w * h), o = new Float32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let i = -r; i <= r; i++) v += k[i + r] * g[y * w + Math.min(w - 1, Math.max(0, x + i))]; t[y * w + x] = v / q }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let i = -r; i <= r; i++) v += k[i + r] * t[Math.min(h - 1, Math.max(0, y + i)) * w + x]; o[y * w + x] = v / q } return o }
function thin (b, w, h) { // Чжан — Суэнь: линия до толщины в один пиксель
  const at = (x, y) => b[y * w + x]; for (let go = true; go;) { go = false; for (let ph = 0; ph < 2; ph++) { const del = []
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { if (!at(x, y)) continue; const p = [at(x, y - 1), at(x + 1, y - 1), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1), at(x - 1, y + 1), at(x - 1, y), at(x - 1, y - 1)]; let n = 0, a = 0; for (let i = 0; i < 8; i++) { n += p[i]; if (!p[i] && p[(i + 1) % 8]) a++ }
      if (n < 2 || n > 6 || a !== 1) continue; if (ph === 0 ? (p[0] * p[2] * p[4] || p[2] * p[4] * p[6]) : (p[0] * p[2] * p[6] || p[0] * p[4] * p[6])) continue; del.push(y * w + x) }
    for (const i of del) b[i] = 0; if (del.length) go = true } } return b }
function canny (g, w, h, sens) { const s = blur(g, w, h, 1.5), mag = new Float32Array(w * h), o = new Uint8Array(w * h), dir = new Uint8Array(w * h), all = []
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, a = s[i - w - 1], b = s[i - w], c = s[i - w + 1], d = s[i - 1], e = s[i + 1], f = s[i + w - 1], k = s[i + w], l = s[i + w + 1], gx = c + 2 * e + l - a - 2 * d - f, gy = f + 2 * k + l - a - 2 * b - c; mag[i] = Math.hypot(gx, gy); dir[i] = Math.round((Math.atan2(gy, gx) + Math.PI) / (Math.PI / 4)) % 4; all.push(mag[i]) }
  all.sort((a, b) => a - b); const hi = Math.max(all[Math.floor(all.length * (0.965 - 0.13 * sens))], 0.05), lo = hi * 0.42, D = [1, w + 1, w, w - 1], q = []
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, m = mag[i], d = D[dir[i]]; if (m < lo || m < mag[i + d] || m <= mag[i - d]) continue; o[i] = 1; if (m >= hi) { o[i] = 2; q.push(i) } }
  while (q.length) { const i = q.pop(); for (const d of [1, -1, w, -w, w + 1, w - 1, -w + 1, -w - 1]) if (o[i + d] === 1) { o[i + d] = 2; q.push(i + d) } } for (let i = 0; i < o.length; i++) o[i] = o[i] === 2 ? 1 : 0; return thin(o, w, h) }
function trace (b, w, h, min) { const D = [1, w, -1, -w, w + 1, w - 1, -w + 1, -w - 1], nb = i => { const r = []; for (const d of D) if (b[i + d]) { if (Math.abs(d) !== 1 && Math.abs(d) !== w) { const sx = d === w + 1 || d === 1 - w ? 1 : -1, sy = d > 0 ? w : -w; if (b[i + sx] || b[i + sy]) continue } r.push(i + d) } return r }
  const used = new Set(), out = [], key = (a, c) => a < c ? a * 1e7 + c : c * 1e7 + a, walk = (a, c) => { const s = [a, c]; used.add(key(a, c)); let p = a; while (true) { const n = nb(c).filter(q => q !== p); if (nb(c).length !== 2 || !n.length || used.has(key(c, n[0]))) break; p = c; c = n[0]; used.add(key(p, c)); s.push(c) } return s }
  const pts = []; for (let i = w; i < w * (h - 1); i++) if (b[i] && i % w && i % w < w - 1) pts.push(i)
  for (const i of pts) { const n = nb(i); if (n.length !== 2) for (const j of n) if (!used.has(key(i, j))) out.push(walk(i, j)) } for (const i of pts) for (const j of nb(i)) if (!used.has(key(i, j))) out.push(walk(i, j))
  const deg = i => nb(i).length
  return out.filter(s => s.length >= min || (deg(s[0]) > 1 && deg(s[s.length - 1]) > 1)).map(s => { let p = s.map(i => [i % w, Math.floor(i / w)]); const cl = s[0] === s[s.length - 1]; for (let r = 0; r < 3; r++) p = p.map((q, i) => { const a = p[i - 1] || (cl ? p[p.length - 2] : null), c = p[i + 1] || (cl ? p[1] : null); return a && c ? [(a[0] + 2 * q[0] + c[0]) / 4, (a[1] + 2 * q[1] + c[1]) / 4] : q }); return p }) }
/* img: {data RGBA, width, height}; mode: auto | line | edge; sens 0..1 — сколько деталей брать */
export function imageStrokes (img, mode = 'auto', sens = 0.5) {
  const w = img.width, h = img.height, d = img.data, g = new Float32Array(w * h); for (let i = 0; i < w * h; i++) { const a = d[i * 4 + 3] / 255; g[i] = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255 * a + (1 - a) }
  const hist = new Uint32Array(64); for (const v of g) hist[Math.min(63, v * 64 | 0)]++; let bg = 0; for (let i = 1; i < 64; i++) if (hist[i] > hist[bg]) bg = i; const bv = (bg + 0.5) / 64
  let ink = null, width = 0, used = 'edge'
  if (mode !== 'edge') { const s = blur(g, w, h, 0.7); let mx = 0; const df = s.map(v => Math.abs(v - bv)); for (const v of df) mx = Math.max(mx, v); const th = mx * (0.46 - 0.26 * sens); ink = new Uint8Array(w * h); let n = 0; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (df[y * w + x] > th) { ink[y * w + x] = 1; n++ } const sk = thin(ink.slice(), w, h); let m = 0; for (const v of sk) m += v; width = n / Math.max(1, m); if (mode === 'line' || (n < w * h * 0.42 && width < Math.max(5, Math.max(w, h) * 0.014))) { ink = sk; used = 'line' } else ink = null }
  if (!ink) ink = canny(g, w, h, sens)
  const out = trace(ink, w, h, Math.max(4, Math.max(w, h) * (0.022 - 0.016 * sens)))
  return { strokes: out.sort((a, b) => b.length - a.length).slice(0, 2600), mode: used, width }
}

/* ---------- обучение: те же круги, но числа не посчитаны, а выучены ----------
   Модель видит случайные точки рисунка и правит веса по ошибке (градиентный спуск). Число гармоник растёт само, когда ошибка перестаёт падать. */
export class Learner {
  constructor (f, max = 512) { this.f = f; this.max = max; this.N = 4; this.step = 0; this.loss = []; this.wx = new Float64Array(2 * max + 1); this.wy = new Float64Array(2 * max + 1); this.C = analyse(f); this.stage = 0; this.done = false; this.ph = new Float64Array(2 * max + 1); this.gx = new Float64Array(2 * max + 1); this.gy = new Float64Array(2 * max + 1) }
  batch () { const { N, f, wx, wy, ph, gx, gy } = this, d = 2 * N + 1, B = Math.max(64, d), Q = Math.SQRT2; gx.fill(0, 0, d); gy.fill(0, 0, d); let e = 0
    for (let b = 0; b < B; b++) { const i = Math.random() * M | 0, a = 2 * Math.PI * i / M, c = Math.cos(a), s = Math.sin(a); let u = 1, v = 0, px = wx[0], py = wy[0]; ph[0] = 1
      for (let k = 1; k <= N; k++) { const t = u * c - v * s; v = u * s + v * c; u = t; const p = Q * u, q = Q * v; ph[2 * k - 1] = p; ph[2 * k] = q; px += wx[2 * k - 1] * p + wx[2 * k] * q; py += wy[2 * k - 1] * p + wy[2 * k] * q }
      const ex = f.x[i] - px, ey = f.y[i] - py; e += Math.hypot(ex, ey); for (let j = 0; j < d; j++) { gx[j] += ex * ph[j]; gy[j] += ey * ph[j] } }
    const lr = 0.62 / (1 + this.stage * 0.05) / B; for (let j = 0; j < d; j++) { wx[j] += lr * gx[j]; wy[j] += lr * gy[j] } this.step++; this.stage++
    this.loss.push(e / B / f.size * 100); if (this.stage >= 46) { if (this.N >= this.max) { if (this.stage >= 160) this.done = true } else { this.N = Math.min(this.max, this.N * 2); this.stage = 0 } } }
  coef () { const re = new Float64Array(M), im = new Float64Array(M), Q = Math.SQRT1_2; re[0] = this.wx[0]; im[0] = this.wy[0]; for (let k = 1; k <= this.N; k++) { const a = this.wx[2 * k - 1] * Q, b = this.wx[2 * k] * Q, c = this.wy[2 * k - 1] * Q, d = this.wy[2 * k] * Q; re[k] = a + d; im[k] = c - b; re[M - k] = a - d; im[M - k] = c + b } return { re, im } }
  exact () { return error(this.f, synth(this.C, this.N, 4096)) }
}

/* ---------- фигура ↔ короткая строка (ссылка, библиотека) ---------- */
export function pack (C, n) { const m = C.re.length, a = []; for (let k = -m / 2 + 1; k < m / 2; k++) { const j = (k + m) % m; a.push([k, C.re[j], C.im[j], k ? Math.hypot(C.re[j], C.im[j]) : 9]) } a.sort((p, q) => q[3] - p[3]); const o = new Int16Array(3 * Math.min(n, a.length)); for (let i = 0; i < o.length / 3; i++) { o[3 * i] = a[i][0]; o[3 * i + 1] = Math.round(a[i][1] * 16000); o[3 * i + 2] = Math.round(a[i][2] * 16000) } let s = ''; for (const b of new Uint8Array(o.buffer)) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }
export function unpack (s, name = '') { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/')), u = new Uint8Array(b.length - b.length % 6); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); const o = new Int16Array(u.buffer), re = new Float64Array(M), im = new Float64Array(M); if (o.length < 6) throw new Error('пусто'); for (let i = 0; i < o.length; i += 3) { const j = (o[i] + M) % M; re[j] = o[i + 1] / 16000; im[j] = o[i + 2] / 16000 } const c = synth({ re, im }, M / 2); return bounds({ name, x: c.x, y: c.y, up: new Uint8Array(M), strokes: 1, length: 0 }) }
