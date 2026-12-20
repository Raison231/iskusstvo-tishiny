/* Кольцо 108 · v2 — инсайты со схемами, сюжетные линии, лифт по слоям, солнце над главами, фото мест и связи глав. */
(() => {
  'use strict'
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const STO = window.KRUG_STORIES || [], WIKI = window.KRUG_WIKI || {}
  let A = null, MAP = null
  const R = Math.PI / 180, EARTH = 6371
  const km = (a, b) => 2 * EARTH * Math.asin(Math.sqrt(Math.sin((b.lat - a.lat) * R / 2) ** 2 + Math.cos(a.lat * R) * Math.cos(b.lat * R) * Math.sin((b.lon - a.lon) * R / 2) ** 2))
  const fmt = x => Math.round(x).toLocaleString('ru-RU')
  const wrapN = n => ((n - 1) % 108 + 108) % 108 + 1
  const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']

  /* ---------- вычисления ---------- */
  function stats() {
    const B = A.BY; let ring = 0; for (let n = 1; n <= 108; n++) ring += km(B[n], B[n % 108 + 1])
    let north = 0; for (let n = 1; n <= 108; n++) if (B[n].lat > 0) north++
    return { ring, laps: ring / 40075, north, south: 108 - north }
  }
  const tri = n => [n, wrapN(n + 36), wrapN(n + 72)]
  const cross = n => [n, wrapN(n + 27), wrapN(n + 54), wrapN(n + 81)]
  const ray = n => { const r = []; for (let k = A.droot(n); k <= 108; k += 9) r.push(k); return r }
  const nearest = (n, k = 3) => { const p = A.BY[n]; return Object.values(A.BY).filter(q => q.n !== n).map(q => [km(p, q), q.n]).sort((a, b) => a[0] - b[0]).slice(0, k) }
  const storiesOf = n => STO.filter(s => s.n.includes(n))
  const nodeSt = n => A.st(n)

  /* ---------- схема: кольцо из 108 делений ---------- */
  function schema(o) {
    const S = 300, C = S / 2, Rr = 124, pt = n => { const a = (-90 + (n - 1) * 360 / 108) * R; return [C + Rr * Math.cos(a), C + Rr * Math.sin(a)] }
    let g = `<svg viewBox="0 0 ${S} ${S}" class="sch" role="img" aria-label="${A.esc(o.label || 'Схема')}">`
    g += `<defs><radialGradient id="sg" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="rgba(240,192,96,.10)"/><stop offset="1" stop-color="rgba(240,192,96,0)"/></radialGradient></defs><circle cx="${C}" cy="${C}" r="${Rr + 16}" fill="url(#sg)"/>`
    g += `<circle cx="${C}" cy="${C}" r="${Rr}" fill="none" stroke="rgba(255,255,255,.14)"/>`
    for (let n = 1; n <= 108; n++) {
      const a = (-90 + (n - 1) * 360 / 108) * R, s = nodeSt(n), big = n % 9 === 0 || n === 1
      const r1 = Rr - (big ? 9 : 5), r2 = Rr + (big ? 9 : 5)
      g += `<line x1="${C + r1 * Math.cos(a)}" y1="${C + r1 * Math.sin(a)}" x2="${C + r2 * Math.cos(a)}" y2="${C + r2 * Math.sin(a)}" stroke="${s === 'done' ? '#f0c060' : s === 'open' ? A.col(n) : 'rgba(255,255,255,.22)'}" stroke-width="${big ? 1.8 : 1.1}"/>`
    }
    const hl = new Set(o.nodes || [])
    ;(o.polys || []).forEach(seq => { const d = seq.map((n, i) => (i ? 'L' : 'M') + pt(n).map(v => v.toFixed(1)).join(' ')).join(' ') + (o.closed ? 'Z' : ''); g += `<path d="${d}" fill="${o.fill || 'none'}" stroke="${o.color || '#f0c060'}" stroke-width="1.6" stroke-linejoin="round" opacity=".9" class="draw"/>` })
    ;(o.pairs || []).forEach(([a, b]) => { const [x1, y1] = pt(a), [x2, y2] = pt(b); g += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${o.color || '#fff'}" stroke-width="1.4" opacity=".8" class="draw"/>` })
    hl.forEach(n => { const [x, y] = pt(n); g += `<circle cx="${x}" cy="${y}" r="5.5" fill="${nodeSt(n) === 'lock' ? '#0b0d16' : '#ffe3a1'}" stroke="${o.color || '#f0c060'}" stroke-width="1.6"/>`; const a = (-90 + (n - 1) * 360 / 108) * R; g += `<text x="${C + (Rr + 24) * Math.cos(a)}" y="${C + (Rr + 24) * Math.sin(a) + 3.5}" text-anchor="middle" font-size="10" font-weight="700" fill="#ece6da">${n}</text>` })
    g += `<text x="${C}" y="${C - 4}" text-anchor="middle" font-size="26" font-family="Cormorant Garamond,serif" font-weight="700" fill="#f0c060">${A.esc(o.big || '108')}</text><text x="${C}" y="${C + 16}" text-anchor="middle" font-size="10.5" fill="#9b9488">${A.esc(o.small || 'меридианов')}</text></svg>`
    return g
  }
  // схема широт: полоса на «развёртке» планеты
  function latSchema(bands, nodes, color) {
    const W = 300, H = 150, x = lon => (lon + 180) / 360 * W, y = lat => (90 - lat) / 180 * H
    let g = `<svg viewBox="0 0 ${W} ${H}" class="sch wide" role="img" aria-label="Широты">`
    g += `<rect x="0" y="0" width="${W}" height="${H}" rx="12" fill="rgba(255,255,255,.03)" stroke="rgba(255,255,255,.1)"/>`
    ;[-66.56, -23.44, 0, 23.44, 66.56].forEach(l => { g += `<line x1="0" x2="${W}" y1="${y(l)}" y2="${y(l)}" stroke="rgba(255,255,255,${l === 0 ? .25 : .1})" stroke-dasharray="${l === 0 ? '' : '3 3'}"/>` })
    bands.forEach(([a, b]) => { g += `<rect x="0" width="${W}" y="${y(b)}" height="${y(a) - y(b)}" fill="${color}" opacity=".18"/>` })
    Object.values(A.BY).filter(p => p.n <= 108).forEach(p => { const on = nodes.includes(p.n); g += `<circle cx="${x(p.lon)}" cy="${y(p.lat)}" r="${on ? 3.6 : 1.6}" fill="${on ? '#ffe3a1' : 'rgba(255,255,255,.35)'}"/>` })
    return g + '</svg>'
  }

  /* ---------- инсайты ---------- */
  function insights() {
    const B = A.BY, st = stats(), sel = A.sel() && A.sel() <= 108 ? A.sel() : A.home() <= 108 ? A.home() : 1
    const thr = []; for (let n = 1; n <= 54; n++) { const d = km(B[n], B[n + 54]); thr.push([d, n, n + 54]) } thr.sort((a, b) => b[0] - a[0])
    const top = thr.slice(0, 6)
    const gold = [1]; for (let i = 0; i < 12; i++) gold.push(wrapN(gold[gold.length - 1] + 41))
    const silk = Object.values(B).filter(p => p.n <= 108 && p.lat >= 39.5 && p.lat <= 43).map(p => p.n)
    const eq = Object.values(B).filter(p => p.n <= 108 && Math.abs(p.lat) <= 10).map(p => p.n)
    const trN = Object.values(B).filter(p => p.n <= 108 && p.lat >= 21 && p.lat <= 25.6).map(p => p.n), trS = Object.values(B).filter(p => p.n <= 108 && p.lat <= -21 && p.lat >= -26).map(p => p.n)
    const north = Object.values(B).filter(p => p.n <= 108 && p.lat >= 60).map(p => p.n)
    const close = []; for (let a = 1; a <= 108; a++) for (let b = a + 1; b <= 108; b++) { const gap = Math.min(b - a, 108 - (b - a)); if (gap >= 8) close.push([km(B[a], B[b]), a, b, gap]) } close.sort((x, y) => x[0] - y[0])
    const cl = close.filter(x => x[1] <= 12 || x[2] >= 97).slice(0, 5)
    const T = n => '«' + A.TITLES[n - 1] + '»'
    return [
      { id: 'time', e: '⏳', t: 'Две линии времени', sub: 'антиподы 42 ↔ 96', c: '#86aef0', nodes: [42, 96], pairs: [[42, 96]], arcs: [[42, 96]],
        text: `Мир договорился о двух нулях времени: Гринвич, где отсчитывают часы, и линия смены дат, где рождается новый день. На кольце они легли ровно друг напротив друга, через 54 шага. На линии смены дат стоит глава 42 ${T(42)}, на Гринвиче — глава 96 ${T(96)}. Фокус и прогулка — две стороны одного времени.`, big: '54', small: 'шага = 180°' },
      { id: 'gold', e: '🌀', t: 'Золотой шаг 41', sub: '108 × (1 − 1/φ) ≈ 41', c: '#f0c060', nodes: gold, polys: [gold], seq: gold,
        text: `Если идти по кольцу золотым углом (137,5°, это 41 шаг), из Батуми первый же шаг попадает на линию смены дат — главу 42. Дальше путь проходит так: ${gold.slice(0, 7).join(' → ')} → … Так растут семечки подсолнуха: ни одна не закрывает другую. Тринадцать шагов — тринадцать мест, равномерно рассыпанных по планете.`, big: '41', small: 'шаг φ' },
      { id: 'thru', e: '🕳️', t: 'Сквозь Землю', sub: 'настоящие антиподы', c: '#ffffff', nodes: top.flatMap(x => [x[1], x[2]]), pairs: top.map(x => [x[1], x[2]]), arcs: top.map(x => [x[1], x[2]]),
        text: `Сектора-антиподы стоят напротив друг друга по долготе, а у некоторых пар и сами места почти пронзают планету насквозь. Самая точная пара — ${top[0][1]} ${B[top[0][1]].place} и ${top[0][2]} ${B[top[0][2]].place}: ${fmt(top[0][0])} км из максимальных 20 015, то есть ${Math.round(top[0][0] / 20015 * 100)}% пути сквозь Землю. Дальше идут ${top.slice(1, 4).map(x => x[1] + '↔' + x[2]).join(', ')}.`, big: Math.round(top[0][0] / 20015 * 100) + '%', small: 'сквозь Землю' },
      { id: 'silk', e: '🐫', t: 'Пояс Батуми', sub: 'широта 40–43° с. ш.', c: '#e2b552', nodes: silk, band: [[39.5, 43]], polys: [silk.filter(n => n <= 9)],
        text: `На широте Батуми лежат главы ${silk.join(', ')}. Начало книги (1–9) идёт по Шёлковому пути: Батуми, Дербент, Апшерон, Бухара, Самарканд, Ташкент. А последние главы (97, 102) возвращаются на ту же широту в Европе. Кольцо начинается и заканчивается на одной параллели.`, big: silk.length, small: 'глав на широте' },
      { id: 'eq', e: '🟰', t: 'Экватор девяти', sub: '±10° от экватора', c: '#5fd0bf', nodes: eq, band: [[-10, 10]],
        text: `У экватора, в поясе ±10°, стоит ровно ${eq.length} глав: ${eq.join(', ')}. Девятка — число Источника в коде 3-6-9. Здесь Боробудур, флейты Малаиты, Панамский канал, Рорайма, устье Амазонки и Норонья: середина планеты отдана созиданию, потоку и снам.`, big: eq.length, small: 'у экватора' },
      { id: 'trop', e: '☀️', t: 'Тропики Солнца', sub: '23°26′ с. ш. и ю. ш.', c: '#ef7a6b', nodes: trN.concat(trS), band: [[21, 25.6], [-26, -21]], latLines: [23.44, -23.44],
        text: `Тропики — границы, где Солнце бывает в зените. У северного тропика ${trN.length} глав (${trN.join(', ')}), у южного ${trS.length} (${trS.join(', ')}). Маскат, Варанаси, Гавана, Глаз Сахары — на севере; Улуру, Атакама, Игуасу — на юге. Всего ${trN.length + trS.length} глав, которые хотя бы раз в год стоят прямо под Солнцем.`, big: trN.length + trS.length, small: 'под зенитом' },
      { id: 'tri', e: '🔺', t: 'Треугольник силы', sub: `главы ${tri(sel).join(' · ')}`, c: '#f0c060', nodes: tri(sel), polys: [tri(sel)], closed: true, loop: tri(sel),
        text: `Каждая глава вписана в равносторонний треугольник: n, n+36, n+72 — три меридиана через 120°. Для главы ${sel} это ${tri(sel).map(n => n + ' ' + T(n)).join(', ')}. Всего на кольце 36 таких треугольников. Выбери другую главу — треугольник перестроится.`, big: '36', small: 'треугольников' },
      { id: 'cross', e: '✚', t: 'Крест сторон света', sub: `главы ${cross(sel).join(' · ')}`, c: '#86aef0', nodes: cross(sel), polys: [cross(sel)], closed: true, loop: cross(sel),
        text: `Четыре главы через 90°: n, n+27, n+54, n+81. Для главы ${sel}: ${cross(sel).map(n => n + ' ' + A.BY[n].place).join(' · ')}. Это крест, который делит планету на четыре четверти; 27 крестов на кольце, 27 = 3 × 9.`, big: '27', small: 'крестов' },
      { id: 'ray', e: '✳️', t: 'Двенадцать лучей', sub: `цифровой корень ${A.droot(sel)}`, c: '#b49cf5', nodes: ray(sel), polys: [ray(sel)], closed: true, loop: ray(sel),
        text: `Главы с одинаковым цифровым корнем стоят через каждые 30° — двенадцать лучей, как часы. Луч главы ${sel} (корень ${A.droot(sel)}): ${ray(sel).join(', ')}. Луч девятки — главы 9, 18, 27 … 108: ось Источника, на которой стоят Ташкент, Золотой треугольник, Улуру и Гёбекли-Тепе.`, big: '12', small: 'лучей' },
      { id: 'north', e: '🧊', t: 'Северный совет', sub: 'выше 60° с. ш.', c: '#86aef0', nodes: north, band: [[60, 72]],
        text: `За 60-й параллелью собрались главы ${north.join(', ')}. Аляска и Юкон — это слой наблюдателя и лидерства: мысли, люди, синхронизация, вожак, толпа, своя игра. А Исландия хранит тело: органы и сознание, боль ниже головы. Чем холоднее, тем больше книга говорит о людях и о связи.`, big: north.length, small: 'глав на севере' },
      { id: 'close', e: '🔁', t: 'Замыкание кольца', sub: 'конец рядом с началом', c: '#ef7a6b', nodes: [...new Set(cl.flatMap(x => [x[1], x[2]]))], pairs: cl.map(x => [x[1], x[2]]), arcs: cl.map(x => [x[1], x[2]]),
        text: `Кольцо замыкается не только по меридиану. Последние главы (97–108) на планете ближе всего к первым: ${cl.slice(0, 3).map(x => `${x[1]} ${B[x[1]].place.split(',')[0]} ↔ ${x[2]} ${B[x[2]].place.split(',')[0]} — ${fmt(x[0])} км`).join('; ')}. Финал книги — у порога её начала.`, big: '1↔108', small: 'одна дверь' },
      { id: 'ring', e: '🌍', t: 'Длина пути', sub: `${fmt(st.ring)} км по кольцу`, c: '#f0c060', nodes: [1], ring: true,
        text: `Если пройти все 108 глав по порядку и вернуться в Батуми, получится ${fmt(st.ring)} км — ${st.laps.toFixed(1).replace('.', ',')} оборота вокруг Земли. На север от экватора стоят ${st.north} глав, на юг ${st.south}. Кольцо — это не одна петля, а спираль, которая несколько раз обходит планету, поднимаясь и опускаясь по широтам.`, big: st.laps.toFixed(1).replace('.', ','), small: 'оборота Земли' }
    ]
  }

  /* ---------- слой визуализации на глобусе ---------- */
  const PT = n => [A.BY[n].lon, A.BY[n].lat]
  function vis(o) {
    if (!MAP || !MAP.getSource('k2')) return
    const f = []
    ;(o.arcs || []).forEach(([a, b]) => f.push(A.F({ type: 'LineString', coordinates: A.arc(PT(a), PT(b), 96) }, { k: 'arc' })))
    ;(o.polys || []).forEach(seq => { const s = o.closed ? seq.concat(seq[0]) : seq; for (let i = 0; i < s.length - 1; i++) f.push(A.F({ type: 'LineString', coordinates: A.arc(PT(s[i]), PT(s[i + 1]), 64) }, { k: 'poly' })) })
    ;(o.latLines || []).forEach(l => { const c = []; for (let x = -180; x <= 180; x += 4) c.push([x, l]); f.push(A.F({ type: 'LineString', coordinates: c }, { k: 'lat' })) })
    MAP.getSource('k2').setData(A.FC(f))
    const bands = (o.band || []).map(([a, b]) => { const r = []; for (let x = -180; x <= 180; x += 6) r.push([x, a]); for (let x = 180; x >= -180; x -= 6) r.push([x, b]); r.push(r[0]); return A.F({ type: 'Polygon', coordinates: [r] }) })
    MAP.getSource('k2b').setData(A.FC(bands))
    MAP.getSource('k2p').setData(A.FC((o.nodes || []).map(n => A.F({ type: 'Point', coordinates: PT(n) }, { n }))))
    MAP.setPaintProperty('k2-l', 'line-color', o.c || '#f0c060'); MAP.setPaintProperty('k2-b', 'fill-color', o.c || '#f0c060'); MAP.setPaintProperty('k2-p', 'circle-stroke-color', o.c || '#f0c060')
    if (o.ring) MAP.setPaintProperty('ring-all', 'line-opacity', 0.85); else MAP.setPaintProperty('ring-all', 'line-opacity', 0.28)
    const ns = o.nodes || []
    if (ns.length) {
      const lat = ns.reduce((s, n) => s + A.BY[n].lat, 0) / ns.length
      const lon = ns.length === 2 ? (A.BY[ns[0]].lon + (Math.abs(A.BY[ns[0]].lon - A.BY[ns[1]].lon) > 180 ? 180 : 0)) : A.BY[ns[0]].lon
      A.stopSpin()
      MAP.flyTo({ center: [o.band ? lon : lon, o.band ? (o.band[0][0] + o.band[0][1]) / 2 : Math.max(-50, Math.min(50, lat))], zoom: innerWidth < 760 ? 0.45 : 1.45, pitch: 0, bearing: 0, duration: 2400, essential: true, padding: pad() })
    }
  }
  function clearVis() { if (!MAP || !MAP.getSource('k2')) return; ['k2', 'k2b', 'k2p'].forEach(s => MAP.getSource(s).setData(A.FC([]))); MAP.setPaintProperty('ring-all', 'line-opacity', 0.28) }
  const pad = () => innerWidth < 760 ? { top: 40, bottom: Math.round(innerHeight * 0.5), left: 0, right: 0 } : { top: 0, bottom: 0, left: 400, right: 0 }

  /* ---------- общий выдвижной экран ---------- */
  let TAB = ''
  function drawer(tab) {
    const d = $('#d2')
    if (TAB === tab && d.classList.contains('on')) { d.classList.remove('on'); TAB = ''; syncTools(); clearVis(); return }
    TAB = tab; d.classList.add('on'); if (innerWidth < 760) { $('#card').classList.remove('on'); document.body.classList.remove('card'); lift(false) } $('#list').classList.remove('on'); $('#tList').classList.remove('on'); syncTools()
    $('#d2Tabs').innerHTML = [['ins', '✦ Инсайты'], ['sto', '🧭 Сюжеты'], ['sun', '☀️ Солнце']].map(([k, t]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${t}</button>`).join('')
    $$('#d2Tabs button').forEach(b => b.onclick = () => { TAB = ''; drawer(b.dataset.t) })
    if (tab === 'ins') renderIns(); if (tab === 'sto') renderSto(); if (tab === 'sun') renderSun()
  }
  function syncTools() { ['ins', 'sto', 'sun'].forEach(k => { const b = $('#t2' + k); if (b) b.classList.toggle('on', TAB === k && $('#d2').classList.contains('on')) }) }
  const chips = ns => `<div class="nchips">${ns.map(n => `<button class="nc ${A.st(n)}" data-n="${n}" style="${A.st(n) === 'open' ? '--c:' + A.col(n) : ''}"><b>${n}</b><span>${A.st(n) === 'lock' ? 'в тумане' : A.esc(A.BY[n].place.split(',')[0])}</span></button>`).join('')}</div>`
  function wireChips(root) { $$('.nc', root).forEach(b => b.onclick = () => { A.select(+b.dataset.n); if (innerWidth < 760) $('#d2').classList.remove('on'), syncTools() }) }

  function renderIns(openId) {
    const L = insights(), B = $('#d2Body')
    if (!openId) {
      B.innerHTML = `<div class="hero2">${ringOverview()}<div><h3>Закономерности кольца</h3><p>Двенадцать находок, которые получились из самих координат мест. Нажми на любую — увидишь схему, линии на глобусе и главы, которые она связывает.</p></div></div>` +
        `<div class="icards">${L.map(i => `<button class="ic" data-i="${i.id}" style="--c:${i.c}"><span class="ie">${i.e}</span><span class="it"><b>${A.esc(i.t)}</b><small>${A.esc(i.sub)}</small></span><span class="ib">${A.esc(String(i.big))}</span></button>`).join('')}</div>`
      $$('.ic', B).forEach(b => b.onclick = () => renderIns(b.dataset.i)); clearVis(); bindRing(B); return
    }
    const i = L.find(x => x.id === openId); if (!i) return renderIns()
    const sch = i.band ? latSchema(i.band, i.nodes, i.c) : schema({ nodes: i.nodes, polys: i.polys, pairs: i.pairs, closed: i.closed, color: i.c, big: String(i.big), small: i.small, label: i.t })
    B.innerHTML = `<button class="back2" id="insBack">← все закономерности</button><div class="idet" style="--c:${i.c}"><div class="ihead"><span class="ie">${i.e}</span><div><h3>${A.esc(i.t)}</h3><small>${A.esc(i.sub)}</small></div></div><div class="schw">${sch}</div><p class="itext">${A.esc(i.text)}</p><div class="k6">Главы закономерности</div>${chips(i.nodes)}<div class="row2">${i.seq || i.loop ? '<button class="pri" id="insTour">Пролететь по линии</button>' : ''}<button id="insShow">Показать на глобусе</button></div></div>`
    $('#insBack').onclick = () => renderIns()
    $('#insShow').onclick = () => vis(i)
    if ($('#insTour')) $('#insTour').onclick = () => tour(i.loop ? i.loop.concat(i.loop[0]) : i.seq, i.t)
    wireChips(B); vis(i)
  }
  // мини-кольцо прогресса: 108 делений, нажатие — к главе
  function ringOverview() { const d = [...A.DONE].filter(n => n <= 108).length; return `<div class="ringov" title="Нажми на деление — откроется глава">${schema({ nodes: [], big: d, small: 'из 108 пройдено', label: 'Прогресс по кольцу' })}</div>` }
  function bindRing(root) {
    const svg = $('.ringov svg', root); if (!svg) return
    svg.addEventListener('click', e => { const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 300 - 150, y = (e.clientY - r.top) / r.height * 300 - 150; if (Math.hypot(x, y) < 90) return; let a = Math.atan2(y, x) / R + 90; if (a < 0) a += 360; A.select(Math.round(a / (360 / 108)) % 108 + 1) })
  }

  /* ---------- сюжетные линии ---------- */
  function renderSto(openId) {
    const B = $('#d2Body')
    const prog = s => { const d = s.n.filter(n => A.DONE.has(n)).length, o = s.n.filter(n => A.st(n) !== 'lock').length; return { d, o, p: d / s.n.length } }
    if (!openId) {
      B.innerHTML = `<p class="lead2">Сюжет — это нить из глав одной темы, которая проходит через всю планету. Открывай главы линии в игре, и сюжет будет проявляться на глобусе.</p><div class="slist">${STO.map(s => { const g = prog(s); return `<button class="sc" data-s="${s.id}" style="--c:${s.c}"><span class="se">${s.e}</span><span class="st2"><b>${A.esc(s.t)}</b><small>${g.d} из ${s.n.length} пройдено · открыто ${g.o}</small><i><u style="width:${Math.round(g.p * 100)}%"></u></i></span></button>` }).join('')}</div>`
      $$('.sc', B).forEach(b => b.onclick = () => renderSto(b.dataset.s)); clearVis(); return
    }
    const s = STO.find(x => x.id === openId), g = prog(s)
    B.innerHTML = `<button class="back2" id="stoBack">← все сюжеты</button><div class="idet" style="--c:${s.c}"><div class="ihead"><span class="ie">${s.e}</span><div><h3>${A.esc(s.t)}</h3><small>${g.d} из ${s.n.length} пройдено · ${g.o === s.n.length ? 'вся линия открыта' : 'в тумане ' + (s.n.length - g.o)}</small></div></div><div class="schw">${schema({ nodes: s.n, polys: [s.n], color: s.c, big: g.d + '/' + s.n.length, small: 'глав линии', label: s.t })}</div><p class="itext">${A.esc(s.d)}</p>${chips(s.n)}<div class="row2"><button class="pri" id="stoTour">Пройти линию</button><button id="stoShow">Показать на глобусе</button></div></div>`
    const o = { nodes: s.n, polys: [s.n], c: s.c }
    $('#stoBack').onclick = () => renderSto(); $('#stoShow').onclick = () => vis(o); $('#stoTour').onclick = () => tour(s.n, s.t)
    wireChips(B); vis(o)
  }
  let TT = 0
  function tour(list, name) {
    clearTimeout(TT); let i = 0
    const bar = $('#tour'); bar.classList.add('on')
    const step = () => { if (i >= list.length) { bar.classList.remove('on'); A.toast(`Линия «${A.esc(name)}» пройдена`); return } const n = list[i++]; $('#tourT').textContent = `${name} · ${i}/${list.length} · глава ${n}`; A.select(n, { dur: 2400, zoom: 3.4 }); TT = setTimeout(step, 4200) }
    $('#tourX').onclick = () => { clearTimeout(TT); bar.classList.remove('on') }
    if (innerWidth < 760) { $('#d2').classList.remove('on'); syncTools() }
    step()
  }

  /* ---------- солнце над кольцом ---------- */
  const sectorOf = lon => wrapN(Math.floor(((lon - A.L0) % 360 + 360) % 360 / A.W) + 1)
  function sunNow() {
    const G = window.GEO; if (!G || !G.subsolar) return null
    const ss = G.subsolar(new Date()), noon = sectorOf(ss[0]), rise = sectorOf(ss[0] - 90), set = sectorOf(ss[0] + 90), mid = sectorOf(ss[0] + 180)
    return { ss, noon, rise, set, mid }
  }
  let NIGHT = false
  function renderSun() {
    const B = $('#d2Body'), s = sunNow()
    if (!s) { B.innerHTML = '<p class="lead2">Расчёт солнца сейчас недоступен.</p>'; return }
    const row = (k, e, t, n) => `<button class="sunr" data-n="${n}"><span class="se">${e}</span><span><small>${t}</small><b>Глава ${n} · ${A.st(n) === 'lock' ? 'в тумане' : A.esc(A.BY[n].place.split(',')[0])}</b><i>«${A.esc(A.TITLES[n - 1])}»</i></span></button>`
    B.innerHTML = `<p class="lead2">Солнце идёт по кольцу в реальном времени: за сутки оно проходит все 108 меридианов, примерно одну главу за 13 минут 20 секунд.</p>
      <div class="sunbox">${row('noon', '☀️', 'Сейчас полдень над', s.noon)}${row('rise', '🌅', 'Рассвет встречают', s.rise)}${row('set', '🌇', 'Закат провожают', s.set)}${row('mid', '🌑', 'Полночь у', s.mid)}</div>
      <label class="tg2"><input type="checkbox" id="nightT" ${NIGHT ? 'checked' : ''}><span><b>Ночь на планете</b><small>терминатор в реальном времени</small></span></label>
      ${Math.abs(s.ss[1]) > 23.2 ? `<div class="sunbox" style="margin-top:10px"><div class="sunr" style="--c:#ef7a6b"><span class="se">${s.ss[1] < 0 ? '❄️' : '🔥'}</span><span><small>Сегодня солнцестояние</small><b>Солнце стоит над ${s.ss[1] < 0 ? 'южным' : 'северным'} тропиком</b><i>В этот день в зенит попадают главы инсайта «Тропики Солнца»</i></span></div></div>` : ''}<p class="mute2">Солнце в зените над точкой ${A.latTxt(s.ss[1])}, ${A.lonTxt(s.ss[0])} — это сектор главы ${s.noon}.</p>`
    $$('.sunr', B).forEach(b => b.onclick = () => A.select(+b.dataset.n))
    $('#nightT').onchange = e => { NIGHT = e.target.checked; night() }
    if (!NIGHT) { NIGHT = true; $('#nightT').checked = true; night() }
    MAP && MAP.flyTo({ center: [s.ss[0], 10], zoom: innerWidth < 760 ? 0.45 : 1.45, pitch: 0, duration: 2000, essential: true, padding: pad() })
  }
  function night() { if (!MAP || !MAP.getSource('k2n')) return; const G = window.GEO; MAP.getSource('k2n').setData(NIGHT && G && G.nightPoly ? A.FC([A.F({ type: 'Polygon', coordinates: [G.nightPoly(new Date())] })]) : A.FC([])) }
  setInterval(() => { if (NIGHT) night(); if (TAB === 'sun' && $('#d2').classList.contains('on')) { const sc = $('#d2Body').scrollTop; renderSun(); $('#d2Body').scrollTop = sc } }, 60000)

  /* ---------- лифт ---------- */
  let FLOOR = -1
  function lift(open) {
    const L = $('#lift2'); open = open == null ? !L.classList.contains('on') : open
    L.classList.toggle('on', open); $('#t2lift').classList.toggle('on', open); document.body.classList.toggle('lifton', open)
    if (open && innerWidth < 760) { $('#card').classList.remove('on'); document.body.classList.remove('card'); $('#d2').classList.remove('on'); TAB = ''; syncTools() }
    if (!open) { setFloor(-1); return }
    const cur = A.sel() || A.home(); renderLift(); setFloor(A.layerOf(cur), true); $('#lfGo').dataset.n = cur; $('#lfGo').disabled = A.st(cur) === 'lock'; $('#lfNow').innerHTML = `Сейчас: глава <b>${cur}</b> · этаж ${ROM[A.layerOf(cur)]}`
  }
  function renderLift() {
    const floors = []; for (let i = 10; i >= 0; i--) floors.push(i)
    $('#lfShaft').innerHTML = floors.map(i => { const a = i === 10 ? 101 : i * 10 + 1, b = i === 10 ? 113 : i * 10 + 10, ns = []; for (let n = a; n <= b; n++) ns.push(n); const d = ns.filter(n => A.DONE.has(n)).length
      return `<div class="fl" data-f="${i}" style="--c:${A.LAY[i][2]}"><button class="flb" data-f="${i}"><b>${ROM[i]}</b><span>${A.esc(A.LAY[i][1])}</span><small>${d}/${ns.length}</small></button><div class="doors">${ns.map(n => `<button class="door ${A.st(n)}" data-n="${n}" aria-label="Глава ${n}">${n}</button>`).join('')}</div></div>` }).join('') + '<div id="lfCab"></div>'
    $$('.flb', $('#lfShaft')).forEach(b => b.onclick = () => setFloor(+b.dataset.f))
    $$('.door', $('#lfShaft')).forEach(b => b.onclick = () => ride(+b.dataset.n))
  }
  function setFloor(i, quiet) {
    FLOOR = i
    $$('#lfShaft .fl').forEach(f => f.classList.toggle('cur', +f.dataset.f === i))
    const cur = $(`#lfShaft .fl[data-f="${i}"]`); if (cur) { cur.scrollIntoView({ block: 'nearest', behavior: quiet ? 'auto' : 'smooth' }); $('#lfCab').style.transform = `translateY(${cur.offsetTop}px)`; $('#lfCab').style.height = cur.offsetHeight + 'px' }
    if (!MAP || !MAP.getLayer('pts-c')) return
    if (i < 0) { MAP.setPaintProperty('pts-c', 'circle-opacity', 1); MAP.setPaintProperty('pts-c', 'circle-stroke-opacity', 1); MAP.setPaintProperty('pts-num', 'text-opacity', 1); clearVis(); return }
    MAP.setPaintProperty('pts-c', 'circle-opacity', ['case', ['==', ['get', 'L'], i], 1, 0.18]); MAP.setPaintProperty('pts-c', 'circle-stroke-opacity', ['case', ['==', ['get', 'L'], i], 1, 0.2]); MAP.setPaintProperty('pts-num', 'text-opacity', ['case', ['==', ['get', 'L'], i], 1, 0.15])
    const a = i === 10 ? 101 : i * 10 + 1, b = i === 10 ? 108 : i * 10 + 10, ns = []; for (let n = a; n <= b; n++) ns.push(n)
    if (!quiet) { whoosh(0.6); $('#lfNow').innerHTML = `Этаж <b>${ROM[i]}</b> · ${A.esc(A.LAY[i][1])}` }
    vis({ nodes: i === 10 ? ns.concat([109, 110, 111, 112, 113]) : ns, polys: [ns], c: A.LAY[i][2] })
  }
  function ride(n) {
    const f = A.layerOf(n); if (f !== FLOOR) setFloor(f, true)
    $('#lfNow').innerHTML = `Едем к главе <b>${n}</b>…`
    streaks(1300, () => { A.select(n, { dur: 2200 }); $('#lfNow').innerHTML = `Глава <b>${n}</b> · ${A.st(n) === 'lock' ? 'в тумане' : A.esc(A.BY[n].place.split(',')[0])}`; $('#lfGo').disabled = A.st(n) === 'lock'; $('#lfGo').dataset.n = n; if (innerWidth < 760) lift(false) })
  }
  // полёт сквозь шахту: световые полосы
  function streaks(D, cb) {
    const c = $('#lfFx'), x = c.getContext('2d'); c.classList.add('on'); whoosh(D / 1000)
    const w = c.width = innerWidth * devicePixelRatio, h = c.height = innerHeight * devicePixelRatio, t0 = performance.now()
    const S = Array.from({ length: 160 }, () => ({ x: Math.random() * w, y: Math.random() * h, l: 40 + Math.random() * 260, v: 0.6 + Math.random() * 1.6, c: Math.random() < 0.35 ? '255,216,138' : '170,200,255' }))
    const f = t => { const k = (t - t0) / D; x.clearRect(0, 0, w, h); const a = Math.sin(Math.min(1, k) * Math.PI); S.forEach(s => { s.y = (s.y + s.v * 38 * devicePixelRatio) % (h + s.l); x.strokeStyle = `rgba(${s.c},${0.15 + 0.6 * a})`; x.lineWidth = 1.4 * devicePixelRatio; x.beginPath(); x.moveTo(s.x, s.y - s.l * a); x.lineTo(s.x, s.y); x.stroke() }); if (k < 1) requestAnimationFrame(f); else { c.classList.remove('on'); cb && cb() } }
    requestAnimationFrame(f)
  }
  let AC = null
  function whoosh(sec) { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const n = AC.createBufferSource(), L = Math.floor(AC.sampleRate * sec), b = AC.createBuffer(1, L, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / L) * 0.12; n.buffer = b; const fl = AC.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.setValueAtTime(300, AC.currentTime); fl.frequency.linearRampToValueAtTime(1600, AC.currentTime + sec); n.connect(fl).connect(AC.destination); n.start() } catch {} }

  /* ---------- карточка главы: фото, справка, связи ---------- */
  const WK = (() => { try { return JSON.parse(localStorage.getItem('krug-wiki') || '{}') } catch { return {} } })()
  async function wiki(n) {
    if (WK[n]) return WK[n]
    const q = WIKI[n] || A.BY[n].place.split(',')[0]
    const url = `https://ru.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrlimit=1&prop=pageimages|extracts|info&inprop=url&piprop=thumbnail&pithumbsize=960&exintro=1&explaintext=1&exsentences=3`
    const r = await fetch(url); const j = await r.json(); const pg = j && j.query && Object.values(j.query.pages)[0]
    if (!pg) return null
    const v = { img: pg.thumbnail && pg.thumbnail.source, ext: (pg.extract || '').replace(/\s*\([^)]{0,140}\)/g, '').trim(), url: pg.fullurl, t: pg.title }
    WK[n] = v; try { localStorage.setItem('krug-wiki', JSON.stringify(WK)) } catch {}
    return v
  }
  function card(n, s) {
    if (!A) A = window.__krug
    const host = $('#cMeta'); if (!host) return
    let box = $('#c2'); if (!box) { box = document.createElement('div'); box.id = 'c2'; host.after(box) }
    const p = A.BY[n], lock = s === 'lock'
    let h = ''
    if (!lock) h += `<figure class="ph" id="c2ph"><div class="phs"></div><figcaption></figcaption></figure>`
    else h += `<div class="ph lockph"><div>${p.emoji ? '🌫️' : ''}</div><span>Фото и справка о месте проявятся, когда глава откроется</span></div>`
    if (n <= 108) {
      const t3 = tri(n).filter(x => x !== n), c4 = cross(n).filter(x => x !== n), gp = [wrapN(n - 41), wrapN(n + 41)]
      const nr = nearest(n, 3), so = storiesOf(n)
      const ch = (x, lab) => `<button class="lk ${A.st(x)}" data-n="${x}"><small>${lab}</small><b>${x}</b></button>`
      h += `<div class="k6">Связи главы на кольце</div><div class="links">${ch(A.anti(n), 'антипод')}${t3.map(x => ch(x, 'треугольник')).join('')}${c4.filter(x => x !== A.anti(n)).map(x => ch(x, 'крест')).join('')}${gp.map(x => ch(x, 'шаг φ')).join('')}</div>`
      h += `<div class="k6">Ближайшие на планете</div><div class="links">${nr.map(([d, x]) => `<button class="lk wide ${A.st(x)}" data-n="${x}"><small>${fmt(d)} км</small><b>${x} · ${A.st(x) === 'lock' ? 'в тумане' : A.esc(A.BY[x].place.split(',')[0])}</b></button>`).join('')}</div>`
      if (so.length) h += `<div class="k6">Сюжетные линии</div><div class="links">${so.map(x => `<button class="lk wide sto" data-s="${x.id}" style="--c:${x.c}"><small>${x.e} сюжет</small><b>${A.esc(x.t)}</b></button>`).join('')}</div>`
    }
    h += `<div class="row2 c2act"><a class="btn2" href="../karta/#@${p.lat.toFixed(5)},${p.lon.toFixed(5)},${n > 108 && Math.abs(p.lat) > 80 ? 3 : 15.5}z,${n > 108 && Math.abs(p.lat) > 80 ? 0 : 60}p,0b,${n > 108 && Math.abs(p.lat) > 80 ? 'globe' : '3d'}">◈ В Пространстве</a><button class="btn2" id="c2lift">⇕ Лифт</button></div>`
    box.innerHTML = h
    $$('.lk[data-n]', box).forEach(b => b.onclick = () => A.select(+b.dataset.n))
    $$('.lk[data-s]', box).forEach(b => b.onclick = () => { TAB = ''; drawer('sto'); renderSto(b.dataset.s) })
    $('#c2lift').onclick = () => { lift(true); setFloor(A.layerOf(n), true) }
    if (!lock) wiki(n).then(v => {
      const f = $('#c2ph'); if (!f || A.sel() !== n) return
      if (!v || !v.img) { f.classList.add('noimg'); f.querySelector('.phs').innerHTML = `<span>${p.emoji}</span>`; if (v && v.ext) f.querySelector('figcaption').innerHTML = `${A.esc(v.ext)} <a href="${v.url}" target="_blank" rel="noopener">Википедия ↗</a>`; return }
      const im = new Image(); im.alt = p.place; im.decoding = 'async'; im.onload = () => { const s0 = f.querySelector('.phs'); s0.replaceWith(im); im.classList.add('in') }; im.src = v.img
      f.querySelector('figcaption').innerHTML = `${v.ext ? A.esc(v.ext) + ' ' : ''}<a href="${v.url}" target="_blank" rel="noopener">${A.esc(v.t)} · Википедия ↗</a>`
    }).catch(() => { const f = $('#c2ph'); if (f) { f.classList.add('noimg'); f.querySelector('.phs').innerHTML = `<span>${p.emoji}</span>` } })
  }

  /* ---------- подключение ---------- */
  function ready(api) {
    A = api; MAP = api.map
    const before = MAP.getLayer('pts-glow') ? 'pts-glow' : undefined
    MAP.addSource('k2n', { type: 'geojson', data: A.FC([]) })
    MAP.addSource('k2b', { type: 'geojson', data: A.FC([]) })
    MAP.addSource('k2', { type: 'geojson', data: A.FC([]) })
    MAP.addSource('k2p', { type: 'geojson', data: A.FC([]) })
    MAP.addLayer({ id: 'k2-n', type: 'fill', source: 'k2n', paint: { 'fill-color': '#01030b', 'fill-opacity': 0.42 } }, MAP.getLayer('sec-f') ? 'sec-f' : before)
    MAP.addLayer({ id: 'k2-b', type: 'fill', source: 'k2b', paint: { 'fill-color': '#f0c060', 'fill-opacity': 0.12 } }, before)
    MAP.addLayer({ id: 'k2-l', type: 'line', source: 'k2', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#f0c060', 'line-width': ['case', ['==', ['get', 'k'], 'lat'], 1.2, 2.4], 'line-opacity': 0.9, 'line-blur': 0.4 } }, before)
    MAP.addLayer({ id: 'k2-p', type: 'circle', source: 'k2p', paint: { 'circle-radius': 11, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-width': 2, 'circle-stroke-color': '#f0c060', 'circle-pitch-alignment': 'map' } }, before)
    // кнопки
    const tools = $('#tools')
    const mk = (id, title, svg, fn) => { const b = document.createElement('button'); b.id = id; b.title = title; b.setAttribute('aria-label', title); b.innerHTML = svg; b.onclick = fn; tools.insertBefore(b, $('#tHome')); return b }
    mk('t2ins', 'Инсайты и закономерности', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4z"/></svg>', () => drawer('ins'))
    mk('t2sto', 'Сюжетные линии', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 18c3-8 6 0 9-6s5-6 7-6"/><circle cx="4" cy="18" r="1.8"/><circle cx="20" cy="6" r="1.8"/></svg>', () => drawer('sto'))
    mk('t2lift', 'Лифт по слоям', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M12 3v18M8.5 9l1.5-2 1.5 2M12.5 15l1.5 2 1.5-2"/></svg>', () => lift())
    mk('t2sun', 'Солнце над кольцом', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>', () => drawer('sun'))
    $('#d2X').onclick = () => { $('#d2').classList.remove('on'); TAB = ''; syncTools(); clearVis() }
    $('#lfX').onclick = () => lift(false)
    $('#lfGo').onclick = () => { const n = +$('#lfGo').dataset.n || A.sel(); if (n) A.goGame(n) }
    $('#tList').addEventListener('click', () => { $('#d2').classList.remove('on'); TAB = ''; syncTools() })
    // поиск в списке глав
    const lh = $('#list header'); if (lh && !$('#lsQ')) { const i = document.createElement('input'); i.id = 'lsQ'; i.type = 'search'; i.placeholder = 'Поиск: глава, место, страна'; i.setAttribute('aria-label', 'Поиск по главам'); lh.appendChild(i); i.oninput = () => searchList(i.value) }
  }
  function searchList(q) {
    q = q.trim().toLowerCase()
    $$('#lsBody .chip').forEach(c => { const n = +c.dataset.n, p = A.BY[n], hay = (n + ' ' + A.TITLES[n - 1] + ' ' + (A.st(n) === 'lock' ? '' : p.place + ' ' + p.country)).toLowerCase(); c.style.display = !q || hay.includes(q) ? '' : 'none' })
    let box = $('#lsRes'); if (!box) { box = document.createElement('div'); box.id = 'lsRes'; $('#lsBody').prepend(box) }
    if (!q || q.length < 2) { box.innerHTML = ''; return }
    const hits = Object.values(A.BY).filter(p => (p.n + ' ' + A.TITLES[p.n - 1] + ' ' + (A.st(p.n) === 'lock' ? '' : p.place + ' ' + p.country)).toLowerCase().includes(q)).slice(0, 8)
    box.innerHTML = hits.length ? hits.map(p => `<button class="hit" data-n="${p.n}"><b>${p.n}</b><span>${A.esc(A.TITLES[p.n - 1])}<small>${A.st(p.n) === 'lock' ? 'в тумане' : A.esc(p.place)}</small></span></button>`).join('') : '<p class="mute2">Ничего не нашлось.</p>'
    $$('.hit', box).forEach(b => b.onclick = () => A.select(+b.dataset.n, { fly: true }))
  }
  window.KRUG2 = { ready, card, insights, stories: STO }
})()
