/* Мастерская Тишины — «Свет и радуга»: оптический стол.
   Непрерывная 2D-оптика: зеркала под любым углом, светоделитель, призма с дисперсией (закон Снеллиуса),
   полное внутреннее отражение, кольца-датчики и цветные кристаллы. */
(() => {
  const TAU = Math.PI * 2, D2R = Math.PI / 180
  const COLS = ['#ff3b30', '#ff9500', '#ffd60a', '#34c759', '#32ade6', '#3f5bff', '#af52de']
  const CNAME = ['красный', 'оранжевый', 'жёлтый', 'зелёный', 'голубой', 'синий', 'фиолетовый']
  const nOf = k => 1.48 + 0.03 * k
  const TW = 16, TH = 10
  const ITEM = {
    mir: { n: 'Зеркало', L: 1.4, d: 'Отражает луч: угол падения равен углу отражения. Поворачивай с точностью до градуса.' },
    spl: { n: 'Светоделитель', L: 1.2, d: 'Половину света пропускает, половину отражает. Из одного луча — два.' },
    pri: { n: 'Призма', s: 1.7, d: 'Стекло преломляет свет. Фиолетовый преломляется сильнее красного — белый луч раскладывается в радугу (Ньютон, 1666).' },
    src: { n: 'Источник', d: 'Фонарь с узким лучом.' },
    blk: { n: 'Стена', d: 'Поглощает свет.' },
    tgt: { n: 'Кристалл', d: 'Мишень: загорается, когда в неё попадает луч нужного цвета.' },
    ring: { n: 'Кольцо', d: 'Луч должен пройти сквозь кольцо — оно задаёт путь.' }
  }
  /* ---------- геометрия и трассировка ---------- */
  const segOf = it => { const a = it.a * D2R, h = (ITEM[it.t].L || 1) / 2; return [it.x - Math.cos(a) * h, it.y - Math.sin(a) * h, it.x + Math.cos(a) * h, it.y + Math.sin(a) * h] }
  const triOf = it => { const r = ITEM.pri.s / Math.sqrt(3); return [0, 1, 2].map(k => { const a = it.a * D2R - Math.PI / 2 + k * TAU / 3; return [it.x + Math.cos(a) * r, it.y + Math.sin(a) * r] }) }
  function inTri(P, x, y) { const s = (a, b, c) => (a[0] - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (a[1] - c[1]); const p = [x, y], d1 = s(p, P[0], P[1]), d2 = s(p, P[1], P[2]), d3 = s(p, P[2], P[0]); return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)) }
  function trace(items) {
    const segs = [], circ = []
    items.forEach(it => {
      if (it.t === 'mir' || it.t === 'spl') { const [x1, y1, x2, y2] = segOf(it); segs.push({ x1, y1, x2, y2, it }) }
      if (it.t === 'pri') { const P = triOf(it); it._P = P; for (let k = 0; k < 3; k++) segs.push({ x1: P[k][0], y1: P[k][1], x2: P[(k + 1) % 3][0], y2: P[(k + 1) % 3][1], it }) }
      if (it.t === 'blk') { const { x, y, w, h } = it; [[x, y, x + w, y], [x + w, y, x + w, y + h], [x + w, y + h, x, y + h], [x, y + h, x, y]].forEach(([x1, y1, x2, y2]) => segs.push({ x1, y1, x2, y2, it })) }
      if (it.t === 'tgt' || it.t === 'ring') circ.push(it)
    })
    const out = [], hits = new Map(), passes = new Map(), angles = []; let tir = 0
    const mark = (m, it, k) => { if (!m.has(it)) m.set(it, new Set()); m.get(it).add(k) }
    const st = []; items.filter(i => i.t === 'src').forEach(s => st.push({ x: s.x, y: s.y, dx: Math.cos(s.a * D2R), dy: Math.sin(s.a * D2R), k: s.col == null ? -1 : s.col, I: 1, d: 0, src: s }))
    let guard = 0
    while (st.length && guard++ < 900) {
      const r = st.pop(); if (r.d > 40 || r.I < 0.05) continue
      let best = 1e9, bs = null, bc = null
      segs.forEach(s => { if (s === r.from) return; const ex = s.x2 - s.x1, ey = s.y2 - s.y1, den = r.dx * ey - r.dy * ex; if (Math.abs(den) < 1e-12) return; const t = ((s.x1 - r.x) * ey - (s.y1 - r.y) * ex) / den, u = ((s.x1 - r.x) * r.dy - (s.y1 - r.y) * r.dx) / den; if (t > 1e-6 && u >= 0 && u <= 1 && t < best) { best = t; bs = s; bc = null } })
      const rp = []; circ.forEach(c => { const R = c.t === 'ring' ? .42 : (c.r || .45), fx = r.x - c.x, fy = r.y - c.y, b = fx * r.dx + fy * r.dy, cc = fx * fx + fy * fy - R * R, disc = b * b - cc; if (disc < 0) return; const t = -b - Math.sqrt(disc); if (t > 1e-6 && t < best) { if (c.t === 'ring') rp.push([t, c]); else { best = t; bc = c; bs = null } } })
      // стены стола
      const tw = Math.min(r.dx > 0 ? (TW - r.x) / r.dx : r.dx < 0 ? -r.x / r.dx : 1e9, r.dy > 0 ? (TH - r.y) / r.dy : r.dy < 0 ? -r.y / r.dy : 1e9)
      if (tw < best) { best = tw; bs = null; bc = null }
      rp.forEach(([t, c]) => { if (t < best) mark(passes, c, r.k) })
      const hx = r.x + r.dx * best, hy = r.y + r.dy * best
      out.push({ x1: r.x, y1: r.y, x2: hx, y2: hy, k: r.k, I: r.I })
      if (bc) { mark(hits, bc, r.k); continue }
      if (!bs) continue
      const it = bs.it; let nx = -(bs.y2 - bs.y1), ny = bs.x2 - bs.x1; const nl = Math.hypot(nx, ny); nx /= nl; ny /= nl
      if (nx * r.dx + ny * r.dy > 0) { nx = -nx; ny = -ny }
      const cosi = -(nx * r.dx + ny * r.dy)
      if (it.t === 'mir' || it.t === 'spl') {
        angles.push({ x: hx, y: hy, nx, ny, a: Math.acos(Math.min(1, cosi)) / D2R, k: r.k, it })
        const rx = r.dx + 2 * cosi * nx, ry = r.dy + 2 * cosi * ny
        st.push({ x: hx, y: hy, dx: rx, dy: ry, k: r.k, I: it.t === 'spl' ? r.I / 2 : r.I * .97, d: r.d + 1, from: bs })
        if (it.t === 'spl') st.push({ x: hx, y: hy, dx: r.dx, dy: r.dy, k: r.k, I: r.I / 2, d: r.d + 1, from: bs })
      } else if (it.t === 'pri') {
        const P = it._P, inside = inTri(P, hx - r.dx * 1e-4, hy - r.dy * 1e-4)
        const ks = r.k < 0 && !inside ? [0, 1, 2, 3, 4, 5, 6] : [r.k < 0 ? 3 : r.k]
        ks.forEach(k => {
          const n2 = nOf(k), eta = inside ? n2 : 1 / n2, kk = 1 - eta * eta * (1 - cosi * cosi)
          if (kk < 0) { tir++; st.push({ x: hx, y: hy, dx: r.dx + 2 * cosi * nx, dy: r.dy + 2 * cosi * ny, k, I: r.I * .95, d: r.d + 1, from: bs, tir: 1 }); return }
          const c2 = Math.sqrt(kk), tx = eta * r.dx + (eta * cosi - c2) * nx, ty = eta * r.dy + (eta * cosi - c2) * ny, tl = Math.hypot(tx, ty)
          st.push({ x: hx, y: hy, dx: tx / tl, dy: ty / tl, k, I: r.I * (r.k < 0 && !inside ? .9 : .95), d: r.d + 1, from: bs })
        })
      }
    }
    return { out, hits, passes, angles, tir }
  }
  function goalsOk(lv, items, T) {
    const res = lv.goals.map(g => {
      const it = items.find(i => i.id === g.id); if (!it) return false
      const m = (g.t === 'ring' ? T.passes : T.hits).get(it); if (!m) return false
      return g.col == null ? m.size > 0 : m.has(g.col) || (g.col === -1 && m.has(-1))
    })
    return res
  }
  /* ---------- уровни ---------- */
  const reflA = (din, dout) => { const nx = dout[0] - din[0], ny = dout[1] - din[1]; return (Math.atan2(ny, nx) / D2R + 90 + 360) % 180 }
  const dir = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [dx / l, dy / l] }
  // путь луча: источник → зеркала → цель; углы зеркал считаются сами
  function pathLevel(o) {
    const pts = o.path, src = { t: 'src', id: 'S', x: pts[0][0], y: pts[0][1], a: Math.atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0]) / D2R, col: o.col == null ? null : o.col, fixed: 1 }
    const mirrors = []
    for (let i = 1; i < pts.length - 1; i++) mirrors.push({ t: o.spl && o.spl.includes(i) ? 'spl' : 'mir', x: pts[i][0], y: pts[i][1], a: +reflA(dir(pts[i - 1], pts[i]), dir(pts[i], pts[i + 1])).toFixed(1) })
    const last = pts[pts.length - 1], items = [src, ...(o.extra || [])]
    const sol = []
    mirrors.forEach((m, i) => { if (o.fixedM && o.fixedM.includes(i)) items.push(Object.assign(m, { fixed: 1, rot: o.rotM && o.rotM.includes(i) ? 1 : 0, a: o.rotM && o.rotM.includes(i) ? (m.a + 47) % 180 : m.a, sa: m.a, id: 'M' + i })); else sol.push(m) })
    items.push({ t: 'tgt', id: 'T', x: last[0], y: last[1], fixed: 1, col: o.tcol == null ? null : o.tcol })
    ;(o.rings || []).forEach((p, i) => items.push({ t: 'ring', id: 'R' + i, x: p[0], y: p[1], fixed: 1 }))
    const goals = [{ t: 'tgt', id: 'T', col: o.tcol, txt: o.tcol != null ? 'Кристалл: ' + CNAME[o.tcol] + ' свет' : 'Луч в кристалле' }].concat((o.rings || []).map((_, i) => ({ t: 'ring', id: 'R' + i, txt: 'Кольцо ' + (i + 1) })))
    ;(o.more || []).forEach(g => goals.push(g))
    return Object.assign({ items, sol, goals }, o)
  }
  const mid = (a, b, k = .5) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
  const PHI = (1 + Math.sqrt(5)) / 2
  const OL = []
  OL.push(pathLevel({ id: 'o1', t: 'Поверни зеркало', path: [[1.5, 7], [8, 7], [8, 1.8]], fixedM: [0], rotM: [0], extra: [{ t: 'blk', x: 10.5, y: 5.5, w: .6, h: 3 }],
    story: 'В моей лаборатории свет — главный инструмент. Начнём с простого: поверни зеркало, чтобы луч попал в кристалл.', intro: 'Нажми на зеркало и поворачивай: кнопками ±1° и ±15° или потяни за круглую ручку. Следи за углом падения — он подписан у точки отражения.', hint: 'Зеркалу нужен угол 45°: луч идёт вправо, а должен уйти вверх.' }))
  OL.push(pathLevel({ id: 'o2', t: 'Угол 38°', path: [[1.5, 2], [7.5, 6.6], [9.29, 2.47]], fixedM: [0], rotM: [0], extra: [{ t: 'blk', x: 11, y: 0, w: .6, h: 6 }],
    story: 'Закон отражения знали ещё в Древней Греции: угол падения равен углу отражения. Проверим на деле.', intro: 'Поверни зеркало так, чтобы луч обогнул стену и попал в кристалл. Посмотри, какой угол падения получился.', hint: 'Угол падения здесь около 38°. Отражённый луч уходит под тем же углом к нормали.' }))
  OL.push(pathLevel({ id: 'o3', t: 'Перископ', path: [[1.5, 8], [4, 8], [4, 2], [13.5, 2]], extra: [{ t: 'blk', x: 6, y: 4, w: .7, h: 6 }],
    story: 'Подводная лодка смотрит над водой двумя зеркалами. Построй перископ.', intro: 'Поставь два зеркала: первое поднимет луч вверх, второе направит его вправо, над стеной.', hint: 'Зеркала в точки (4; 8) и (4; 2), оба под 45° — «/».' }))
  { const A = [4, 8], B = [12, 8], C = [8, 8 - 4 * Math.sqrt(3)]
    OL.push(pathLevel({ id: 'o4', t: 'Треугольник света', path: [[1, 8], A, C, B, [14.8, 8.9]], rings: [mid(A, C), mid(C, B)],
      story: 'Три зеркала — и свет рисует равносторонний треугольник. Самую устойчивую фигуру природы.', intro: 'Проведи луч через оба кольца: от первого зеркала вверх к вершине, оттуда вниз ко второму основанию — и в кристалл.', hint: 'Зеркала в вершинах треугольника: (4; 8), (8; 1,07), (12; 8).' })) }
  OL.push(pathLevel({ id: 'o5', t: 'Золотой угол', path: [[1.5, 5], [6, 5], [7.37, 1.24], [2.21, 5.97]],
    story: 'Подсолнух раскладывает семена под углом 137,5° — золотым углом. Поверни луч на тот же угол.', intro: 'Два зеркала. Луч должен повернуть в сумме на 137,5° — и попасть в кристалл слева внизу.', hint: 'Первое зеркало в (6; 5), второе — выше и правее, примерно (7,4; 1,2). Луч вернётся влево-вниз.' }))
  OL.push(pathLevel({ id: 'o6', t: 'Один луч — две цели', path: [[1.5, 5], [7, 5], [7, 1.5]], spl: [1], extra: [{ t: 'tgt', id: 'T2', x: 14.5, y: 5, fixed: 1 }], more: [{ t: 'tgt', id: 'T2', txt: 'Второй кристалл' }],
    story: 'Свет можно поделить, не уменьшая чуда.', intro: 'Светоделитель отражает половину луча, а половину пропускает. Поставь его так, чтобы попасть в оба кристалла.', hint: 'Делитель в (7; 5) под 45°.' }))
  { const a = 1, P0 = [1, 8.5], P1 = [6.5, 8.5], P2 = [6.5, 8.5 - 5.5 / PHI], P3 = [6.5 + 5.5 / PHI / PHI, 8.5 - 5.5 / PHI]
    OL.push(pathLevel({ id: 'o7', t: 'Золотое сечение', path: [P0, P1, P2, P3, [P3[0], 9.5]], rings: [mid(P1, P2), mid(P2, P3)],
      story: 'Каждый следующий отрезок луча короче предыдущего в φ = 1,618 раза. Так растёт раковина наутилуса.', intro: 'Луч идёт ломаной: 5,5 → 3,4 → 2,1 — каждый отрезок в 1,618 раза короче. Кольца отмечают путь.', hint: 'Зеркала: (6,5; 8,5), (6,5; 5,1), (8,6; 5,1).' })) }
  // призмы: мишени ставятся по реальным лучам эталонного решения
  function prismLevel(o) {
    const items = [{ t: 'src', id: 'S', x: o.src[0], y: o.src[1], a: o.srcA || 0, col: o.srcCol == null ? null : o.srcCol, fixed: 1 }, ...(o.fixedItems || [])]
    const sol = o.sol
    sol.forEach(s => { if (s.onRay) { const T0 = trace(items), segs = T0.out.filter(q => q.k === s.onRay.col), q = segs[1] || segs[0], L = Math.hypot(q.x2 - q.x1, q.y2 - q.y1); s.x = +(q.x1 + (q.x2 - q.x1) / L * s.onRay.d).toFixed(2); s.y = +(q.y1 + (q.y2 - q.y1) / L * s.onRay.d).toFixed(2); delete s.onRay } })
    const all = items.concat(sol.map(s => Object.assign({}, s)))
    const T = trace(all)
    const goals = []
    o.targets.forEach((tg, i) => {
      const segs = T.out.filter(s => s.k === tg.col), seg = segs[tg.seg != null ? tg.seg : segs.length - 1]
      if (!seg) throw new Error('луч ' + tg.col + ' ' + o.id)
      const L = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1), d = Math.min(tg.d || L * .8, L - .6)
      const id = 'T' + i; items.push({ t: 'tgt', id, x: seg.x1 + (seg.x2 - seg.x1) / L * d, y: seg.y1 + (seg.y2 - seg.y1) / L * d, fixed: 1, col: tg.col, r: o.tr })
      goals.push({ t: 'tgt', id, col: tg.col, txt: 'Кристалл: ' + CNAME[tg.col] })
    })
    return Object.assign({ items, goals }, o)
  }
  OL.push(prismLevel({ id: 'o8', t: 'Радуга', src: [1.5, 6.5], srcA: -20, sol: [{ t: 'pri', x: 6, y: 5, a: 0 }], targets: [{ col: 0, d: 7 }, { col: 6, d: 7 }],
    story: 'Ньютон в 1666 году затемнил комнату и пустил луч в призму. Белый свет оказался смесью цветов.', intro: 'Поставь призму на пути белого луча. Красный преломляется слабее всех, фиолетовый — сильнее. Попади в оба кристалла.', hint: 'Призма в (6; 5), острием вверх (0°).' }))
  OL.push(prismLevel({ id: 'o9', t: 'Зелёный ключ', src: [1.5, 6.5], srcA: -20, fixedItems: [{ t: 'pri', id: 'P', x: 6, y: 5, a: 0, fixed: 1 }], sol: [{ t: 'mir', onRay: { col: 3, d: 3.2 }, a: 110 }], targets: [{ col: 3, d: 3.5 }],
    story: 'Замок открывается только зелёным светом. Призма уже разложила луч — выбери нужный цвет зеркалом.', intro: 'Поймай зелёный луч зеркалом и отправь его в зелёный кристалл.', hint: 'Зеркало прямо на зелёном луче, в трёх клетках за призмой, угол около 110°: зелёный уйдёт вверх.' }))
  OL.push(prismLevel({ id: 'o10', t: 'Полное отражение', src: [1.5, 3], fixedItems: [{ t: 'blk', x: 10, y: 0, w: .6, h: 6.2 }], sol: [{ t: 'pri', x: 7.5, y: 3.4, a: 0 }], targets: [{ col: 3, d: 4.5 }], srcCol: 3,
    story: 'Если свет падает на границу стекла слишком полого, он не выходит наружу, а отражается целиком. На этом работает оптоволокно.', intro: 'Стена справа не пропустит свет. Используй призму как зеркало: зелёный луч отразится внутри стекла и развернётся к кристаллу внизу.', hint: 'Призма в (7,5; 3,4) острием вверх: луч отразится от внутренней грани и уйдёт вниз-назад.' }))
  OL.push(prismLevel({ id: 'o11', t: 'Семь цветов', src: [1.5, 6.5], srcA: -20, sol: [{ t: 'pri', x: 5.5, y: 5, a: 0 }], targets: [0, 1, 2, 3, 4, 5, 6].map(k => ({ col: k, d: 9.5 })), tr: .2,
    story: 'Каждый охотник желает знать, где сидит фазан. Семь цветов — семь кристаллов.', intro: 'Разложи белый свет так, чтобы все семь кристаллов загорелись своими цветами.', hint: 'Призма в (5,5; 5), острием вверх.' }))
  OL.push(pathLevel({ id: 'o12', t: 'Звезда', path: [[1, 9], [3, 2], [8, 8.5], [13, 2], [15, 9]], rings: [[5.5, 5.25], [10.5, 5.25]], extra: [{ t: 'blk', x: 5, y: 8.8, w: 6, h: .6 }],
    story: 'Последний опыт: луч должен нарисовать корону — три зеркала, две вершины вверху, одна внизу.', intro: 'Пройди через оба кольца и попади в кристалл в правом нижнем углу.', hint: 'Зеркала в (3; 2), (8; 8,5), (13; 2).' }))
  // особые источники
  OL.forEach(l => { if (l.srcCol != null) l.items.find(i => i.t === 'src').col = l.srcCol })
  // зеркало o9: подбираем угол, чтобы зелёный попал — делаем это расчётом
  OL.forEach((l, i) => { l.n = i + 1; l.par = (l.sol || []).length; l.inv = {}; (l.sol || []).forEach(s => { l.inv[s.t] = (l.inv[s.t] || 0) + 1 }) })
  window.M_OPTICS = { trace, goalsOk, OL, ITEM, COLS, CNAME, TW, TH, triOf, segOf }
})()
