// Карта тишины · геометрия пространства
// Чистая математика без зависимостей: работает и на странице, и в воркере.
// Сферическая геометрия, солнце и луна, разбор контуров зданий, поиск закономерностей, сетка ИДСЗ.
;(function (root) {
  'use strict'
  const R = 6371.0088 // средний радиус Земли, км
  const PHI = (1 + Math.sqrt(5)) / 2
  const D = Math.PI / 180
  const rad = d => d * D, deg = r => r / D
  const norm360 = a => ((a % 360) + 360) % 360
  const norm180 = a => { a = norm360(a); return a > 180 ? a - 360 : a }
  const axisDiff = (a, b) => { const d = Math.abs(norm360(a) - norm360(b)) % 180; return Math.min(d, 180 - d) } // разница осей (без направления)
  const dirDiff = (a, b) => { const d = Math.abs(norm360(a) - norm360(b)); return Math.min(d, 360 - d) }

  // ---------- сфера ----------
  function dist(a, b) { // a,b = [lon,lat]; км по большому кругу
    const p1 = rad(a[1]), p2 = rad(b[1]), dp = p2 - p1, dl = rad(b[0] - a[0])
    const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
  }
  function bearing(a, b) { // начальный азимут a→b, градусы от севера по часовой
    const p1 = rad(a[1]), p2 = rad(b[1]), dl = rad(b[0] - a[0])
    return norm360(deg(Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl))))
  }
  function dest(a, brg, km) {
    const d = km / R, t = rad(brg), p1 = rad(a[1]), l1 = rad(a[0])
    const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(t))
    const l2 = l1 + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2))
    return [norm180(deg(l2)), deg(p2)]
  }
  function xtrack(p, a, b) { // расстояние точки p от большого круга через a,b (км) и вдоль (км от a)
    const d13 = dist(a, p) / R, t13 = rad(bearing(a, p)), t12 = rad(bearing(a, b))
    const dxt = Math.asin(Math.sin(d13) * Math.sin(t13 - t12))
    const dat = Math.acos(Math.max(-1, Math.min(1, Math.cos(d13) / Math.cos(dxt))))
    const sign = Math.cos(t13 - t12) >= 0 ? 1 : -1
    return { x: Math.abs(dxt) * R, along: sign * dat * R }
  }
  // точки большого круга от a по азимуту на всю окружность (для рисования линии вокруг планеты)
  function circlePath(a, brg, totalKm = 2 * Math.PI * R, step = 60) {
    const pts = [], n = Math.ceil(totalKm / step)
    for (let i = 0; i <= n; i++) pts.push(dest(a, brg, (totalKm * i) / n))
    return splitDateline(pts)
  }
  function gcPath(a, b, step = 40) { // дуга между двумя точками
    const d = dist(a, b), brg = bearing(a, b), n = Math.max(2, Math.ceil(d / step)), pts = []
    for (let i = 0; i <= n; i++) pts.push(dest(a, brg, (d * i) / n))
    // dest по постоянному начальному азимуту = большой круг, верно
    return splitDateline(pts)
  }
  function splitDateline(pts) { // разрыв на линии перемены дат → MultiLineString
    const out = [[pts[0]]]
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i], q = pts[i - 1]
      if (Math.abs(p[0] - q[0]) > 180) out.push([p]); else out[out.length - 1].push(p)
    }
    return out.filter(s => s.length > 1)
  }
  const toVec = ([lon, lat]) => { const l = rad(lon), p = rad(lat); return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)] }
  const fromVec = v => { const n = Math.hypot(...v); return [deg(Math.atan2(v[1], v[0])), deg(Math.asin(v[2] / n))] }
  const antipode = ([lon, lat]) => [norm180(lon + 180), -lat]

  // ---------- числа ----------
  const droot = n => { n = Math.round(Math.abs(n)); if (!n) return 0; return 1 + ((n - 1) % 9) }
  const dmsLat = v => { const a = Math.abs(v), d = Math.floor(a), m = Math.floor((a - d) * 60), s = Math.round(((a - d) * 60 - m) * 60); return `${d}°${String(m).padStart(2, '0')}′${String(s).padStart(2, '0')}″ ${v >= 0 ? 'с.ш.' : 'ю.ш.'}` }
  const dmsLon = v => { const a = Math.abs(v), d = Math.floor(a), m = Math.floor((a - d) * 60), s = Math.round(((a - d) * 60 - m) * 60); return `${d}°${String(m).padStart(2, '0')}′${String(s).padStart(2, '0')}″ ${v >= 0 ? 'в.д.' : 'з.д.'}` }

  // эталонные отношения и углы, которые ищем
  const RATIOS = [
    { k: 'φ', v: PHI, t: 'золотое сечение' },
    { k: '√φ', v: Math.sqrt(PHI), t: 'Кеплерова ступень' },
    { k: 'φ²', v: PHI * PHI, t: 'двойное золотое' },
    { k: '√2', v: Math.SQRT2, t: 'квадрат → диагональ' },
    { k: '√3', v: Math.sqrt(3), t: 'Vesica piscis' },
    { k: '√5', v: Math.sqrt(5), t: 'двойной квадрат' },
    { k: 'π/2', v: Math.PI / 2, t: 'пирамида Хеопса: 2·основание/высота ≈ π' },
    { k: '2:1', v: 2, t: 'двойной квадрат' },
    { k: '3:2', v: 1.5, t: 'квинта' },
    { k: '4:3', v: 4 / 3, t: 'кварта · 3-4-5' },
    { k: '9:4', v: 2.25, t: 'Парфенон (стилобат 4:9)' },
    { k: '1:1', v: 1, t: 'квадрат' }
  ]
  const ANGLES = [
    { a: 36, t: 'пентаграмма', g: 5 }, { a: 72, t: 'пентагон, центр', g: 5 }, { a: 108, t: 'угол пентагона', g: 5 }, { a: 144, t: 'декагон', g: 5 }, { a: 54, t: 'золотой треугольник', g: 5 },
    { a: 60, t: 'гексагон, треугольник', g: 3 }, { a: 120, t: 'угол гексагона', g: 3 }, { a: 30, t: 'гексагон, луч', g: 3 },
    { a: 90, t: 'квадрат', g: 4 }, { a: 45, t: 'октагон, луч', g: 4 }, { a: 135, t: 'угол октагона', g: 4 },
    { a: 51.83, t: 'Кеплер / склон Хеопса', g: 6 }, { a: 38.17, t: 'Кеплеров треугольник', g: 6 }, { a: 53.13, t: '3-4-5 / склон Хефрена', g: 6 }, { a: 36.87, t: '3-4-5', g: 6 },
    { a: 63.43, t: 'икосаэдр (дуга рёбер)', g: 7 }, { a: 41.81, t: 'додекаэдр (дуга рёбер)', g: 7 }, { a: 19.47, t: 'тетраэдр в сфере', g: 7 }, { a: 23.44, t: 'наклон оси Земли', g: 8 }
  ]
  function matchRatio(r, tol = 0.015) {
    if (!isFinite(r) || r <= 0) return null
    if (r < 1) r = 1 / r
    let best = null
    for (const q of RATIOS) { const e = Math.abs(r - q.v) / q.v; if (e <= tol && (!best || e < best.e)) best = { ...q, e, r } }
    return best
  }
  function matchAngle(a, tol = 0.8) {
    let best = null
    for (const q of ANGLES) { const e = Math.abs(a - q.a); if (e <= tol && (!best || e < best.e)) best = { ...q, e } }
    return best
  }

  // ---------- солнце и луна ----------
  // NOAA: склонение, уравнение времени
  function julian(date) { return date.getTime() / 86400000 + 2440587.5 }
  function sunCoords(date) {
    const T = (julian(date) - 2451545) / 36525
    const L0 = norm360(280.46646 + T * (36000.76983 + T * 0.0003032))
    const M = 357.52911 + T * (35999.05029 - 0.0001537 * T)
    const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T)
    const C = Math.sin(rad(M)) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(rad(2 * M)) * (0.019993 - 0.000101 * T) + Math.sin(rad(3 * M)) * 0.000289
    const lon = L0 + C, om = 125.04 - 1934.136 * T, lam = lon - 0.00569 - 0.00478 * Math.sin(rad(om))
    const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60
    const eps = eps0 + 0.00256 * Math.cos(rad(om))
    const decl = deg(Math.asin(Math.sin(rad(eps)) * Math.sin(rad(lam))))
    const y = Math.tan(rad(eps / 2)) ** 2
    const eot = 4 * deg(y * Math.sin(2 * rad(L0)) - 2 * e * Math.sin(rad(M)) + 4 * e * y * Math.sin(rad(M)) * Math.cos(2 * rad(L0)) - 0.5 * y * y * Math.sin(4 * rad(L0)) - 1.25 * e * e * Math.sin(2 * rad(M))) // минуты
    return { decl, eot, eps }
  }
  function subsolar(date) { // точка, где солнце в зените
    const { decl, eot } = sunCoords(date)
    const utcMin = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60
    return [norm180(-(utcMin + eot - 720) / 4), decl]
  }
  function sunPos(date, lat, lon) { // азимут от севера, высота
    const ss = subsolar(date), p = toVec([lon, lat]), s = toVec(ss)
    const alt = 90 - deg(Math.acos(Math.max(-1, Math.min(1, p[0] * s[0] + p[1] * s[1] + p[2] * s[2]))))
    return { az: bearing([lon, lat], ss), alt }
  }
  // азимут восхода для склонения decl на широте lat; h — высота центра светила у горизонта
  function riseAz(decl, lat, h = -0.833) {
    const c = (Math.sin(rad(decl)) - Math.sin(rad(h)) * Math.sin(rad(lat))) / (Math.cos(rad(h)) * Math.cos(rad(lat)))
    if (c > 1 || c < -1) return null
    return deg(Math.acos(c)) // восход; закат = 360 − это
  }
  const EPS = 23.4362 // наклон оси, 2026
  const MOON_I = 5.145
  function skyEvents(lat) { // ключевые азимуты горизонта для широты
    const ev = []
    const add = (k, t, decl, h, col) => { const r = riseAz(decl, lat, h); if (r != null) { ev.push({ k: k + '-r', t: t + ' · восход', az: r, col, decl }); ev.push({ k: k + '-s', t: t + ' · закат', az: 360 - r, col, decl }) } }
    add('ss', 'Летнее солнцестояние', EPS, -0.833, '#ffb020')
    add('ws', 'Зимнее солнцестояние', -EPS, -0.833, '#ff5a3c')
    add('eq', 'Равноденствие', 0, -0.833, '#ffe27a')
    add('lmN', 'Луна · большое стояние, север', EPS + MOON_I, 0.125, '#9fd3ff')
    add('lmS', 'Луна · большое стояние, юг', -(EPS + MOON_I), 0.125, '#9fd3ff')
    add('lnN', 'Луна · малое стояние, север', EPS - MOON_I, 0.125, '#c8d7ff')
    add('lnS', 'Луна · малое стояние, юг', -(EPS - MOON_I), 0.125, '#c8d7ff')
    return ev
  }
  // в какие даты года солнце встаёт/садится по данному азимуту (для «солнечных улиц»)
  function sunDatesForAz(az, lat, year) {
    const out = [], y = year || new Date().getFullYear()
    let prev = null
    for (let d = 0; d < 366; d++) {
      const dt = new Date(Date.UTC(y, 0, 1 + d, 12)), dec = sunCoords(dt).decl, r = riseAz(dec, lat)
      if (r == null) { prev = null; continue }
      const cur = { r: dirDiff(r, az), s: dirDiff(360 - r, az), dt }
      if (prev) for (const k of ['r', 's']) if (cur[k] < 0.6 && cur[k] <= prev[k]) { const nxt = riseAz(sunCoords(new Date(dt.getTime() + 864e5)).decl, lat); const nv = nxt == null ? 99 : dirDiff(k === 'r' ? nxt : 360 - nxt, az); if (nv >= cur[k]) out.push({ kind: k === 'r' ? 'восход' : 'закат', date: dt, err: cur[k] }) }
      prev = cur
    }
    return out
  }
  function solsticeOf(year, which) { // приближённо: максимум/минимум склонения
    let best = null
    const m = which === 'w' ? 11 : 5
    for (let d = 15; d <= 26; d++) for (let h = 0; h < 24; h++) {
      const dt = new Date(Date.UTC(year, m, d, h)), v = sunCoords(dt).decl
      if (!best || (which === 'w' ? v < best.v : v > best.v)) best = { dt, v }
    }
    return best.dt
  }
  function terminator(date, step = 3) { // полигон ночи
    const ss = subsolar(date), anti = antipode(ss), ring = []
    for (let b = 0; b <= 360; b += step) ring.push(dest(anti, b, (Math.PI / 2 - rad(0.833)) * R))
    // разворачиваем в непрерывную долготу, чтобы полигон не рвался
    for (let i = 1; i < ring.length; i++) { while (ring[i][0] - ring[i - 1][0] > 180) ring[i][0] -= 360; while (ring[i][0] - ring[i - 1][0] < -180) ring[i][0] += 360 }
    return { ring, sub: ss }
  }

  // ---------- контур здания ----------
  function project(ring) { // локальная плоскость, метры
    const c = ring.reduce((s, p) => [s[0] + p[0], s[1] + p[1]], [0, 0]).map(v => v / ring.length)
    const kx = 111320 * Math.cos(rad(c[1])), ky = 110540
    return { c, pts: ring.map(p => [(p[0] - c[0]) * kx, (p[1] - c[1]) * ky]), kx, ky }
  }
  function dp(points, eps) { // упрощение Дугласа-Пекера
    if (points.length < 3) return points
    let idx = 0, max = 0
    const [a, b] = [points[0], points[points.length - 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9
    for (let i = 1; i < points.length - 1; i++) { const p = points[i], d = Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / L; if (d > max) { max = d; idx = i } }
    if (max > eps) return dp(points.slice(0, idx + 1), eps).slice(0, -1).concat(dp(points.slice(idx), eps))
    return [a, b]
  }
  function hull(pts) {
    const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    const lo = [], up = []
    for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q) }
    for (const q of p.reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q) }
    return lo.slice(0, -1).concat(up.slice(0, -1))
  }
  function minRect(pts) { // минимальный описанный прямоугольник: стороны и азимут длинной оси
    const h = hull(pts); let best = null
    for (let i = 0; i < h.length; i++) {
      const a = h[i], b = h[(i + 1) % h.length], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(-ang), s = Math.sin(-ang)
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
      for (const p of h) { const x = p[0] * c - p[1] * s, y = p[0] * s + p[1] * c; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
      const w = x1 - x0, l = y1 - y0, area = w * l
      if (!best || area < best.area) best = { area, w, l, ang }
    }
    if (!best) return null
    const long = Math.max(best.w, best.l), short = Math.min(best.w, best.l)
    let axisRad = best.ang + (best.w >= best.l ? 0 : Math.PI / 2) // направление длинной стороны в плоскости x=восток, y=север
    const az = norm360(90 - deg(axisRad)) % 180
    return { long, short, ratio: long / Math.max(short, 0.01), az }
  }
  function analyzeRing(ringLL, opts = {}) {
    let ring = ringLL.slice()
    if (ring.length > 2 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]) ring.pop()
    if (ring.length < 3) return null
    const P = project(ring)
    let area = 0, per = 0
    for (let i = 0; i < P.pts.length; i++) { const a = P.pts[i], b = P.pts[(i + 1) % P.pts.length]; area += a[0] * b[1] - b[0] * a[1]; per += Math.hypot(b[0] - a[0], b[1] - a[1]) }
    area = Math.abs(area) / 2
    const size = Math.sqrt(area)
    const eps = Math.max(0.6, size * 0.025)
    let far = 0, fd = 0
    P.pts.forEach((p, i) => { const d = Math.hypot(p[0] - P.pts[0][0], p[1] - P.pts[0][1]); if (d > fd) { fd = d; far = i } })
    const simp = far > 0 ? dp(P.pts.slice(0, far + 1), eps).slice(0, -1).concat(dp(P.pts.slice(far).concat([P.pts[0]]), eps).slice(0, -1)) : P.pts
    const n = simp.length
    // круглое ли здание (ротонда)?
    const rads = P.pts.map(p => Math.hypot(p[0], p[1])), rm = rads.reduce((s, v) => s + v, 0) / rads.length
    const rsd = Math.sqrt(rads.reduce((s, v) => s + (v - rm) ** 2, 0) / rads.length) / (rm || 1)
    const circle = P.pts.length >= 12 && rsd < 0.06
    const verts = [], sides = []
    for (let i = 0; i < n; i++) {
      const a = simp[(i - 1 + n) % n], b = simp[i], c = simp[(i + 1) % n]
      const v1 = [a[0] - b[0], a[1] - b[1]], v2 = [c[0] - b[0], c[1] - b[1]]
      let ang = deg(Math.acos(Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / ((Math.hypot(...v1) * Math.hypot(...v2)) || 1)))))
      sides.push(Math.hypot(c[0] - b[0], c[1] - b[1]))
      verts.push({ ll: [b[0] / P.kx + P.c[0], b[1] / P.ky + P.c[1]], ang, m: matchAngle(ang, 1.2) })
    }
    // регулярный многоугольник?
    let regular = null
    if (n >= 3 && n <= 12 && !circle) {
      const inner = 180 - 360 / n, sm = sides.reduce((s, v) => s + v, 0) / n
      const angOk = verts.every(v => Math.abs(v.ang - inner) < 4), sideOk = sides.every(s => Math.abs(s - sm) / sm < 0.08)
      if (angOk && sideOk && n !== 4) regular = n
      if (n === 4 && angOk && sideOk) regular = 4
    }
    const rect = minRect(P.pts)
    const rm2 = rect ? matchRatio(rect.ratio, 0.02) : null
    const sacred = verts.filter(v => v.m && v.m.g !== 4) // прямые углы есть везде, их не считаем
    const dr9 = verts.filter(v => [3, 6, 9].includes(droot(v.ang))).length
    // ось и небо
    const sky = []
    if (rect && rect.ratio > 1.15) {
      for (const e of skyEvents(P.c[1])) { const d = axisDiff(rect.az, e.az); if (d <= (opts.skyTol || 1.5)) sky.push({ ...e, err: d }) }
    }
    let score = 0
    score += sacred.length * 1.2 + (regular && regular !== 4 ? 6 : 0) + (circle ? 3 : 0) + (rm2 && rm2.k !== '1:1' ? 3.5 - rm2.e * 100 : 0) + sky.reduce((s, e) => s + (e.k.startsWith('l') ? 2.5 : 3.5), 0)
    return { c: P.c, area, per, n, verts, sides, regular, circle, rect, ratio: rm2, sky, score: Math.max(0, score), dr9 }
  }

  // ---------- треугольник из трёх точек (сферический) ----------
  function triangle(A, B, C) {
    const ab = dist(A, B), bc = dist(B, C), ca = dist(C, A)
    const angAt = (P, Q, S) => { const d = dirDiff(bearing(P, Q), bearing(P, S)); return d }
    const a = angAt(A, B, C), b = angAt(B, C, A), c = angAt(C, A, B)
    const angs = [a, b, c], sideL = [bc, ca, ab] // противолежащие
    const sorted = angs.slice().sort((x, y) => x - y)
    const found = []
    const near = (x, y, t) => Math.abs(x - y) <= t
    const t = 0.6, sum = a + b + c
    const tri3 = (x, y, z) => near(sorted[0], x, t) && near(sorted[1], y, t) && near(sorted[2], z, t)
    if (sorted.every(x => near(x, 60, t * 1.5))) found.push({ k: 'равносторонний', w: 6 })
    if (tri3(36, 72, 72)) found.push({ k: 'золотой треугольник 36-72-72', w: 8 })
    if (tri3(36, 36, 108)) found.push({ k: 'золотой гномон 36-36-108', w: 8 })
    if (tri3(38.17, 51.83, 90)) found.push({ k: 'Кеплеров треугольник 1:√φ:φ (как Хеопс)', w: 9 })
    else if (tri3(36.87, 53.13, 90)) found.push({ k: 'египетский 3-4-5', w: 7 })
    else if (tri3(30, 60, 90)) found.push({ k: '30-60-90', w: 5 })
    else if (tri3(45, 45, 90)) found.push({ k: 'прямой равнобедренный', w: 5 })
    else if (near(sorted[2], 90, t / 2) && sum < 181.5) found.push({ k: 'прямоугольный', w: 1.5 })
    const ss = sideL.slice().sort((x, y) => x - y)
    const r1 = matchRatio(ss[1] / ss[0], 0.008), r2 = matchRatio(ss[2] / ss[1], 0.008)
    if ((r1 && r1.k === 'φ') || (r2 && r2.k === 'φ')) found.push({ k: 'стороны в золотом сечении', w: 4 })
    const dr = angs.map(x => droot(Math.round(x)))
    if (dr.every(v => [3, 6, 9].includes(v))) found.push({ k: 'все углы на оси 3-6-9', w: 1 })
    return { angs, sides: sideL, found, excess: sum - 180, score: found.reduce((s, f) => s + f.w, 0) }
  }

  // ---------- поиск закономерностей в наборе точек ----------
  // pts: [{id, ll:[lon,lat], w}]  → массив находок
  function clusterize(pts, km = 30) { // соседние объекты одного места → одно «место»
    const cl = []
    for (const p of pts) { let c = cl.find(c => dist(c.ll, p.ll) < km); if (!c) { c = { id: cl.length, ll: p.ll }; cl.push(c) } p.cl = c.id }
    return cl.length
  }
  function findPatterns(pts, o = {}) {
    const res = []
    if (pts.some(p => p.cl == null)) clusterize(pts)
    const csig = arr => [...new Set(arr.map(u => u.cl))].sort((a, b) => a - b).join('|')
    const merTol = o.merTol ?? 0.12, parTol = o.parTol ?? 0.08, minSpan = o.minSpan ?? 300
    // 1) меридианы и параллели
    const cluster = (key, tol, kind) => {
      const s = pts.slice().sort((a, b) => a.ll[key] - b.ll[key])
      const used = new Set()
      for (let i = 0; i < s.length; i++) {
        const grp = [s[i]]
        for (let j = i + 1; j < s.length && s[j].ll[key] - s[i].ll[key] <= tol; j++) grp.push(s[j])
        if (grp.length < 2) continue
        // только разные места: размах по другой оси
        let span = 0
        for (let a = 0; a < grp.length; a++) for (let b = a + 1; b < grp.length; b++) span = Math.max(span, dist(grp[a].ll, grp[b].ll))
        if (span < minSpan) continue
        // убираем почти одинаковые точки одного города: оставляем по одной на 30 км
        const uniq = []
        for (const g of grp) if (!uniq.some(u => dist(u.ll, g.ll) < 30)) uniq.push(g)
        if (uniq.length < (kind === 'mer' ? 2 : 3)) continue
        const sig = kind + csig(uniq)
        if (used.has(sig)) continue
        if ([...used].some(u => u.startsWith(kind) && uniq.every(x => u.slice(3).split('|').includes(String(x.cl))))) continue
        used.add(sig)
        const vals = uniq.map(u => u.ll[key]), spread = Math.max(...vals) - Math.min(...vals), mean = vals.reduce((s, v) => s + v, 0) / vals.length
        res.push({ type: kind, k: new Set(uniq.map(u => u.cl)).size, ids: uniq.map(u => u.id), value: mean, spread, span, score: (uniq.length - 1) * 4 * (1 - spread / tol / 1.4) + Math.log10(span) })
      }
    }
    cluster(0, merTol, 'mer')
    cluster(1, parTol, 'par')
    // 2) линии больших кругов: ≥3 разных места на одной линии
    const lineTol = o.lineTol ?? 0.0005 // доля длины
    const seen = new Set()
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      const A = pts[i], B = pts[j], L = dist(A.ll, B.ll)
      if (L < (o.minLine ?? 400) || L > 12000) continue
      const tolKm = Math.max(o.minTolKm ?? 1.5, L * lineTol)
      const on = [A, B]
      for (let k = 0; k < pts.length; k++) {
        if (k === i || k === j) continue
        const P = pts[k], x = xtrack(P.ll, A.ll, B.ll)
        if (x.x <= tolKm && x.along > -L * 0.5 && x.along < L * 1.5 && !on.some(u => dist(u.ll, P.ll) < 25)) on.push(P)
      }
      if (on.length < 3) continue
      const sig = csig(on)
      if (seen.has(sig) || new Set(on.map(u => u.cl)).size < 3) continue
      seen.add(sig)
      // отношения отрезков вдоль линии
      const al = on.map(u => ({ id: u.id, t: xtrack(u.ll, A.ll, B.ll).along })).sort((a, b) => a.t - b.t)
      const gold = []
      for (let q = 0; q + 2 < al.length; q++) { const r = matchRatio((al[q + 1].t - al[q].t) / (al[q + 2].t - al[q + 1].t), 0.02); if (r && r.k === 'φ') gold.push([al[q].id, al[q + 1].id, al[q + 2].id]) }
      const maxX = Math.max(...on.map(u => xtrack(u.ll, A.ll, B.ll).x))
      res.push({ type: 'line', k: new Set(on.map(u => u.cl)).size, ids: al.map(a => a.id), a: A.id, b: B.id, len: L, tolKm, maxX, gold, score: (on.length - 2) * 6 + gold.length * 4 - maxX / tolKm })
    }
    // 3) треугольники
    if (o.triangles !== false) {
      const n = pts.length, minSide = o.minSide ?? 50, maxSide = o.maxSide ?? 2600, best = new Map()
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const dij = dist(pts[i].ll, pts[j].ll); if (dij < minSide || dij > maxSide) continue
        for (let k = j + 1; k < n; k++) {
          const t = triangle(pts[i].ll, pts[j].ll, pts[k].ll)
          if (t.score >= 5 && Math.min(...t.sides) >= minSide && Math.max(...t.sides) <= maxSide) {
            const f = { type: 'tri', ids: [pts[i].id, pts[j].id, pts[k].id], angs: t.angs, sides: t.sides, found: t.found, score: t.score + Math.log10(Math.min(...t.sides)) }
            const sg = csig([pts[i], pts[j], pts[k]]), prev = best.get(sg)
            if (!prev || f.score > prev.score) best.set(sg, f)
          }
        }
      }
      res.push(...best.values())
    }
    // поглощение линий: если меньшая линия целиком входит в большую — убрать
    const lines = res.filter(r => r.type === 'line').sort((a, b) => b.ids.length - a.ids.length)
    const keep = new Set()
    for (const l of lines) if (!lines.some(m => m !== l && m.ids.length > l.ids.length && l.ids.every(x => m.ids.includes(x)))) keep.add(l)
    return res.filter(r => r.type !== 'line' || keep.has(r)).sort((a, b) => b.score - a.score)
  }
  // проверка на случайность: сколько таких же находок дал бы «перемешанный» мир
  function baseline(pts, o = {}, runs = 12, seed = 9) {
    if (pts.some(p => p.cl == null)) clusterize(pts)
    let s = seed
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
    const tally = {}
    for (let r = 0; r < runs; r++) {
      // каждое «место» целиком сдвигаем в случайную сторону на 150–600 км:
      // плотность регионов и форма мест сохраняются, а точные совпадения между местами — разрушаются
      const mv = new Map()
      for (const p of pts) if (!mv.has(p.cl)) mv.set(p.cl, [rnd() * 360, 150 + rnd() * 450])
      const fake = pts.map(p => { const [b, km] = mv.get(p.cl); return { id: p.id, cl: p.cl, ll: dest(p.ll, b, km) } })
      for (const f of findPatterns(fake, o)) { const k = bucket(f); tally[k] = (tally[k] || 0) + 1; tally[f.type] = (tally[f.type] || 0) + 1 }
      if (o.onProgress) o.onProgress((r + 1) / runs)
    }
    for (const k in tally) tally[k] /= runs
    return tally
  }
  // класс находки для сравнения с «перемешанным» миром
  function bucket(f) { return f.type === 'tri' ? 'tri:' + f.found[0].k : f.type + ':' + Math.min(f.k || f.ids.length, 6) }

  // ---------- сетка ИДСЗ (икосаэдр + додекаэдр), привязка вершины к Гизе ----------
  function idsz(pin = [31.1342, 29.9792], roll = 0) {
    const t = PHI, raw = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(v => { const n = Math.hypot(...v); return v.map(x => x / n) })
    const faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]
    // поворот: вершину 0 → на Гизу, затем вращение вокруг оси Гизы на roll
    const target = toVec(pin), v0 = raw[0]
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
    const rot = (v, k, ang) => { const c = Math.cos(ang), s = Math.sin(ang), kv = cross(k, v), kd = dot(k, v); return [0, 1, 2].map(i => v[i] * c + kv[i] * s + k[i] * kd * (1 - c)) }
    let ax = cross(v0, target); const an = Math.acos(Math.max(-1, Math.min(1, dot(v0, target)))), axn = Math.hypot(...ax) || 1; ax = ax.map(x => x / axn)
    const V = raw.map(v => rot(rot(v, ax, an), target, rad(roll)))
    const ico = V.map((v, i) => ({ id: 'I' + (i + 1), ll: fromVec(v), kind: 'ico' }))
    const dod = faces.map((f, i) => ({ id: 'D' + (i + 1), ll: fromVec([0, 1, 2].map(k => V[f[0]][k] + V[f[1]][k] + V[f[2]][k])), kind: 'dod', f }))
    const eset = new Map()
    faces.forEach(f => [[f[0], f[1]], [f[1], f[2]], [f[2], f[0]]].forEach(([a, b]) => { const k = a < b ? a + '-' + b : b + '-' + a; if (!eset.has(k)) eset.set(k, [Math.min(a, b), Math.max(a, b)]) }))
    const edges = [...eset.values()]
    const mid = edges.map(([a, b], i) => ({ id: 'E' + (i + 1), ll: fromVec([0, 1, 2].map(k => V[a][k] + V[b][k])), kind: 'edge', e: [a, b] }))
    // рёбра додекаэдра: соседние грани икосаэдра
    const dedges = []
    for (let i = 0; i < faces.length; i++) for (let j = i + 1; j < faces.length; j++) { const sh = faces[i].filter(x => faces[j].includes(x)); if (sh.length === 2) dedges.push([i, j]) }
    return { ico, dod, mid, edges, dedges }
  }
  // подобрать поворот так, чтобы ещё одна вершина легла как можно ближе к ориентиру (по умолчанию остров Пасхи)
  function idszBestRoll(pin, ref = [-109.35, -27.12]) {
    let best = { roll: 0, d: Infinity }
    for (let r = 0; r < 72; r += 0.25) { const g = idsz(pin, r); for (const v of g.ico.slice(1)) { const d = dist(v.ll, ref); if (d < best.d) best = { roll: r, d } } }
    return best
  }

  root.GEO = { R, PHI, rad, deg, norm360, norm180, axisDiff, dirDiff, dist, bearing, dest, xtrack, circlePath, gcPath, splitDateline, antipode, droot, dmsLat, dmsLon, RATIOS, ANGLES, matchRatio, matchAngle, sunCoords, subsolar, sunPos, riseAz, skyEvents, sunDatesForAz, solsticeOf, terminator, analyzeRing, minRect, triangle, findPatterns, baseline, bucket, clusterize, idsz, idszBestRoll, EPS }
})(typeof self !== 'undefined' ? self : globalThis)

