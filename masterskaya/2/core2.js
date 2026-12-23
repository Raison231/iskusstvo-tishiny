/* Мастерская Тишины 2.0 — чистая логика без интерфейса:
   поле и согласие, слушание, проверка вычитанием, печать механизма, законы, золотые швы.
   Числа «Поле / Согласие / Намерение» — игровая мера (MODEL), физика под ними настоящая. */
(() => {
  const PD = window.M_PARTS, E = window.M_ENGINE, PHI = (1 + Math.sqrt(5)) / 2
  const root9 = n => n > 0 ? 1 + (n - 1) % 9 : 9
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
  const defCfg = t => { const c = {}, d = PD[t].cfg || {}; for (const k in d) c[k] = k === 'mag' ? new Array(12).fill(false) : d[k].d; return c }

  /* R = φ(F × C × I): поле — кто участвует, согласие — нет ли перегруза, намерение — близость к цели */
  function measure(S, goals, states) {
    let n = 0, act = 0, c = 0, cn = 0
    S.parts.forEach(p => {
      const s = p.s || {}, el = PD[p.type].T.length >= 2 && !PD[p.type].tesla
      if (el) { n++; if (Math.abs(s.i || 0) > 1e-3 || Math.abs(s.ik || 0) > 1e-3 || s.closed) s.seen = 1; if (s.seen) act++ }
      let q = null
      if (p.type === 'lamp') q = s.burned ? 0 : 1 - cl(Math.abs((s.br || 0) - 1) - .4, 0, 1) * .6
      else if (p.type === 'led') q = s.burned ? 0 : s.on ? 1 - cl((Math.abs(s.i - .02) - .01) / .06, 0, .7) : .6
      else if (p.type === 'battery') q = s.short ? 0 : 1 - cl(Math.abs(s.i || 0) * .5 / (p.cfg.V || 9) - .12, 0, .7)
      if (q != null) { c += q; cn++ }
    })
    if (S.tesla && S.tesla.ok) { n++; act++; c += S.tesla.eta; cn++ }
    const F = n ? act / n : 1, C = cn ? c / cn : 1
    const I = goals.length ? states.reduce((s, x) => s + (x.done ? 1 : Math.min(.96, x.prog || 0)), 0) / goals.length : 1
    return { F, C, I, R: Math.pow(F * C * I, 1 / PHI) }
  }

  const clone = G => ({ w: G.w, h: G.h, wind: G.wind || 0, env: G.env, parts: G.parts.map(p => ({ uid: p.uid, type: p.type, x: p.x, y: p.y, r: p.r, cfg: JSON.parse(JSON.stringify(p.cfg)), fixed: p.fixed, id: p.id })), wires: G.wires.map(w => Object.assign({}, w)) })

  /* Слушание: тень механизма. Ключи в тени замкнуты, приговора нет — видно только, куда поле готово течь */
  function listen(G) {
    const g = clone(G); g.parts.forEach(p => { if (p.type === 'switch') p.cfg.on = true })
    const S = E.build(g); for (let i = 0; i < 12; i++) E.step(S, 1 / 240)
    const used = {}; g.wires.forEach(w => { used[w.a + ':' + w.ta] = 1; used[w.b + ':' + w.tb] = 1 })
    const open = [], live = {}
    g.parts.forEach(p => { const T = PD[p.type].T; if (Math.abs((p.s || {}).i || 0) > 1e-3 || Math.abs((p.s || {}).ik || 0) > 1e-3) live[p.uid] = 1; const c = T.filter((_, k) => used[p.uid + ':' + k]).length; T.forEach((_, k) => { if (!used[p.uid + ':' + k] && (T.length < 4 || c)) open.push([p.uid, k]) }) })
    let trail = null // шары: тень пути, если отпустить их сейчас
    if (S.balls.length) { const h = clone(G), Q = E.build(h); trail = Q.balls.map(() => []); for (let i = 0; i < 780; i++) { E.step(Q, 1 / 240); if (i % 12 === 0) Q.balls.forEach((b, k) => { const t = trail[k], z = t[t.length - 1]; if (!z || Math.hypot(z[0] - b.x, z[1] - b.y) > .16) t.push([b.x, b.y]) }) } }
    return { S, trail, open, live, shorted: g.parts.some(p => p.s && p.s.short), burned: g.parts.filter(p => p.s && p.s.burned).map(p => p.uid) }
  }

  /* потенциал поля на сетке k×k точек в клетке: взвешенные напряжения выводов */
  function potential(S, k) {
    const pts = []; let mn = 1e9, mx = -1e9
    S.parts.forEach(p => PD[p.type].T.forEach((_, i) => { const n = S.net.map[p.uid + ':' + i], v = S.V[n]; if (v == null || PD[p.type].tesla) return; const [x, y] = E.termW(p, i); pts.push([x, y, v]); mn = Math.min(mn, v); mx = Math.max(mx, v) }))
    if (pts.length < 2 || mx - mn < .05) return null
    const w = S.w * k, h = S.h * k, f = new Float32Array(w * h), g = new Float32Array(w * h)
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = (i + .5) / k, y = (j + .5) / k; let a = 0, b = 0, m = 9; for (const q of pts) { const d2 = (q[0] - x) ** 2 + (q[1] - y) ** 2 + .04, z = 1 / (d2 * d2); a += z * q[2]; b += z; if (d2 < m) m = d2 } f[j * w + i] = (a / b - mn) / (mx - mn); g[j * w + i] = 1 / (1 + m * .55) }
    return { w, h, f, g }
  }

  /* Проверка вычитанием: убираем каждую деталь и провод по очереди и смотрим, живёт ли механизм без неё */
  function runOnce(g, L, acts, T) {
    const S = E.build(g), byId = id => g.parts.find(p => p.id === id), st = L.goals.map(() => ({ t: 0, done: false, prog: 0 })), q = acts.slice()
    const uses = () => !L.use || L.use.every(t => g.parts.some(p => p.type === t && p.s && Math.abs(p.s.i || 0) > 1e-3))
    return { S, st, byId, step(n) { for (let i = 0; i < n; i++) { while (q.length && S.t >= q[0][0]) act(S, g, q.shift()); E.step(S, 1 / 240); if (E.evalGoals(S, L.goals, st, byId, 1 / 240, uses)) return 1; if (S.t > T) return -1 } return 0 } }
  }
  function act(S, g, a) {
    const p = typeof a[1] === 'number' ? g.parts.find(q => q.uid === a[1]) : g.parts.find(q => q.id === a[1]); if (!p) return
    if (a[2] === 'kick') { const sh = S.shafts.find(s => s.parts.includes(p)); if (sh) sh.omega += sh.omega < 0 ? -8 : 8 } else p.s.closed = a[2] === 'on' ? true : a[2] === 'off' ? false : !p.s.closed
  }
  function* subtract(G, L, acts, T) {
    const base = clone(G), extra = []
    const cand = base.parts.filter(p => !p.fixed).map(p => ['p', p.uid]).concat(base.wires.map((_, i) => ['w', i]))
    for (const [k, v] of cand) {
      const g = clone(base)
      if (k === 'p') { g.parts = g.parts.filter(p => p.uid !== v); g.wires = g.wires.filter(w => w.a !== v && w.b !== v) } else g.wires.splice(v, 1)
      const r = runOnce(g, L, acts, T); let x = 0
      while (!(x = r.step(40))) yield null
      if (x > 0) extra.push([k, v]); yield null
    }
    return extra
  }

  /* Печать механизма: узор песка на звучащей пластине. Песок собирается там, где колебаний нет.
     Симметрию даёт цифровой корень номера, рисунок — сами детали сборки */
  function seal(cv, o) {
    const c = cv.getContext('2d'), N = cv.width, im = c.createImageData(N, N), D = im.data, sy = o.root === 1 ? 0 : o.root, m = o.modes
    const col = [1, 3, 5].map(i => parseInt(o.color.slice(i, i + 2), 16)), sharp = .1 + .3 * (1 - o.R)
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = (x / N - .5) * 2, v = (y / N - .5) * 2, r = Math.hypot(u, v), a = Math.atan2(v, u); if (r > .985) continue
      let z = 0; for (let k = 0; k < m.length; k++) z += m[k][0] * Math.cos(sy * (k + 1) * a + m[k][2]) * Math.cos(m[k][1] * Math.PI * r + k) + .5 * m[k][0] * Math.cos(m[k][1] * 2.6 * r)
      const e = Math.exp(-(z * z) / (sharp * sharp)), edge = cl((.985 - r) * 40), i = (y * N + x) * 4, w = Math.pow(e, 2)
      const mix = (d, k) => (d + (col[k] - d) * (.1 + .9 * e)) + (255 - col[k]) * w * .8; D[i] = mix(10, 0); D[i + 1] = mix(34, 1); D[i + 2] = mix(36, 2); D[i + 3] = 255 * edge
    }
    c.putImageData(im, 0, 0)
  }
  // из сборки в «ноты» печати: детали и длина проводов дают узор, одинаковая сборка — одинаковая печать
  function modesOf(parts, wires) { let h = 7; parts.forEach(p => { h = (h * 31 + p.type.length * 7 + p.x * 3 + p.y * 5 + p.r) % 99991 }); wires.forEach(w => { h = (h * 17 + w.ta * 3 + w.tb + 1) % 99991 }); const f = k => ((h * (k + 1) * .6180339) % 1); return [0, 1, 2].map(k => [1 / (k + 1), 2 + Math.floor(f(k) * 4) + k, f(k + 3) * 6.283]) }

  /* девять законов — девять цифр системы */
  const LAWS = [
    { k: 'ring', n: 'Круг', d: 'Ток живёт только в замкнутом пути. Вышел из «+» — должен вернуться.', w: 'Что отдал и не получил ответа — там разрыв.' },
    { k: 'key', n: 'Выбор', d: 'Ключ, реле и логика: слабый сигнал управляет сильным потоком.', w: 'Маленькое «да» в нужной точке меняет всю систему.' },
    { k: 'ohm', n: 'Мера', d: 'I = U / R. Сопротивление превращает силу в пользу.', w: 'Без границы любая сила сжигает.' },
    { k: 'light', n: 'Свет', d: 'Свет — провод без провода: датчик, луч, зеркало, отражение.', w: 'Можно влиять, не касаясь.' },
    { k: 'heat', n: 'Жар', d: 'Тепло переходит к соседу. Огонь, пар и Пельтье — одна энергия в разных телах.', w: 'Состояние передаётся тем, кто рядом.' },
    { k: 'way', n: 'Русло', d: 'Шар и вода идут вниз сами. Твоё дело — наклон.', w: 'Не толкай воду. Измени русло.' },
    { k: 'move', n: 'Движение', d: 'Мотор и генератор — одно устройство в двух направлениях.', w: 'Отдавать и получать — один вал.' },
    { k: 'rhythm', n: 'Ритм', d: 'Катушка и конденсатор передают энергию туда-обратно: f = 1 / (2π√LC).', w: 'Всё живое чередует вдох и выдох.' },
    { k: 'res', n: 'Резонанс', d: 'Два контура на одной частоте передают почти всё. Чуть мимо — почти ничего.', w: 'Важна не громкость, а совпадение.' }]
  function lawOf(l) {
    const g = (l.goals[0] || {}).t, t = new Set([].concat((l.sol && l.sol.p || []).map(p => p[0]), (l.fixed || []).map(f => f[0]), (l.start ? l.start.p : []).map(p => p[0])))
    if (g === 'spark' || t.has('rotor')) return 8
    if (g === 'freq') return 7
    if (g === 'truth' || t.has('relay') || l.id === 'l2') return 1
    if (g === 'beam' || t.has('laser') || t.has('photo') || t.has('solar')) return 3
    if (['flower', 'fill', 'ball', 'balls'].includes(g) || t.has('ball')) return 5
    if (t.has('motor') || t.has('generator') || t.has('wheel') || t.has('fan')) return 6
    if (['boil', 'whistle', 'candle', 'out', 'firework', 'fireworks'].includes(g) || t.has('heater') || t.has('peltier') || t.has('thermo')) return 4
    if (t.has('resistor') || t.has('led') || g === 'lampRange' || l.id === 'm6' || l.id === 'n4') return 2
    return 0
  }

  /* золотые швы: каждая ошибка один раз становится знанием */
  const SEAMS = [
    { k: 'short', n: 'Короткий путь', d: 'Замкнул источник накоротко. Теперь знаешь: ток выбирает путь без сопротивления, и вся сила уходит в жар.', q: 'Какой путь току сейчас легче всего? Есть ли на нём хоть кто-то, кто работает?' },
    { k: 'blamp', n: 'Перекал', d: 'Спалил лампу. Мощность растёт как квадрат напряжения: вдвое больше вольт — вчетверо больше жара.', q: 'Сколько вольт просит лампа и сколько ты ей дал? Кто мог бы взять разницу?' },
    { k: 'bled', n: 'Без меры', d: 'Спалил светодиод. Он берёт свои два вольта и пропускает всё остальное — меру задаёт резистор.', q: 'Светодиод заберёт два вольта. Куда денутся остальные?' },
    { k: 'open', n: 'Разрыв', d: 'Запустил незамкнутый круг. Ток не «доходит до места разрыва» — он не начинается вовсе.', q: 'Проведи пальцем от «+». Где палец останавливается?' },
    { k: 'rev', n: 'Наоборот', d: 'Включил светодиод задом наперёд. Есть вещи, у которых один правильный вход.', q: 'С какой стороны у светодиода вход? Посмотри на буквы A и K.' },
    { k: 'dim', n: 'Слабый голос', d: 'Лампа еле светит. Сила есть, но она поделилась.', q: 'Кто ещё сейчас берёт силу у этой лампы?' },
    { k: 'hang', n: 'Один берег', d: 'Подключил только один вывод. Мост с одним берегом — не мост.', q: 'У какой детали занята только одна сторона?' },
    { k: 'miss', n: 'Мимо', d: 'Шар или вода ушли не туда. Наклон решает раньше, чем сила.', q: 'Куда он хочет упасть сам, если ничего не делать?' },
    { k: 'beam', n: 'Луч в пустоту', d: 'Свет ушёл за край. Он не ошибается: он показал, где не хватает поворота.', q: 'Встань на место луча. Что ты видишь перед собой?' }]
  function seamOf(S, G, L) { // что именно случилось в неудачном запуске
    const P = S.parts, by = t => P.filter(p => p.type === t)
    if (P.some(p => p.s.short)) return 'short'
    if (by('lamp').some(p => p.s.burned)) return 'blamp'
    if (by('led').some(p => p.s.burned)) return 'bled'
    if (by('led').some(p => (p.s.v || 0) < -.5)) return 'rev'
    const u = {}; G.wires.forEach(w => { u[w.a + ':' + w.ta] = 1; u[w.b + ':' + w.tb] = 1 })
    if (P.some(p => { const T = PD[p.type].T; return T.length === 2 && !PD[p.type].tesla && (!!u[p.uid + ':0'] !== !!u[p.uid + ':1']) })) return 'hang'
    const g = (L.goals[0] || {}).t
    if (S.balls.length || g === 'flower' || g === 'fill') return 'miss'
    if (by('laser').some(p => p.s.on) && g === 'beam') return 'beam'
    if (by('lamp').some(p => (p.s.br || 0) > .01 && p.s.br < .4)) return 'dim'
    if (P.some(p => p.type === 'battery') && !P.some(p => Math.abs(p.s.i || 0) > 1e-3)) return 'open'
    return null
  }
  window.M_CORE = { PHI, root9, defCfg, measure, clone, listen, potential, runOnce, act, subtract, seal, modesOf, LAWS, lawOf, SEAMS, seamOf, cl }
})()
