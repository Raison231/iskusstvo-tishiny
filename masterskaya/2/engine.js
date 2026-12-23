/* Мастерская Тишины — движок: геометрия доски, цепи (узловой анализ), тепло, огонь, свет, механика, ротор, катушка Тесла. */
(() => {
  'use strict'
  const P = window.M_PARTS
  const TAU = Math.PI * 2
  const wrapPi = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI }

  /* ---------- геометрия ---------- */
  const dims = p => { const d = P[p.type]; return p.r % 2 ? { W: d.h, H: d.w } : { W: d.w, H: d.h } }
  function toW(p, u, v) {
    const d = P[p.type], { W, H } = dims(p), cx = p.x + W / 2, cy = p.y + H / 2, du = u - d.w / 2, dv = v - d.h / 2
    switch (p.r & 3) { case 0: return [cx + du, cy + dv]; case 1: return [cx - dv, cy + du]; case 2: return [cx - du, cy - dv]; default: return [cx + dv, cy - du] }
  }
  const cellsOf = p => { const { W, H } = dims(p), c = []; for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) c.push([p.x + i, p.y + j]); return c }
  const termW = (p, k) => toW(p, ...P[p.type].T[k])
  const center = p => { const { W, H } = dims(p); return [p.x + W / 2, p.y + H / 2] }
  function touching(a, b) { // касаются ли две детали гранями
    const A = dims(a), B = dims(b)
    const ox = Math.min(a.x + A.W, b.x + B.W) - Math.max(a.x, b.x), oy = Math.min(a.y + A.H, b.y + B.H) - Math.max(a.y, b.y)
    return (ox === 0 && oy > 0) || (oy === 0 && ox > 0)
  }
  function near(a, b, d = 1) { const A = dims(a), B = dims(b); const dx = Math.max(a.x - (b.x + B.W), b.x - (a.x + A.W), 0), dy = Math.max(a.y - (b.y + B.H), b.y - (a.y + A.H), 0); return Math.max(dx, dy) <= d - 1 + 1e-9 && !(dx === 0 && dy === 0 && overlap(a, b)) }
  function overlap(a, b) { const A = dims(a), B = dims(b); return a.x < b.x + B.W && b.x < a.x + A.W && a.y < b.y + B.H && b.y < a.y + A.H }

  // сегменты столкновений в локальных координатах детали
  const SEG = {
    block: [[.04, .04, .96, .04], [.96, .04, .96, .96], [.96, .96, .04, .96], [.04, .96, .04, .04]],
    shelf: [[0, .82, 1, .82], [0, .92, 1, .92]],
    ramp: [[0, .02, 1, .98]],
    basket: [[.1, .25, .1, .94], [.1, .94, .9, .94], [.9, .94, .9, .25]],
    button: [[.08, .8, .92, .8]],
    trapdoor: [[0, .9, 1, .9]],
    spring: [[.06, .42, .94, .42], [.94, .42, .94, .96], [.06, .96, .06, .42]],
    vessel: [[.1, .2, .1, .94], [.1, .94, .9, .94], [.9, .94, .9, .2]],
    pot: [[.18, .55, .26, .95], [.26, .95, .74, .95], [.74, .95, .82, .55]],
    kettle: [[.12, .3, .16, .9], [.16, .9, .84, .9], [.84, .9, .88, .3]],
    table: [[0, .18, 3, .18], [.15, .18, .15, 1], [2.85, .18, 2.85, 1]],
    tree: [[.05, 1.05, .55, .72], [.55, .72, 1.45, .72], [1.45, .72, 1.95, 1.05], [1, 1.2, 1, 3]]
  }
  const SOLID = new Set(['battery', 'solar', 'lamp', 'led', 'resistor', 'switch', 'photo', 'thermo', 'hall', 'buzzer', 'heater', 'capacitor', 'inductor', 'coil', 'motor', 'generator', 'fan', 'sparkgap', 'nst', 'tcap', 'firework', 'sun', 'laser', 'peltier', 'relay', 'mirror', 'splitter', 'tap', 'valve', 'earth', 'rod'])
  const box = (a, b) => [[a, a, b, a], [b, a, b, b], [b, b, a, b], [a, b, a, a]]

  /* ---------- сеть проводов ---------- */
  function nets(parts, wires) {
    const par = {}, f = k => { while (par[k] !== k) { par[k] = par[par[k]]; k = par[k] } return k }
    parts.forEach(p => P[p.type].T.forEach((_, k) => { const key = p.uid + ':' + k; par[key] = key }))
    wires.forEach(w => { const a = w.a + ':' + w.ta, b = w.b + ':' + w.tb; if (par[a] && par[b]) par[f(a)] = f(b) })
    const idx = {}, map = {}; let n = 0
    Object.keys(par).forEach(k => { const r = f(k); if (!(r in idx)) idx[r] = n++; map[k] = idx[r] })
    return { map, count: n }
  }

  /* ---------- линейная алгебра ---------- */
  function solve(A, b) {
    const n = b.length
    for (let c = 0; c < n; c++) {
      let piv = c, mx = Math.abs(A[c][c]); for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > mx) { mx = Math.abs(A[r][c]); piv = r }
      if (mx < 1e-15) continue
      if (piv !== c) { [A[c], A[piv]] = [A[piv], A[c]]; [b[c], b[piv]] = [b[piv], b[c]] }
      for (let r = c + 1; r < n; r++) { const f = A[r][c] / A[c][c]; if (!f) continue; for (let k = c; k < n; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c] }
    }
    const x = new Array(n).fill(0)
    for (let r = n - 1; r >= 0; r--) { let s = b[r]; for (let k = r + 1; k < n; k++) s -= A[r][k] * x[k]; x[r] = Math.abs(A[r][r]) < 1e-15 ? 0 : s / A[r][r] }
    return x
  }

  /* ---------- сборка симуляции ---------- */
  const TWO = new Set(['battery', 'solar', 'lamp', 'led', 'resistor', 'switch', 'button', 'photo', 'thermo', 'hall', 'buzzer', 'heater', 'capacitor', 'inductor', 'coil', 'motor', 'generator', 'sparkgap', 'laser', 'peltier', 'valve', 'earth', 'rod'])
  function build(state) {
    const parts = state.parts, w = state.w, h = state.h
    const N = nets(parts, state.wires)
    const S = { t: 0, w, h, wind: state.wind || 0, water: [], steam: [], bolts: [], parts, wires: state.wires, net: N, el: [], V: [], heat: new Float32Array(w * h).fill(20), light: new Float32Array(w * h), balls: [], fx: [], shafts: [], tesla: null, events: [], freq: { cross: [], last: 0, f: 0, cycles: 0 }, scope: [] }
    parts.forEach(p => {
      p.s = { i: 0, v: 0, P: 0, br: 0, on: false, burned: false, closed: p.type === 'switch' ? !!(p.cfg && p.cfg.on) : false, vprev: 0, iprev: 0, fire: 0, ft: 0, launched: false, omega: 0 }
      if (TWO.has(p.type)) S.el.push({ p, a: N.map[p.uid + ':0'], b: N.map[p.uid + ':1'] })
      if (p.type === 'relay') { S.el.push({ p, a: N.map[p.uid + ':0'], b: N.map[p.uid + ':1'], k: 'rc' }); S.el.push({ p, a: N.map[p.uid + ':2'], b: N.map[p.uid + ':3'], k: 'rk' }); p.s.closed = !!(p.cfg && p.cfg.nc) }
      if (p.type === 'ball') { const [cx, cy] = center(p); S.balls.push({ x: cx, y: cy, vx: 0, vy: 0, r: 0.3 }) }
      if (p.type === 'rotor') { p.s.theta = 0; p.s.omega = 0 }
      if (p.type === 'kettle') { p.s.w = (p.cfg && p.cfg.w) || 0; p.s.Tw = 20 }
      if (p.type === 'candle' && p.cfg && p.cfg.lit) { p.s.lit = true; p.s.wasLit = true }
      if (p.type === 'tap') p.s.closed = !!(p.cfg && p.cfg.on)
      if (p.type === 'pot' || p.type === 'vessel') p.s.w = 0
      if (p.type === 'cloud') p.s.ct = (p.cfg && p.cfg.T ? p.cfg.T : 2.5) * 0.6
    })
    // валы: моторы, генераторы, вентиляторы и ротор, которые касаются друг друга
    const mech = parts.filter(p => ['motor', 'generator', 'fan', 'rotor', 'wheel'].includes(p.type)), seen = new Set()
    mech.forEach(m => {
      if (seen.has(m)) return; const g = [m]; seen.add(m)
      for (let i = 0; i < g.length; i++) mech.forEach(o => { if (!seen.has(o) && touching(g[i], o)) { seen.add(o); g.push(o) } })
      const J = g.reduce((s, p) => s + ({ motor: 5e-4, generator: 5e-4, fan: 3e-4, rotor: 2e-3, wheel: 2e-4 })[p.type], 0)
      S.shafts.push({ parts: g, J, omega: 0, rotor: g.find(p => p.type === 'rotor') })
    })
    // статор ротора: электромагниты и датчики Холла вокруг ротора
    parts.filter(p => p.type === 'rotor').forEach(r => {
      const [rx, ry] = center(r)
      r.s.stator = parts.filter(p => (p.type === 'coil' || p.type === 'hall') && Math.max(Math.abs(center(p)[0] - rx), Math.abs(center(p)[1] - ry)) <= 2.01).map(p => { const [cx, cy] = center(p); return { p, ang: Math.atan2(cy - ry, cx - rx) } })
    })
    // сегменты механики
    S.segs = []
    parts.forEach(p => {
      let L = SEG[p.type]; if (!L && SOLID.has(p.type)) L = box(0.12, 0.88); if (p.type === 'rotor') L = null
      if (L) L.forEach(s => { const a = toW(p, s[0], s[1]), b = toW(p, s[2], s[3]); S.segs.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1], p }) })
    })
    // своя «земля» у каждой отдельной цепи — иначе изолированные цепи плавают
    const pr = [...Array(N.count).keys()], f = k => { while (pr[k] !== k) { pr[k] = pr[pr[k]]; k = pr[k] } return k }
    S.el.forEach(e => { pr[f(e.a)] = f(e.b) })
    const seenR = new Set(); S.refs = []
    S.el.forEach(e => { const r = f(e.a); if (!seenR.has(r)) { seenR.add(r); S.refs.push(e.a) } })
    S.tesla = teslaCheck(parts, N)
    return S
  }

  /* ---------- катушка Тесла: проверка схемы и расчёт ---------- */
  function teslaCheck(parts, N) {
    const one = t => parts.filter(p => p.type === t)
    const nst = one('nst')[0], tc = one('tcap')[0], sg = one('sparkgap')[0], pr = one('primary')[0], se = one('secondary')[0], to = one('toroid')[0], gr = one('ground')[0]
    if (!nst && !pr && !se) return null
    const R = { ok: false, why: [] }
    if (!nst || !tc || !sg || !pr) R.why.push('Нужны трансформатор, банк конденсаторов, разрядник и первичная катушка')
    else {
      const ed = [nst, tc, sg, pr].map(p => [N.map[p.uid + ':0'], N.map[p.uid + ':1']])
      const deg = {}; ed.forEach(([a, b]) => { deg[a] = (deg[a] || 0) + 1; deg[b] = (deg[b] || 0) + 1 })
      const loop = Object.values(deg).every(d => d === 2) && Object.keys(deg).length === 4
      if (!loop) R.why.push('Первичный контур должен быть одной петлёй: трансформатор → банк → разрядник → первичка → трансформатор')
    }
    if (!se || !to || !gr) R.why.push('Нужны вторичная катушка, тороид и заземление')
    else {
      if (N.map[se.uid + ':0'] !== N.map[gr.uid + ':0'] && N.map[se.uid + ':1'] !== N.map[gr.uid + ':0']) R.why.push('Низ вторичной катушки соедини с заземлением')
      if (N.map[se.uid + ':1'] !== N.map[to.uid + ':0'] && N.map[se.uid + ':0'] !== N.map[to.uid + ':0']) R.why.push('Верх вторичной катушки соедини с тороидом')
    }
    if (pr && se && !touching(pr, se)) R.why.push('Первичная катушка должна стоять вплотную к вторичной — иначе нет магнитной связи')
    // расчёт частот (даже если схема неполная — для подсказки)
    const Nt = pr ? (pr.cfg.N || 6) : 6, wI = Nt * 0.35, rI = 2.5 + wI / 2
    R.L1 = (rI * rI * Nt * Nt) / (8 * rI + 11 * wI) * 1e-6
    R.C1 = tc ? tc.cfg.C : 20e-9
    R.L2 = 18.3e-3; R.C2 = ((to ? to.cfg.s : 15) + 8) * 1e-12
    R.f1 = 1 / (TAU * Math.sqrt(R.L1 * R.C1)); R.f2 = 1 / (TAU * Math.sqrt(R.L2 * R.C2))
    R.det = Math.abs(R.f1 - R.f2) / R.f2; R.eta = 1 / (1 + Math.pow(2 * 10 * R.det, 2))
    R.P = nst ? nst.cfg.P : 270
    R.target = 1.7 * Math.sqrt(R.P * R.eta) * 2.54 // формула Фрео: длина разряда (дюймы) ≈ 1,7·√P
    R.ok = R.why.length === 0; R.len = 0
    R.parts = { nst, tc, sg, pr, se, to, gr }
    return R
  }

  /* ---------- шаг симуляции ---------- */
  const lightAt = (S, x, y) => S.light[y * S.w + x] || 0
  function computeLight(S) {
    S.light.fill(0)
    const src = []
    S.parts.forEach(p => {
      const [cx, cy] = center(p); let I = 0
      if (p.type === 'lamp') I = Math.min(p.s.br, 2) * 900
      if (p.type === 'led' && p.s.on) I = 260
      if (p.type === 'sun') I = 1000
      if (p.type === 'candle' && p.s.lit) I = 320
      if (p.type === 'fuse' && p.s.fire === 1) I = 140
      if (I > 0) src.push([cx, cy, I])
    })
    for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) { let L = 0; src.forEach(([sx, sy, I]) => { const d2 = (x + .5 - sx) ** 2 + (y + .5 - sy) ** 2; L += I / (1 + d2) }); S.light[y * S.w + x] = L }
    traceBeams(S)
  }
  // лазерный луч: идёт по клеткам, отражается зеркалами, делится светоделителем
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]]
  function traceBeams(S) {
    S.beams = []; S.beamHit = new Set()
    if (!S.grid) { S.grid = new Array(S.w * S.h).fill(null); S.parts.forEach(p => cellsOf(p).forEach(([x, y]) => { if (x >= 0 && y >= 0 && x < S.w && y < S.h) S.grid[y * S.w + x] = p })) }
    const lit = new Set()
    S.parts.forEach(p => {
      if (p.type !== 'laser' || !p.s.on) return
      const stack = [[p.x, p.y, p.r & 3, 0]]
      while (stack.length) {
        let [x, y, d, n] = stack.pop(); const seg = { x1: x + .5, y1: y + .5, x2: 0, y2: 0 }
        for (let k = 0; k < 80; k++) {
          x += DIRS[d][0]; y += DIRS[d][1]
          if (x < 0 || y < 0 || x >= S.w || y >= S.h) { seg.x2 = x + .5 - DIRS[d][0] * .5; seg.y2 = y + .5 - DIRS[d][1] * .5; break }
          const key = x + ',' + y + ',' + d; if (lit.has(key)) { seg.x2 = x + .5; seg.y2 = y + .5; break } lit.add(key)
          const o = S.grid[y * S.w + x]
          if (!o) continue
          seg.x2 = x + .5; seg.y2 = y + .5
          if (o.type === 'mirror' || o.type === 'splitter') {
            const [dx, dy] = DIRS[d], nd = (o.r & 1) ? [dy, dx] : [-dy, -dx], di = DIRS.findIndex(q => q[0] === nd[0] && q[1] === nd[1])
            if (n < 40) { stack.push([x, y, di, n + 1]); if (o.type === 'splitter') stack.push([x, y, d, n + 1]) }
            break
          }
          S.beamHit.add(y * S.w + x); if (o.type === 'photo' || o.type === 'solar') S.light[y * S.w + x] += 5000
          break
        }
        S.beams.push(seg)
      }
    })
  }
  function sensors(S) {
    S.parts.forEach(p => {
      const [cx, cy] = center(p), cell = [Math.floor(cx), Math.floor(cy)]
      if (p.type === 'photo') p.s.closed = lightAt(S, cell[0], cell[1]) - (p.s.selfLight || 0) > 150
      if (p.type === 'thermo') p.s.closed = S.heat[cell[1] * S.w + cell[0]] > 60
      if (p.type === 'relay') { const was = p.s.closed; p.s.closed = (Math.abs(p.s.i || 0) > 0.03) !== !!p.cfg.nc; if (was !== p.s.closed) S.events.push({ t: 'relay', p }) }
      if (p.type === 'button') p.s.closed = S.balls.some(b => b.x > p.x + .05 && b.x < p.x + .95 && b.y > p.y + .8 - b.r - .2 && b.y < p.y + .85)
    })
    S.parts.filter(p => p.type === 'rotor').forEach(r => {
      const mags = (r.cfg.mag || []).map((on, k) => on ? r.s.theta + k * TAU / 12 : null).filter(a => a !== null)
      r.s.stator.forEach(s => { if (s.p.type === 'hall') s.p.s.closed = mags.some(m => { const d = wrapPi(s.ang - m); return d > 0 && d < 0.55 }) })
    })
  }
  function circuit(S, dt) {
    const n = S.net.count; if (!S.el.length || !n) return
    let V = S.V.length === n ? S.V : new Array(n).fill(0)
    for (let it = 0; it < 4; it++) {
      const A = Array.from({ length: n }, () => new Float64Array(n)), b = new Float64Array(n)
      for (let i = 0; i < n; i++) A[i][i] += 1e-9
      S.refs.forEach(r => { A[r][r] += 1e-3 }) // опорный узел каждой цепи
      S.el.forEach(e => {
        const p = e.p, s = p.s, d = P[p.type], vab = (V[e.a] || 0) - (V[e.b] || 0)
        let G = 1e-9, Is = 0
        switch (p.type) {
          case 'battery': G = 2; Is = (p.cfg.V || 9) * 2; break
          case 'solar': { const [cx, cy] = center(p); const L = lightAt(S, Math.floor(cx), Math.floor(cy)); G = 0.5 / 6; Is = 0.5 * Math.min(1.2, L / 1000); break }
          case 'lamp': G = s.burned ? 1e-9 : 1 / 12; break
          case 'led': if (s.burned) G = 1e-9; else { if (it === 0) s.cond = vab > 2; else s.cond = s.cond ? vab > 1.98 : vab > 2; if (s.cond) { G = 0.1; Is = 0.2 } } break
          case 'resistor': G = 1 / (p.cfg.R || 330); break
          case 'switch': case 'button': case 'photo': case 'thermo': case 'hall': G = s.closed ? 1e3 : 1e-9; break
          case 'buzzer': G = 1 / 100; break
          case 'heater': G = 1 / 4; break
          case 'capacitor': G = (p.cfg.C || 0.01) / dt; Is = G * s.vprev; break
          case 'inductor': { const L = p.cfg.L || 5, R = d.R; G = 1 / (R + L / dt); Is = -G * (L / dt) * s.iprev; break }
          case 'coil': { const L = 0.03, R = d.R; G = 1 / (R + L / dt); Is = -G * (L / dt) * s.iprev; break }
          case 'motor': case 'generator': G = 1 / d.R; Is = d.k * (s.shaftW || 0) / d.R; break
          case 'sparkgap': G = 1e-9; break
          case 'laser': G = 1 / 100; break
          case 'valve': G = 1 / 20; break
          case 'earth': G = 1 / 40; Is = 0.9 / 40; break
          case 'rod': G = 1e-6; Is = s.strike ? 60 : 0; break
          case 'peltier': { const [cx, cy] = center(p); const T = S.heat[Math.floor(cy) * S.w + Math.floor(cx)] || 20; G = 1 / 2; Is = 0.05 * Math.max(0, T - 20) / 2; break }
          case 'relay': G = e.k === 'rc' ? 1 / 40 : (s.closed ? 1e3 : 1e-9); break
        }
        e.G = G; e.Is = Is
        A[e.a][e.a] += G; A[e.b][e.b] += G; A[e.a][e.b] -= G; A[e.b][e.a] -= G
        b[e.a] += Is; b[e.b] -= Is
      })
      const nV = solve(A, Array.from(b)); const ch = nV.some((v, i) => Math.abs(v - (V[i] || 0)) > 1e-4); V = nV
      if (!ch && it > 0) break
    }
    S.V = V
    S.el.forEach(e => {
      const p = e.p, s = p.s, d = P[p.type], vab = V[e.a] - V[e.b], i = e.G * vab - e.Is
      if (Math.abs(i) > 1e-3) s.seen = 1 // участвовал хоть раз — значит, не лишний
      if (e.k === 'rk') { s.ik = i; return }
      s.v = vab; s.i = i; s.P = vab * i
      if (p.type === 'capacitor') s.vprev = vab
      if (p.type === 'inductor' || p.type === 'coil') s.iprev = i
      if (p.type === 'lamp' && !s.burned) { s.br = s.P / d.Prated; if (s.P > d.Prated * 2.5) { s.burned = true; s.br = 0; S.events.push({ t: 'burn', p }) } }
      if (p.type === 'led' && !s.burned) { s.on = i > 0.004; if (i > 0.06) { s.burned = true; s.on = false; S.events.push({ t: 'burn', p }) } }
      if (p.type === 'buzzer') s.on = Math.abs(i) > 0.02
      if (p.type === 'heater') s.heatP = Math.max(0, s.P)
      if (p.type === 'laser') s.on = i > 0.03
      if (p.type === 'valve') s.open = Math.abs(i) > 0.1
      if (p.type === 'rod') s.strike = 0
      if (p.type === 'battery' && !s.short && Math.abs(i) > 2 && Math.abs(vab) < 0.35 * (p.cfg.V || 9)) { s.short = true; S.events.push({ t: 'short', p }) }
    })
  }
  function shafts(S, dt) {
    S.shafts.forEach(sh => {
      let tau = 0, b = 0
      sh.parts.forEach(p => {
        const d = P[p.type]
        if (p.type === 'motor' || p.type === 'generator') { tau += d.k * (p.s.i || 0); b += 2e-6 }
        if (p.type === 'fan') { b += 4e-6 + 1e-8 * Math.abs(sh.omega) + (S.wind ? 6e-5 : 0); tau += S.wind * 0.03 }
        if (p.type === 'wheel') { b += 4e-5; tau += (p.s.tauAcc || 0) + S.wind * 0.02; p.s.tauAcc = 0 }
        if (p.type === 'rotor') {
          b += 3e-5
          const mags = (p.cfg.mag || []).map((on, k) => on ? p.s.theta + k * TAU / 12 : null).filter(a => a !== null)
          p.s.stator.forEach(s => { if (s.p.type !== 'coil') return; const I = s.p.s.i || 0; mags.forEach(m => { const D = wrapPi(s.ang - m); tau += 0.2 * Math.abs(I) * D * Math.exp(-D * D / (2 * 0.5 * 0.5)) }) })
        }
      })
      const coul = 4e-4 * Math.sign(sh.omega) * (sh.rotor ? 1 : 0.3)
      let acc = (tau - b * sh.omega - (Math.abs(sh.omega) > 0.05 ? coul : 0)) / sh.J
      sh.omega += acc * dt; if (Math.abs(sh.omega) < 0.02 && Math.abs(tau) < 4e-4) sh.omega = 0
      sh.parts.forEach(p => { p.s.shaftW = sh.omega; p.s.omega = sh.omega; if (p.type === 'rotor') p.s.theta = (p.s.theta + sh.omega * dt) % TAU; p.s.ang = ((p.s.ang || 0) + sh.omega * dt) % TAU })
    })
  }
  function heat(S, dt) {
    const w = S.w, h = S.h, T = S.heat, add = new Float32Array(w * h)
    S.parts.forEach(p => {
      const [cx, cy] = center(p), k = Math.floor(cy) * w + Math.floor(cx); if (k < 0 || k >= w * h) return
      if (p.type === 'heater') add[k] += (p.s.heatP || 0) * 3
      if (p.type === 'lamp' && !p.s.burned) add[k] += Math.max(0, p.s.P) * 0.9
      if (p.type === 'fuse' && p.s.fire === 1) add[k] += 60
      if (p.type === 'candle' && p.s.lit) add[k] += 55
      if (p.type === 'resistor') add[k] += Math.max(0, p.s.P)
    })
    const n = new Float32Array(T)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = y * w + x; let lap = 0, c = 0
      if (x > 0) { lap += T[k - 1]; c++ } if (x < w - 1) { lap += T[k + 1]; c++ } if (y > 0) { lap += T[k - w]; c++ } if (y < h - 1) { lap += T[k + w]; c++ }
      lap -= c * T[k]
      n[k] = T[k] + dt * (add[k] / 0.5 - 0.1 * (T[k] - 20) + 0.1 * lap)
    }
    S.heat = n
  }
  function fire(S, dt) {
    const at = (x, y) => S.parts.filter(p => { const { W, H } = dims(p); return x >= p.x && x < p.x + W && y >= p.y && y < p.y + H })
    S.parts.forEach(p => {
      if (p.type === 'candle') {
        const s = p.s; if (s.lit) return; const k = p.y * S.w + p.x
        let ign = S.heat[k] > 200 || (S.beamHit && S.beamHit.has(k)) || s.zap
        ;[[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => at(p.x + dx, p.y + dy).forEach(o => { if (o.type === 'candle' && o.s.lit) ign = true; if (o.type === 'fuse' && o.s.fire === 1 && o.s.ft > 0.45) ign = true; if (o.type === 'sparkgap' && o.s.firing) ign = true; if (o.type === 'heater' && S.heat[(p.y + dy) * S.w + p.x + dx] > 230) ign = true }))
        if (ign && !s.wetT) { s.lit = true; s.wasLit = true; s.zap = 0; S.events.push({ t: 'lit', p }) }
        return
      }
      if (p.type !== 'fuse' && p.type !== 'firework') return
      const s = p.s; if (s.fire === 2 || s.launched) return
      if (s.zap) { s.zap = 0; if (p.type === 'fuse') { s.fire = 1; s.ft = 0; S.events.push({ t: 'ignite', p }) } else { s.launched = true; s.fire = 1; S.events.push({ t: 'launch', p }) } return }
      const k = p.y * S.w + p.x
      if (s.fire === 1) { s.ft += dt; if (p.type === 'fuse' && s.ft > 1.2) { s.fire = 2; S.events.push({ t: 'ash', p }) } return }
      let ign = S.heat[k] > 180 || (S.beamHit && S.beamHit.has(k))
      ;[[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const x = p.x + dx, y = p.y + dy; if (x >= 0 && y >= 0 && x < S.w && y < S.h && S.heat[y * S.w + x] > 230 && at(x, y).some(o => o.type === 'heater')) ign = true })
      ;[[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => at(p.x + dx, p.y + dy).forEach(o => { if (o.type === 'fuse' && o.s.fire === 1 && o.s.ft > 0.45) ign = true; if (o.type === 'sparkgap' && o.s.firing) ign = true }))
      if (ign) { if (p.type === 'fuse') { s.fire = 1; s.ft = 0; S.events.push({ t: 'ignite', p }) } else { s.launched = true; s.fire = 1; S.events.push({ t: 'launch', p }) } }
    })
  }
  function balls(S, dt) {
    const g = 22
    S.balls.forEach(B => {
      B.vy += g * dt
      // ветер вентиляторов
      S.parts.forEach(p => {
        if (p.type !== 'fan' || !p.s.omega) return
        const dir = [[1, 0], [0, 1], [-1, 0], [0, -1]][p.r & 3], [cx, cy] = center(p)
        const rx = B.x - cx, ry = B.y - cy, along = rx * dir[0] + ry * dir[1], side = Math.abs(rx * dir[1] - ry * dir[0])
        if (along > 0.2 && along < 6.5 && side < 0.75) { const F = Math.min(Math.abs(p.s.omega), 500) * 0.12 / (1 + along * 0.35); B.vx += dir[0] * F * dt; B.vy += dir[1] * F * dt }
      })
      // электромагнит притягивает стальной шар
      S.parts.forEach(p => {
        if (p.type !== 'coil' || !p.s || Math.abs(p.s.i || 0) < 0.1) return
        if (p.s.latch == null) p.s.latch = S.parts.some(o => o.type === 'trapdoor' && touching(o, p)); if (p.s.latch) return
        const [cx, cy] = center(p), rx = cx - B.x, ry = cy - B.y, d2 = rx * rx + ry * ry, d = Math.sqrt(d2)
        if (d > 3.2 || d < 1e-3) return
        const F = Math.min(160, 60 * Math.abs(p.s.i) / (0.3 + d2)); B.vx += rx / d * F * dt; B.vy += ry / d * F * dt; B.vx *= 0.995; B.vy *= 0.995
      })
      B.vx += S.wind * 1.5 * dt
      B.x += B.vx * dt; B.y += B.vy * dt
      S.segs.forEach(s => {
        if (s.p.type === 'trapdoor' && s.p.s.open) return
        const dx = s.x2 - s.x1, dy = s.y2 - s.y1, L2 = dx * dx + dy * dy
        let t = L2 ? ((B.x - s.x1) * dx + (B.y - s.y1) * dy) / L2 : 0; t = Math.max(0, Math.min(1, t))
        const px = s.x1 + t * dx, py = s.y1 + t * dy, ex = B.x - px, ey = B.y - py, d = Math.hypot(ex, ey)
        if (d < B.r && d > 1e-6) { const nx = ex / d, ny = ey / d; B.x += nx * (B.r - d); B.y += ny * (B.r - d); const vn = B.vx * nx + B.vy * ny; if (vn < 0) { if (s.p.type === 'spring' && ny < -0.7) { B.vy = -Math.max(Math.abs(vn) * 0.95, s.p.cfg.k || 11); s.p.s.boing = 1; S.events.push({ t: 'boing', p: s.p }) } else { B.vx -= 1.12 * vn * nx; B.vy -= 1.12 * vn * ny; B.vx *= 0.999; B.vy *= 0.999 } } }
      })
      // резиновая педаль кнопки гасит качение — шар остаётся на ней
      S.parts.forEach(p => { if (p.type === 'button' && B.x > p.x + .05 && B.x < p.x + .95 && B.y > p.y + .2 && B.y < p.y + .9) B.vx *= 0.94 })
      if (B.y > S.h - B.r) { B.y = S.h - B.r; if (B.vy > 0) B.vy *= -0.3; B.vx *= 0.995 }
      if (B.x < B.r) { B.x = B.r; B.vx = Math.abs(B.vx) * 0.4 } if (B.x > S.w - B.r) { B.x = S.w - B.r; B.vx = -Math.abs(B.vx) * 0.4 }
      if (B.y < B.r) { B.y = B.r; B.vy = Math.abs(B.vy) * 0.3 }
    })
    for (let i = 0; i < S.balls.length; i++) for (let j = i + 1; j < S.balls.length; j++) { const a = S.balls[i], b = S.balls[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d < a.r + b.r && d > 1e-6) { const nx = dx / d, ny = dy / d, o = (a.r + b.r - d) / 2; a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o; const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv < 0) { a.vx += rv * nx; a.vy += rv * ny; b.vx -= rv * nx; b.vy -= rv * ny } } }
  }
  /* ---------- вода, пар, молния ---------- */
  const inner = (p, q) => q.x > p.x + .14 && q.x < p.x + .86 && q.y > p.y + .25 && q.y < p.y + .95
  function fluids(S, dt) {
    const W = S.water, ST = S.steam
    S.parts.forEach(p => {
      const s = p.s
      if ((p.type === 'tap' && s.closed) || (p.type === 'valve' && s.open)) { s.acc = (s.acc || 0) + dt; while (s.acc > 1 / 20) { s.acc -= 1 / 20; if (W.length < 300) W.push({ x: p.x + .5 + (Math.random() - .5) * .12, y: p.y + 1.05, vx: (Math.random() - .5) * .3, vy: 1.2, life: 14 }) } }
      if (p.type === 'kettle') {
        const k = p.y * S.w + p.x, below = p.y + 1 < S.h ? S.heat[(p.y + 1) * S.w + p.x] : 20, Ts = Math.max(S.heat[k], below)
        if (s.w > 0) { s.Tw += (Math.min(Ts, 420) - s.Tw) * 0.22 * dt; if (s.Tw >= 100) { s.Tw = 100; const rate = Math.min(2.2, Math.max(.3, (Ts - 100) / 90)); s.boil = true; s.sacc = (s.sacc || 0) + rate * 16 * dt; while (s.sacc > 1) { s.sacc--; if (ST.length < 220) ST.push({ x: p.x + .5 + (Math.random() - .5) * .3, y: p.y + .25, vx: (Math.random() - .5) * .6, vy: -2.4, life: 2.6 }) } s.w = Math.max(0, s.w - rate * 0.35 * dt) } else s.boil = false }
        else { s.boil = false; s.Tw += (Math.min(Ts, 420) - s.Tw) * 0.3 * dt }
      }
      if (p.type === 'whistle') { s.flow = (s.flow || 0) * Math.max(0, 1 - 2.5 * dt); const was = s.on; s.on = s.flow > 1.5; if (s.on && !was) S.events.push({ t: 'whistle', p }) }
      if (p.type === 'cloud') { s.ct -= dt; if (s.ct <= 0) { s.ct = p.cfg.T || 2.5; strike(S, p) } }
    })
    // вода
    for (let i = W.length - 1; i >= 0; i--) {
      const q = W[i]; q.vy += 22 * dt; q.vx += S.wind * 3 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt
      for (const sg of S.segs) {
        if (sg.p.type === 'trapdoor' && sg.p.s.open) continue
        const dx = sg.x2 - sg.x1, dy = sg.y2 - sg.y1, L2 = dx * dx + dy * dy
        let t = L2 ? ((q.x - sg.x1) * dx + (q.y - sg.y1) * dy) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t
        const ex = q.x - sg.x1 - t * dx, ey = q.y - sg.y1 - t * dy, d2 = ex * ex + ey * ey
        if (d2 < .0121 && d2 > 1e-9) { const d = Math.sqrt(d2), nx = ex / d, ny = ey / d; q.x += nx * (.11 - d); q.y += ny * (.11 - d); const vn = q.vx * nx + q.vy * ny; if (vn < 0) { q.vx -= 1.15 * vn * nx; q.vy -= 1.15 * vn * ny; q.vx *= .985; q.vy *= .985 } }
      }
      if (q.y > S.h - .1) { q.y = S.h - .1; q.vy = 0; q.vx *= .9; q.life -= 2 * dt } if (q.x < .1) { q.x = .1; q.vx = Math.abs(q.vx) * .3 } if (q.x > S.w - .1) { q.x = S.w - .1; q.vx = -Math.abs(q.vx) * .3 }
      let gone = q.life <= 0
      if (!gone) { const cx = Math.floor(q.x), cy = Math.floor(q.y), o = S.grid2 ? S.grid2[cy * S.w + cx] : null
        if (o) {
          if ((o.type === 'vessel' || o.type === 'pot' || o.type === 'kettle') && inner(o, q)) { o.s.w = (o.s.w || 0) + 1; if (o.type === 'kettle') o.s.Tw = (o.s.Tw * (o.s.w - 1) + 20) / o.s.w; gone = true }
          else if (o.type === 'candle' && o.s.lit && q.y > o.y + .2) { o.s.wet = (o.s.wet || 0) + 1; if (o.s.wet >= 4) { o.s.lit = false; o.s.wetT = 1; S.events.push({ t: 'out', p: o }) } gone = true }
          else if (o.type === 'wheel') { o.s.tauAcc = (o.s.tauAcc || 0) + 0.001 * Math.hypot(q.vx, q.vy) * (o.cfg.dir ? -1 : 1) }
        } }
      if (gone) W.splice(i, 1)
    }
    // пар
    for (let i = ST.length - 1; i >= 0; i--) {
      const q = ST[i]; q.vy -= 1.2 * dt; q.vx += (Math.random() - .5) * 2 * dt + S.wind * 2 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt
      const cx = Math.floor(q.x), cy = Math.floor(q.y), o = S.grid2 && cy >= 0 && cy < S.h ? S.grid2[cy * S.w + cx] : null
      if (o && o.type === 'whistle') o.s.flow = (o.s.flow || 0) + 6 * dt * 4
      if (o && o.type === 'wheel') o.s.tauAcc = (o.s.tauAcc || 0) + 0.0012
      if (o && SOLID.has(o.type) && o.type !== 'whistle') { q.life -= 3 * dt; q.vy *= .5 }
      if (q.life <= 0 || q.y < -.5) ST.splice(i, 1)
    }
    for (let i = S.bolts.length - 1; i >= 0; i--) { S.bolts[i].t += dt; if (S.bolts[i].t > .35) S.bolts.splice(i, 1) }
  }
  function strike(S, cl) {
    const x0 = cl.x, x1 = cl.x + dims(cl).W, cands = S.parts.filter(p => p !== cl && p.type !== 'cloud' && p.y > cl.y)
    let tg = cands.filter(p => p.type === 'rod' && p.x >= x0 - 3 && p.x < x1 + 3).sort((a, b) => a.y - b.y)[0]
    if (!tg) tg = cands.filter(p => p.x + dims(p).W > x0 && p.x < x1 && !['sun'].includes(p.type)).sort((a, b) => a.y - b.y)[0]
    const sx = x0 + dims(cl).W / 2, sy = cl.y + .8
    if (!tg) { S.bolts.push({ x1: sx, y1: sy, x2: sx, y2: S.h, t: 0 }); S.events.push({ t: 'strike', p: cl }); return }
    const [tx] = center(tg); S.bolts.push({ x1: sx, y1: sy, x2: tx, y2: tg.y + .1, t: 0, seed: Math.random() })
    if (tg.type === 'rod') tg.s.strike = 1
    if (tg.type === 'fuse' || tg.type === 'firework' || tg.type === 'candle') tg.s.zap = 1
    S.events.push({ t: 'strike', p: cl, tg })
  }
  function trapdoors(S) {
    S.parts.forEach(p => { if (p.type !== 'trapdoor') return; if (!p.s.open) p.s.open = S.parts.some(o => o.type === 'coil' && touching(o, p) && Math.abs(o.s.i) > 0.3) })
  }
  function tesla(S, dt) {
    const R = S.tesla; if (!R) return
    if (!R.ok) { R.len += (0 - R.len) * Math.min(1, dt * 3); return }
    R.len += (R.target - R.len) * Math.min(1, dt * 1.2)
    if (R.parts.sg) R.parts.sg.s.firing = true
  }
  function freq(S) {
    const c = S.parts.find(p => p.type === 'capacitor'); if (!c) return
    const v = c.s.v, F = S.freq
    if (Math.abs(v) > 0.05) { const sg = Math.sign(v); if (F.last && sg !== F.last) F.cross.push(S.t); F.last = sg }
    // учитываем только свежие переходы: старые — если пауза больше 3 секунд
    if (F.cross.length > 1 && F.cross[F.cross.length - 1] - F.cross[F.cross.length - 2] > 8) F.cross = F.cross.slice(-1)
    if (F.cross.length >= 3) { const c2 = F.cross.slice(-8); F.f = (c2.length - 1) / (2 * (c2[c2.length - 1] - c2[0])); F.cycles = (F.cross.length - 1) / 2 }
  }
  function step(S, dt) {
    S.t += dt; S.events.length = 0
    if (!S.grid2) { S.grid2 = new Array(S.w * S.h).fill(null); S.parts.forEach(p => cellsOf(p).forEach(([x, y]) => { if (x >= 0 && y >= 0 && x < S.w && y < S.h) S.grid2[y * S.w + x] = p })) }
    computeLight(S); sensors(S); circuit(S, dt); shafts(S, dt); trapdoors(S); heat(S, dt); fire(S, dt); balls(S, dt); fluids(S, dt); tesla(S, dt); freq(S)
  }
  /* ---------- цели уровня (общие для игры и проверки) ---------- */
  function goalOk(S, g, byId) {
    const p = g.id ? byId(g.id) : null
    switch (g.t) {
      case 'lamp': return !!(p && p.s && !p.s.burned && p.s.br >= g.min && (g.max == null || p.s.br <= g.max))
      case 'lampRange': return g.ids.every(id => { const q = byId(id); return q && q.s && !q.s.burned && q.s.br >= g.min && q.s.br <= g.max })
      case 'leds': return g.ids.every(id => { const q = byId(id); return q && q.s && q.s.on && !q.s.burned })
      case 'led': return !!(p && p.s && p.s.on && !p.s.burned)
      case 'quiet': return !!(p && p.s && !p.s.on) || !p
      case 'buzz': return !!(p && p.s && p.s.on)
      case 'firework': return !!(p && p.s && p.s.launched)
      case 'fireworks': return g.ids.every(id => { const q = byId(id); return q && q.s && q.s.launched })
      case 'ball': return !!(p && S.balls.some(b => b.x > p.x + .12 && b.x < p.x + .88 && b.y > p.y + .25 && b.y < p.y + 1))
      case 'balls': return g.ids.every(id => { const q = byId(id); return q && S.balls.some(b => b.x > q.x + .12 && b.x < q.x + .88 && b.y > q.y + .25 && b.y < q.y + 1) })
      case 'freq': return S.freq.f >= g.min && S.freq.f <= g.max && S.freq.cycles >= g.cycles
      case 'rpm': return !!(p && Math.abs((p.s.omega || 0) * 60 / TAU) >= g.min && (!g.mags || (p.cfg.mag || []).filter(Boolean).length === g.mags))
      case 'spark': return !!(S.tesla && S.tesla.ok && S.tesla.len >= g.min)
      case 'flower': return !!(p && (p.s.w || 0) >= g.min && (!g.lux || (S.light[p.y * S.w + p.x] || 0) >= g.lux))
      case 'fill': return !!(p && (p.s.w || 0) >= g.min)
      case 'boil': return !!(p && p.s.boil)
      case 'whistle': return g.any ? S.parts.some(q => q.type === 'whistle' && q.s && q.s.on) : !!(p && p.s.on)
      case 'candle': return !!(p && p.s.lit)
      case 'out': return !!(p && p.s.wasLit && !p.s.lit)
      case 'volt': return !!(p && p.s && Math.abs(p.s.v || 0) >= g.min)
      case 'beam': return !!(p && S.beamHit && cellsOf(p).some(([x, y]) => S.beamHit.has(y * S.w + x)))
    }
    return false
  }
  // таблица истинности: игра сама щёлкает входными выключателями и смотрит на лампу
  const TRUTH = { buf: a => a[0], not: a => !a[0], and: a => a[0] && a[1], or: a => a[0] || a[1], nand: a => !(a[0] && a[1]), nor: a => !(a[0] || a[1]), xor: a => a[0] !== a[1] }
  function truthTick(S, g, st, byId, dt) {
    const n = g.ins.length, rows = 1 << n, PH = 1.6
    st.tt = (st.tt || 0) + dt; const ph = Math.floor(st.tt / PH), row = ph % rows, k = st.tt - ph * PH
    const bits = g.ins.map((_, j) => !!((row >> (n - 1 - j)) & 1))
    g.ins.forEach((id, j) => { const q = byId(id); if (q && q.s) q.s.closed = bits[j] })
    st.row = row; st.bits = bits
    if (k > PH - 0.25 && st.lastPh !== ph) {
      st.lastPh = ph; const out = byId(g.out), on = !!(out && out.s && !out.s.burned && (out.s.br || 0) > 0.3), want = TRUTH[g.fn](bits)
      st.res = st.res || []; st.res[row] = on === want; if (on !== want) st.ok = 0; else st.ok = (st.ok || 0) + 1
    }
    st.prog = Math.min(1, (st.ok || 0) / rows)
    return (st.ok || 0) >= rows
  }
  function evalGoals(S, goals, states, byId, dt, extraOk) {
    let all = goals.length > 0
    goals.forEach((g, i) => {
      const st = states[i]; if (st.done) return
      if (g.t === 'truth') { if (truthTick(S, g, st, byId, dt) && extraOk()) { st.done = true; st.fresh = true } return }
      let ok = goalOk(S, g, byId) && extraOk()
      if (ok) st.t += dt; else st.t = 0
      st.prog = g.hold ? Math.min(1, st.t / g.hold) : (ok ? 1 : 0)
      if (ok && st.t >= (g.hold || 0)) { st.done = true; st.fresh = true }
    })
    goals.forEach((g, i) => { if (!states[i].done) all = false })
    return all
  }
  window.M_ENGINE = { dims, toW, cellsOf, termW, center, touching, overlap, nets, build, step, teslaCheck, wrapPi, lightAt, goalOk, evalGoals, TRUTH }
})()