// ---------- ритм меридианов и параллелей: широкие полосы, «торы», шаги ----------
;(function (G) {
  'use strict'
  // pts: [{id, ll, cl}] — места; key 0 = долгота (меридианы), 1 = широта (параллели)
  function rhythmLines(pts, o = {}) {
    const key = o.key || 0, tol = o.tol ?? 0.5, minN = o.minN ?? 3, minSpan = o.minSpan ?? 300
    if (pts.some(p => p.cl == null)) G.clusterize(pts)
    // одно «место» = одна точка (первая встреченная)
    const reps = [], seen = new Set()
    for (const p of pts) if (!seen.has(p.cl)) { seen.add(p.cl); reps.push(p) }
    const s = reps.slice().sort((a, b) => a.ll[key] - b.ll[key])
    const cand = []
    for (const p of s) {
      const x = p.ll[key], mem = s.filter(q => Math.abs(q.ll[key] - x) <= tol)
      if (mem.length < minN) continue
      let span = 0
      for (let i = 0; i < mem.length; i++) for (let j = i + 1; j < mem.length; j++) span = Math.max(span, G.dist(mem[i].ll, mem[j].ll))
      if (span < minSpan) continue
      const c = mem.reduce((t, q) => t + q.ll[key], 0) / mem.length
      cand.push({ c, n: mem.length, ids: mem.map(q => q.id), span, spread: Math.max(...mem.map(q => Math.abs(q.ll[key] - c))) })
    }
    cand.sort((a, b) => b.n - a.n || a.spread - b.spread)
    const lines = []
    for (const c of cand) if (!lines.some(l => Math.abs(l.c - c.c) < tol * 1.2)) lines.push(c)
    return lines.sort((a, b) => a.c - b.c)
  }
  function rhythmFind(lines, o = {}) {
    const tol = o.tol ?? 0.5, out = []
    // торы: левая — центр — правая на равном расстоянии
    for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) for (let k = j + 1; k < lines.length; k++) {
      const L = lines[i], C = lines[j], Rr = lines[k], a = C.c - L.c, b = Rr.c - C.c
      if (a < 1.5 || b < 1.5 || a > 20 || b > 20) continue
      const err = Math.abs(a - b)
      if (err <= tol) out.push({ type: 'torus', lines: [L, C, Rr], half: (a + b) / 2, err, n: L.n + C.n + Rr.n, score: L.n + C.n * 1.5 + Rr.n - err * 2 })
    }
    // ровный шаг: 4+ линий через равные промежутки
    for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
      const step = lines[j].c - lines[i].c
      if (step < 1.5 || step > 25) continue
      const seq = [lines[i], lines[j]]
      let next = lines[j].c + step
      for (;;) { const m = lines.find(l => Math.abs(l.c - next) <= tol); if (!m) break; seq.push(m); next = m.c + step }
      if (seq.length >= 4) out.push({ type: 'step', lines: seq, step, err: 0, n: seq.reduce((t, l) => t + l.n, 0), score: seq.length * 3 + seq.reduce((t, l) => t + l.n, 0) * 0.3 })
    }
    // золотое деление: три линии, отрезки в φ
    for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) for (let k = j + 1; k < lines.length; k++) {
      const a = lines[j].c - lines[i].c, b = lines[k].c - lines[j].c
      if (a < 1 || b < 1 || a + b > 40) continue
      const r = Math.max(a, b) / Math.min(a, b)
      if (Math.abs(r - G.PHI) / G.PHI < 0.02) out.push({ type: 'gold', lines: [lines[i], lines[j], lines[k]], ratio: r, n: lines[i].n + lines[j].n + lines[k].n, score: (lines[i].n + lines[j].n + lines[k].n) * 0.6 })
    }
    // убираем вложенные шаги
    return out.sort((a, b) => b.score - a.score)
  }
  // сколько таких линий и торов дал бы «перемешанный» мир
  function rhythmBaseline(pts, o = {}, runs = 20, seed = 7) {
    let s = seed
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
    if (pts.some(p => p.cl == null)) G.clusterize(pts)
    const t = { lines: 0, torus: 0, step: 0, gold: 0, maxN: 0 }
    for (let r = 0; r < runs; r++) {
      const mv = new Map()
      for (const p of pts) if (!mv.has(p.cl)) mv.set(p.cl, [rnd() * 360, 150 + rnd() * 450])
      const fake = pts.map(p => { const [b, km] = mv.get(p.cl); return { id: p.id, cl: p.cl, ll: G.dest(p.ll, b, km) } })
      const L = rhythmLines(fake, o), F = rhythmFind(L, o)
      t.lines += L.length; t.maxN += Math.max(0, ...L.map(l => l.n))
      for (const f of F) t[f.type]++
    }
    for (const k in t) t[k] /= runs
    return t
  }
  // полосы вокруг центральной линии
  function bandMembers(objs, key, center, offsets, tol) {
    const out = []
    for (const off of [0, ...offsets.flatMap(o => [-o, o])]) {
      const line = center + off
      const mem = objs.map(d => ({ d, dv: key === 0 ? G.norm180(d.ll[0] - line) : d.ll[1] - line })).filter(m => Math.abs(m.dv) <= tol).sort((a, b) => Math.abs(a.dv) - Math.abs(b.dv))
      out.push({ off, line, mem })
    }
    return out
  }
  // проверка сетки ИДСЗ: сколько объектов ближе R км к узлу против случайно повёрнутой сетки
  function idszTest(objs, grid, R = 400, runs = 60, seed = 3) {
    const nodes = g => [...g.ico, ...g.dod, ...g.mid]
    const count = g => { const N = nodes(g); return objs.filter(o => N.some(v => G.dist(o.ll, v.ll) <= R)).length }
    const real = count(grid)
    let s = seed, sum = 0, ge = 0
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
    for (let r = 0; r < runs; r++) {
      const pin = [rnd() * 360 - 180, G.deg(Math.asin(2 * rnd() - 1))], g = G.idsz(pin, rnd() * 72), c = count(g)
      sum += c; if (c >= real) ge++
    }
    return { real, exp: sum / runs, p: (ge + 1) / (runs + 1), R }
  }
  Object.assign(G, { rhythmLines, rhythmFind, rhythmBaseline, bandMembers, idszTest })
})(typeof self !== 'undefined' ? self.GEO : globalThis.GEO)

