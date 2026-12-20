// Карта тишины · движок «Пространство»
// MapLibre GL (открытый движок Mapbox GL) + бесключевые подложки OpenFreeMap / Esri / AWS Terrain,
// живой скан контуров из OpenStreetMap (Overpass API) и математика из geo.js.
;(() => {
  'use strict'
  const G = window.GEO, DATA = window.KARTA_DATA, TOURS = window.KARTA_TOURS
  const BY = new Map(DATA.map(d => [d.id, d]))
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  const fmt = (n, d = 0) => Number(n).toLocaleString('ru-RU', { maximumFractionDigits: d, minimumFractionDigits: d })
  const km = v => v >= 100 ? fmt(v) + ' км' : v >= 1 ? fmt(v, 1) + ' км' : fmt(v * 1000) + ' м'
  const ls = { get(k, d) { try { const v = localStorage.getItem('karta:' + k); return v == null ? d : JSON.parse(v) } catch { return d } }, set(k, v) { try { localStorage.setItem('karta:' + k, JSON.stringify(v)) } catch {} } }
  const FONT = ['Noto Sans Regular']
  const FC = (features = []) => ({ type: 'FeatureCollection', features })
  const Pt = (ll, p = {}) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: ll }, properties: p })
  const ML = (lines, p = {}) => ({ type: 'Feature', geometry: { type: 'MultiLineString', coordinates: lines }, properties: p })
  const Poly = (ring, p = {}) => ({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] }, properties: p })
  const yearTxt = y => y == null ? '' : y < 0 ? `≈ ${fmt(-y)} до н.э.` : y < 1000 ? `≈ ${y} н.э.` : `${y}`
  const TYPE = {
    pyramid: ['Пирамида', '#e2b552'], temple: ['Храм', '#e8c98f'], church: ['Храм, собор', '#86aef0'], sofia: ['София', '#b49cf5'], mosque: ['Мечеть', '#5fd0bf'],
    megalith: ['Мегалит', '#d39b6a'], palace: ['Дворец, замок', '#d8d0c0'], obelisk: ['Обелиск', '#ef7a6b'], column: ['Колонна', '#ef7a6b'], observatory: ['Обсерватория', '#ffb020'],
    monument: ['Памятник', '#9fd3ff'], city: ['Древний город', '#b8ae96'], nature: ['Природный узел', '#7cc480']
  }
  const MAT = [['гранит', /гранит|сиенит|диорит/], ['кварц', /кварц/], ['известняк', /известняк|травертин/], ['песчаник', /песчаник|силкрит|сарсен|кхондалит/], ['мрамор', /мрамор/], ['вулканический', /базальт|андезит|туф|долерит|риолит|тесонтле|вулкан|пемз|трахит/], ['кирпич, плинфа', /кирпич|плинфа|сырец|адоба/], ['дерево', /дерев|сосна|осин/], ['стекло, металл', /стекл|стал|чугун/]]
  const SKYRE = /солнцестоян|равноденств|восход|закат|солнц|луна/i

  // Классическая «Аркада» из базы ИДСЗ в Notion (рабочие координаты ±50 км, привязки по Гончарову и последователям)
  const ARCADE = [
    ['I-1', 'Гиза', 29.98, 31.13], ['I-4', 'Бермуды / Бимини', 26, -71], ['I-5', 'Остров Пасхи', -27, -109], ['I-6', 'Мохенджо-Даро', 27, 68], ['I-7', 'Гавайи', 26, -169], ['I-8', 'Тибет / Куньлунь', 30, 103],
    ['I-9', 'Ангола / Намибия', -26, 13], ['I-10', 'Австралия', -31, 131], ['I-11', 'Перу / Наска', -26, -71], ['I-12', 'Антипод Гизы', -30, -149],
    ['D-1', 'Стоунхендж', 52, -2], ['D-2', 'Урал / Аркаим', 58, 67], ['D-3', 'Якутия', 58, 139], ['D-4', 'Аляска', 58, -149], ['D-5', 'Гренландия', 58, -41], ['D-6', 'Тимбукту', 10, -5], ['D-7', 'Эфиопия', 10, 37],
    ['D-8', 'Ангкор', 10, 104], ['D-9', 'Микронезия', 10, 169], ['D-10', 'Майя', 10, -95], ['D-11', 'Титикака', -10, -67], ['D-12', 'Бразилия', -10, -37], ['D-13', 'Зимбабве', -10, 31], ['D-14', 'Ява', -10, 109],
    ['D-15', 'Коралловое море', -10, 173], ['D-17', 'Мадагаскар', -26, 49], ['D-18', 'Индийский океан', -58, 85], ['D-19', 'Новая Зеландия', -52, 178], ['D-20', 'Патагония', -52, -67]
  ].map(([id, n, lat, lon]) => ({ id, n, ll: [lon, lat] }))

  // ───────────── состояние ─────────────
  const S = {
    view: ls.get('view', '3d'), base: ls.get('base', 'liberty'), tab: 'find', sel: null, card: null, tool: null, tp: [],
    lay: Object.assign({ obj: true, labels: true, bld: true, terrain: true, idsz: false, arcade: false, patlines: false, night: false, light: true, rays: true }, ls.get('lay', {})),
    date: new Date(), play: false, merTol: 0.12, lineTol: 0.05, nature: false, matF: null, typeF: null, q: '',
    found: [], base0: null, prog: 0, scan: null, streets: null, bsel: null, token: ls.get('mbt', ''), roll: null, pin: 'giza', corridor: 8,
    rk: 0, rc: 37.5, roffs: [5], rtol: 0.6, rhy: null, idszT: null
  }
  const GJ = {} // текущие данные оверлеев (переживают смену подложки)

  // ───────────── карта ─────────────
  const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/'
  const OFM = 'https://tiles.openfreemap.org/'
  const styleCache = {}
  async function getStyle(key) {
    if (styleCache[key]) return styleCache[key]
    if (key === 'sat' || key === 'mapbox') {
      const tiles = key === 'mapbox' && S.token ? [`https://api.mapbox.com/v4/mapbox.satellite/{z}/{x}/{y}@2x.jpg90?access_token=${encodeURIComponent(S.token)}`] : [ESRI + 'World_Imagery/MapServer/tile/{z}/{y}/{x}']
      return (styleCache[key] = {
        version: 8, glyphs: OFM + 'fonts/{fontstack}/{range}.pbf',
        sources: {
          img: { type: 'raster', tiles, tileSize: key === 'mapbox' ? 512 : 256, maxzoom: key === 'mapbox' ? 22 : 19, attribution: key === 'mapbox' ? '© Mapbox © Maxar' : '© Esri, Maxar, Earthstar Geographics' },
          ref: { type: 'raster', tiles: [ESRI + 'Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19 },
          openmaptiles: { type: 'vector', url: OFM + 'planet', attribution: '© OpenMapTiles © OpenStreetMap' }
        },
        layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#0b0d12' } }, { id: 'img', type: 'raster', source: 'img' }, { id: 'ref', type: 'raster', source: 'ref', paint: { 'raster-opacity': 0.85 } },
          { id: 'building-3d', type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building', minzoom: 14, paint: { 'fill-extrusion-color': '#e8dcc0', 'fill-extrusion-opacity': 0.5, 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0] } }]
      })
    }
    try {
      const r = await fetch(OFM + 'styles/' + key)
      if (!r.ok) throw new Error(r.status)
      const st = await r.json()
      if (key === 'dark') darken(st)
      return (styleCache[key] = st)
    } catch (e) {
      if (key !== 'liberty') { toast('Эта подложка сейчас недоступна — включаю схему'); S.base = 'liberty'; return getStyle('liberty') }
      throw e
    }
  }
  function darken(st) { // мягкая ночная настройка поверх стиля OpenFreeMap
    for (const l of st.layers) {
      if (l.type === 'fill-extrusion') { l.paint = { ...l.paint, 'fill-extrusion-color': '#3a3f4f' } }
    }
  }
  const glOk = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false } })()
  if (!glOk) {
    const b = document.querySelector('#boot p'); if (b) b.textContent = 'Этому браузеру не хватает WebGL для 3D-карты. Открой в Chrome или Safari и включи аппаратное ускорение.'
  }
  const map = new maplibregl.Map({ container: 'map', style: { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#07080c' } }] }, center: [31.134, 29.979], zoom: 2, maxPitch: 85, attributionControl: { compact: true }, hash: false, fadeDuration: 150 })
  window.__map = map
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true, showZoom: false }), 'bottom-right')
  map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-right')

  async function applyBase(key) {
    S.base = key; ls.set('base', key)
    const st = await getStyle(S.base)
    map.setStyle(JSON.parse(JSON.stringify(st)), { diff: false })
  }
  map.on('style.load', () => { addOverlays(); applyView(true); refreshAll() })

  function firstSymbol() { const l = map.getStyle().layers.find(l => l.type === 'symbol'); return l && l.id }
  function addSrc(id, data) { if (!map.getSource(id)) map.addSource(id, { type: 'geojson', data: data || GJ[id] || FC() }); GJ[id] = data || GJ[id] || FC() }
  function setSrc(id, data) { GJ[id] = data; const s = map.getSource(id); if (s) s.setData(data) }
  function vis(id, on) { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none') }

  function addOverlays() {
    const st = map.getStyle()
    // 3D здания: если в стиле нет — добавляем из OpenMapTiles
    if (!st.layers.some(l => l.type === 'fill-extrusion') && st.sources.openmaptiles) {
      map.addLayer({ id: 'k-bld', type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building', minzoom: 14, paint: { 'fill-extrusion-color': S.base === 'dark' ? '#3a3f4f' : '#d9d2c4', 'fill-extrusion-opacity': 0.85, 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0] } }, firstSymbol())
    }
    if (!map.getSource('dem')) map.addSource('dem', { type: 'raster-dem', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, maxzoom: 15, attribution: 'Рельеф: Mapzen / AWS Terrain Tiles' })
    ;['k-night', 'k-idsz', 'k-idszp', 'k-arc', 'k-pat', 'k-focus', 'k-focusp', 'k-user', 'k-userp', 'k-sky', 'k-scan', 'k-scanv', 'k-scana', 'k-street', 'k-obj', 'k-sel', 'k-band', 'k-bandt'].forEach(id => addSrc(id))
    const L = (o) => { if (!map.getLayer(o.id)) map.addLayer(o) }
    L({ id: 'k-night', type: 'fill', source: 'k-night', paint: { 'fill-color': '#020410', 'fill-opacity': 0.45 } })
    L({ id: 'k-band-f', type: 'fill', source: 'k-band', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': ['match', ['get', 'role'], 'center', '#e2b552', '#5fd0bf'], 'fill-opacity': ['match', ['get', 'role'], 'center', 0.13, 0.09] } })
    L({ id: 'k-band-l', type: 'line', source: 'k-band', filter: ['!=', ['geometry-type'], 'Polygon'], paint: { 'line-color': ['match', ['get', 'role'], 'center', '#ffd27a', 'ring', '#b49cf5', '#5fd0bf'], 'line-width': ['match', ['get', 'role'], 'center', 2.4, 'ring', 1.6, 1.8], 'line-opacity': 0.9, 'line-dasharray': ['match', ['get', 'role'], 'ring', ['literal', [2, 2]], ['literal', [1, 0]]] } })
    L({ id: 'k-band-t', type: 'symbol', source: 'k-bandt', layout: { 'text-field': ['get', 'label'], 'text-font': FONT, 'text-size': 13, 'text-allow-overlap': true }, paint: { 'text-color': '#ffe3a1', 'text-halo-color': '#07080c', 'text-halo-width': 2 } })
    L({ id: 'k-idsz-l', type: 'line', source: 'k-idsz', paint: { 'line-color': ['match', ['get', 'k'], 'ico', '#e2b552', '#5fd0bf'], 'line-width': ['match', ['get', 'k'], 'ico', 1.6, 1.1], 'line-opacity': 0.75, 'line-dasharray': [2, 1.5] } })
    L({ id: 'k-idsz-p', type: 'circle', source: 'k-idszp', paint: { 'circle-radius': ['match', ['get', 'k'], 'ico', 6, 'dod', 5, 3], 'circle-color': ['match', ['get', 'k'], 'ico', '#e2b552', 'dod', '#5fd0bf', '#9b9488'], 'circle-stroke-color': '#07080c', 'circle-stroke-width': 1.5 } })
    L({ id: 'k-idsz-t', type: 'symbol', source: 'k-idszp', filter: ['!=', ['get', 'k'], 'edge'], layout: { 'text-field': ['get', 'id'], 'text-font': FONT, 'text-size': 11, 'text-offset': [0, 1.2] }, paint: { 'text-color': '#ece6da', 'text-halo-color': '#07080c', 'text-halo-width': 1.4 } })
    L({ id: 'k-arc', type: 'circle', source: 'k-arc', paint: { 'circle-radius': 7, 'circle-color': 'rgba(180,156,245,.15)', 'circle-stroke-color': '#b49cf5', 'circle-stroke-width': 1.5 } })
    L({ id: 'k-arc-t', type: 'symbol', source: 'k-arc', layout: { 'text-field': ['concat', ['get', 'id'], ' ', ['get', 'n']], 'text-font': FONT, 'text-size': 11, 'text-offset': [0, 1.4] }, paint: { 'text-color': '#cfc0ff', 'text-halo-color': '#07080c', 'text-halo-width': 1.4 } })
    L({ id: 'k-pat', type: 'line', source: 'k-pat', paint: { 'line-color': ['match', ['get', 't'], 'mer', '#b49cf5', 'par', '#86aef0', 'tri', '#5fd0bf', '#e2b552'], 'line-width': 1, 'line-opacity': 0.45 } })
    L({ id: 'k-focus-f', type: 'fill', source: 'k-focus', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#5fd0bf', 'fill-opacity': 0.12 } })
    L({ id: 'k-focus-l', type: 'line', source: 'k-focus', paint: { 'line-color': ['coalesce', ['get', 'col'], '#e2b552'], 'line-width': ['coalesce', ['get', 'w'], 2.4], 'line-opacity': ['coalesce', ['get', 'o'], 0.95] }, layout: { 'line-cap': 'round' } })
    L({ id: 'k-focus-t', type: 'symbol', source: 'k-focusp', layout: { 'text-field': ['get', 'label'], 'text-font': FONT, 'text-size': 12.5, 'text-allow-overlap': true, 'text-offset': [0, -1.3] }, paint: { 'text-color': '#ffe3a1', 'text-halo-color': '#07080c', 'text-halo-width': 1.8 } })
    L({ id: 'k-user-l', type: 'line', source: 'k-user', paint: { 'line-color': ['coalesce', ['get', 'col'], '#5fd0bf'], 'line-width': ['coalesce', ['get', 'w'], 2.2], 'line-opacity': ['coalesce', ['get', 'o'], 0.95], 'line-dasharray': [3, 1.5] } })
    L({ id: 'k-user-p', type: 'circle', source: 'k-userp', paint: { 'circle-radius': 6, 'circle-color': '#5fd0bf', 'circle-stroke-color': '#07080c', 'circle-stroke-width': 2 } })
    L({ id: 'k-user-t', type: 'symbol', source: 'k-userp', layout: { 'text-field': ['coalesce', ['get', 'label'], ''], 'text-font': FONT, 'text-size': 12.5, 'text-offset': [0, -1.4], 'text-allow-overlap': true }, paint: { 'text-color': '#bff3ea', 'text-halo-color': '#07080c', 'text-halo-width': 1.8 } })
    L({ id: 'k-sky-l', type: 'line', source: 'k-sky', paint: { 'line-color': ['get', 'col'], 'line-width': ['coalesce', ['get', 'w'], 2], 'line-opacity': 0.9 }, layout: { 'line-cap': 'round' } })
    L({ id: 'k-sky-t', type: 'symbol', source: 'k-sky', layout: { 'symbol-placement': 'line', 'text-field': ['get', 'label'], 'text-font': FONT, 'text-size': 11.5, 'symbol-spacing': 400, 'text-keep-upright': true }, paint: { 'text-color': ['get', 'col'], 'text-halo-color': '#07080c', 'text-halo-width': 1.6 } })
    L({ id: 'k-scan-f', type: 'fill', source: 'k-scan', paint: { 'fill-color': ['interpolate', ['linear'], ['get', 'score'], 0, '#6b7280', 3, '#e2b552', 8, '#5fd0bf'], 'fill-opacity': ['case', ['boolean', ['get', 'sel'], false], 0.55, 0.32] } })
    L({ id: 'k-scan-o', type: 'line', source: 'k-scan', paint: { 'line-color': ['case', ['boolean', ['get', 'sel'], false], '#ffffff', ['interpolate', ['linear'], ['get', 'score'], 0, '#9ca3af', 3, '#e2b552', 8, '#5fd0bf']], 'line-width': ['case', ['boolean', ['get', 'sel'], false], 3, 1.4] } })
    L({ id: 'k-street', type: 'line', source: 'k-street', paint: { 'line-color': ['get', 'col'], 'line-width': 5, 'line-opacity': 0.85 }, layout: { 'line-cap': 'round' } })
    L({ id: 'k-street-t', type: 'symbol', source: 'k-street', layout: { 'symbol-placement': 'line', 'text-field': ['get', 'label'], 'text-font': FONT, 'text-size': 11.5 }, paint: { 'text-color': '#fff1c9', 'text-halo-color': '#07080c', 'text-halo-width': 1.8 } })
    L({ id: 'k-scan-a', type: 'line', source: 'k-scana', paint: { 'line-color': ['coalesce', ['get', 'col'], '#ffffff'], 'line-width': 1.6, 'line-dasharray': [2, 2] } })
    L({ id: 'k-scan-v', type: 'circle', source: 'k-scanv', paint: { 'circle-radius': ['case', ['get', 'hit'], 5, 3], 'circle-color': ['case', ['get', 'hit'], '#ffe3a1', '#ffffff'], 'circle-stroke-color': '#07080c', 'circle-stroke-width': 1.2 } })
    L({ id: 'k-scan-vt', type: 'symbol', source: 'k-scanv', layout: { 'text-field': ['get', 'label'], 'text-font': FONT, 'text-size': 12, 'text-offset': [0, -1.2], 'text-allow-overlap': true }, paint: { 'text-color': ['case', ['get', 'hit'], '#ffe3a1', '#ece6da'], 'text-halo-color': '#07080c', 'text-halo-width': 1.8 } })
    L({ id: 'k-sel', type: 'circle', source: 'k-sel', paint: { 'circle-radius': 16, 'circle-color': 'rgba(226,181,82,.12)', 'circle-stroke-color': '#e2b552', 'circle-stroke-width': 2 } })
    L({ id: 'k-obj', type: 'circle', source: 'k-obj', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 3.5, 6, 6, 14, 9], 'circle-color': ['get', 'col'], 'circle-stroke-color': '#07080c', 'circle-stroke-width': 1.5, 'circle-opacity': ['case', ['get', 'dim'], 0.25, 1], 'circle-stroke-opacity': ['case', ['get', 'dim'], 0.25, 1] } })
    L({ id: 'k-obj-t', type: 'symbol', source: 'k-obj', minzoom: 3.2, filter: ['!', ['get', 'dim']], layout: { 'text-field': ['get', 'n'], 'text-font': FONT, 'text-size': ['interpolate', ['linear'], ['zoom'], 3, 11, 12, 13.5], 'text-offset': [0, 1.1], 'text-anchor': 'top', 'text-max-width': 9 }, paint: { 'text-color': '#f3ecdd', 'text-halo-color': '#07080c', 'text-halo-width': 1.6 } })
  }

  // ───────────── виды ─────────────
  function applyView(silent) {
    const v = S.view
    $$('#views button').forEach(b => b.classList.toggle('on', b.dataset.v === v))
    const globe = v === 'globe' || v === '5d'
    try { map.setProjection({ type: globe ? 'globe' : 'mercator' }) } catch {}
    try {
      map.setSky({ 'sky-color': '#0b1226', 'horizon-color': '#33405e', 'fog-color': '#0a0c12', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.5, 'fog-ground-blend': 0.7, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 8, 0] })
    } catch {}
    const ter = (v === '3d' || v === '5d') && S.lay.terrain
    try { map.setTerrain(ter ? { source: 'dem', exaggeration: 1.25 } : null) } catch {}
    const ext = v !== '2d' && S.lay.bld
    map.getStyle().layers.filter(l => l.type === 'fill-extrusion').forEach(l => vis(l.id, ext))
    if (v === '5d') { S.lay.idsz = true; S.lay.patlines = true; S.lay.night = true }
    layerVis()
    if (silent) return
    if (v === '2d') map.easeTo({ pitch: 0, bearing: 0, padding: pad(), duration: 900 })
    if (v === '3d') map.easeTo({ pitch: 62, zoom: Math.max(map.getZoom(), 15.3), padding: pad(), duration: 1400 })
    if (globe) map.easeTo({ pitch: 0, bearing: 0, zoom: Math.min(map.getZoom(), v === '5d' ? 1.7 : 2.2), padding: pad(), duration: 1400 })
    if (v === '5d') { hint('5D: глобус + время + сетка ИДСЗ + все линии находок. Время идёт — смотри, как ночь ползёт по узлам.', 6000); startPlay(true); renderIdsz(); renderPatLines() }
    else if (S.play && !silent) startPlay(false)
    if (S.tab === 'layers' && !S.card) renderPanel()
  }
  function layerVis() {
    vis('k-obj', S.lay.obj); vis('k-obj-t', S.lay.obj && S.lay.labels)
    ;['k-idsz-l', 'k-idsz-p', 'k-idsz-t'].forEach(id => vis(id, S.lay.idsz))
    ;['k-arc', 'k-arc-t'].forEach(id => vis(id, S.lay.arcade))
    vis('k-pat', S.lay.patlines); vis('k-night', S.lay.night); vis('k-sky-l', S.lay.rays); vis('k-sky-t', S.lay.rays)
    ls.set('lay', S.lay); ls.set('view', S.view)
  }

  // ───────────── данные объектов ─────────────
  function matOf(d) { const s = (d.m || []).join(' ').toLowerCase(); return MAT.filter(([, re]) => re.test(s)).map(([k]) => k) }
  function objPass(d) {
    if (S.typeF && d.t !== S.typeF) return false
    if (S.matF && !matOf(d).includes(S.matF)) return false
    if (S.q) { const q = S.q.toLowerCase(); if (!(d.n + ' ' + d.c).toLowerCase().includes(q)) return false }
    return true
  }
  function renderObjects() {
    setSrc('k-obj', FC(DATA.map(d => Pt(d.ll, { id: d.id, n: d.n, col: (TYPE[d.t] || TYPE.monument)[1], dim: !objPass(d) }))))
    const s = S.sel && BY.get(S.sel)
    setSrc('k-sel', FC(s ? [Pt(s.ll)] : []))
  }

  // ───────────── поиск закономерностей ─────────────
  let worker = null, jobId = 0
  function patternPts() { return DATA.filter(d => S.nature || d.t !== 'nature').map(d => ({ id: d.id, ll: d.ll })) }
  function runPatterns() {
    const id = ++jobId, pts = patternPts(), opts = { merTol: S.merTol, parTol: S.merTol * 0.7, lineTol: S.lineTol / 100 }
    S.found = []; S.base0 = null; S.prog = 0; renderFindIfOpen()
    const onMsg = m => {
      if (m.id !== jobId) return
      if (m.stage === 'found') { S.found = m.found; renderPatLines(); renderFindIfOpen() }
      if (m.stage === 'progress') { S.prog = m.p; const i = $('#prog i'); if (i) i.style.width = (m.p * 100) + '%' }
      if (m.stage === 'done') { S.base0 = m.base; S.prog = 1; renderFindIfOpen() }
      if (m.stage === 'error') toast('Ошибка расчёта: ' + m.error)
    }
    try {
      if (!worker) { worker = new Worker('worker.js'); worker.onmessage = e => onMsg(e.data) }
      worker.postMessage({ id, pts, opts, runs: 10 })
    } catch {
      setTimeout(() => { const found = G.findPatterns(pts, opts); onMsg({ id, stage: 'found', found }); setTimeout(() => onMsg({ id, stage: 'done', base: G.baseline(pts, opts, 4) }), 30) }, 30)
    }
  }
  const nm = id => (BY.get(id) || {}).n || id
  const city = id => { const d = BY.get(id); return d ? d.c.split(',')[0] : '' }
  function patTitle(f) {
    if (f.type === 'mer') return 'Один меридиан: ' + f.ids.map(nm).join(' · ')
    if (f.type === 'par') return 'Одна параллель: ' + f.ids.map(nm).join(' · ')
    if (f.type === 'line') return 'Одна линия: ' + f.ids.map(nm).join(' → ')
    return 'Треугольник: ' + f.ids.map(nm).join(' · ')
  }
  function patSub(f) {
    if (f.type === 'mer') return `долгота ${fmt(f.value, 3)}° ± ${fmt(f.spread / 2, 3)}° · места в ${km(f.span)} друг от друга · ${f.ids.map(city).join(' / ')}`
    if (f.type === 'par') return `широта ${fmt(f.value, 3)}° ± ${fmt(f.spread / 2, 3)}° · размах ${km(f.span)}`
    if (f.type === 'line') return `большой круг ${km(f.len)} · все точки в пределах ${km(f.maxX)} от линии`
    return `углы ${f.angs.map(a => fmt(a, 1) + '°').join(' · ')} · стороны ${f.sides.map(s => km(s)).join(' / ')}`
  }
  function rarity(f) {
    if (!S.base0) return ''
    const e = S.base0[G.bucket(f)] || 0
    const txt = e < 0.05 ? 'в случайном мире почти не встречается' : `в случайном мире ≈ ${fmt(e, e < 1 ? 1 : 0)}`
    return `<span class="rare ${e > 3 ? 'lo' : ''}">${txt}</span>`
  }
  function renderPatLines() {
    if (!S.lay.patlines) { setSrc('k-pat', FC()); return }
    const feats = []
    for (const f of S.found.slice(0, 70)) {
      const P = f.ids.map(id => BY.get(id).ll)
      if (f.type === 'line') feats.push(ML(G.gcPath(P[0], P[P.length - 1]), { t: 'line' }))
      else if (f.type === 'tri') feats.push(ML([...G.gcPath(P[0], P[1]), ...G.gcPath(P[1], P[2]), ...G.gcPath(P[2], P[0])], { t: 'tri' }))
      else if (f.type === 'mer') feats.push(ML([[[f.value, -80], [f.value, 0], [f.value, 80]]], { t: 'mer' }))
      else if (f.type === 'par') feats.push(ML([[[-180, f.value], [0, f.value], [180, f.value]]], { t: 'par' }))
    }
    setSrc('k-pat', FC(feats))
  }
  function focusPattern(f) {
    const P = f.ids.map(id => BY.get(id).ll), feats = [], pts = []
    if (f.type === 'mer') { feats.push(ML([[[f.value, -85], [f.value, 0], [f.value, 85]]], { col: '#b49cf5', w: 1.6, o: 0.8 })); P.forEach((p, i) => pts.push(Pt(p, { label: `${nm(f.ids[i])} · ${fmt(p[0], 3)}°` }))) }
    if (f.type === 'par') { feats.push(ML([[[-180, f.value], [0, f.value], [180, f.value]]], { col: '#86aef0', w: 1.6, o: 0.8 })); P.forEach((p, i) => pts.push(Pt(p, { label: `${nm(f.ids[i])} · ${fmt(p[1], 3)}°` }))) }
    if (f.type === 'line') {
      const a = P[0], b = P[P.length - 1]
      feats.push(ML(G.circlePath(a, G.bearing(a, b)), { col: '#e2b552', w: 1.2, o: 0.45 }), ML(G.gcPath(a, b), { col: '#ffd27a', w: 3 }))
      P.forEach((p, i) => pts.push(Pt(p, { label: nm(f.ids[i]) })))
    }
    if (f.type === 'tri') {
      const ring = [...G.gcPath(P[0], P[1])[0], ...G.gcPath(P[1], P[2])[0], ...G.gcPath(P[2], P[0])[0]]
      feats.push(Poly(ring), ML([...G.gcPath(P[0], P[1]), ...G.gcPath(P[1], P[2]), ...G.gcPath(P[2], P[0])], { col: '#5fd0bf', w: 2.6 }))
      P.forEach((p, i) => pts.push(Pt(p, { label: `${nm(f.ids[i])} · ${fmt(f.angs[i], 2)}°` })))
    }
    setSrc('k-focus', FC(feats)); setSrc('k-focusp', FC(pts))
    fitTo(P, f.type === 'line' || f.type === 'mer' ? 3 : 8)
  }
  function fitTo(P, maxZoom = 14) {
    if (!P.length) return
    if (P.length === 1) { map.flyTo({ center: P[0], zoom: Math.min(maxZoom, 15), padding: pad(), duration: 1600 }); return }
    let w = 180, e = -180, s = 90, n = -90
    // если точки по обе стороны линии дат — считаем в «сдвинутой» долготе
    const span = Math.max(...P.map(p => p[0])) - Math.min(...P.map(p => p[0])), shift = span > 180
    for (const p of P) { const lon = shift && p[0] < 0 ? p[0] + 360 : p[0]; w = Math.min(w, lon); e = Math.max(e, lon); s = Math.min(s, p[1]); n = Math.max(n, p[1]) }
    try { map.fitBounds([[w, s], [e, n]], { padding: pad(60), maxZoom, duration: 1600 }) } catch {}
  }
  function pad(extra = 40) {
    const mob = innerWidth <= 860, P = $('#panel')
    if (mob) return { top: 70 + extra / 2, bottom: (P ? P.offsetHeight : 200) + extra / 2, left: extra / 2, right: 60 }
    return { top: 70 + extra / 2, bottom: extra, left: (P ? P.offsetWidth + 20 : 400) + extra / 2, right: 60 + extra / 2 }
  }

  // ───────────── сетка ИДСЗ ─────────────
  const PINS = { giza: [31.1342, 29.9792], north: [31.72, 58.28] }
  function bestRollForArcade(pin) {
    const refs = ARCADE.filter(a => a.id.startsWith('I') && a.id !== 'I-1').map(a => a.ll)
    let best = { r: 0, s: Infinity }
    for (let r = 0; r < 72; r += 0.5) { const g = G.idsz(pin, r); let s = 0; for (const q of refs) s += Math.min(...g.ico.map(v => G.dist(v.ll, q))); if (s < best.s) best = { r, s } }
    return best.r
  }
  let GRID = null
  function renderIdsz() {
    const pin = PINS[S.pin] || PINS.giza
    if (S.roll == null) S.roll = bestRollForArcade(pin)
    GRID = G.idsz(pin, S.roll)
    const feats = []
    for (const [a, b] of GRID.edges) feats.push(ML(G.gcPath(GRID.ico[a].ll, GRID.ico[b].ll, 80), { k: 'ico' }))
    for (const [a, b] of GRID.dedges) feats.push(ML(G.gcPath(GRID.dod[a].ll, GRID.dod[b].ll, 80), { k: 'dod' }))
    setSrc('k-idsz', FC(feats))
    setSrc('k-idszp', FC([...GRID.ico, ...GRID.dod, ...GRID.mid].map(v => Pt(v.ll, { id: v.id, k: v.kind }))))
    setSrc('k-arc', FC(ARCADE.map(a => Pt(a.ll, { id: a.id, n: a.n }))))
  }
  function nearestNode(ll) {
    if (!GRID) renderIdsz()
    let best = null
    for (const v of [...GRID.ico, ...GRID.dod, ...GRID.mid]) { const d = G.dist(ll, v.ll); if (!best || d < best.d) best = { v, d } }
    return best
  }

  // ───────────── небо ─────────────
  function skyRays(origin, opts = {}) {
    const lat = origin[1], feats = [], L = opts.len || 900
    const evs = G.skyEvents(lat).filter(e => opts.moon || !e.k.startsWith('l'))
    for (const e of evs) feats.push(ML(G.gcPath(origin, G.dest(origin, e.az, L), 15), { col: e.col, label: `${e.t} · ${fmt(e.az, 1)}°`, w: e.k.startsWith('l') ? 1.4 : 2.2 }))
    // направление на солнце в выбранный момент
    const sp = G.sunPos(S.date, lat, origin[0])
    feats.push(ML(G.gcPath(origin, G.dest(origin, sp.az, L * 1.2), 15), { col: sp.alt > 0 ? '#fff2b0' : '#7b86a8', w: 3.2, label: `☀ сейчас · азимут ${fmt(sp.az, 1)}°, высота ${fmt(sp.alt, 1)}°` }))
    return feats
  }
  let rayOrigin = null
  function renderSky() {
    const o = rayOrigin || (S.sel && BY.get(S.sel) && BY.get(S.sel).ll)
    setSrc('k-sky', FC(S.lay.rays && o ? skyRays(o, { moon: true, len: rayLen() }) : []))
    if (S.lay.night) { const t = G.terminator(S.date); setSrc('k-night', FC([Poly(t.ring)])) } else setSrc('k-night', FC())
    if (S.lay.light) {
      const c = map.getCenter(), sp = G.sunPos(S.date, c.lat, c.lng)
      try { map.setLight({ anchor: 'map', position: [1.4, sp.az, Math.min(88, Math.max(8, 90 - Math.max(sp.alt, 3)))], intensity: sp.alt > 0 ? 0.55 : 0.18, color: sp.alt > 0 ? (sp.alt < 12 ? '#ffc98a' : '#ffffff') : '#9fb0ff' }) } catch {}
    }
  }
  const rayLen = () => Math.max(0.6, 25000 / 2 ** map.getZoom())

  // ───────────── скан OpenStreetMap ─────────────
  const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter']
  async function overpass(q) {
    let last
    for (const url of OVERPASS) {
      try {
        const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 40000)
        const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctl.signal })
        clearTimeout(to)
        if (!r.ok) throw new Error('HTTP ' + r.status)
        return await r.json()
      } catch (e) { last = e }
    }
    throw last || new Error('Overpass недоступен')
  }
  function rings(el) {
    if (el.type === 'way' && el.geometry) return [el.geometry.map(g => [g.lon, g.lat])]
    if (el.type === 'relation' && el.members) return el.members.filter(m => m.role === 'outer' && m.geometry).map(m => m.geometry.map(g => [g.lon, g.lat]))
    return []
  }
  async function scanArea(kind = 'sacred') {
    const z = map.getZoom()
    if (z < (kind === 'all' ? 15.3 : 13.5)) { toast(kind === 'all' ? 'Для скана всех зданий приблизься до кварталов (зум 15+)' : 'Приблизься к городу (зум 14+), потом сканируй'); return }
    const b = map.getBounds(), bb = `${b.getSouth()},${b.getWest()},${b.getNorth()},${b.getEast()}`
    S.scan = { busy: true, kind, items: [], found: [] }; S.card = null; S.tab = 'scan'; renderPanel(); openSheet('half')
    const sacred = `way["building"~"^(church|cathedral|chapel|mosque|temple|synagogue|monastery|shrine|palace|castle|religious|government|civic|public|museum|tower|pyramid)$"](${bb});way["amenity"="place_of_worship"](${bb});way["historic"~"^(monument|memorial|castle|church|monastery|palace|tower|fort|city_gate|tomb|temple|archaeological_site|building)$"](${bb});way["man_made"~"^(obelisk|tower|observatory)$"](${bb});way["building"]["heritage"](${bb});way["building"]["wikidata"](${bb});relation["building"]["wikidata"](${bb});relation["amenity"="place_of_worship"](${bb});relation["historic"](${bb});`
    const q = `[out:json][timeout:30];(${kind === 'all' ? `way["building"](${bb});relation["building"](${bb});` : sacred});out geom tags 1500;`
    try {
      const js = await overpass(q), items = []
      for (const el of js.elements || []) for (const r of rings(el)) {
        if (r.length < 4) continue
        const a = G.analyzeRing(r)
        if (!a || a.area < (kind === 'all' ? 60 : 40)) continue
        const t = el.tags || {}
        items.push({ id: el.type[0] + el.id + '-' + items.length, osm: el.type + '/' + el.id, ring: r, a, name: t['name:ru'] || t.name || t['name:en'] || '', kind: t.building && t.building !== 'yes' ? t.building : t.amenity || t.historic || t.man_made || 'здание', h: Number(t.height) || (Number(t['building:levels']) * 3.2) || null, wd: t.wikidata })
      }
      items.sort((x, y) => y.a.score - x.a.score)
      S.scan = { busy: false, kind, items, found: [] }
      // закономерности между зданиями: линии и треугольники в метрах
      const pts = items.slice(0, 220).map((it, i) => ({ id: it.id, ll: it.a.c, cl: i }))
      if (pts.length >= 3) S.scan.found = G.findPatterns(pts, { merTol: 0, parTol: 0, minSpan: 1e9, minLine: 0.25, lineTol: 0.002, minTolKm: 0.003, minSide: 0.08, maxSide: 6 }).filter(f => f.type !== 'mer' && f.type !== 'par').slice(0, 40)
      renderScan(); renderPanel()
      toast(items.length ? `Найдено ${items.length} контуров, с геометрией: ${items.filter(i => i.a.score >= 3).length}` : 'Здесь в OpenStreetMap нет подходящих контуров — сдвинь карту')
    } catch (e) { S.scan = { busy: false, kind, items: [], found: [], err: String(e.message || e) }; renderPanel(); toast('Скан не удался: ' + (e.message || e)) }
  }
  function renderScan() {
    const it = S.scan ? S.scan.items : []
    setSrc('k-scan', FC(it.map(x => Poly(x.ring[0][0] === x.ring[x.ring.length - 1][0] ? x.ring : [...x.ring, x.ring[0]], { id: x.id, score: x.a.score, sel: x.id === S.bsel }))))
    const s = it.find(x => x.id === S.bsel)
    if (!s) { setSrc('k-scanv', FC()); setSrc('k-scana', FC()); return }
    setSrc('k-scanv', FC(s.a.verts.map(v => Pt(v.ll, { hit: !!(v.m && v.m.g !== 4), label: fmt(v.ang, 1) + '°' + (v.m && v.m.g !== 4 ? ' ✦' : '') }))))
    const ax = []
    if (s.a.rect) { const c = s.a.c, L = Math.max(0.5, Math.sqrt(s.a.area) / 1000 * 8); ax.push(ML(G.gcPath(G.dest(c, s.a.rect.az + 180, L), G.dest(c, s.a.rect.az, L), 0.05), { col: '#ffffff' })) }
    for (const e of s.a.sky) ax.push(ML(G.gcPath(s.a.c, G.dest(s.a.c, e.az, 3), 0.1), { col: e.col }))
    setSrc('k-scana', FC(ax))
  }
  async function scanStreets() {
    if (map.getZoom() < 13.5) { toast('Приблизься к городу (зум 14+), чтобы найти солнечные улицы'); return }
    const b = map.getBounds(), bb = `${b.getSouth()},${b.getWest()},${b.getNorth()},${b.getEast()}`
    S.streets = { busy: true, list: [] }; S.card = null; S.tab = 'scan'; renderPanel(); openSheet('half')
    try {
      const js = await overpass(`[out:json][timeout:30];way["highway"~"^(trunk|primary|secondary|tertiary|residential|pedestrian|unclassified|living_street)$"]["name"](${bb});out geom tags 2500;`)
      const lat = map.getCenter().lat, evs = G.skyEvents(lat).filter(e => !e.k.startsWith('l')), list = []
      for (const w of js.elements || []) {
        const g = (w.geometry || []).map(p => [p.lon, p.lat])
        // прямые участки: соседние сегменты с отклонением < 2°
        let st = 0
        for (let i = 1; i <= g.length; i++) {
          const run = i === g.length || (i >= 2 && G.axisDiff(G.bearing(g[i - 2], g[i - 1]), G.bearing(g[i - 1], g[i])) > 2)
          if (!run) continue
          const a = g[st], z = g[i - 1], len = G.dist(a, z) * 1000
          if (len >= 280) {
            const az = G.bearing(a, z)
            for (const e of evs) { const d = G.axisDiff(az, e.az); if (d <= 0.8) list.push({ name: w.tags.name, a, z, len, az, e, err: d }) }
          }
          st = i - 1
        }
      }
      list.sort((x, y) => x.err - y.err)
      const uniq = []; for (const s of list) if (!uniq.some(u => u.name === s.name && u.e.k === s.e.k)) uniq.push(s)
      S.streets = { busy: false, list: uniq.slice(0, 60) }
      setSrc('k-street', FC(S.streets.list.map(s => ML([[s.a, s.z]], { col: s.e.col, label: `${s.name} · ${s.e.t.split(' · ')[0].toLowerCase()}` }))))
      renderPanel()
      toast(uniq.length ? `Солнечных осей: ${uniq.length}` : 'В этом окне нет улиц точно на солнцестояние — попробуй другой район')
    } catch (e) { S.streets = { busy: false, list: [], err: String(e.message || e) }; renderPanel(); toast('Скан улиц не удался: ' + (e.message || e)) }
  }

  // ───────────── инструменты ─────────────
  function setTool(t) {
    if (t === 'scan') { scanArea('sacred'); return }
    if (t === 'sun') { S.card = null; S.tab = 'sky'; rayOrigin = rayOrigin || [map.getCenter().lng, map.getCenter().lat]; S.lay.rays = true; layerVis(); renderSky(); renderPanel(); openSheet('half'); return }
    if (t === 'me') { locate(); return }
    if (t === 'share') { share(); return }
    S.tool = S.tool === t ? null : t; S.tp = []
    $$('#tools button').forEach(b => b.classList.toggle('on', b.dataset.t === S.tool))
    setSrc('k-user', FC()); setSrc('k-userp', FC())
    map.getCanvas().style.cursor = S.tool ? 'crosshair' : ''
    hint(S.tool === 'line' ? 'Линия: отметь две точки или два объекта — проведу большой круг вокруг всей планеты' : S.tool === 'mer' ? 'Меридиан: отметь точку — покажу всё, что лежит на её долготе и широте' : S.tool === 'tri' ? 'Треугольник: отметь три точки или объекта' : '', S.tool ? 0 : 1)
  }
  function snap(e) {
    const f = map.queryRenderedFeatures([[e.point.x - 14, e.point.y - 14], [e.point.x + 14, e.point.y + 14]], { layers: ['k-obj'] })[0]
    return f ? { ll: BY.get(f.properties.id).ll, id: f.properties.id } : { ll: [e.lngLat.lng, e.lngLat.lat] }
  }
  function toolClick(e) {
    const p = snap(e); S.tp.push(p)
    setSrc('k-userp', FC(S.tp.map((q, i) => Pt(q.ll, { label: q.id ? nm(q.id) : String.fromCharCode(65 + i) }))))
    if (S.tool === 'mer') { toolMer(p); S.tp = [] }
    if (S.tool === 'line' && S.tp.length === 2) { toolLine(S.tp[0], S.tp[1]); S.tp = [] }
    if (S.tool === 'tri' && S.tp.length === 3) { toolTri(S.tp); S.tp = [] }
  }
  function lbl(p) { return p.id ? nm(p.id) : `${fmt(p.ll[1], 4)}°, ${fmt(p.ll[0], 4)}°` }
  function toolMer(p) {
    const [lon, lat] = p.ll
    setSrc('k-user', FC([ML([[[lon, -85], [lon, 0], [lon, 85]]], { col: '#b49cf5', w: 1.6 }), ML([[[-180, lat], [0, lat], [180, lat]]], { col: '#86aef0', w: 1.6 })]))
    const mer = DATA.filter(d => d.id !== p.id).map(d => ({ d, dl: Math.abs(G.norm180(d.ll[0] - lon)), dist: G.dist(p.ll, d.ll) })).sort((a, b) => a.dl - b.dl).slice(0, 10)
    const par = DATA.filter(d => d.id !== p.id).map(d => ({ d, dl: Math.abs(d.ll[1] - lat), dist: G.dist(p.ll, d.ll) })).sort((a, b) => a.dl - b.dl).slice(0, 8)
    const row = (x, k) => `<button class="it" data-o="${x.d.id}"><b>${esc(x.d.n)}</b><small>${esc(x.d.c)} · Δ${k} ${fmt(x.dl, 3)}° (${km(x.dl * 111.2 * (k === 'λ' ? Math.cos(G.rad(x.d.ll[1])) : 1))}) · до точки ${km(x.dist)}</small></button>`
    S.card = { html: `<div class="card-h"><h2>Меридиан и параллель</h2><button class="x" data-close aria-label="Закрыть">✕</button></div>
      <p class="lead">${esc(lbl(p))}: ${G.dmsLat(lat)}, ${G.dmsLon(lon)}. Цифровой корень долготы — ${G.droot(Math.floor(Math.abs(lon)))}, широты — ${G.droot(Math.floor(Math.abs(lat)))}.</p>
      <div class="sec">Ближе всех к этому меридиану</div>${mer.map(x => row(x, 'λ')).join('')}
      <div class="sec">Ближе всех к этой параллели</div>${par.map(x => row(x, 'φ')).join('')}` }
    renderPanel(); openSheet('half')
  }
  function toolLine(a, b) {
    const L = G.dist(a.ll, b.ll), brg = G.bearing(a.ll, b.ll), back = G.bearing(b.ll, a.ll)
    setSrc('k-user', FC([ML(G.circlePath(a.ll, brg), { col: '#5fd0bf', w: 1.2, o: 0.5 }), ML(G.gcPath(a.ll, b.ll), { col: '#5fd0bf', w: 3 })]))
    const tol = S.corridor
    const on = DATA.filter(d => d.id !== a.id && d.id !== b.id).map(d => ({ d, x: G.xtrack(d.ll, a.ll, b.ll) })).filter(o => o.x.x <= tol).sort((p, q) => p.x.along - q.x.along)
    const evs = G.skyEvents(a.ll[1]).filter(e => G.dirDiff(e.az, brg) < 2)
    S.card = { html: `<div class="card-h"><h2>Линия большого круга</h2><button class="x" data-close aria-label="Закрыть">✕</button></div>
      <p class="lead">${esc(lbl(a))} → ${esc(lbl(b))}</p>
      <div class="kv"><span>Длина</span><b>${km(L)} · ${fmt(L / G.R / Math.PI * 180, 3)}° дуги</b><span>Азимут туда</span><b>${fmt(brg, 2)}°</b><span>Азимут обратно</span><b>${fmt(back, 2)}°</b><span>Цифровой корень</span><b>длины ${G.droot(L)} · азимута ${G.droot(brg)}</b></div>
      ${evs.length ? `<p class="fact">Направление совпадает с небом: ${evs.map(e => e.t.toLowerCase() + ' (±' + fmt(G.dirDiff(e.az, brg), 1) + '°)').join(', ')}</p>` : ''}
      <div class="sec">Коридор поиска: ${tol} км</div><input type="range" id="corr" min="1" max="60" value="${tol}">
      <div class="sec">На этой линии вокруг планеты · ${on.length}</div>${on.map(o => `<button class="it" data-o="${o.d.id}"><b>${esc(o.d.n)}</b><small>${esc(o.d.c)} · от линии ${km(o.x.x)} · ${o.x.along >= 0 ? '' : '−'}${km(Math.abs(o.x.along))} от начала</small></button>`).join('') || '<p class="note">В коридоре нет объектов базы — расширь коридор.</p>'}` }
    S.lastLine = [a, b]
    renderPanel(); openSheet('half')
  }
  function toolTri(P) {
    const t = G.triangle(P[0].ll, P[1].ll, P[2].ll), L = P.map(p => p.ll)
    const ring = [...G.gcPath(L[0], L[1])[0], ...G.gcPath(L[1], L[2])[0], ...G.gcPath(L[2], L[0])[0]]
    setSrc('k-user', FC([Poly(ring), ML([...G.gcPath(L[0], L[1]), ...G.gcPath(L[1], L[2]), ...G.gcPath(L[2], L[0])], { col: '#5fd0bf', w: 2.6, o: 1 })]))
    setSrc('k-userp', FC(P.map((p, i) => Pt(p.ll, { label: `${p.id ? nm(p.id) : String.fromCharCode(65 + i)} · ${fmt(t.angs[i], 2)}°` }))))
    const near = []
    for (let i = 0; i < 3; i++) { const m = G.matchAngle(t.angs[i], 1); if (m) near.push(`${String.fromCharCode(65 + i)}: ${fmt(t.angs[i], 2)}° ≈ ${m.a}° (${m.t})`) }
    const ss = t.sides.slice().sort((x, y) => x - y), r1 = G.matchRatio(ss[1] / ss[0], 0.02), r2 = G.matchRatio(ss[2] / ss[1], 0.02)
    S.card = { html: `<div class="card-h"><h2>Треугольник</h2><button class="x" data-close aria-label="Закрыть">✕</button></div>
      <p class="lead">${P.map(lbl).map(esc).join(' · ')}</p>
      <div class="kv">${P.map((p, i) => `<span>Угол ${String.fromCharCode(65 + i)}</span><b>${fmt(t.angs[i], 3)}° · корень ${G.droot(Math.round(t.angs[i]))}</b>`).join('')}
      <span>Стороны</span><b>${t.sides.map(km).join(' / ')}</b><span>Сферический избыток</span><b>${fmt(t.excess, 3)}°</b>
      <span>Отношения сторон</span><b>${fmt(ss[1] / ss[0], 4)} ${r1 ? '≈ ' + r1.k : ''} · ${fmt(ss[2] / ss[1], 4)} ${r2 ? '≈ ' + r2.k : ''}</b></div>
      ${t.found.map(f => `<span class="tag g">${esc(f.k)}</span>`).join('')}
      ${near.length ? `<div class="sec">Священные углы рядом</div>${near.map(x => `<p class="fact">${esc(x)}</p>`).join('')}` : '<p class="note">Явных эталонных углов нет. Двигай точки — ищи.</p>'}` }
    renderPanel(); openSheet('half')
  }
  function locate() {
    if (!navigator.geolocation) { toast('Геолокация недоступна'); return }
    navigator.geolocation.getCurrentPosition(p => {
      const ll = [p.coords.longitude, p.coords.latitude]; rayOrigin = ll
      map.flyTo({ center: ll, zoom: 15.5, padding: pad(), duration: 1800 })
      setSrc('k-userp', FC([Pt(ll, { label: 'Ты здесь' })])); S.lay.rays = true; layerVis(); renderSky()
      const nn = nearestNode(ll)
      toast(`Ближайший узел сетки ИДСЗ: ${nn.v.id}, ${km(nn.d)}`)
    }, () => toast('Не удалось получить местоположение'), { enableHighAccuracy: true, timeout: 12000 })
  }
  async function share() {
    writeHash()
    try { await navigator.clipboard.writeText(location.href); toast('Ссылка на этот вид скопирована') } catch { toast(location.href) }
  }

  // ───────────── выбор объекта ─────────────
  function selectObj(id, fly = true) {
    const d = BY.get(id); if (!d) return
    S.sel = id; S.card = { obj: id }; rayOrigin = null
    renderObjects(); renderSky(); renderPanel(); openSheet('half')
    if (fly) map.flyTo({ center: d.ll, zoom: Math.max(map.getZoom(), S.view === 'globe' || S.view === '5d' ? 4 : 15.5), pitch: S.view === '3d' ? 60 : map.getPitch(), padding: pad(), duration: 1800, essential: true })
    writeHash()
  }
  function objCard(d) {
    const [lon, lat] = d.ll, mats = matOf(d)
    const others = DATA.filter(o => o.id !== d.id && G.dist(o.ll, d.ll) > 30)
    const mer = others.map(o => ({ o, dl: Math.abs(G.norm180(o.ll[0] - lon)) })).sort((a, b) => a.dl - b.dl).slice(0, 5)
    const par = others.map(o => ({ o, dl: Math.abs(o.ll[1] - lat) })).sort((a, b) => a.dl - b.dl).slice(0, 4)
    const nn = nearestNode(d.ll), arc = ARCADE.map(a => ({ a, d: G.dist(a.ll, d.ll) })).sort((x, y) => x.d - y.d)[0]
    const evs = G.skyEvents(lat).filter(e => !e.k.startsWith('l'))
    const links = S.found.filter(f => f.ids.includes(d.id)).slice(0, 12)
    const T = TYPE[d.t] || TYPE.monument
    const compass = `<svg width="92" height="92" viewBox="-50 -50 100 100"><circle r="44" fill="none" stroke="rgba(255,255,255,.18)"/><text y="-36" text-anchor="middle" fill="#9b9488" font-size="10">С</text>${G.skyEvents(lat).map(e => { const a = G.rad(e.az); return `<line x1="0" y1="0" x2="${(Math.sin(a) * 42).toFixed(1)}" y2="${(-Math.cos(a) * 42).toFixed(1)}" stroke="${e.col}" stroke-width="${e.k.startsWith('l') ? 1 : 2}"/>` }).join('')}<circle r="3" fill="#e2b552"/></svg>`
    return `<div class="card-h"><h2>${esc(d.n)}</h2><button class="x" data-close aria-label="Закрыть">✕</button></div>
      <div class="row"><span class="tag" style="color:${T[1]}">${T[0]}</span><span class="tag">${esc(d.c)}</span>${d.y != null ? `<span class="tag">${yearTxt(d.y)}</span>` : ''}${d.h ? `<span class="tag">${fmt(d.h, 1)} м</span>` : ''}</div>
      ${(d.f || []).map(x => `<p class="fact">${esc(x)}</p>`).join('')}${(d.hh || []).map(x => `<p class="fact h">${esc(x)} <span class="tag v">гипотеза</span></p>`).join('')}
      <div class="btns"><button data-act="scan">Скан зданий вокруг</button><button data-act="rays">Лучи неба</button><button data-act="mer">Меридиан</button><button data-act="line">Линия отсюда…</button></div>
      ${d.m ? `<div class="sec">Материалы</div><div>${d.m.map(m => `<span class="tag ${/кварц|гранит/.test(m) ? 'g' : ''}">${esc(m)}</span>`).join('')}</div>${mats.length ? `<p class="note">Группы: ${mats.join(', ')} — нажми в «Объектах», чтобы увидеть все такие места.</p>` : ''}` : ''}
      <div class="sec">Координаты и числа</div>
      <div class="kv"><span>Широта</span><b>${G.dmsLat(lat)} · корень ${G.droot(String(G.dmsLat(lat)).replace(/\D/g, '').split('').reduce((s, c) => s + +c, 0))}</b><span>Долгота</span><b>${G.dmsLon(lon)} · корень ${G.droot(String(G.dmsLon(lon)).replace(/\D/g, '').split('').reduce((s, c) => s + +c, 0))}</b>
      <span>Узел ИДСЗ</span><b>${nn.v.id} (${nn.v.kind === 'ico' ? 'вершина икосаэдра' : nn.v.kind === 'dod' ? 'вершина додекаэдра' : 'середина ребра'}) · ${km(nn.d)}</b><span>Аркада (база)</span><b>${arc.a.id} ${esc(arc.a.n)} · ${km(arc.d)}</b></div>
      <div class="sec">Небо на этой широте</div>
      <div class="compass">${compass}<div>${evs.filter(e => e.k.endsWith('-r')).map(e => `<div style="font-size:13px"><b style="color:${e.col}">●</b> ${e.t.split(' · ')[0]}: восход ${fmt(e.az, 1)}°, закат ${fmt(360 - e.az, 1)}°</div>`).join('')}</div></div>
      <div class="sec">Кто на моём меридиане</div>${mer.map(x => `<button class="it" data-o="${x.o.id}"><b>${esc(x.o.n)}</b><small>${esc(x.o.c)} · Δλ ${fmt(x.dl, 3)}° · ${km(G.dist(d.ll, x.o.ll))} отсюда</small></button>`).join('')}
      <div class="sec">Кто на моей параллели</div>${par.map(x => `<button class="it" data-o="${x.o.id}"><b>${esc(x.o.n)}</b><small>${esc(x.o.c)} · Δφ ${fmt(x.dl, 3)}° · ${km(G.dist(d.ll, x.o.ll))}</small></button>`).join('')}
      ${links.length ? `<div class="sec">Найденные связи · ${links.length}</div>${links.map(f => patItem(f)).join('')}` : ''}`
  }
  function patItem(f) {
    const i = S.found.indexOf(f)
    const tags = f.type === 'tri' ? f.found.map(x => `<span class="tag t">${esc(x.k)}</span>`).join('') : f.type === 'line' && f.gold && f.gold.length ? '<span class="tag g">отрезки в золотом сечении</span>' : ''
    return `<button class="it" data-p="${i}"><b>${esc(patTitle(f))}</b><small>${esc(patSub(f))}</small>${tags}${rarity(f)}</button>`
  }

  // ───────────── ритм меридианов и параллелей ─────────────
  const RPRE = [
    { n: 'Тор 32 · 37,5 · 42', k: 0, c: 37.5, o: [5], t: 0.6 },
    { n: '37–38 и шаг 1°', k: 0, c: 37.5, o: [1, 2, 3, 4, 5], t: 0.35 },
    { n: 'Меридиан Гизы ± 5°', k: 0, c: 31.134, o: [5, 10], t: 0.5 },
    { n: 'Пояс 40–43° с.ш.', k: 1, c: 41.5, o: [1.5], t: 0.6 },
    { n: 'Параллель 30° ± 9°', k: 1, c: 30, o: [9, 18], t: 0.6 }
  ]
  const axisName = k => k === 0 ? 'меридиан' : 'параллель'
  const degTxt = (v, k) => `${fmt(Math.abs(v), 2)}° ${k === 0 ? (v >= 0 ? 'в.д.' : 'з.д.') : (v >= 0 ? 'с.ш.' : 'ю.ш.')}`
  function renderBands(fly) {
    const k = S.rk, c = S.rc, t = S.rtol, feats = [], labs = []
    const lines = [0, ...S.roffs.flatMap(o => [-o, o])].map(off => ({ off, v: c + off }))
    const refLat = map.getCenter().lat
    for (const l of lines) {
      const role = l.off === 0 ? 'center' : 'edge'
      if (k === 0) {
        feats.push(Poly([[l.v - t, -82], [l.v + t, -82], [l.v + t, 82], [l.v - t, 82], [l.v - t, -82]], { role }), ML([[[l.v, -82], [l.v, 0], [l.v, 82]]], { role }))
        labs.push(Pt([l.v, Math.max(-70, Math.min(72, refLat + 9))], { label: `${fmt(l.v, 2)}°` }))
      } else {
        const row = []; for (let x = -180; x <= 180; x += 10) row.push([x, l.v])
        feats.push(Poly([[-180, l.v - t], [180, l.v - t], [180, l.v + t], [-180, l.v + t], [-180, l.v - t]], { role }), ML([row], { role }))
        labs.push(Pt([map.getCenter().lng + 12, l.v], { label: `${fmt(l.v, 2)}°` }))
      }
    }
    // тор на карте: кольца вокруг центральной линии (сечение тора сверху)
    for (const o of S.roffs) for (const r of [o - t, o + t]) {
      if (r <= 0) continue
      const ring = []
      for (let a = 0; a <= 360; a += 4) { const A = G.rad(a); ring.push(k === 0 ? [c + r * Math.cos(A), refLat + r * 0.62 * Math.sin(A)] : [map.getCenter().lng + r * 1.6 * Math.cos(A), c + r * Math.sin(A)]) }
      feats.push(ML([ring], { role: 'ring' }))
    }
    setSrc('k-band', FC(feats)); setSrc('k-bandt', FC(labs))
    if (fly) { const span = Math.max(...S.roffs, 2) + 3; map.flyTo(k === 0 ? { center: [c, refLat], zoom: Math.max(2, Math.min(5, Math.log2(360 / span / 4) + 1)), padding: pad(), duration: 1400 } : { center: [map.getCenter().lng, c], zoom: 2.6, padding: pad(), duration: 1400 }) }
  }
  function clearBands() { setSrc('k-band', FC()); setSrc('k-bandt', FC()) }
  function runRhythm() {
    const pts = patternPts(), o = { key: S.rk, tol: S.rtol }
    const lines = G.rhythmLines(pts.map(p => ({ ...p })), o)
    S.rhy = { key: S.rk, tol: S.rtol, lines, found: G.rhythmFind(lines, o), base: null }
    renderPanel()
    setTimeout(() => { if (S.rhy && S.rhy.key === o.key && S.rhy.tol === o.tol) { S.rhy.base = G.rhythmBaseline(pts.map(p => ({ ...p })), o, 16); if (!S.card && S.tab === 'rhy') renderPanel() } }, 40)
  }
  function torusSvg(bands) {
    const k = S.rk, maxO = Math.max(...S.roffs, 1), W = 340, H = 150, cx = W / 2, sx = (W / 2 - 26) / (maxO + S.rtol)
    const X = off => cx + off * sx
    let g = `<ellipse cx="${cx}" cy="${H / 2}" rx="${maxO * sx}" ry="${H / 2 - 18}" fill="none" stroke="#b49cf5" stroke-dasharray="3 3" opacity=".6"/>`
    g += `<ellipse cx="${cx}" cy="${H / 2}" rx="${Math.max(4, (maxO - S.rtol * 2) * sx)}" ry="${H / 2 - 40}" fill="none" stroke="#b49cf5" opacity=".35"/>`
    for (const b of bands) {
      const x = X(b.off), w = Math.max(2, S.rtol * 2 * sx)
      g += `<rect x="${x - w / 2}" y="14" width="${w}" height="${H - 28}" fill="${b.off === 0 ? '#e2b552' : '#5fd0bf'}" opacity=".18" rx="3"/><line x1="${x}" x2="${x}" y1="10" y2="${H - 10}" stroke="${b.off === 0 ? '#ffd27a' : '#5fd0bf'}" stroke-width="${b.off === 0 ? 2 : 1.4}"/>`
      g += `<text x="${x}" y="${H - 1}" fill="#ece6da" font-size="11" text-anchor="middle">${fmt(b.line, 1)}°</text><circle cx="${x}" cy="${H / 2}" r="${6 + Math.min(14, b.mem.length * 2.2)}" fill="${b.off === 0 ? '#e2b552' : '#5fd0bf'}" opacity=".85"/><text x="${x}" y="${H / 2 + 4}" fill="#07080c" font-size="12" font-weight="700" text-anchor="middle">${b.mem.length}</text>`
    }
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px;display:block;margin:8px auto" role="img" aria-label="Схема полос: ${k === 0 ? 'меридианы' : 'параллели'}">${g}</svg>`
  }
  function tabRhy() {
    const k = S.rk, bands = G.bandMembers(DATA.filter(d => S.nature || d.t !== 'nature'), k, S.rc, S.roffs, S.rtol)
    const R = S.rhy && S.rhy.key === k && S.rhy.tol === S.rtol ? S.rhy : null
    let h = `<p class="lead">Широкие полосы: всё, что стоит на одной ${k === 0 ? 'долготе' : 'широте'} с допуском до градуса. Центральная линия и симметричные края — «тор» на карте: ${k === 0 ? '32 · 37,5 · 42' : '40 · 41,5 · 43'} и любые свои.</p>
      <div class="chips"><button data-rk="0" class="${k === 0 ? 'on' : ''}">Меридианы</button><button data-rk="1" class="${k === 1 ? 'on' : ''}">Параллели</button></div>
      <div class="chips">${RPRE.map((p, i) => `<button data-rp="${i}">${esc(p.n)}</button>`).join('')}</div>
      <div class="row" style="flex-wrap:nowrap"><label style="flex:1"><span class="sec" style="display:block">Центр, °</span><input id="rc" type="number" step="0.1" value="${S.rc}"></label><label style="flex:1"><span class="sec" style="display:block">Шаги от центра, °</span><input id="ro" type="text" inputmode="decimal" value="${S.roffs.join(', ')}"></label></div>
      <div class="sec">Ширина полосы: ± ${fmt(S.rtol, 2)}° (≈ ${km(S.rtol * 111.2 * (k === 0 ? Math.cos(G.rad(45)) : 1))}${k === 0 ? ' на 45° широты' : ''})</div><input type="range" id="rt" min="0.1" max="1" step="0.05" value="${S.rtol}">
      ${torusSvg(bands)}
      <div class="btns"><button data-act="bshow">Показать на карте</button><button data-act="bclear">Убрать полосы</button></div>`
    for (const b of bands) {
      h += `<div class="sec">${b.off === 0 ? 'Центр' : (b.off < 0 ? (k === 0 ? 'Запад' : 'Юг') : (k === 0 ? 'Восток' : 'Север')) + ' ' + (b.off > 0 ? '+' : '−') + fmt(Math.abs(b.off), 2) + '°'} · ${degTxt(b.line, k)} · корень ${G.droot(Math.round(Math.abs(b.line)))} · ${b.mem.length}</div>`
      h += b.mem.length ? b.mem.map(m => `<button class="it" data-o="${m.d.id}"><b>${esc(m.d.n)}</b><small>${esc(m.d.c)} · Δ ${m.dv >= 0 ? '+' : '−'}${fmt(Math.abs(m.dv), 3)}° ≈ ${km(Math.abs(m.dv) * 111.2 * (k === 0 ? Math.cos(G.rad(m.d.ll[1])) : 1))}</small></button>`).join('') : '<p class="note">В этой полосе объектов базы нет.</p>'
    }
    h += `<div class="sec" style="margin-top:18px">Автопоиск ритма · допуск ± ${fmt(S.rtol, 2)}°</div>
      <p class="note">Движок сам ищет ${k === 0 ? 'меридианы' : 'параллели'}, где сходятся 3+ разных места, и между ними — торы (центр ровно посередине двух краёв), ровный шаг и золотое деление.</p>
      <button class="big on" data-act="rrun">Найти ритм ${k === 0 ? 'меридианов' : 'параллелей'}</button>`
    if (R) {
      const cnt = t => R.found.filter(f => f.type === t).length, b = R.base
      h += `<div class="stat"><div><b>${R.lines.length}</b><small>линий${b ? `<br>случайно ≈ ${fmt(b.lines, 1)}` : ''}</small></div><div><b>${cnt('torus')}</b><small>торов${b ? `<br>случайно ≈ ${fmt(b.torus, 1)}` : ''}</small></div><div><b>${cnt('step')}</b><small>ровных шагов${b ? `<br>случайно ≈ ${fmt(b.step, 1)}` : ''}</small></div></div>`
      h += b ? `<p class="note">${R.lines.length > b.lines * 1.5 || cnt('torus') > b.torus * 1.5 ? 'Совпадений заметно больше, чем в случайном мире — сюда стоит копать.' : 'Столько же даёт и случайный мир при таком допуске. Сузь полосу или ищи совпадения с точными датами и углами.'} Самая плотная линия собирает ${Math.max(0, ...R.lines.map(l => l.n))} мест, случайно ≈ ${fmt(b.maxN, 1)}.</p>` : '<p class="note">Сравниваю со случайным миром…</p>'
      h += `<div class="sec">Линии · ${R.lines.length}</div>` + R.lines.map((l, i) => `<button class="it" data-rl="${i}"><b>${degTxt(l.c, k)} · ${l.n} места</b><small>${l.ids.map(nm).join(' · ')} · разброс ±${fmt(l.spread, 2)}°</small></button>`).join('')
      const T = { torus: 'Тор', step: 'Ровный шаг', gold: 'Золотое деление' }
      if (R.found.length) h += `<div class="sec">Ритмы · ${R.found.length}</div>` + R.found.slice(0, 30).map((f, i) => `<button class="it" data-rf="${i}"><b>${T[f.type]}: ${f.lines.map(l => fmt(l.c, 2) + '°').join(' · ')}</b><small>${f.type === 'torus' ? `центр посередине, радиус ${fmt(f.half, 2)}°, асимметрия ${fmt(f.err, 2)}°` : f.type === 'step' ? `шаг ${fmt(f.step, 2)}°, линий ${f.lines.length}` : `отношение ${fmt(f.ratio, 3)} ≈ φ`} · мест ${f.n}</small></button>`).join('')
    }
    return h
  }

  // ───────────── панель ─────────────
  function renderFindIfOpen() { if (!S.card && S.tab === 'find') renderPanel() }
  function renderPanel() {
    $$('#tabs button').forEach(b => b.classList.toggle('on', !S.card && b.dataset.tab === S.tab))
    const B = $('#body')
    if (S.card) { B.innerHTML = S.card.obj ? objCard(BY.get(S.card.obj)) : S.card.html; B.scrollTop = 0; bindBody(); return }
    B.innerHTML = ({ find: tabFind, rhy: tabRhy, obj: tabObj, scan: tabScan, sky: tabSky, layers: tabLayers, method: tabMethod }[S.tab])()
    bindBody()
  }
  function tabFind() {
    const by = t => S.found.filter(f => f.type === t)
    const exp = t => S.base0 ? S.base0[t] || 0 : null
    const st = (t, label) => { const n = by(t).length, e = exp(t); return `<div><b>${n}</b><small>${label}${e != null ? `<br>случайно ≈ ${fmt(e, e < 10 ? 1 : 0)}` : ''}</small></div>` }
    const lines4 = S.found.filter(f => f.type === 'line' && f.k >= 4).length, e4 = S.base0 ? (S.base0['line:4'] || 0) + (S.base0['line:5'] || 0) + (S.base0['line:6'] || 0) : null
    return `<p class="lead">Движок сравнивает ${DATA.length} объектов по всей планете: общие меридианы и параллели, линии больших кругов, священные треугольники. Каждую находку он проверяет на случайность: сдвигает места на 150–600 км и считает, сколько таких же совпадений вышло бы само.</p>
      <div class="chips">${TOURS.map(t => `<button data-tour="${t.id}">${esc(t.n)}</button>`).join('')}</div>
      <div class="stat">${st('mer', 'меридианы')}${st('line', 'линии')}${st('tri', 'треугольники')}</div>
      ${e4 != null ? `<p class="note">Линий через 4+ разных места: <b style="color:var(--ink)">${lines4}</b>, в случайном мире ≈ ${fmt(e4, 1)}${lines4 > e4 * 2 ? ` — в ${fmt(lines4 / Math.max(e4, 0.1), 1)} раза больше случайного` : ''}.</p>` : `<div id="prog" class="meter"><i style="width:${S.prog * 100}%"></i></div><p class="note">Проверяю находки на случайность…</p>`}
      <div class="sec">Допуск меридиана: ${fmt(S.merTol, 2)}° (≈ ${km(S.merTol * 111.2 * 0.75)})</div><input type="range" id="mtol" min="0.03" max="1" step="0.01" value="${S.merTol}">
      <div class="sec">Допуск линии: ${fmt(S.lineTol, 2)}% длины</div><input type="range" id="ltol" min="0.01" max="0.2" step="0.01" value="${S.lineTol}">
      <label class="tog"><input type="checkbox" id="nat" ${S.nature ? 'checked' : ''}><span>Учитывать природные узлы<small>Кайлас, Арарат, Улуру, Йонагуни</small></span></label>
      <label class="tog"><input type="checkbox" data-lay="patlines" ${S.lay.patlines ? 'checked' : ''}><span>Все линии находок на карте</span></label>
      <div class="sec">Находки · ${S.found.length}</div>
      ${S.found.length ? S.found.slice(0, 120).map(patItem).join('') : '<p class="note">Считаю…</p>'}`
  }
  function tabObj() {
    const list = DATA.filter(objPass)
    const groups = MAT.map(([k]) => { const all = DATA.filter(d => matOf(d).includes(k)), sky = all.filter(d => SKYRE.test((d.f || []).join(' ') + (d.hh || []).join(' '))); return { k, n: all.length, sky: sky.length } }).filter(g => g.n)
    return `<input id="q" type="search" placeholder="Поиск: Хеопс, София, Минск…" value="${esc(S.q)}" aria-label="Поиск объектов">
      <div class="chips">${Object.entries(TYPE).map(([k, [n, c]]) => `<button data-type="${k}" class="${S.typeF === k ? 'on' : ''}"><span style="color:${S.typeF === k ? 'inherit' : c}">●</span> ${n}</button>`).join('')}</div>
      <div class="sec">Камень и материалы — нажми группу</div>
      <div class="chips">${groups.map(g => `<button data-mat="${g.k}" class="${S.matF === g.k ? 'on' : ''}">${g.k} · ${g.n}</button>`).join('')}</div>
      ${S.matF ? (() => { const g = groups.find(x => x.k === S.matF); return `<p class="note">${esc(S.matF)}: ${g.n} мест, из них с подтверждённой или предполагаемой привязкой к солнцу/луне — ${g.sky} (${fmt(g.sky / g.n * 100)}%). По всей базе таких ${fmt(DATA.filter(d => SKYRE.test((d.f || []).join(' ') + (d.hh || []).join(' '))).length / DATA.length * 100)}%.</p>` })() : ''}
      <div class="sec">${list.length} из ${DATA.length}</div>
      ${list.map(d => `<button class="it ${S.sel === d.id ? 'sel' : ''}" data-o="${d.id}"><b><span style="color:${(TYPE[d.t] || TYPE.monument)[1]}">●</span> ${esc(d.n)}</b><small>${esc(d.c)}${d.y != null ? ' · ' + yearTxt(d.y) : ''}</small></button>`).join('')}`
  }
  function tabScan() {
    const sc = S.scan, sel = sc && sc.items.find(i => i.id === S.bsel)
    let h = `<p class="lead">Скан берёт настоящие контуры зданий из OpenStreetMap в видимой области и меряет каждый угол, пропорции и ось. Ось сравнивается с восходами и закатами солнцестояний, равноденствий и лунных стояний на этой широте.</p>
      <button class="big on" data-act="scanhere">Сканировать храмы и памятники здесь</button>
      <div class="btns"><button data-act="scanall">Все здания (квартал)</button><button data-act="streets">Солнечные улицы</button></div>`
    if (sel) {
      const a = sel.a
      h += `<div class="card-h" style="margin-top:14px"><h2 style="font-size:24px">${esc(sel.name || 'Без имени')}</h2><button class="x" data-bclear aria-label="Снять выбор">✕</button></div>
        <div class="row"><span class="tag">${esc(sel.kind)}</span><span class="tag">${fmt(a.area)} м²</span>${sel.h ? `<span class="tag">${fmt(sel.h)} м</span>` : ''}<a class="tag" href="https://www.openstreetmap.org/${sel.osm}" target="_blank" rel="noopener">OSM</a></div>
        <div class="kv"><span>Углов</span><b>${a.n}${a.regular ? ` · правильный ${a.regular}-угольник` : ''}${a.circle ? ' · круглый план' : ''}</b>
        ${a.rect ? `<span>Пропорция</span><b>${fmt(a.rect.long, 1)} × ${fmt(a.rect.short, 1)} м = ${fmt(a.rect.ratio, 3)}${a.ratio ? ` ≈ ${a.ratio.k} (${esc(a.ratio.t)})` : ''}</b><span>Ось</span><b>${fmt(a.rect.az, 1)}° / ${fmt(a.rect.az + 180, 1)}°</b>` : ''}
        <span>Углы на оси 3-6-9</span><b>${a.dr9} из ${a.n}</b></div>
        ${a.sky.map(e => `<p class="fact"><b style="color:${e.col}">●</b> Ось смотрит на: ${esc(e.t.toLowerCase())} (±${fmt(e.err, 2)}°)</p>`).join('')}
        <div class="sec">Углы контура</div><div>${a.verts.map(v => `<span class="tag ${v.m && v.m.g !== 4 ? 'g' : ''}">${fmt(v.ang, 1)}°${v.m && v.m.g !== 4 ? ' ≈ ' + v.m.a + '° ' + esc(v.m.t) : ''}</span>`).join('')}</div>`
    }
    if (sc && sc.busy) h += '<p class="note">Сканирую контуры OpenStreetMap…</p><div class="meter"><i style="width:60%"></i></div>'
    else if (sc && sc.err) h += `<p class="note">Скан не удался: ${esc(sc.err)}. Попробуй ещё раз через минуту.</p>`
    else if (sc) {
      const good = sc.items.filter(i => i.a.score >= 2)
      h += `<div class="stat"><div><b>${sc.items.length}</b><small>контуров</small></div><div><b>${good.length}</b><small>с геометрией</small></div><div><b>${sc.items.filter(i => i.a.sky.length).length}</b><small>оси на небо</small></div></div>`
      if (sc.found.length) h += `<div class="sec">Между зданиями · ${sc.found.length}</div>` + sc.found.slice(0, 14).map((f, i) => `<button class="it" data-sp="${i}"><b>${f.type === 'line' ? `Линия через ${f.ids.length} здания` : 'Треугольник: ' + f.found.map(x => x.k).join(', ')}</b><small>${f.ids.map(id => esc((sc.items.find(x => x.id === id) || {}).name || 'здание')).join(' · ')}${f.type === 'line' ? ' · отклонение до ' + km(f.maxX) : ' · ' + f.angs.map(a => fmt(a, 1) + '°').join(' / ')}</small></button>`).join('')
      h += `<div class="sec">Здания по силе геометрии</div>` + sc.items.slice(0, 80).map(it => `<button class="it ${it.id === S.bsel ? 'sel' : ''}" data-b="${it.id}"><b>${esc(it.name || it.kind)}</b><small>${it.a.n} углов · ${fmt(it.a.area)} м²${it.a.rect ? ' · ' + fmt(it.a.rect.ratio, 3) : ''}</small>${it.a.regular && it.a.regular !== 4 ? `<span class="tag g">правильный ${it.a.regular}-угольник</span>` : ''}${it.a.circle ? '<span class="tag g">круг</span>' : ''}${it.a.ratio && it.a.ratio.k !== '1:1' ? `<span class="tag t">${it.a.ratio.k}</span>` : ''}${[...new Set(it.a.sky.map(e => e.t.split(' · ')[0].toLowerCase()))].map(t => `<span class="tag s">${esc(t)}</span>`).join('')}${it.a.verts.filter(v => v.m && v.m.g !== 4).length ? `<span class="tag">${it.a.verts.filter(v => v.m && v.m.g !== 4).length} свящ. углов</span>` : ''}</button>`).join('')
    }
    const st = S.streets
    if (st && st.busy) h += '<p class="note">Ищу улицы, выстроенные по солнцу…</p>'
    else if (st && st.list.length) {
      const y = S.date.getFullYear()
      h += `<div class="sec">Солнечные улицы · ${st.list.length}</div>` + st.list.map((s, i) => {
        const dates = [...G.sunDatesForAz(s.az, s.a[1], y), ...G.sunDatesForAz(s.az + 180, s.a[1], y)].map(x => `${x.kind} ${x.date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}`)
        return `<button class="it" data-st="${i}"><b><span style="color:${s.e.col}">●</span> ${esc(s.name)}</b><small>${esc(s.e.t)} ±${fmt(s.err, 2)}° · прямой участок ${km(s.len / 1000)}${dates.length ? ' · солнце по оси: ' + dates.join(', ') : ''}</small></button>`
      }).join('')
    }
    return h
  }
  function tabSky() {
    const c = map.getCenter(), sp = G.sunPos(S.date, c.lat, c.lng), d = S.date
    const pad2 = n => String(n).padStart(2, '0'), loc = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`
    const y = d.getFullYear(), ws = G.solsticeOf(y, 'w'), ss = G.solsticeOf(y, 's'), evs = G.skyEvents(c.lat)
    const mins = d.getHours() * 60 + d.getMinutes()
    return `<p class="lead">Солнце, луна и свет считаются по-настоящему: склонение, уравнение времени, рефракция. 3D-здания освещаются солнцем выбранного момента.</p>
      <div class="kv"><span>Центр карты</span><b>${fmt(c.lat, 3)}°, ${fmt(c.lng, 3)}°</b><span>Солнце</span><b>азимут ${fmt(sp.az, 1)}° · высота ${fmt(sp.alt, 1)}° ${sp.alt > 0 ? '☀' : '☾'}</b><span>Склонение</span><b>${fmt(G.sunCoords(d).decl, 2)}°</b></div>
      <input type="datetime-local" id="dt" value="${loc}" aria-label="Дата и время">
      <div class="sec">Время суток</div><input type="range" id="tod" min="0" max="1439" step="5" value="${mins}"><div class="slab"><span>00:00</span><span>12:00</span><span>24:00</span></div>
      <div class="chips"><button data-when="now">Сейчас</button><button data-when="ws">Зимнее ${ws.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}</button><button data-when="ss">Летнее ${ss.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}</button><button data-when="eq">Равноденствие</button><button data-when="play" class="${S.play ? 'on' : ''}">${S.play ? '■ Стоп' : '▶ Пустить время'}</button></div>
      <button class="big" data-act="raysc">Лучи неба из центра карты</button>
      <label class="tog"><input type="checkbox" data-lay="rays" ${S.lay.rays ? 'checked' : ''}><span>Лучи солнцестояний и луны</span></label>
      <label class="tog"><input type="checkbox" data-lay="night" ${S.lay.night ? 'checked' : ''}><span>Ночь на планете<small>терминатор в реальном времени</small></span></label>
      <label class="tog"><input type="checkbox" data-lay="light" ${S.lay.light ? 'checked' : ''}><span>Свет зданий от солнца</span></label>
      <div class="sec">Азимуты горизонта на этой широте</div>
      ${evs.map(e => `<div class="slab" style="padding:3px 0"><span><b style="color:${e.col}">●</b> ${e.t}</span><b style="color:var(--ink)">${fmt(e.az, 2)}°</b></div>`).join('')}
      <p class="note">Луна: большое стояние — склонение ±${fmt(G.EPS + 5.145, 2)}°, раз в 18,6 года; ближайшее — 2024–2025.</p>`
  }
  function tabLayers() {
    const B = [['liberty', 'Схема'], ['positron', 'Светлая'], ['dark', 'Тёмная'], ['sat', 'Спутник'], ['mapbox', 'Mapbox HD']]
    const t = (k, n, s) => `<label class="tog"><input type="checkbox" data-lay="${k}" ${S.lay[k] ? 'checked' : ''}><span>${n}${s ? `<small>${s}</small>` : ''}</span></label>`
    return `<div class="sec">Подложка</div><div class="chips">${B.map(([k, n]) => `<button data-base="${k}" class="${S.base === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      ${S.base === 'mapbox' || !S.token ? `<div class="sec">Токен Mapbox (необязательно)</div><input id="tok" type="text" autocomplete="off" placeholder="pk.… — включит HD-спутник Mapbox" value="${esc(S.token)}"><p class="note">Публичный токен pk. хранится только в этом браузере. Без него работают бесплатные подложки.</p>` : ''}
      <div class="sec">Слои</div>
      ${t('obj', 'Объекты базы', DATA.length + ' мест')}${t('labels', 'Подписи объектов')}${t('bld', '3D-здания', 'OpenStreetMap, по всему миру')}${t('terrain', 'Рельеф', 'в 3D и 5D')}
      ${t('idsz', 'Сетка ИДСЗ', '12 + 20 + 30 узлов, вершина на Гизе')}${t('arcade', 'Аркада из твоей базы', 'классические привязки узлов')}${t('patlines', 'Линии находок')}${t('night', 'Ночь на планете')}${t('light', 'Свет зданий от солнца')}
      ${S.lay.idsz ? `<div class="sec">Ось сетки</div><div class="chips"><button data-pin="giza" class="${S.pin === 'giza' ? 'on' : ''}">Вершина: Гиза</button><button data-pin="north" class="${S.pin === 'north' ? 'on' : ''}">Вершина: 58,28° с.ш. 31,72° в.д.</button></div>
      <div class="sec">Поворот вокруг оси: ${fmt(S.roll ?? 0, 1)}°</div><input type="range" id="roll" min="0" max="72" step="0.5" value="${S.roll ?? 0}">
      <button class="big" data-act="idszt">Проверить сетку на случайность</button>
      ${S.idszT ? `<p class="note">Ближе ${S.idszT.R} км к узлу этой сетки стоят <b style="color:var(--ink)">${S.idszT.real}</b> объектов из ${DATA.length}. У случайно повёрнутой сетки — в среднем ${fmt(S.idszT.exp, 1)}. Такая или лучше выходит случайно в ${fmt(S.idszT.p * 100)}% поворотов${S.idszT.p < 0.05 ? ' — это редкость' : ''}.</p>` : ''}
      <p class="note">Поворот подобран так, чтобы вершины легли как можно ближе к узлам Аркады. Математически точный икосаэдр не может пройти через все классические привязки сразу — двигай и смотри, что совпадает.</p>` : ''}`
  }
  function tabMethod() {
    return `<p class="lead">Это рабочий движок исследования, а не готовая теория. Он ищет совпадения и сразу говорит, насколько они могли случиться сами.</p>
      <div class="sec">Что считается</div>
      <p class="fact">Меридианы и параллели: объекты из разных мест (дальше 300 км друг от друга) с долготой в пределах допуска.</p>
      <p class="fact">Линии: большие круги — самые короткие пути на шаре. Через каждую пару мест проводится круг и проверяются все остальные места.</p>
      <p class="fact">Треугольники: сферические углы по азимутам. Эталоны — 36-72-72 и 36-36-108 (пентаграмма), Кеплеров 1:√φ:φ (склон Хеопса 51,83°), египетский 3-4-5, равносторонний, 30-60-90.</p>
      <p class="fact">Здания: контур из OpenStreetMap упрощается, меряется каждый угол, ищутся правильные многоугольники, круги, пропорции φ, √2, √3, 4:3, 9:4 и ось — по минимальному описанному прямоугольнику.</p>
      <p class="fact">Небо: азимуты восхода и заката для солнцестояний, равноденствий и лунных стояний с учётом рефракции; свет 3D-зданий — по реальному положению солнца.</p>
      <p class="fact">Числа: у каждого угла и расстояния считается цифровой корень — ось 3-6-9 и кольцо 1-2-4-8-7-5. Углы пентаграммы 36, 72, 108, 144 все сворачиваются в 9.</p>
      <p class="fact">Ритм: широкие полосы до ±1°. Ищутся линии, где сходятся 3+ разных места, и между ними торы (центр ровно посередине краёв), ровный шаг и деление в φ.</p>
      <div class="sec">Проверка на случайность</div>
      <p class="note">Каждое место целиком сдвигается в случайную сторону на 150–600 км — плотность регионов сохраняется, точные совпадения рушатся. Так 10 раз. «В случайном мире ≈ N» — сколько таких находок получилось бы без замысла. Если находок заметно больше — стоит копать.</p>
      <div class="sec">Данные</div>
      <p class="note">Карта: MapLibre GL (открытый движок Mapbox GL), подложки OpenFreeMap и OpenMapTiles © OpenStreetMap, спутник Esri / Maxar, рельеф Mapzen Terrain Tiles на AWS, контуры зданий — OpenStreetMap через Overpass API. База объектов — ${DATA.length} мест, координаты рабочие (±50–200 м), факты отмечены ✓, гипотезы — «?».</p>
      <p class="note">Дальше: добавлять свои объекты, сохранять находки в журнал книги, переносить открытия в Notion.</p>
      <a class="it" href="../" style="text-decoration:none"><b>← Вернуться в «Искусство тишины»</b><small>Глава 10 «Искусство отражений»: 9 отражает любое число</small></a>`
  }

  function bindBody() {
    const B = $('#body')
    $$('[data-o]', B).forEach(b => b.onclick = () => selectObj(b.dataset.o))
    $$('[data-p]', B).forEach(b => b.onclick = () => { const f = S.found[+b.dataset.p]; if (f) { $$('[data-p]', B).forEach(x => x.classList.remove('sel')); b.classList.add('sel'); focusPattern(f) } })
    $$('[data-close]', B).forEach(b => b.onclick = () => { S.card = null; S.sel = null; renderObjects(); setSrc('k-focus', FC()); setSrc('k-focusp', FC()); renderSky(); renderPanel(); writeHash() })
    $$('[data-tour]', B).forEach(b => b.onclick = () => tour(b.dataset.tour))
    $$('[data-type]', B).forEach(b => b.onclick = () => { S.typeF = S.typeF === b.dataset.type ? null : b.dataset.type; renderObjects(); renderPanel() })
    $$('[data-mat]', B).forEach(b => b.onclick = () => { S.matF = S.matF === b.dataset.mat ? null : b.dataset.mat; renderObjects(); renderPanel(); if (S.matF) fitTo(DATA.filter(objPass).map(d => d.ll), 5) })
    $$('[data-lay]', B).forEach(c => c.onchange = () => { S.lay[c.dataset.lay] = c.checked; layerVis(); if (c.dataset.lay === 'idsz' || c.dataset.lay === 'arcade') renderIdsz(); if (c.dataset.lay === 'patlines') renderPatLines(); if (['night', 'light', 'rays'].includes(c.dataset.lay)) renderSky(); if (['bld', 'terrain'].includes(c.dataset.lay)) applyView(true); if (S.tab === 'layers') renderPanel() })
    $$('[data-base]', B).forEach(b => b.onclick = () => { if (b.dataset.base === 'mapbox' && !S.token) { toast('Вставь публичный токен Mapbox ниже'); S.base = 'mapbox'; renderPanel(); return } delete styleCache.mapbox; applyBase(b.dataset.base); renderPanel() })
    $$('[data-pin]', B).forEach(b => b.onclick = () => { S.pin = b.dataset.pin; S.roll = null; renderIdsz(); renderPanel() })
    $$('[data-when]', B).forEach(b => b.onclick = () => {
      const w = b.dataset.when, y = S.date.getFullYear()
      if (w === 'play') { startPlay(!S.play); renderPanel(); return }
      if (w === 'now') S.date = new Date()
      if (w === 'ws') S.date = G.solsticeOf(y, 'w')
      if (w === 'ss') S.date = G.solsticeOf(y, 's')
      if (w === 'eq') { let best = null; for (let d = 15; d <= 25; d++) for (let h = 0; h < 24; h++) { const dt = new Date(Date.UTC(y, 2, d, h)), v = Math.abs(G.sunCoords(dt).decl); if (!best || v < best.v) best = { dt, v } } S.date = best.dt }
      renderSky(); renderPanel()
    })
    $$('[data-act]', B).forEach(b => b.onclick = () => {
      const a = b.dataset.act, d = S.sel && BY.get(S.sel)
      if (a === 'scan' && d) { map.flyTo({ center: d.ll, zoom: 16.2, padding: pad(), duration: 1200 }); map.once('moveend', () => scanArea('sacred')) }
      if (a === 'rays' && d) { rayOrigin = d.ll; S.lay.rays = true; layerVis(); renderSky(); map.flyTo({ center: d.ll, zoom: Math.max(map.getZoom(), 15), padding: pad() }); toast('Лучи: солнцестояния, равноденствие, лунные стояния и солнце в выбранный момент') }
      if (a === 'mer' && d) toolMer({ ll: d.ll, id: d.id })
      if (a === 'line' && d) { setTool('line'); S.tp = [{ ll: d.ll, id: d.id }]; setSrc('k-userp', FC([Pt(d.ll, { label: d.n })])); hint('Теперь отметь вторую точку или объект', 0) }
      if (a === 'scanhere') scanArea('sacred')
      if (a === 'scanall') scanArea('all')
      if (a === 'streets') scanStreets()
      if (a === 'bshow') renderBands(true)
      if (a === 'bclear') clearBands()
      if (a === 'rrun') runRhythm()
      if (a === 'idszt') { b.textContent = 'Считаю…'; setTimeout(() => { if (!GRID) renderIdsz(); S.idszT = G.idszTest(DATA, GRID, 400, 80); renderPanel() }, 30) }
      if (a === 'raysc') { const c = map.getCenter(); rayOrigin = [c.lng, c.lat]; S.lay.rays = true; layerVis(); renderSky() }
    })
    $$('[data-b]', B).forEach(b => b.onclick = () => selBuilding(b.dataset.b, true))
    $$('[data-rk]', B).forEach(b => b.onclick = () => { S.rk = +b.dataset.rk; S.rc = S.rk === 0 ? 37.5 : 41.5; S.roffs = S.rk === 0 ? [5] : [1.5]; renderBands(true); renderPanel() })
    $$('[data-rp]', B).forEach(b => b.onclick = () => { const p = RPRE[+b.dataset.rp]; S.rk = p.k; S.rc = p.c; S.roffs = p.o.slice(); S.rtol = p.t; renderBands(true); renderPanel() })
    $$('[data-rl]', B).forEach(b => b.onclick = () => { const l = S.rhy.lines[+b.dataset.rl]; S.rc = +l.c.toFixed(3); renderBands(false); fitTo(l.ids.map(id => BY.get(id).ll), 5); setSrc('k-focusp', FC(l.ids.map(id => Pt(BY.get(id).ll, { label: nm(id) })))); renderPanel() })
    $$('[data-rf]', B).forEach(b => b.onclick = () => { const f = S.rhy.found[+b.dataset.rf], C = f.type === 'torus' ? f.lines[1].c : f.lines[0].c; S.rc = +C.toFixed(3); S.roffs = f.type === 'torus' ? [+f.half.toFixed(2)] : f.lines.slice(1).map(l => +(l.c - C).toFixed(2)); renderBands(true); const ids = f.lines.flatMap(l => l.ids); setSrc('k-focusp', FC(ids.map(id => Pt(BY.get(id).ll, { label: nm(id) })))); renderPanel() })
    $('[data-bclear]', B) && ($('[data-bclear]', B).onclick = () => { S.bsel = null; renderScan(); renderPanel() })
    $$('[data-sp]', B).forEach(b => b.onclick = () => { const f = S.scan.found[+b.dataset.sp], P = f.ids.map(id => S.scan.items.find(x => x.id === id).a.c); setSrc('k-focus', FC([ML(f.type === 'tri' ? [[...P, P[0]]] : [P], { col: f.type === 'tri' ? '#5fd0bf' : '#e2b552', w: 3 })])); setSrc('k-focusp', FC(P.map((p, i) => Pt(p, { label: f.type === 'tri' ? fmt(f.angs[i], 1) + '°' : '' })))); fitTo(P, 18) })
    $$('[data-st]', B).forEach(b => b.onclick = () => { const s = S.streets.list[+b.dataset.st]; fitTo([s.a, s.z], 17); rayOrigin = s.a; S.lay.rays = true; layerVis(); renderSky() })
    const on = (id, ev, fn) => { const el = $('#' + id, B); if (el) el[ev] = fn }
    on('q', 'oninput', e => { S.q = e.target.value; renderObjects(); const pos = e.target.selectionStart; renderPanel(); const q = $('#q'); q.focus(); q.setSelectionRange(pos, pos) })
    on('mtol', 'onchange', e => { S.merTol = +e.target.value; runPatterns() })
    on('ltol', 'onchange', e => { S.lineTol = +e.target.value; runPatterns() })
    on('nat', 'onchange', e => { S.nature = e.target.checked; runPatterns() })
    on('corr', 'onchange', e => { S.corridor = +e.target.value; if (S.lastLine) toolLine(...S.lastLine) })
    on('roll', 'oninput', e => { S.roll = +e.target.value; renderIdsz(); const s = $('.sec:last-of-type', B) })
    on('roll', 'onchange', () => { S.idszT = null; renderPanel() })
    on('rc', 'onchange', e => { const v = parseFloat(String(e.target.value).replace(',', '.')); if (isFinite(v)) { S.rc = v; renderBands(true); renderPanel() } })
    on('ro', 'onchange', e => {
      const toks = String(e.target.value).split(/[;\s]+/).flatMap(t => (t.match(/,/g) || []).length > 1 ? t.split(',') : [t])
      const v = toks.map(x => parseFloat(x.replace(',', '.'))).filter(x => isFinite(x) && x > 0 && x <= 60)
      if (v.length) { S.roffs = [...new Set(v)].sort((a, b) => a - b); renderBands(true); renderPanel() }
    })
    on('rt', 'onchange', e => { S.rtol = +e.target.value; renderBands(false); renderPanel() })
    on('tok', 'onchange', e => { S.token = e.target.value.trim(); ls.set('mbt', S.token); delete styleCache.mapbox; if (S.token) applyBase('mapbox'); renderPanel() })
    on('dt', 'onchange', e => { const v = new Date(e.target.value); if (!isNaN(v)) { S.date = v; renderSky(); renderPanel() } })
    on('tod', 'oninput', e => { const m = +e.target.value, d = new Date(S.date); d.setHours(Math.floor(m / 60), m % 60, 0, 0); S.date = d; renderSky() })
    on('tod', 'onchange', () => renderPanel())
  }
  function selBuilding(id, fly) {
    S.bsel = id; S.card = null; S.tab = 'scan'
    const it = S.scan && S.scan.items.find(x => x.id === id)
    renderScan(); renderPanel(); openSheet('half')
    if (it && fly) fitTo(it.ring, 18.5)
  }
  function tour(id) {
    const t = TOURS.find(x => x.id === id); if (!t) return
    const P = t.ids.map(i => BY.get(i)).filter(Boolean)
    S.card = { html: `<div class="card-h"><h2>${esc(t.n)}</h2><button class="x" data-close aria-label="Закрыть">✕</button></div><p class="lead">${esc(t.d)}</p>${tourExtra(t, P)}${P.map(d => `<button class="it" data-o="${d.id}"><b>${esc(d.n)}</b><small>${esc(d.c)} · ${fmt(d.ll[1], 4)}°, ${fmt(d.ll[0], 4)}°</small></button>`).join('')}` }
    renderPanel(); openSheet('half')
    if (t.sky) { S.date = G.solsticeOf(S.date.getFullYear(), 'w'); S.lay.rays = true; layerVis() }
    if (t.mat) { S.matF = t.mat; renderObjects() }
    const feats = []
    if (t.mer) for (const d of P) feats.push(ML([[[d.ll[0], -85], [d.ll[0], 0], [d.ll[0], 85]]], { col: '#b49cf5', w: 1.2, o: 0.65 }))
    setSrc('k-focus', FC(feats)); setSrc('k-focusp', FC(P.map(d => Pt(d.ll, { label: t.mer ? `${d.n} · ${fmt(d.ll[0], 3)}°` : d.n }))))
    if (t.zoom) map.flyTo({ center: P[0].ll, zoom: t.zoom, pitch: S.view === '3d' ? 55 : 0, padding: pad(), duration: 2000 })
    else fitTo(P.map(d => d.ll), 5)
    if (t.sky) { rayOrigin = P[0].ll; renderSky() }
  }
  function tourExtra(t, P) {
    if (t.mer) {
      const rows = []
      for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) rows.push({ a: P[i], b: P[j], dl: Math.abs(P[i].ll[0] - P[j].ll[0]) })
      rows.sort((a, b) => a.dl - b.dl)
      return `<div class="sec">Разница долгот — честно</div>${rows.slice(0, 5).map(r => `<p class="fact">${esc(city(r.a.id))} ↔ ${esc(city(r.b.id))}: Δλ ${fmt(r.dl, 3)}° ≈ ${km(r.dl * 111.2 * Math.cos(G.rad((r.a.ll[1] + r.b.ll[1]) / 2)))} по долготе, а между ними ${km(G.dist(r.a.ll, r.b.ll))}</p>`).join('')}`
    }
    if (t.sky) return `<p class="note">Дата выставлена на зимнее солнцестояние ${G.solsticeOf(S.date.getFullYear(), 'w').toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} по твоему времени. Открой любой объект — лучи покажут, куда смотрит восход.</p>`
    return ''
  }

  // ───────────── время ─────────────
  let playT = null
  function startPlay(on) {
    S.play = on; clearInterval(playT)
    if (on) playT = setInterval(() => { S.date = new Date(S.date.getTime() + 6 * 60000); renderSky(); if (!S.card && S.tab === 'sky') { const r = $('#tod'); if (r) r.value = S.date.getHours() * 60 + S.date.getMinutes() } }, 80)
  }

  // ───────────── нижняя шторка на телефоне ─────────────
  const P = $('#panel'), SH = { peek: 150, half: Math.round(innerHeight * 0.46), full: Math.round(innerHeight * 0.88) }
  let sheet = 'peek'
  function openSheet(s) { if (innerWidth > 860) return; if (s === 'half' && sheet === 'full') return; sheet = s; P.style.setProperty('--sh', SH[s] + 'px') }
  ;(() => {
    const g = $('#grab'); let y0 = null, h0 = 0
    g.addEventListener('pointerdown', e => { y0 = e.clientY; h0 = P.offsetHeight; P.classList.add('drag'); g.setPointerCapture(e.pointerId) })
    g.addEventListener('pointermove', e => { if (y0 == null) return; P.style.setProperty('--sh', Math.max(110, Math.min(innerHeight * 0.92, h0 - (e.clientY - y0))) + 'px') })
    g.addEventListener('pointerup', e => {
      if (y0 == null) return; P.classList.remove('drag'); const h = P.offsetHeight, moved = Math.abs(e.clientY - y0) > 6
      if (!moved) sheet = sheet === 'peek' ? 'half' : sheet === 'half' ? 'full' : 'peek'
      else sheet = Object.entries(SH).sort((a, b) => Math.abs(a[1] - h) - Math.abs(b[1] - h))[0][0]
      P.style.setProperty('--sh', SH[sheet] + 'px'); y0 = null
    })
    addEventListener('resize', () => { SH.half = Math.round(innerHeight * 0.46); SH.full = Math.round(innerHeight * 0.88); if (innerWidth <= 860) P.style.setProperty('--sh', SH[sheet] + 'px') })
  })()

  // ───────────── адрес и подсказки ─────────────
  let hashT = null
  function writeHash() {
    clearTimeout(hashT)
    hashT = setTimeout(() => {
      const c = map.getCenter(), h = `#@${c.lat.toFixed(5)},${c.lng.toFixed(5)},${map.getZoom().toFixed(2)}z,${Math.round(map.getPitch())}p,${Math.round(map.getBearing())}b,${S.view}${S.sel ? ',o=' + S.sel : ''}`
      history.replaceState(null, '', h)
    }, 250)
  }
  function readHash() {
    const m = location.hash.match(/^#@(-?[\d.]+),(-?[\d.]+),([\d.]+)z,(\d+)p,(-?\d+)b,(\w+)(?:,o=([\w-]+))?/)
    if (!m) return null
    return { center: [+m[2], +m[1]], zoom: +m[3], pitch: +m[4], bearing: +m[5], view: m[6], o: m[7] }
  }
  let hintT = null
  function hint(t, ms = 4000) { const h = $('#hint'); clearTimeout(hintT); if (!t) { h.classList.remove('on'); return } h.textContent = t; h.classList.add('on'); if (ms) hintT = setTimeout(() => h.classList.remove('on'), ms) }
  let toastT = null
  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 3600) }

  // ───────────── события ─────────────
  $$('#views button').forEach(b => b.onclick = () => { S.view = b.dataset.v; applyView() })
  $$('#tools button').forEach(b => b.onclick = () => setTool(b.dataset.t))
  $$('#tabs button').forEach(b => b.onclick = () => { S.card = null; S.tab = b.dataset.tab; renderPanel(); openSheet('half') })
  map.on('click', e => {
    if (S.tool) { toolClick(e); return }
    const f = map.queryRenderedFeatures([[e.point.x - 10, e.point.y - 10], [e.point.x + 10, e.point.y + 10]], { layers: ['k-obj', 'k-scan-f'].filter(l => map.getLayer(l)) })
    const o = f.find(x => x.layer.id === 'k-obj'), b = f.find(x => x.layer.id === 'k-scan-f')
    if (o) selectObj(o.properties.id, map.getZoom() < 12)
    else if (b) selBuilding(b.properties.id, false)
  })
  map.on('mousemove', e => { if (S.tool) return; const f = map.getLayer('k-obj') ? map.queryRenderedFeatures(e.point, { layers: ['k-obj', 'k-scan-f'] }) : []; map.getCanvas().style.cursor = f.length ? 'pointer' : '' })
  map.on('moveend', () => { writeHash(); if (rayOrigin || S.sel) renderSky(); if (!S.card && S.tab === 'sky') renderPanel() })
  map.on('error', e => { const m = String(e && e.error && e.error.message || ''); if (/style/i.test(m)) toast('Подложка не загрузилась: ' + m) })
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (S.tool) setTool(S.tool); else if (S.card) { S.card = null; renderPanel() } } })

  function refreshAll() { renderObjects(); renderIdsz(); renderPatLines(); renderSky(); renderScan(); if (S.streets && S.streets.list) setSrc('k-street', GJ['k-street'] || FC()) }

  // ───────────── старт ─────────────
  ;(async () => {
    const h = readHash()
    if (h) { S.view = h.view in { '2d': 1, '3d': 1, globe: 1, '5d': 1 } ? h.view : S.view; map.jumpTo({ center: h.center, zoom: h.zoom, pitch: h.pitch, bearing: h.bearing }) }
    else { S.view = 'globe'; map.jumpTo({ center: [31.13, 30], zoom: 1.8, padding: pad() }) }
    try { await applyBase(S.base) } catch (e) { toast('Карта не загрузилась: проверь интернет'); }
    map.once('load', () => {})
    renderPanel()
    runPatterns()
    setTimeout(() => $('#boot').classList.add('off'), 600)
    if (h && h.o) setTimeout(() => selectObj(h.o, false), 900)
    else if (!h) setTimeout(() => {
      const now = new Date(), ws = G.solsticeOf(now.getFullYear(), 'w'), ss = G.solsticeOf(now.getFullYear(), 's'), near = d => Math.abs(d - now) < 2.5 * 864e5
      hint(near(ws) ? 'Сейчас зимнее солнцестояние. Открой подборку «Зимнее солнцестояние» — или любой объект на глобусе.' : near(ss) ? 'Сейчас летнее солнцестояние — включи лучи неба у любого объекта.' : 'Нажми на любой объект или открой подборку в «Находках».', 7000)
    }, 1500)
  })()
})()
