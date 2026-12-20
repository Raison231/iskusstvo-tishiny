/* Кольцо 108 — главы «Искусства тишины» на настоящем глобусе.
   Состояние берётся из игры: index.html каждые несколько секунд пишет снимок в localStorage['iit-globe']. */
(() => {
  'use strict'
  const $ = s => document.querySelector(s)
  const L0 = window.KRUG_L0, W = window.KRUG_W
  const ROWS = window.KRUG.concat(window.KRUG_X)
  const BY = {}; ROWS.forEach(r => { BY[r[0]] = { n: r[0], place: r[1], country: r[2], lat: r[3], lon: r[4], emoji: r[5], hook: r[6] } })
  const LAY = window.KRUG_LAYERS, layerOf = window.KRUG_layerOf
  const TITLES = ['Состояния и их суть','Ответственность — как её брать и зачем?','Взаимосвязи и причинно-следственные связи','Интуиция и прогулки','Создание собственной медитации','Материя — дух = проявление','Суть и принцип счастья','Духовность и её место в мире','Инструменты религий','Искусство отражений','Дуальность — лифт к осознанности','Циклы, колёса и статика','Движение и его главный принцип','Золотое сечение / двойственная геометрическая прогрессия','Природный принцип как двигатель мироздания','Создаём свою реальность / игру','Что такое психология?','Зависимости / привязки — кайф / страх','Искусство кайфа','Страх и его 23 сильных стороны','Энергия / эфир — принципы управления','Создание собственных практик','Как остановить / запустить мысли?','Сознание / внутренний мир','Суть потока, реки, океана','Взаимосвязи тела и подсознательных процессов','Здоровье — настоящий принцип «выздоровления»','Органы и их музыка','Вибрации / волна / свет / звук — принципы работы','Как создавать собственные навыки без регистрации и смс','Суть ЕДИНСТВА в себе','Рождение / смерть — жизнь!','Что такое жить?','Иллюзии и внешние факторы','Почему созидание — это тишина','Музыка — средство влияния и релакса','Как создать любой «бизнес», не называя его так','Эмпатия и сверхспособности','Человек — чело, живущее век','Искусство избавления от загонов','Наблюдатель — как это делать экологично','Фокус внимания — точка материализации истинно желаемого','Хотим, желаем, просим, ждём, надеемся… Как нужно?','Почему нам изначально не дали индивидуальную инструкцию к жизни?','Я что-то новое узнал или просто вспомнил?','Что такое мысли?','Как НЕ пользоваться людьми','Манипуляции и влияние','Подсвечивание — самый экологичный путь трансформации','Трансформация — почему это больно и приятно одновременно?','Принцип синхронизации (маятники 3+)','Кто такой настоящий лидер и их виды?','Управление «толпой», или как это больше НЕ будет работать','Принцип игры в своей реальности','Навык адаптации к новому','Как создавать СВОЁ в любой точке мира и не только','Уверенность = сборник информации о себе','Как отпускать прошлые события мгновенно','Как запускать общий процесс самовосстановления?','Почему «магией» мы пользуемся каждый день — как настроить?','Принцип Гарри Поттера — палочка концентрации вектора внимания','Фильмы и способы бесформенного программирования','Почему важно не вовлекаться эмоционально в чужие игры?','Принцип вампиризма','Искусство взаимообмена: опыта, навыков, смыслов, сути','На какую кнопку нажать, чтобы увидеть карту своего пути?','Цели, мечты и желания — что это?','Вектор и как его простраивать?','Как материализовывать без «магии»?','Сообщество и их сила / слабость','Ты — как точка сборки со всей вселенной','Принцип программирования пространства вокруг тебя','Как привлекать в свою жизнь нужных людей?','Искусство задавать вопросы','3 шага к вскрытию глубинной боли','Как наблюдать прошлый опыт, не вылетая из настоящего','Прошлое / будущее / настоящее — почему иллюзия','Почему природную мотивацию подменили на СТРАХ','Хорошие новости для «душ»','Сон — главный принцип и зеркало','Осознанные сны и творческие мастерские сознания','Еда — источник заземления и привязки','Принцип осознанного сухого голодания','Как включить постоянные обновления своей системы?','Компьютерные игры — отражения внутренней реальности','Как открыть творческий канал возможностей','Виды энергий: созидательная, творческая','Принцип золотого сечения — почему он везде в природе?','Взаимосвязи органов и сознания в теле','Почему при головной боли проблема ниже в теле?','Структура нашего тела и его основные части','Энергетические центры и их суть','Искусство смотреть с разных сторон','Лень, или почему мы чего-то ждём?','Самонастройка с помощью единения','Техника 16-минутных созидательных прогулок','Суть масштабирования и втягивания','Как создавать ТОРОВИДНЫЙ поток и притягивать события','Камни — что мы о них помним?','Эзотерика и мистика — способ подменить простоту жизни','Тайные знания — просто природный принцип','Почему кто-то пьёт нашу энергию и как не позволять?','Почему упрощение — ключ к балансу','Как ускорять притяжение желаемого по-другому','Все способы нахождения себя, принцип самосознания','Искусство говорить в лицо','Почему любая борьба выдаивает жизнь из обоих оппонентов','Как филигранно не обманывать себя','Баланс — искусство и суть жизни','Слова = действия (в сознании)','Действие — начало изменений в собственной реальности','Суть всей жизни — движение, создание, наслаждение и опыт','Люди, встречающиеся в нашей жизни, — ключ 🔑 и ответы']
  const RING = 108
  const wrap = x => ((x + 180) % 360 + 360) % 360 - 180
  const secA = n => wrap(L0 + (n - 1) * W)
  const dm = x => { const a = Math.abs(x); let d = Math.floor(a), m = Math.round((a - d) * 60); if (m === 60) { d++; m = 0 } return d + '°' + String(m).padStart(2, '0') + '′' }
  const lonTxt = x => dm(x) + (Math.abs(x) < 1e-6 ? '' : x > 0 ? ' в. д.' : ' з. д.')
  const latTxt = x => dm(x) + (x >= 0 ? ' с. ш.' : ' ю. ш.')
  const droot = n => 1 + (n - 1) % 9
  const anti = n => n > RING ? 0 : ((n - 1 + 54) % RING) + 1
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  const strip = s => String(s || '').replace(/ или undefined/g, '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()

  /* ---------- состояние из игры ---------- */
  const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v) } catch { return d } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } }
  const snap = ls.get('iit-globe', null)
  const guest = !snap
  const DONE = new Set((snap && snap.done) || [])
  const OPEN = new Set((snap && snap.open) || [1])
  const WHY = (snap && snap.why) || {}
  const st = n => DONE.has(n) ? 'done' : OPEN.has(n) ? 'open' : 'lock'
  const seen = new Set(ls.get('iit-krug-seen', []))
  const fresh = [...new Set([...DONE, ...OPEN])].filter(n => !seen.has(n)).sort((a, b) => a - b)
  const home = (() => { const c = snap && snap.cur; if (c && BY[c]) return c; const d = [...DONE].filter(n => n <= RING).sort((a, b) => b - a)[0]; return d || [...OPEN].sort((a, b) => a - b)[0] || 1 })()
  const col = n => n > RING ? '#fff2cf' : LAY[layerOf(n)][2]

  /* ---------- прогресс и список ---------- */
  const doneRing = [...DONE].filter(n => n <= RING).length
  $('#progT').textContent = doneRing + ' / 108'
  setTimeout(() => { $('#progB').style.width = (doneRing / RING * 100).toFixed(1) + '%' }, 400)
  if (guest) $('#lsSub').textContent = 'Игра ещё не начата на этом устройстве: открыта только глава 1. Пройди её в игре, и туман над меридианами начнёт расходиться.'

  function buildList() {
    let h = ''
    LAY.forEach((L, i) => {
      const a = i === 10 ? 101 : i * 10 + 1, b = i === 10 ? 113 : i * 10 + 10
      h += `<div class="lay"><b style="color:${L[2]}">${L[0]}</b><span>${esc(L[1])}</span></div><div class="chips">`
      for (let n = a; n <= b; n++) { const s = st(n); h += `<button class="chip ${s}" data-n="${n}" style="${s === 'open' ? 'color:' + col(n) : ''}" aria-label="Глава ${n}, ${s === 'done' ? 'пройдена' : s === 'open' ? 'открыта' : 'в тумане'}">${n}${n > RING ? '<small>✦</small>' : ''}</button>` }
      h += '</div>'
    })
    $('#lsBody').innerHTML = h
    $('#lsBody').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; select(+b.dataset.n, { fly: true }); if (innerWidth < 760) toggleList(false) }
  }
  buildList()
  function toggleList(on) { const el = $('#list'); on = on == null ? !el.classList.contains('on') : on; el.classList.toggle('on', on); $('#tList').classList.toggle('on', on) }
  $('#tList').onclick = () => toggleList()

  /* ---------- тост ---------- */
  let tT = 0
  function toast(html, ms = 3200) { const t = $('#toast'); t.innerHTML = html; t.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('on'), ms) }

  /* ---------- переход в игру ---------- */
  function goGame(n) {
    try { sessionStorage.setItem('iit-go', '1'); if (n) sessionStorage.setItem('iit-gch', String(n)); sessionStorage.setItem('iit-ret-url', 'krug/'); sessionStorage.setItem('iit-ret-lbl', 'Кольцо 108') } catch {}
    location.href = '../'
  }
  $('#back').addEventListener('click', e => { e.preventDefault(); goGame(0) })

  /* ---------- карточка ---------- */
  let SEL = 0
  function fillCard(n) {
    const p = BY[n], s = st(n), title = TITLES[n - 1] || ''
    const L = LAY[layerOf(n)]
    $('#cNum').innerHTML = `ГЛАВА ${n} · <span style="color:${L[2]}">СЛОЙ ${L[0]}</span>`
    const bd = $('#cBadge'); bd.className = 'badge ' + s; bd.textContent = s === 'done' ? 'пройдена' : s === 'open' ? 'открыта' : 'в тумане'
    $('#cTitle').textContent = title
    if (s === 'lock') {
      $('#cPlace').innerHTML = `<em>🌫️</em><span>Место скрыто туманом меридиана</span>`
      $('#cCountry').textContent = n <= RING ? `Сектор ${lonTxt(secA(n))} — ${lonTxt(secA(n + 1))}` : 'Особая глава вне кольца'
      const why = strip(WHY[n])
      $('#cHook').className = 'veil'; $('#cHook').textContent = why ? 'Как открыть: ' + why : 'Пройди в игре соседнюю главу — и туман над этим меридианом разойдётся.'
    } else {
      $('#cPlace').innerHTML = `<em>${p.emoji}</em><span>${esc(p.place)}</span>`
      $('#cCountry').textContent = p.country + ' · ' + latTxt(p.lat) + ', ' + lonTxt(p.lon)
      $('#cHook').className = ''; $('#cHook').textContent = p.hook
    }
    let m = ''
    if (n <= RING) {
      const a = anti(n), dr = droot(n)
      m += `<div>Меридиан главы<b>${lonTxt(secA(n))}</b></div>`
      m += `<div data-go="${a}">Антипод · 180°<b>Глава ${a} ${st(a) === 'lock' ? '🌫️' : BY[a].emoji}</b></div>`
      m += `<div data-ray="1">Луч числа ${dr}<b>12 глав через 30°</b></div>`
      m += `<div>Шаг от Батуми<b>${n === 1 ? 'точка ноль' : (n - 1) + ' × 3°20′ = ' + dm((n - 1) * W)}</b></div>`
    } else {
      m += `<div>Особая глава<b>ось планеты</b></div><div>Число<b>${n} → ${droot(n)}</b></div>`
    }
    $('#cMeta').innerHTML = m
    $('#cMeta').onclick = e => { const g = e.target.closest('[data-go]'); if (g) return select(+g.dataset.go, { fly: true }); if (e.target.closest('[data-ray]')) { setRays(true); select(SEL, { fly: false }); flyRays() } }
    const prev = n === 1 ? (RING) : n > RING ? n - 1 : n - 1, next = n === RING ? 1 : n >= 113 ? 109 : n + 1
    let act = `<button id="cPrev" aria-label="Предыдущая глава">◀ ${prev}</button>`
    if (s === 'lock') act += `<button class="grow" id="cSweep">Пролететь по меридиану</button>`
    else act += `<button class="pri grow" id="cGo">${s === 'done' ? 'Перечитать в игре' : 'Войти в главу'}</button>`
    act += `<button id="cNext" aria-label="Следующая глава">${next} ▶</button>`
    $('#cAct').innerHTML = act
    try { window.KRUG2 && KRUG2.card(n, s) } catch (e) { console.warn(e) }
    $('#cPrev').onclick = () => select(prev, { fly: true })
    $('#cNext').onclick = () => select(next, { fly: true })
    if ($('#cGo')) $('#cGo').onclick = () => goGame(n)
    if ($('#cSweep')) $('#cSweep').onclick = () => sweepFly(n)
  }
  function openCard(on) { $('#card').classList.toggle('on', on); document.body.classList.toggle('card', on) }
  $('#cX').onclick = () => { openCard(false); SEL = 0; if (MAPOK) { updSel(); setRays(RAYS) } location.hash = '' }

  /* ---------- проверка WebGL ---------- */
  let MAPOK = true
  try { const c = document.createElement('canvas'); if (!(c.getContext('webgl2') || c.getContext('webgl'))) MAPOK = false } catch { MAPOK = false }
  if (!window.maplibregl) MAPOK = false
  function noMap(msg) {
    MAPOK = false
    const e = $('#err'); e.style.display = 'block'; e.innerHTML = esc(msg) + '<br><br><button class="pri" id="errL">Открыть главы списком</button>'
    $('#errL').onclick = () => { $('#boot').classList.add('off'); toggleList(true) }
  }
  if (!MAPOK) { noMap('На этом устройстве браузер не даёт рисовать 3D-глобус (нет WebGL). Главы и их места можно смотреть списком.'); window.__krug = { select, st, BY, TITLES, LAY, layerOf, goGame, esc, sel: () => SEL }; return }

  /* ---------- геометрия слоёв ---------- */
  const FC = f => ({ type: 'FeatureCollection', features: f })
  const F = (g, p) => ({ type: 'Feature', geometry: g, properties: p || {} })
  function meridian(lon, s = -84, e = 84) { const c = []; for (let la = s; la <= e + 1e-9; la += 3) c.push([lon, la]); return c }
  function gMeridians() {
    const f = []
    for (let n = 1; n <= RING; n++) f.push(F({ type: 'LineString', coordinates: meridian(secA(n)) }, { n, s: st(n), c: col(n), zero: n === 1 ? 1 : 0 }))
    return FC(f)
  }
  function gSectors() {
    const f = []
    for (let n = 1; n <= RING; n++) {
      const a = L0 + (n - 1) * W, b = a + W, p = BY[n]
      const la0 = Math.max(-78, p.lat - 11), la1 = Math.min(80, p.lat + 11)
      // непрерывная долгота для сектора через 180°
      const A = wrap(a), B = A + W
      const ring = []; for (let la = la0; la <= la1 + 1e-9; la += 2) ring.push([A, la])
      for (let la = la1; la >= la0 - 1e-9; la -= 2) ring.push([B, la])
      ring.push(ring[0])
      f.push(F({ type: 'Polygon', coordinates: [ring] }, { n, s: st(n), c: col(n) }))
    }
    return FC(f)
  }
  function unwrapPath(ns) { const c = []; let prev = null; ns.forEach(n => { let x = BY[n].lon; if (prev != null) { while (x - prev > 180) x -= 360; while (x - prev < -180) x += 360 } c.push([x, BY[n].lat]); prev = x }); return c }
  // дуга большого круга между двумя точками (для красивых перелётов на глобусе)
  function arc(p, q, steps = 48) {
    const r = Math.PI / 180, [l1, f1] = [p[0] * r, p[1] * r], [l2, f2] = [q[0] * r, q[1] * r]
    const d = 2 * Math.asin(Math.sqrt(Math.sin((f2 - f1) / 2) ** 2 + Math.cos(f1) * Math.cos(f2) * Math.sin((l2 - l1) / 2) ** 2))
    if (d < 1e-6) return [p, q]
    const out = []; let prev = null
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, A = Math.sin((1 - t) * d) / Math.sin(d), B = Math.sin(t * d) / Math.sin(d)
      const x = A * Math.cos(f1) * Math.cos(l1) + B * Math.cos(f2) * Math.cos(l2), y = A * Math.cos(f1) * Math.sin(l1) + B * Math.cos(f2) * Math.sin(l2), z = A * Math.sin(f1) + B * Math.sin(f2)
      let lon = Math.atan2(y, x) / r; const lat = Math.atan2(z, Math.hypot(x, y)) / r
      if (prev != null) { while (lon - prev > 180) lon -= 360; while (lon - prev < -180) lon += 360 }
      out.push([lon, lat]); prev = lon
    }
    return out
  }
  function gRing() {
    const segs = []; for (let n = 1; n <= RING; n++) segs.push(unwrapPath([n, n === RING ? 1 : n + 1]))
    const f = [F({ type: 'MultiLineString', coordinates: segs }, { k: 'all' })]
    for (let n = 1; n <= RING; n++) { const m = n === RING ? 1 : n + 1; if (DONE.has(n) && DONE.has(m)) f.push(F({ type: 'LineString', coordinates: unwrapPath([n, m]) }, { k: 'lit' })) }
    return FC(f)
  }
  function gPoints() {
    const f = []
    ROWS.forEach(r => { const n = r[0], s = st(n); f.push(F({ type: 'Point', coordinates: [BY[n].lon, BY[n].lat] }, { n, s, c: col(n), x: n > RING ? 1 : 0, L: layerOf(n), label: s === 'lock' ? String(n) : n + ' · ' + BY[n].place, num: String(n) })) })
    return FC(f)
  }
  let RAYS = false
  function gRays() {
    if (!SEL || SEL > RING || !RAYS) return FC([])
    const f = [], a = anti(SEL), P = n => [BY[n].lon, BY[n].lat]
    f.push(F({ type: 'LineString', coordinates: arc(P(SEL), P(a), 96) }, { k: 'anti' }))
    const ray = []; for (let n = droot(SEL); n <= RING; n += 9) ray.push(n)
    for (let i = 0; i < ray.length; i++) { const p = ray[i], q = ray[(i + 1) % ray.length]; f.push(F({ type: 'LineString', coordinates: arc(P(p), P(q), 40) }, { k: 'ray' })) }
    return FC(f)
  }

  /* ---------- карта ---------- */
  const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/'
  const OFM = 'https://tiles.openfreemap.org/'
  const FONT = ['Noto Sans Regular'], FONTB = ['Noto Sans Bold']
  const style = {
    version: 8, glyphs: OFM + 'fonts/{fontstack}/{range}.pbf',
    sources: {
      img: { type: 'raster', tiles: [ESRI + 'World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 18, attribution: '© Esri, Maxar, Earthstar Geographics' },
      land: { type: 'geojson', data: window.KRUG_LAND || { type: 'FeatureCollection', features: [] }, attribution: 'Natural Earth' },
      ref: { type: 'raster', tiles: [ESRI + 'Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 18 }
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#0a1626' } },
      { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': '#1d2a3c', 'fill-opacity': 1 } },
      { id: 'land-l', type: 'line', source: 'land', paint: { 'line-color': '#3f5876', 'line-width': 0.8, 'line-opacity': 0.8 } },
      { id: 'img', type: 'raster', source: 'img', paint: { 'raster-brightness-max': ['interpolate', ['linear'], ['zoom'], 1, 0.62, 6, 0.85], 'raster-saturation': -0.15, 'raster-contrast': 0.08, 'raster-fade-duration': 250 } },
      { id: 'ref', type: 'raster', source: 'ref', minzoom: 4, paint: { 'raster-opacity': 0.7 } }
    ]
  }
  const map = new maplibregl.Map({ container: 'map', style, center: [BY[home].lon - 70, 18], zoom: innerWidth < 760 ? 0.35 : 1.05, maxPitch: 70, attributionControl: { compact: true }, fadeDuration: 200, renderWorldCopies: false })
  const API = { map, select, st, BY, TITLES, LAY, layerOf, secA, anti, droot, col, home: () => home, goGame, toast, FC, F, arc, setRays, RING, W, L0, DONE, OPEN, esc, dm, lonTxt, latTxt, sel: () => SEL, guest, stopSpin: () => { spin = false } }
  window.__krug = API
  let bootDone = false
  const bootFail = setTimeout(() => { if (!bootDone) { $('#boot').classList.add('off') } }, 9000)
  map.on('error', e => { const m = String(e && e.error && e.error.message || ''); if (/webgl|context/i.test(m)) noMap('Не получилось запустить 3D-глобус: ' + m) })

  map.on('style.load', () => {
    try { map.setProjection({ type: 'globe' }) } catch {}
    try { map.setSky({ 'sky-color': '#071022', 'horizon-color': '#2c3d66', 'fog-color': '#05060b', 'sky-horizon-blend': 0.7, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.8, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 4, 0.9, 7, 0] }) } catch {}
    map.addSource('sec', { type: 'geojson', data: gSectors() })
    map.addSource('mer', { type: 'geojson', data: gMeridians() })
    map.addSource('ring', { type: 'geojson', data: gRing() })
    map.addSource('pts', { type: 'geojson', data: gPoints() })
    map.addSource('rays', { type: 'geojson', data: FC([]) })
    map.addSource('fly', { type: 'geojson', data: FC([]) })
    map.addSource('sweep', { type: 'geojson', data: FC([]), lineMetrics: true })
    map.addSource('selp', { type: 'geojson', data: FC([]) })
    const sCase = (d, o, l) => ['match', ['get', 's'], 'done', d, 'open', o, l]
    map.addLayer({ id: 'sec-f', type: 'fill', source: 'sec', paint: { 'fill-color': sCase('#f0c060', ['get', 'c'], '#02030a'), 'fill-opacity': sCase(0.13, 0.1, 0.34) } })
    map.addLayer({ id: 'sec-sel', type: 'line', source: 'sec', filter: ['==', ['get', 'n'], -1], paint: { 'line-color': '#ffffff', 'line-width': 1.6, 'line-opacity': 0.8 } })
    map.addLayer({ id: 'mer-l', type: 'line', source: 'mer', paint: { 'line-color': ['case', ['==', ['get', 'zero'], 1], '#ffffff', sCase('#f0c060', ['get', 'c'], '#9aa0b8')], 'line-width': ['case', ['==', ['get', 'zero'], 1], 2.2, sCase(1.4, 1.1, 0.6)], 'line-opacity': ['case', ['==', ['get', 'zero'], 1], 0.85, sCase(0.75, 0.5, 0.16)] } })
    map.addLayer({ id: 'ring-all', type: 'line', source: 'ring', filter: ['==', ['get', 'k'], 'all'], layout: { 'line-join': 'round' }, paint: { 'line-color': '#f0c060', 'line-width': 1.1, 'line-opacity': 0.28, 'line-dasharray': [2, 2] } })
    map.addLayer({ id: 'ring-lit', type: 'line', source: 'ring', filter: ['==', ['get', 'k'], 'lit'], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#ffd27a', 'line-width': 3, 'line-blur': 1, 'line-opacity': 0.9 } })
    map.addLayer({ id: 'rays-l', type: 'line', source: 'rays', filter: ['==', ['get', 'k'], 'ray'], paint: { 'line-color': '#b49cf5', 'line-width': 1.6, 'line-opacity': 0.85, 'line-dasharray': [1.5, 1.5] } })
    map.addLayer({ id: 'anti-l', type: 'line', source: 'rays', filter: ['==', ['get', 'k'], 'anti'], layout: { 'line-cap': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 2, 'line-opacity': 0.85 } })
    map.addLayer({ id: 'fly-l', type: 'line', source: 'fly', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#ffe3a1', 'line-width': 2.6, 'line-blur': 0.6, 'line-opacity': 0.95 } })
    map.addLayer({ id: 'sweep-l', type: 'line', source: 'sweep', layout: { 'line-cap': 'round' }, paint: { 'line-width': 5, 'line-blur': 2, 'line-gradient': ['interpolate', ['linear'], ['line-progress'], 0, 'rgba(255,240,200,0)', 0.75, 'rgba(255,220,150,.6)', 1, '#ffffff'] } })
    map.addLayer({ id: 'pts-glow', type: 'circle', source: 'pts', filter: ['!=', ['get', 's'], 'lock'], paint: { 'circle-radius': 14, 'circle-color': sCase('#f0c060', ['get', 'c'], '#000'), 'circle-opacity': 0.18, 'circle-blur': 0.9, 'circle-pitch-alignment': 'map' } })
    map.addLayer({ id: 'pts-c', type: 'circle', source: 'pts', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, sCase(4.2, 3.6, 2.6), 5, sCase(8, 7, 5)], 'circle-color': sCase('#ffd88a', ['get', 'c'], 'rgba(10,12,20,.75)'), 'circle-stroke-color': sCase('#3a2808', '#06070c', '#8a8fa0'), 'circle-stroke-width': sCase(1.5, 1.5, 1), 'circle-pitch-alignment': 'map' } })
    map.addLayer({ id: 'pts-sel', type: 'circle', source: 'selp', paint: { 'circle-radius': 18, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2, 'circle-stroke-opacity': 0.9, 'circle-pitch-alignment': 'map' } })
    map.addLayer({ id: 'pts-num', type: 'symbol', source: 'pts', minzoom: 1.6, layout: { 'text-field': ['get', 'num'], 'text-font': FONTB, 'text-size': ['interpolate', ['linear'], ['zoom'], 1.6, 9, 5, 12], 'text-offset': [0, -1.25], 'text-allow-overlap': false, 'text-padding': 1 }, paint: { 'text-color': sCase('#ffe3a1', '#ffffff', '#8f94a6'), 'text-halo-color': '#05060b', 'text-halo-width': 1.4 } })
    map.addLayer({ id: 'pts-lab', type: 'symbol', source: 'pts', minzoom: 3.2, filter: ['!=', ['get', 's'], 'lock'], layout: { 'text-field': ['get', 'label'], 'text-font': FONT, 'text-size': 12.5, 'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-max-width': 12 }, paint: { 'text-color': '#ece6da', 'text-halo-color': '#05060b', 'text-halo-width': 1.6 } })
    updSel()
    try { window.KRUG2 && KRUG2.ready(API) } catch (e) { console.warn(e) }
    map.once('idle', start)
    setTimeout(() => { if (!bootDone) start() }, 4500)
  })

  /* ---------- выбор, полёты ---------- */
  function updSel() {
    if (!map.getSource('selp')) return
    map.getSource('selp').setData(SEL ? FC([F({ type: 'Point', coordinates: [BY[SEL].lon, BY[SEL].lat] })]) : FC([]))
    map.setFilter('sec-sel', ['==', ['get', 'n'], SEL || -1])
    document.querySelectorAll('.chip.sel').forEach(c => c.classList.remove('sel'))
    const c = document.querySelector(`.chip[data-n="${SEL}"]`); if (c) c.classList.add('sel')
  }
  function setRays(on) { RAYS = on; $('#tRay').classList.toggle('on', on); if (map.getSource('rays')) map.getSource('rays').setData(gRays()) }
  function flyRays() { if (!SEL || SEL > RING) return; map.flyTo({ center: [BY[SEL].lon, 10], zoom: innerWidth < 760 ? 0.4 : 1, pitch: 0, bearing: 0, duration: 2600, essential: true }) }
  let flyPrev = 0, flyAnimT = 0
  function drawFlight(a, b) {
    cancelAnimationFrame(flyAnimT)
    if (!a || !b || a === b || !map.getSource('fly')) return
    const pts = arc([BY[a].lon, BY[a].lat], [BY[b].lon, BY[b].lat], 80), t0 = performance.now(), D = 1900
    const step = () => { const k = Math.min(1, (performance.now() - t0) / D), e = 1 - Math.pow(1 - k, 3); const m = Math.max(2, Math.round(e * pts.length)); map.getSource('fly').setData(FC([F({ type: 'LineString', coordinates: pts.slice(Math.max(0, m - 30), m) })])); if (k < 1) flyAnimT = requestAnimationFrame(step); else setTimeout(() => map.getSource('fly') && map.getSource('fly').setData(FC([])), 900) }
    step()
  }
  function select(n, o = {}) {
    if (!BY[n]) return
    const was = SEL; SEL = n
    fillCard(n); openCard(true)
    try { history.replaceState(null, '', '#' + n) } catch {}
    if (!MAPOK) return
    updSel(); if (RAYS) setRays(true)
    if (o.fly !== false) {
      const p = BY[n], lock = st(n) === 'lock', mob = innerWidth < 760
      const z = lock ? 2.2 : n > RING && Math.abs(p.lat) > 80 ? 2.2 : (o.zoom || 4.6)
      drawFlight(was || flyPrev || home, n)
      map.flyTo({ center: [lock ? p.lon : p.lon, lock ? Math.max(-60, Math.min(60, p.lat)) : p.lat], zoom: z, pitch: lock ? 0 : 38, bearing: 0, duration: o.dur || 3200, curve: 1.6, essential: true, padding: mob ? { top: 60, bottom: Math.round(innerHeight * 0.5), left: 0, right: 0 } : { top: 0, bottom: 0, left: 0, right: 420 } })
    }
    flyPrev = n
  }
  function sweepFly(n) {
    if (n > RING) return select(n)
    const lon = secA(n) + W / 2
    map.flyTo({ center: [lon, 60], zoom: 1.6, pitch: 0, duration: 1600, essential: true })
    setTimeout(() => sweep(lon, () => map.flyTo({ center: [lon, -40], zoom: 1.6, duration: 2600, essential: true })), 1500)
  }
  // световая волна вдоль меридиана, с полюса на полюс
  function sweep(lon, done) {
    const full = meridian(lon, -84, 84).reverse(), t0 = performance.now(), D = 1700
    const tick = () => { const k = Math.min(1, (performance.now() - t0) / D); const m = Math.max(2, Math.round(k * full.length)); map.getSource('sweep').setData(FC([F({ type: 'LineString', coordinates: full.slice(0, m) })])); if (k < 1) requestAnimationFrame(tick); else { setTimeout(() => map.getSource('sweep').setData(FC([])), 700); done && done() } }
    tick()
  }

  map.on('click', e => {
    const f = map.queryRenderedFeatures(e.point, { layers: ['pts-c', 'pts-num'] })[0] || map.queryRenderedFeatures([[e.point.x - 10, e.point.y - 10], [e.point.x + 10, e.point.y + 10]], { layers: ['pts-c'] })[0]
    if (f) return select(f.properties.n)
    const s = map.queryRenderedFeatures(e.point, { layers: ['sec-f'] })[0]
    if (s) select(s.properties.n, { zoom: 3.6 })
  })
  map.on('mouseenter', 'pts-c', () => { map.getCanvas().style.cursor = 'pointer' })
  map.on('mouseleave', 'pts-c', () => { map.getCanvas().style.cursor = '' })

  /* ---------- жизнь глобуса: пульс и вращение ---------- */
  let spin = true, lastUser = 0
  const user = () => { lastUser = performance.now(); spin = false; stopTour() }
  ;['mousedown', 'touchstart', 'wheel'].forEach(ev => map.getCanvas().addEventListener(ev, user, { passive: true }))
  let pulseT = 0
  function loop(t) {
    if (map.getLayer('pts-glow') && t - pulseT > 60) {
      pulseT = t; const k = (Math.sin(t / 520) + 1) / 2
      map.setPaintProperty('pts-glow', 'circle-radius', 9 + k * 9)
      map.setPaintProperty('pts-glow', 'circle-opacity', 0.1 + (1 - k) * 0.22)
      if (map.getLayer('pts-sel')) map.setPaintProperty('pts-sel', 'circle-radius', 14 + k * 8)
    }
    if (!spin && !TOUR && !SEL && performance.now() - lastUser > 14000 && map.getZoom() < 2.4) spin = true
    if (spin && !map.isMoving() && map.getZoom() < 2.6 && bootDone && !SEL) { const c = map.getCenter(); map.setCenter([c.lng + 0.06, c.lat]) }
    requestAnimationFrame(loop)
  }

  /* ---------- старт: облёт новых меридианов ---------- */
  function start() {
    if (bootDone) return; bootDone = true; clearTimeout(bootFail)
    $('#boot').classList.add('off')
    requestAnimationFrame(loop)
    const deep = +String(location.hash || '').replace('#', '')
    if (deep && BY[deep]) { spin = false; if (fresh.length && !guest) return setTimeout(() => revealQueue(fresh.slice(-6), fresh.length, deep), 900); setTimeout(() => select(deep), 700); markSeen(); return }
    if (fresh.length && !guest) return setTimeout(() => revealQueue(fresh.slice(-6), fresh.length), 1200)
    setTimeout(() => {
      if (guest) toast('Нулевой меридиан — <b>Батуми</b>. 108 глав стоят по кругу через каждые 3°20′.', 5200)
      else toast(`Пройдено <b>${doneRing}</b> из 108. Открыто для входа: <b>${[...OPEN].filter(n => !DONE.has(n)).length}</b>.`, 4200)
    }, 900)
    setTimeout(() => { spin = false; select(home, { dur: 4200 }) }, 2600)
    markSeen()
  }
  function markSeen() { ls.set('iit-krug-seen', [...new Set([...seen, ...DONE, ...OPEN])]) }
  function revealQueue(list, total, target) {
    spin = false
    toast(total > list.length ? `Над кольцом рассеялся туман: <b>${total}</b> новых меридианов` : `Открылись новые меридианы: <b>${list.join(', ')}</b>`, 3800)
    let i = 0
    const next = () => {
      if (i >= list.length) { markSeen(); setTimeout(() => select(target || home, { dur: 3000 }), 600); return }
      const n = list[i++], lon = n <= RING ? secA(n) + W / 2 : BY[n].lon
      map.flyTo({ center: [lon, Math.max(-50, Math.min(55, BY[n].lat))], zoom: 1.7, pitch: 0, bearing: 0, duration: 2000, essential: true })
      setTimeout(() => sweep(lon, () => { toast(`${BY[n].emoji} Меридиан <b>${n}</b> открыт · ${esc(BY[n].place)}`, 2600); setTimeout(next, 1500) }), 2050)
    }
    next()
  }

  /* ---------- облёт кольца ---------- */
  let TOUR = 0, tourI = 0, tourList = []
  function stopTour() { if (!TOUR) return; clearTimeout(TOUR); TOUR = 0; $('#tour').classList.remove('on'); $('#tTour').classList.remove('on') }
  function tourStep() {
    if (tourI >= tourList.length) { stopTour(); toast('Кольцо замкнулось. Ты снова в <b>Батуми</b>.', 3600); return }
    const n = tourList[tourI++]
    $('#tourT').textContent = `Облёт · глава ${n} · ${tourI}/${tourList.length}`
    select(n, { dur: 2600, zoom: 3.4 })
    TOUR = setTimeout(tourStep, 4300)
  }
  $('#tTour').onclick = () => {
    if (TOUR) return stopTour()
    const vis = []; for (let n = 1; n <= RING; n++) if (st(n) !== 'lock') vis.push(n)
    tourList = vis.length >= 6 ? vis.concat(1) : [1, 13, 25, 37, 49, 61, 73, 85, 96, 108, 1]
    tourI = 0; spin = false
    $('#tour').classList.add('on'); $('#tTour').classList.add('on')
    if (vis.length < 6) toast('Пока открыто мало глав — облетаем кольцо по лучу: каждые 12 меридианов.', 3600)
    TOUR = 1; tourStep()
  }
  $('#tourX').onclick = stopTour

  /* ---------- переключатели ---------- */
  $('#tMer').onclick = () => { const on = !$('#tMer').classList.contains('on'); $('#tMer').classList.toggle('on', on); ['sec-f', 'mer-l', 'ring-all'].forEach(id => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none')) }
  $('#tRay').onclick = () => { const on = !RAYS; if (on && !SEL) select(home, { fly: false }); setRays(on); if (on) { flyRays(); toast('Белая дуга — антипод главы (180°). Фиолетовое кольцо — 12 глав с тем же цифровым корнем, через каждые 30°.', 5200) } }
  $('#tHome').onclick = () => select(home)
  addEventListener('keydown', e => { if (!SEL) return; if (e.key === 'ArrowRight') $('#cNext') && $('#cNext').click(); if (e.key === 'ArrowLeft') $('#cPrev') && $('#cPrev').click(); if (e.key === 'Escape') $('#cX').click() })
})()