// ---------- пакеты: звёзды, кресты, прямоугольники, круги ----------
;(function (G) {
  'use strict'
  const reps = pts => { if (pts.some(p => p.cl == null)) G.clusterize(pts); const s = new Set(), r = []; for (const p of pts) if (!s.has(p.cl)) { s.add(p.cl); r.push(p) } return r }
  const toV = ([lon, lat]) => { const l = G.rad(lon), p = G.rad(lat); return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)] }
  const fromV = v => { const n = Math.hypot(...v); return [G.deg(Math.atan2(v[1], v[0])), G.deg(Math.asin(v[2] / n))] }
  // прямоугольники и квадраты: две диагонали с общей серединой и равной длиной
  function rects(pts, o = {}) {
    const P = o.raw ? pts : reps(pts), minL = o.minL ?? 60, maxL = o.maxL ?? 4500, rel = o.rel ?? 0.012, minTol = o.minTol ?? 3
    const pairs = []
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const L = G.dist(P[i].ll, P[j].ll); if (L < minL || L > maxL) continue
      const a = toV(P[i].ll), b = toV(P[j].ll), m = fromV([a[0] + b[0], a[1] + b[1], a[2] + b[2]])
      const g = o.grid || 2
      pairs.push({ i, j, L, m, ky: Math.round(m[1] / g), kx: Math.round(m[0] / g) })
    }
    const buck = new Map(); for (const p of pairs) { const k = p.ky + ':' + p.kx; if (!buck.has(k)) buck.set(k, []); buck.get(k).push(p) }
    const out = [], seen = new Set()
    for (const p of pairs) {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) for (const q of buck.get((p.ky + dy) + ':' + (p.kx + dx)) || []) {
        if (q === p || q.i === p.i || q.i === p.j || q.j === p.i || q.j === p.j) continue
        const tol = Math.max(minTol, p.L * rel)
        if (Math.abs(p.L - q.L) > tol) continue
        if (G.dist(p.m, q.m) > tol) continue
        const ids = [p.i, q.i, p.j, q.j], sig = ids.slice().sort((a, b) => a - b).join('-')
        if (seen.has(sig)) continue
        seen.add(sig)
        const cross = G.axisDiff(G.bearing(p.m, P[p.i].ll), G.bearing(q.m, P[q.i].ll))
        if (cross < 25) continue // вырожденный, почти отрезок
        const sq = Math.abs(cross - 90) <= 1.5
        const sides = [0, 1, 2, 3].map(k => G.dist(P[ids[k]].ll, P[ids[(k + 1) % 4]].ll))
        const ratio = Math.max(sides[0], sides[1]) / Math.min(sides[0], sides[1]), rm = G.matchRatio(ratio, 0.02)
        out.push({ kind: sq ? 'square' : 'rect', ids: ids.map(k => P[k].id), L: p.L, sides, ratio, rm: rm && rm.k, cross, err: Math.max(Math.abs(p.L - q.L), G.dist(p.m, q.m)) / p.L, score: (sq ? 9 : 6) + (rm && rm.k !== '1:1' ? 3 : 0) + Math.log10(p.L) })
      }
    }
    return out.sort((a, b) => b.score - a.score)
  }
  // круги: 4+ мест на равном расстоянии от центра
  function circles(pts, o = {}) {
    const P = o.raw ? pts : reps(pts), rel = o.rel ?? 0.006, minR = o.minR ?? 100, maxR = o.maxR ?? 5000, minN = o.minN ?? 4, minTol = o.minTol ?? 1.5
    const out = []
    for (const c of P) {
      const ds = P.filter(q => q !== c).map(q => ({ q, d: G.dist(c.ll, q.ll) })).filter(x => x.d >= minR && x.d <= maxR).sort((a, b) => a.d - b.d)
      for (let i = 0; i < ds.length; i++) {
        const tol = Math.max(minTol, ds[i].d * rel), grp = [ds[i]]
        for (let j = i + 1; j < ds.length && ds[j].d - ds[i].d <= tol; j++) grp.push(ds[j])
        if (grp.length < minN) continue
        const b = grp.map(x => G.bearing(c.ll, x.q.ll)).sort((x, y) => x - y)
        let gap = 360 - b[b.length - 1] + b[0]; for (let k = 1; k < b.length; k++) gap = Math.max(gap, b[k] - b[k - 1])
        if (360 - gap < 120) continue // точки должны лежать по разные стороны от центра
        const R = grp.reduce((t, x) => t + x.d, 0) / grp.length
        if (out.some(z => z.center === c.id && grp.every(x => z.ids.includes(x.q.id)))) continue
        out.push({ kind: 'circle', center: c.id, ids: grp.map(x => x.q.id), R, spread: grp[grp.length - 1].d - grp[0].d, cover: 360 - gap, score: grp.length * 3 + (360 - gap) / 60 })
        i += grp.length - 1
      }
    }
    return out.sort((a, b) => b.score - a.score)
  }
  // звёзды и кресты: через одно место проходят несколько найденных линий
  function stars(found, llOf) {
    const by = new Map()
    for (const f of found) if (f.type === 'line' && (f.k || f.ids.length) >= 4) for (const id of f.ids) { if (!by.has(id)) by.set(id, []); by.get(id).push(f) }
    const out = []
    for (const [id, ls] of by) {
      if (ls.length < 2) continue
      const hub = llOf(id)
      const rays = ls.map(l => { const far = l.ids.filter(x => x !== id).map(x => ({ x, d: G.dist(hub, llOf(x)) })).sort((a, b) => b.d - a.d)[0]; return { az: G.bearing(hub, llOf(far.x)) } })
      const angs = []
      for (let i = 0; i < rays.length; i++) for (let j = i + 1; j < rays.length; j++) { const a = G.axisDiff(rays[i].az, rays[j].az); angs.push({ a, m: G.matchAngle(a, 1.5) }) }
      const cross = angs.some(x => Math.abs(x.a - 90) <= 2)
      if (ls.length < 3 && !cross) continue
      out.push({ kind: ls.length >= 3 ? 'star' : 'cross', hub: id, lines: ls, rays: rays.map(r => r.az), angs, cross, score: ls.length * 4 + angs.filter(x => x.m).length * 2 + (cross ? 3 : 0) })
    }
    return out.sort((a, b) => b.score - a.score)
  }
  function packStats(pts, found, o = {}) {
    const ll = new Map(pts.map(p => [p.id, p.ll]))
    return { rects: rects(pts, o.rect), circles: circles(pts, o.circle), stars: stars(found, id => ll.get(id)) }
  }
  function packBaseline(pts, opts = {}, runs = 8, seed = 11, onP) {
    let s = seed
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
    if (pts.some(p => p.cl == null)) G.clusterize(pts)
    const t = { rect: 0, square: 0, circle: 0, star: 0, cross: 0, line4: 0, mer: 0, tri: 0 }
    for (let r = 0; r < runs; r++) {
      const mv = new Map()
      for (const p of pts) if (!mv.has(p.cl)) mv.set(p.cl, [rnd() * 360, 150 + rnd() * 450])
      const fake = pts.map(p => { const [b, km] = mv.get(p.cl); return { id: p.id, cl: p.cl, ll: G.dest(p.ll, b, km) } })
      const f = G.findPatterns(fake, opts), st = packStats(fake, f)
      for (const x of [...st.rects, ...st.circles, ...st.stars]) t[x.kind]++
      for (const x of f) { const b = G.bucket(x); t[b] = (t[b] || 0) + 1; t[x.type] = (t[x.type] || 0) + 1; if (x.type === 'line' && x.k >= 4) t.line4++ }
      if (onP) onP((r + 1) / runs)
    }
    for (const k in t) t[k] /= runs
    return t
  }
  // ночь: полигон по линии терминатора, замкнутый через тёмный полюс (без рваных полос на глобусе)
  function nightPoly(date) {
    const ss = G.subsolar(date), dec = Math.abs(ss[1]) < 0.05 ? (ss[1] < 0 ? -0.05 : 0.05) : ss[1]
    const ring = []
    for (let lon = -180; lon <= 180; lon += 2) ring.push([lon, G.deg(Math.atan(-Math.cos(G.rad(lon - ss[0])) / Math.tan(G.rad(dec))))])
    const pole = dec > 0 ? -89.9 : 89.9
    ring.push([180, pole], [-180, pole], ring[0])
    return ring
  }
  Object.assign(G, { rects, circles, stars, packStats, packBaseline, nightPoly })
})(typeof self !== 'undefined' ? self.GEO : globalThis.GEO)

// ---------- Луна: фазы, положение, затмения, циклы (Меёс, гл. 47 и 49) ----------
;(function (G) {
  'use strict'
  const r = G.rad, d = G.deg, n360 = G.norm360
  const JD = dt => dt.getTime() / 86400000 + 2440587.5, fromJD = j => new Date((j - 2440587.5) * 86400000)
  const SYN = 29.530588861, SID = 27.321661, DRA = 27.212221, ANO = 27.554550, TROP = 365.24219
  // момент фазы: q = 0 новолуние, 0.25 первая четверть, 0.5 полнолуние, 0.75 последняя
  function phaseJDE(k) {
    const T = k / 1236.85, E = 1 - 0.002516 * T - 0.0000074 * T * T
    let J = 2451550.09766 + SYN * k + 0.00015437 * T * T - 0.00000015 * T ** 3 + 0.00000000073 * T ** 4
    const M = r(2.5534 + 29.1053567 * k - 0.0000014 * T * T), Mp = r(201.5643 + 385.81693528 * k + 0.0107582 * T * T + 0.00001238 * T ** 3), F = r(160.7108 + 390.67050284 * k - 0.0016118 * T * T), Om = r(124.7746 - 1.56375588 * k + 0.0020672 * T * T)
    const q = ((k % 1) + 1) % 1, s = Math.sin, c = Math.cos
    if (q < 0.01 || q > 0.99) J += -0.4072 * s(Mp) + 0.17241 * E * s(M) + 0.01608 * s(2 * Mp) + 0.01039 * s(2 * F) + 0.00739 * E * s(Mp - M) - 0.00514 * E * s(Mp + M) + 0.00208 * E * E * s(2 * M) - 0.00111 * s(Mp - 2 * F) - 0.00057 * s(Mp + 2 * F) + 0.00056 * E * s(2 * Mp + M) - 0.00042 * s(3 * Mp) + 0.00042 * E * s(M + 2 * F) + 0.00038 * E * s(M - 2 * F) - 0.00024 * E * s(2 * Mp - M) - 0.00017 * s(Om)
    else if (Math.abs(q - 0.5) < 0.01) J += -0.40614 * s(Mp) + 0.17302 * E * s(M) + 0.01614 * s(2 * Mp) + 0.01043 * s(2 * F) + 0.00734 * E * s(Mp - M) - 0.00515 * E * s(Mp + M) + 0.00209 * E * E * s(2 * M) - 0.00111 * s(Mp - 2 * F) - 0.00057 * s(Mp + 2 * F) + 0.00056 * E * s(2 * Mp + M) - 0.00042 * s(3 * Mp) + 0.00042 * E * s(M + 2 * F) + 0.00038 * E * s(M - 2 * F) - 0.00024 * E * s(2 * Mp - M) - 0.00017 * s(Om)
    else {
      J += -0.62801 * s(Mp) + 0.17172 * E * s(M) - 0.01183 * E * s(Mp + M) + 0.00862 * s(2 * Mp) + 0.00804 * s(2 * F) + 0.00454 * E * s(Mp - M) + 0.00204 * E * E * s(2 * M) - 0.0018 * s(Mp - 2 * F) - 0.0007 * s(Mp + 2 * F) - 0.0004 * s(3 * Mp) - 0.00034 * E * s(2 * Mp - M)
      const W = 0.00306 - 0.00038 * E * c(M) + 0.00026 * c(Mp) - 0.00002 * c(Mp - M) + 0.00002 * c(Mp + M) + 0.00002 * c(2 * F)
      J += q < 0.5 ? W : -W
    }
    return { jde: J - 0.0008, F: d(F), q } // −ΔT ≈ 69 с
  }
  const PH = ['Новолуние', 'Первая четверть', 'Полнолуние', 'Последняя четверть']
  function phases(from, to) { // все главные фазы между датами
    const out = [], y0 = from.getUTCFullYear() + from.getUTCMonth() / 12
    let k = Math.floor((y0 - 2000) * 12.3685) - 1
    for (;; k += 0.25) {
      const p = phaseJDE(Math.round(k * 4) / 4), dt = fromJD(p.jde)
      if (dt > to) break
      if (dt >= from) {
        const qi = Math.round(p.q * 4) % 4, sf = Math.abs(Math.sin(r(p.F)))
        // близость к узлу: порог 0,28 проверен по затмениям 2024–2027
        const ecl = (qi === 0 || qi === 2) && sf < 0.28 ? (qi === 0 ? 'солнечное затмение' : sf > 0.2 ? 'лунное затмение (полутеневое)' : 'лунное затмение') : null
        out.push({ q: qi, name: PH[qi], date: dt, ecl })
      }
    }
    return out
  }
  function moon(date) { // положение Луны
    const T = (JD(date) - 2451545) / 36525
    const Lp = 218.3164477 + 481267.88123421 * T, D = r(297.8501921 + 445267.1114034 * T), M = r(357.5291092 + 35999.0502909 * T), Mp = r(134.9633964 + 477198.8675055 * T), F = r(93.272095 + 483202.0175233 * T)
    const s = Math.sin, c = Math.cos
    const lon = n360(Lp + 6.289 * s(Mp) + 1.274 * s(2 * D - Mp) + 0.658 * s(2 * D) + 0.214 * s(2 * Mp) - 0.186 * s(M) - 0.114 * s(2 * F) + 0.059 * s(2 * D - 2 * Mp) + 0.057 * s(2 * D - M - Mp) + 0.053 * s(2 * D + Mp) + 0.046 * s(2 * D - M) - 0.041 * s(M - Mp) - 0.035 * s(D) - 0.03 * s(M + Mp))
    const lat = 5.128 * s(F) + 0.281 * s(Mp + F) + 0.278 * s(Mp - F) + 0.173 * s(2 * D - F) + 0.055 * s(2 * D - Mp + F) - 0.046 * s(2 * D - Mp - F) + 0.033 * s(2 * D + F) + 0.017 * s(2 * Mp + F)
    const dist = 385001 - 20905 * c(Mp) - 3699 * c(2 * D - Mp) - 2956 * c(2 * D) - 570 * c(2 * Mp)
    const eps = r(23.4393 - 0.013 * T), L = r(lon), B = r(lat)
    const ra = d(Math.atan2(s(L) * c(eps) - Math.tan(B) * s(eps), c(L))), dec = d(Math.asin(s(B) * c(eps) + c(B) * s(eps) * s(L)))
    const gmst = n360(280.46061837 + 360.98564736629 * (JD(date) - 2451545))
    const i = 180 - d(D) - 6.289 * s(Mp) + 2.1 * s(M) - 1.274 * s(2 * D - Mp) - 0.658 * s(2 * D) - 0.214 * s(2 * Mp) - 0.11 * s(D)
    const elong = n360(d(D))
    return { lon, lat, dist, ra: n360(ra), dec, sub: [G.norm180(ra - gmst), dec], illum: (1 + Math.cos(r(i))) / 2, waxing: elong < 180, elong }
  }
  function moonPos(date, lat, lon) { // азимут/высота (с поправкой на параллакс)
    const m = moon(date), P = [lon, lat], dz = G.dist(P, m.sub) / G.R
    const alt = 90 - d(dz) - d(Math.asin(6378 / m.dist)) * Math.cos(r(90 - d(dz)) - Math.PI / 2 + Math.PI / 2)
    return { az: G.bearing(P, m.sub), alt: 90 - d(dz) - 0.95 * Math.sin(dz), m }
  }
  function age(date) { // возраст Луны в сутках от последнего новолуния
    const p = phases(new Date(date.getTime() - 32 * 864e5), date).filter(x => x.q === 0).pop()
    return p ? (date - p.date) / 864e5 : null
  }
  // моменты пересечения горизонта за сутки (шаг 4 минуты, уточнение пополам)
  function riseSet(day, fn, h0) {
    const t0 = new Date(day); t0.setHours(0, 0, 0, 0)
    const out = { rise: null, set: null }
    let prev = fn(t0) - h0
    for (let m = 4; m <= 1440; m += 4) {
      const t = new Date(t0.getTime() + m * 60000), v = fn(t) - h0
      if ((prev < 0) !== (v < 0)) {
        let a = t.getTime() - 240000, b = t.getTime()
        for (let k = 0; k < 12; k++) { const mid = (a + b) / 2; if ((fn(new Date(a)) - h0 < 0) !== (fn(new Date(mid)) - h0 < 0)) b = mid; else a = mid }
        const when = new Date((a + b) / 2)
        if (v > 0 && !out.rise) out.rise = when; if (v < 0 && !out.set) out.set = when
      }
      prev = v
    }
    return out
  }
  function sunLon(date) { // эклиптическая долгота Солнца
    const T = (JD(date) - 2451545) / 36525, L0 = 280.46646 + 36000.76983 * T, M = r(357.52911 + 35999.05029 * T)
    return n360(L0 + (1.914602 - 0.004817 * T) * Math.sin(M) + 0.019993 * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M) - 0.00569 - 0.00478 * Math.sin(r(125.04 - 1934.136 * T)))
  }
  function solarTerms(year) { // 8 точек колеса года: солнцестояния, равноденствия и середины между ними
    const names = { 0: 'Весеннее равноденствие', 45: 'Середина весны', 90: 'Летнее солнцестояние', 135: 'Середина лета', 180: 'Осеннее равноденствие', 225: 'Середина осени', 270: 'Зимнее солнцестояние', 315: 'Середина зимы' }
    const out = []
    for (const L of [315, 0, 45, 90, 135, 180, 225, 270]) {
      let a = Date.UTC(year, 0, 1) + (((L - 280) + 360) % 360) / 360 * 365.2422 * 864e5 - 20 * 864e5, b = a + 40 * 864e5
      const f = t => ((sunLon(new Date(t)) - L + 540) % 360) - 180
      for (let k = 0; k < 40; k++) { const m = (a + b) / 2; if (f(a) * f(m) <= 0) b = m; else a = m }
      out.push({ L, name: names[L], date: new Date((a + b) / 2) })
    }
    return out.sort((x, y) => x.date - y.date)
  }
  function nodeLon(date) { const T = (JD(date) - 2451545) / 36525; return n360(125.04452 - 1934.136261 * T) } // долгота восходящего узла
  function cycles(date) {
    const j = JD(date), ref = 2451550.1, a = age(date) ?? ((j - ref) % SYN + SYN) % SYN
    const om = nodeLon(date), sinceMajor = (((360 - om) % 360) / 360) * 18.6 // большое стояние — когда узел в 0°
    return [
      { k: 'syn', n: 'Синодический месяц', t: 'от новолуния до новолуния', len: SYN, pos: a },
      { k: 'sid', n: 'Сидерический месяц', t: 'Луна возвращается к той же звезде', len: SID, pos: ((j - 2451545 - 3.6) % SID + SID) % SID },
      { k: 'dra', n: 'Драконический месяц', t: 'от узла до узла — ритм затмений', len: DRA, pos: ((j - 2451550.1 - 1.5) % DRA + DRA) % DRA },
      { k: 'ano', n: 'Аномалистический месяц', t: 'от перигея до перигея — суперлуния', len: ANO, pos: ((j - 2451562.2) % ANO + ANO) % ANO },
      { k: 'node', n: 'Цикл узлов 18,6 года', t: 'лунные стояния: большое ≈ 2025, малое ≈ 2034', len: 18.6, pos: sinceMajor, unit: 'г' },
      { k: 'met', n: 'Цикл Метона 19 лет', t: '235 лунных месяцев = 19 лет: фазы снова в те же даты', len: 19, pos: (((date.getUTCFullYear() - 2014) % 19) + 19) % 19 + (date - new Date(Date.UTC(date.getUTCFullYear(), 0, 1))) / (365.25 * 864e5), unit: 'г' },
      { k: 'saros', n: 'Сарос 18 лет 11 дней', t: '223 синодических = 242 драконических = 239 аномалистических: затмения повторяются', len: 6585.32, pos: ((j - 2457988.3) % 6585.32 + 6585.32) % 6585.32 }
    ]
  }
  Object.assign(G, { phases, moon, moonPos, moonAge: age, riseSet, sunLon, solarTerms, nodeLon, cycles, SYN, SID, DRA, ANO, TROP, JD, fromJD })
})(typeof self !== 'undefined' ? self.GEO : globalThis.GEO)
