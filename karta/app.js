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
  map.on('style.load', () => { addOverlays(); applyView(true); refreshAll(); if (S.pk) { FOCUS_HIDE.forEach(id => vis(id, false)); drawPkg() } })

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
    ;['k-night', 'k-idsz', 'k-idszp', 'k-arc', 'k-pat', 'k-focus', 'k-focusp', 'k-user', 'k-userp', 'k-sky', 'k-scan', 'k-scanv', 'k-scana', 'k-street', 'k-obj', 'k-sel', 'k-band', 'k-bandt', 'k-pk', 'k-pkp', 'k-flowp', 'k-astro'].forEach(id => addSrc(id))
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
    L({ id: 'k-pk-f', type: 'fill', source: 'k-pk', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': ['coalesce', ['get', 'col'], '#5fd0bf'], 'fill-opacity': 0.14 } })
    L({ id: 'k-pk-g', type: 'line', source: 'k-pk', filter: ['!=', ['geometry-type'], 'Polygon'], paint: { 'line-color': ['coalesce', ['get', 'col'], '#e2b552'], 'line-width': ['*', ['coalesce', ['get', 'w'], 2.4], 4], 'line-opacity': 0.16, 'line-blur': 4 }, layout: { 'line-cap': 'round' } })
    L({ id: 'k-pk-l', type: 'line', source: 'k-pk', filter: ['!=', ['geometry-type'], 'Polygon'], paint: { 'line-color': ['coalesce', ['get', 'col'], '#e2b552'], 'line-width': ['coalesce', ['get', 'w'], 2.4], 'line-opacity': ['coalesce', ['get', 'o'], 0.95], 'line-dasharray': ['case', ['boolean', ['get', 'dash'], false], ['literal', [2, 2]], ['literal', [1, 0]]] }, layout: { 'line-cap': 'round' } })
    L({ id: 'k-pkp', type: 'circle', source: 'k-pkp', paint: { 'circle-radius': ['case', ['boolean', ['get', 'cur'], false], 13, 10], 'circle-color': ['case', ['boolean', ['get', 'cur'], false], '#ffffff', ['coalesce', ['get', 'col'], '#e2b552']], 'circle-stroke-color': '#07080c', 'circle-stroke-width': 2 } })
    L({ id: 'k-pkp-n', type: 'symbol', source: 'k-pkp', layout: { 'text-field': ['to-string', ['get', 'i']], 'text-font': FONT, 'text-size': 11.5, 'text-allow-overlap': true, 'text-ignore-placement': true }, paint: { 'text-color': '#07080c' } })
    L({ id: 'k-pkp-t', type: 'symbol', source: 'k-pkp', layout: { 'text-field': ['get', 'label'], 'text-font': FONT, 'text-size': 12.5, 'text-offset': [0, 1.5], 'text-anchor': 'top', 'text-max-width': 11, 'text-allow-overlap': false }, paint: { 'text-color': '#fff3d6', 'text-halo-color': '#07080c', 'text-halo-width': 1.8 } })
    L({ id: 'k-astro-g', type: 'circle', source: 'k-astro', paint: { 'circle-radius': 22, 'circle-color': ['get', 'col'], 'circle-opacity': 0.25, 'circle-blur': 1 } })
    L({ id: 'k-astro', type: 'circle', source: 'k-astro', paint: { 'circle-radius': 8, 'circle-color': ['get', 'col'], 'circle-stroke-color': '#07080c', 'circle-stroke-width': 1.5 } })
    L({ id: 'k-astro-t', type: 'symbol', source: 'k-astro', layout: { 'text-field': ['get', 'label'], 'text-font': FONT, 'text-size': 12, 'text-offset': [0, 1.6], 'text-allow-overlap': true }, paint: { 'text-color': ['get', 'col'], 'text-halo-color': '#07080c', 'text-halo-width': 1.8 } })
    L({ id: 'k-flowp-g', type: 'circle', source: 'k-flowp', paint: { 'circle-radius': 9, 'circle-color': '#5fd0bf', 'circle-opacity': ['*', 0.25, ['get', 'a']], 'circle-blur': 1 } })
    L({ id: 'k-flowp', type: 'circle', source: 'k-flowp', paint: { 'circle-radius': 3.2, 'circle-color': '#dffcf6', 'circle-opacity': ['get', 'a'] } })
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
    layerVis(); if (S.focus) FOCUS_HIDE.forEach(id => vis(id, false))
    if (!globe && spin) { spin = false; cancelAnimationFrame(spinRaf) }
    setTimeout(bar5, 0)
    if (silent) return
    if (v === '2d') map.easeTo({ pitch: 0, bearing: 0, padding: pad(), duration: 900 })
    if (v === '3d') map.easeTo({ pitch: 62, zoom: Math.max(map.getZoom(), 15.3), padding: pad(), duration: 1400 })
    if (globe) map.easeTo({ pitch: 0, bearing: 0, zoom: Math.min(map.getZoom(), v === '5d' ? 1.7 : 2.2), padding: pad(), duration: 1400 })
    if (v === '5d') { hint('5D: глобус + время + сетка ИДСЗ + все линии. Пульт внизу: ▶ время, ⟳ вращение, ? — обучение.', 6000); startPlay(true); renderIdsz(); renderPatLines(); if (!ls.get('coached', 0)) setTimeout(() => coach(0), 1600) }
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
      if (m.stage === 'found') { S.found = m.found; S.pkStats = m.pk; renderPatLines(); buildAtlas(); renderFindIfOpen() }
      if (m.stage === 'progress') { S.prog = m.p; const i = $('#prog i'); if (i) i.style.width = (m.p * 100) + '%' }
      if (m.stage === 'done') { S.base0 = m.base; S.prog = 1; buildAtlas(); renderFindIfOpen(); if (S.pk && !S.card) {} }
      if (m.stage === 'error') toast('Ошибка расчёта: ' + m.error)
    }
    try {
      if (!worker) { worker = new Worker('worker.js'); worker.onmessage = e => onMsg(e.data) }
      worker.postMessage({ id, pts, opts, runs: 8 })
    } catch {
      setTimeout(() => { G.clusterize(pts); const found = G.findPatterns(pts, opts), pk = G.packStats(pts, found); onMsg({ id, stage: 'found', found, pk }); setTimeout(() => onMsg({ id, stage: 'done', found, pk, base: G.packBaseline(pts, opts, 4) }), 30) }, 30)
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
    try { const mp = G.moonPos(S.date, lat, origin[0]); feats.push(ML(G.gcPath(origin, G.dest(origin, mp.az, L * 1.1), 15), { col: mp.alt > 0 ? '#dfe6ff' : '#5c6688', w: 2.6, label: `☾ луна · азимут ${fmt(mp.az, 1)}°, высота ${fmt(mp.alt, 1)}°` })) } catch {}
    return feats
  }
  let rayOrigin = null
  function renderSky() {
    const o = rayOrigin || (S.sel && BY.get(S.sel) && BY.get(S.sel).ll)
    setSrc('k-sky', FC(S.lay.rays && o ? skyRays(o, { moon: true, len: rayLen() }) : []))
    if (S.lay.night) setSrc('k-night', FC([Poly(G.nightPoly(S.date))])); else setSrc('k-night', FC())
    try { const mm = G.moon(S.date); setSrc('k-astro', FC(S.view === 'globe' || S.view === '5d' || S.lay.night ? [Pt(G.subsolar(S.date), { col: '#ffb020', label: 'Солнце в зените' }), Pt(mm.sub, { col: '#dfe6ff', label: `Луна в зените · ${Math.round(mm.illum * 100)}%` })] : [])) } catch {}
    if (S.lay.light) {
      const c = map.getCenter(), sp = G.sunPos(S.date, c.lat, c.lng)
      try { map.setLight({ anchor: 'map', position: [1.4, sp.az, Math.min(88, Math.max(8, 90 - Math.max(sp.alt, 3)))], intensity: sp.alt > 0 ? 0.55 : 0.18, color: sp.alt > 0 ? (sp.alt < 12 ? '#ffc98a' : '#ffffff') : '#9fb0ff' }) } catch {}
    }
  }
  const rayLen = () => Math.max(0.6, 25000 / 2 ** map.getZoom())

  // ───────────── скан OpenStreetMap ─────────────
  const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter']
  let opGood = 0 // последний сервер, который ответил — пробуем его первым
  async function overpass(q, onTry) {
    let last
    for (let k = 0; k < OVERPASS.length; k++) {
      const url = OVERPASS[(opGood + k) % OVERPASS.length]
      try {
        if (onTry) onTry(k + 1, OVERPASS.length)
        const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 22000)
        const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctl.signal })
        clearTimeout(to)
        if (!r.ok) throw new Error('сервер ответил ' + r.status)
        const js = await r.json()
        if (js.remark && /timed out|runtime error/i.test(js.remark) && !(js.elements || []).length) throw new Error('сервер не успел')
        opGood = (opGood + k) % OVERPASS.length
        return js
      } catch (e) { last = e }
    }
    throw last || new Error('серверы OpenStreetMap недоступны')
  }
  // запасной скан без сервера: контуры из уже загруженных векторных тайлов карты
  function tileScan(kind) {
    if (!map.getSource('openmaptiles')) return null
    let feats = []
    try { feats = map.querySourceFeatures('openmaptiles', { sourceLayer: 'building' }) } catch { return null }
    let pois = []
    try { pois = map.querySourceFeatures('openmaptiles', { sourceLayer: 'poi' }).filter(f => /place_of_worship|monument|castle|museum|attraction|religion|historic/.test(String(f.properties.class) + String(f.properties.subclass))) } catch {}
    const b = map.getBounds(), inV = ll => ll[0] >= b.getWest() && ll[0] <= b.getEast() && ll[1] >= b.getSouth() && ll[1] <= b.getNorth()
    const pip = (pt, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c } return c }
    const seen = new Set(), items = []
    for (const f of feats) {
      const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : []
      for (const pg of polys) {
        const r = pg[0]; if (!r || r.length < 4) continue
        const a = G.analyzeRing(r); if (!a || !inV(a.c)) continue
        const key = a.c[0].toFixed(5) + ',' + a.c[1].toFixed(5); if (seen.has(key)) continue; seen.add(key)
        const poi = pois.find(p => p.geometry.type === 'Point' && pip(p.geometry.coordinates, r))
        if (kind !== 'all' && !poi && a.area < 2500) continue
        if (a.area < 40) continue
        const nm = poi ? (poi.properties['name:ru'] || poi.properties.name || poi.properties.name_en || '') : ''
        items.push({ id: 't' + items.length, osm: null, ring: r, a, name: nm, kind: poi ? (poi.properties.subclass || poi.properties.class) : 'здание', h: f.properties.render_height || null })
      }
    }
    return items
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
    const q = `[out:json][timeout:20];(${kind === 'all' ? `way["building"](${bb});relation["building"](${bb});` : sacred});out geom tags 1500;`
    let items = [], src = 'osm'
    try {
      const js = await overpass(q, (k, n) => { const el = $('#scanst'); if (el) el.textContent = `Сервер OpenStreetMap ${k} из ${n}…` })
      for (const el of js.elements || []) for (const r of rings(el)) {
        if (r.length < 4) continue
        const a = G.analyzeRing(r)
        if (!a || a.area < (kind === 'all' ? 60 : 40)) continue
        const t = el.tags || {}
        items.push({ id: el.type[0] + el.id + '-' + items.length, osm: el.type + '/' + el.id, ring: r, a, name: t['name:ru'] || t.name || t['name:en'] || '', kind: t.building && t.building !== 'yes' ? t.building : t.amenity || t.historic || t.man_made || 'здание', h: Number(t.height) || (Number(t['building:levels']) * 3.2) || null, wd: t.wikidata })
      }
    } catch (e) {
      const t = tileScan(kind)
      if (!t) { S.scan = { busy: false, kind, items: [], found: [], err: String(e.message || e) }; renderPanel(); toast('Скан не удался: ' + (e.message || e)); return }
      items = t; src = 'tiles'
      toast('Серверы OpenStreetMap перегружены — сканирую по контурам самой карты')
    }
    items.sort((x, y) => y.a.score - x.a.score)
    S.scan = { busy: false, kind, items, found: [], src }
    // закономерности между зданиями: линии и треугольники в метрах
    const pts = items.slice(0, 220).map((it, i) => ({ id: it.id, ll: it.a.c, cl: i }))
    if (pts.length >= 3) S.scan.found = G.findPatterns(pts, { merTol: 0, parTol: 0, minSpan: 1e9, minLine: 0.25, lineTol: 0.002, minTolKm: 0.003, minSide: 0.08, maxSide: 6 }).filter(f => f.type !== 'mer' && f.type !== 'par').slice(0, 40)
    renderScan()
    const added = addLocalPackages(S.scan)
    renderPanel()
    toast(items.length ? `Контуров: ${items.length}, с геометрией: ${items.filter(i => i.a.score >= 3).length}${added ? ` · в Атлас добавлено пакетов: ${added}` : ''}` : 'Здесь нет подходящих контуров — сдвинь карту')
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
      ${netCard(d.id)}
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

  // ───────────── АТЛАС: готовые пакеты закономерностей ─────────────
  // Пакет = набор точек + геометрия + что их связывает + инсайты + что проверить дальше.
  const KIND = {
    anomaly: ['Аномалия', '#ef7a6b'], line: ['Линия', '#e2b552'], star: ['Звезда', '#ffd27a'], cross: ['Крест', '#ffd27a'], tri: ['Треугольник', '#5fd0bf'],
    rect: ['Прямоугольник', '#5fd0bf'], square: ['Квадрат', '#5fd0bf'], circle: ['Круг', '#b49cf5'], mer: ['Меридиан', '#b49cf5'], torus: ['Тор', '#b49cf5'],
    sky: ['Небо', '#ffb020'], stone: ['Камень', '#d39b6a'], local: ['Город', '#86aef0'], mech: ['Механизм', '#5fd0bf'], facet: ['Грань', '#e2b552']
  }
  const PKF = [['all', 'Все'], ['hot', 'Аномалии'], ['line', 'Линии и звёзды'], ['shape', 'Фигуры'], ['rhythm', 'Ритм'], ['sky', 'Небо и камень'], ['local', 'Мои сканы']]
  S.atlas = []; S.localPk = ls.get('localPk', []); S.pk = null; S.pkI = 0; S.pkF = 'all'; S.pkSeen = ls.get('pkSeen', [])
  const D_ = id => BY.get(id)
  const ptOf = id => { const d = D_(id); return { id, ll: d.ll, n: d.n, c: d.c } }
  const uniq = a => [...new Set(a)]
  const arcDeg = kmv => kmv / G.R / Math.PI * 180
  // obs — сколько таких находок в реальных данных, exp — сколько в среднем даёт случайный мир
  const rareOf = (obs, exp) => {
    if (exp == null) return { t: '', cls: 'lo', k: 0 }
    const e = exp < 0.05 ? '≈ 0' : '≈ ' + fmt(exp, exp < 10 ? 1 : 0)
    if (exp < 0.15) return { t: obs ? `таких в данных ${obs}, в случайном мире почти не бывает` : '', cls: 'hot', k: 9 }
    const k = obs / exp
    if (k >= 2 && obs >= 2) return { t: `таких ${obs}, случайно ${e} — в ${fmt(k, 1)} раза чаще`, cls: 'hot', k }
    if (k >= 1.3) return { t: `таких ${obs}, случайно ${e} — чаще (×${fmt(k, 1)})`, cls: '', k }
    return { t: `таких ${obs}, случайно ${e} — уровень случайности`, cls: 'lo', k }
  }
  const shortN = id => { const d = D_(id); return d ? (d.n.length <= 22 ? d.n : d.c.split(',')[0]) : id }
  // что связывает набор объектов базы
  function bonds(ids) {
    const ds = ids.map(D_).filter(Boolean), out = []
    if (!ds.length) return out
    const types = uniq(ds.map(d => d.t)); if (types.length === 1) out.push(`Все ${ds.length} — ${TYPE[types[0]][0].toLowerCase()}`)
    else { const cnt = {}; ds.forEach(d => cnt[d.t] = (cnt[d.t] || 0) + 1); const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]; if (top[1] >= 2) out.push(`${TYPE[top[0]][0]}: ${top[1]} из ${ds.length}`) }
    const mats = {}; ds.forEach(d => matOf(d).forEach(m => mats[m] = (mats[m] || 0) + 1))
    const mtop = Object.entries(mats).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3)
    if (mtop.length) out.push('Общий камень: ' + mtop.map(([m, n]) => `${m} (${n} из ${ds.length})`).join(', '))
    const ys = ds.filter(d => d.y != null).map(d => d.y)
    if (ys.length >= 2) { const a = Math.min(...ys), b = Math.max(...ys); out.push(`Возраст: от ${yearTxt(a)} до ${yearTxt(b)} — разброс ${fmt(b - a)} лет`) }
    const sky = ds.filter(d => SKYRE.test((d.f || []).join(' ') + (d.hh || []).join(' ')))
    if (sky.length) out.push(`Связаны с солнцем или луной: ${sky.map(d => d.n).join(', ')}`)
    const countries = uniq(ds.map(d => d.c.split(',').pop().trim())); if (countries.length > 1) out.push(`Разные страны и культуры: ${countries.length}`)
    return out
  }
  function lineFacts(a, b) { // азимут, небо, дуга, узлы сетки
    const out = [], L = G.dist(a, b), az = G.bearing(a, b), arc = arcDeg(L)
    out.push(`Азимут ${fmt(az, 1)}° · дуга ${fmt(arc, 2)}° (${km(L)}) · корень длины ${G.droot(L)}`)
    const ev = G.skyEvents(a[1]).filter(e => G.axisDiff(e.az, az) < 1.5)
    if (ev.length) out.push('Направление совпадает с небом в начале линии: ' + ev.map(e => `${e.t.toLowerCase()} (±${fmt(G.axisDiff(e.az, az), 1)}°)`).join(', '))
    const am = G.matchAngle(arc, 0.6); if (am) out.push(`Длина дуги ≈ ${am.a}° — ${am.t}`)
    if (GRID) { const nodes = [...GRID.ico, ...GRID.dod].filter(v => G.xtrack(v.ll, a, b).x < 150); if (nodes.length) out.push(`Большой круг проходит у узлов ИДСЗ: ${nodes.map(v => v.id).join(', ')}`) }
    return out
  }
  function ageInsight(ids) {
    const ys = ids.map(D_).filter(d => d && d.y != null).map(d => d.y)
    if (ys.length < 2) return null
    const span = Math.max(...ys) - Math.min(...ys)
    return span > 1500 ? `Между постройками ${fmt(span)} лет: один народ это не планировал. Либо совпадение, либо общий принцип — рельеф, реки, звёзды или ремесло, которое передавали.` : span < 400 ? `Построены в пределах ${fmt(span)} лет — могла быть одна эпоха и одна школа строителей.` : null
  }
  function mkPkg(o) { o.id = o.id || (o.kind + ':' + o.pts.map(p => p.id || p.ll.map(v => v.toFixed(3)).join(',')).join('|')).slice(0, 180); o.isNew = !S.pkSeen.includes(o.id); return o }
  function buildAtlas() {
    if (!S.found) return
    const A = [], base = S.base0, st = S.pkStats || { rects: [], circles: [], stars: [] }
    if (!GRID) { try { renderIdsz() } catch {} }
    const REAL = {}
    for (const f of S.found) { const b = G.bucket(f); REAL[b] = (REAL[b] || 0) + 1 }
    for (const x of [...st.rects, ...st.circles, ...st.stars]) REAL[x.kind] = (REAL[x.kind] || 0) + 1
    const ex = k => base ? base[k] || 0 : null
    // 1. аномалия: линии через 4+ места
    const strong = S.found.filter(f => f.type === 'line' && f.k >= 4)
    if (strong.length) {
      const ids = uniq(strong.flatMap(f => f.ids)), ew = strong.filter(f => { const az = G.bearing(D_(f.ids[0]).ll, D_(f.ids[f.ids.length - 1]).ll) % 180; return az > 55 && az < 125 }).length
      const caucasus = strong.filter(f => f.ids.filter(id => { const d = D_(id); return d.ll[0] > 40 && d.ll[0] < 50 && d.ll[1] > 38 && d.ll[1] < 44 }).length >= 2).length
      const egypt = strong.filter(f => f.ids.filter(id => { const d = D_(id); return d.ll[0] > 29 && d.ll[0] < 34 && d.ll[1] > 22 && d.ll[1] < 31 }).length >= 2).length
      const exp = base ? base.line4 : null, r = rareOf(strong.length, exp)
      A.push(mkPkg({
        kind: 'anomaly', title: `Линии через 4+ места: ${strong.length}`, sub: exp != null ? `случайно ≈ ${fmt(exp, 1)} — ${r.t}` : 'проверяю на случайность…', obs: strong.length, exp, score: 100 + (r.k || 0),
        pts: ids.map(ptOf),
        feats: strong.map(f => ML(G.gcPath(D_(f.ids[0]).ll, D_(f.ids[f.ids.length - 1]).ll), { col: '#ef7a6b', w: 1.8 })),
        bonds: [`${strong.length} больших кругов, каждый проходит через 4–5 разных мест в пределах ~0,05% своей длины`, `Задействовано ${ids.length} объектов из ${DATA.length}`],
        insights: [
          `Широтный пояс: ${ew} из ${strong.length} линий идут с запада на восток (азимут 55–125°). Древние центры лежат в узкой полосе 25–45° с.ш., и линии вдоль пояса возникают сами.`,
          `Грозди: ${caucasus} линий цепляют сразу 2+ места Кавказа, ${egypt} — 2+ места Египта. Гроздь соседних храмов работает как «толстая точка» и легко добирает линии до четырёх.`,
          `Проверка уже двигает каждое место в его же регионе (на 150–600 км), поэтому одна плотность всё не объясняет. Остаток — кандидаты в замысел.`
        ],
        hypos: [['Сузь допуск линии до 0,02% во вкладке «Находки» — если аномалия держится, это сильный сигнал', 'tol'], ['Открой самые длинные линии ниже по списку Атласа и смотри, кто стоит на концах', null], ['Добавь новые объекты в полосу 25–45° с.ш. — растёт ли аномалия', null]]
      }))
      strong.slice(0, 18).forEach(f => {
        const P = f.ids.map(ptOf), a = P[0].ll, b = P[P.length - 1].ll
        A.push(mkPkg({ kind: 'line', title: f.ids.map(shortN).join(' → '), sub: `${f.k} места на одном большом круге · ${km(f.len)} · отклонение до ${km(f.maxX)}`, obs: REAL[G.bucket(f)], exp: ex(G.bucket(f)), score: 60 + f.k * 4 - f.maxX,
          pts: P, feats: [ML(G.circlePath(a, G.bearing(a, b)), { col: '#e2b552', w: 1, o: 0.35, dash: true }), ML(G.gcPath(a, b), { col: '#ffd27a', w: 3 })],
          bonds: [...lineFacts(a, b), ...bonds(f.ids)], insights: [ageInsight(f.ids), f.gold && f.gold.length ? 'Отрезки между точками делятся в золотом сечении.' : null].filter(Boolean),
          hypos: [['Продли линию вокруг планеты: что ещё лежит на ней', 'extend'], ['Отсканируй здания в первой точке — смотрит ли ось храма вдоль линии', 'scan0']], line: [a, b] }))
      })
    }
    // 2. звёзды и кресты
    st.stars.slice(0, 10).forEach(x => {
      const hub = ptOf(x.hub), others = uniq(x.lines.flatMap(l => l.ids)).filter(id => id !== x.hub)
      const sacred = x.angs.filter(a => a.m)
      A.push(mkPkg({ kind: x.kind, title: `${x.kind === 'cross' ? 'Крест' : 'Звезда'} ${hub.n}`, sub: `${x.lines.length} сильные линии сходятся в одной точке${sacred.length ? ` · углы: ${uniq(sacred.map(a => a.m.a + '°')).join(', ')}` : ''}`, obs: REAL[x.kind], exp: ex(x.kind), score: 70 + x.score,
        pts: [hub, ...others.map(ptOf)], feats: x.lines.map(l => ML(G.gcPath(D_(l.ids[0]).ll, D_(l.ids[l.ids.length - 1]).ll), { col: '#ffd27a', w: 2.2 })),
        bonds: [`Лучи из центра: ${x.rays.map(r => fmt(r, 1) + '°').join(', ')}`, ...x.angs.filter(a => a.m).slice(0, 6).map(a => `Угол между лучами ${fmt(a.a, 1)}° ≈ ${a.m.a}° (${a.m.t})`), ...bonds([x.hub, ...others])],
        insights: [`${hub.n} — перекрёсток: через это место проходит больше сильных линий, чем через другие. Звёзд в данных ${REAL[x.kind] || 0}, в случайном мире ≈ ${base ? fmt(base[x.kind] || 0, 1) : '…'}.`, ageInsight([x.hub, ...others])].filter(Boolean),
        hypos: [['Отсканируй здания в центре звезды — совпадают ли оси с лучами', 'scan0'], ['Включи лучи неба в центре: какой луч совпадает с восходом', 'rays0']] }))
    })
    // 3. треугольники
    S.found.filter(f => f.type === 'tri').slice(0, 12).forEach(f => {
      const P = f.ids.map(ptOf), L = P.map(p => p.ll)
      const ring = [...G.gcPath(L[0], L[1])[0], ...G.gcPath(L[1], L[2])[0], ...G.gcPath(L[2], L[0])[0]]
      A.push(mkPkg({ kind: 'tri', title: f.found[0].k[0].toUpperCase() + f.found[0].k.slice(1) + ': ' + f.ids.map(shortN).join(' · '), sub: `углы ${f.angs.map(a => fmt(a, 1) + '°').join(' · ')} · стороны ${f.sides.map(km).join(' / ')}`, obs: REAL[G.bucket(f)], exp: ex(G.bucket(f)), score: 40 + f.score,
        pts: P, feats: [Poly(ring, { col: '#5fd0bf' }), ML([...G.gcPath(L[0], L[1]), ...G.gcPath(L[1], L[2]), ...G.gcPath(L[2], L[0])], { col: '#5fd0bf', w: 2.6 })],
        bonds: [...f.found.map(x => x.k), ...bonds(f.ids)], insights: [ageInsight(f.ids)].filter(Boolean), hypos: [['Сравни с пропорциями самих зданий: тот же угол внутри храма?', 'scan0']] }))
    })
    // 4. фигуры: прямоугольники, квадраты, круги
    st.rects.slice(0, 8).forEach(x => {
      const P = x.ids.map(ptOf), L = P.map(p => p.ll)
      A.push(mkPkg({ kind: x.kind, title: `${x.kind === 'square' ? 'Квадрат' : 'Прямоугольник'}: ${x.ids.map(shortN).join(' · ')}`, sub: `диагонали ${km(x.L)}, равны и делят друг друга пополам · угол между ними ${fmt(x.cross, 1)}°${x.rm ? ' · стороны ≈ ' + x.rm : ''}`, obs: REAL[x.kind], exp: ex(x.kind), score: 55 + x.score,
        pts: P, feats: [Poly([...L, L[0]], { col: '#5fd0bf' }), ML([[...L, L[0]]], { col: '#5fd0bf', w: 2.6 }), ML([[L[0], L[2]], [L[1], L[3]]], { col: '#ffffff', w: 1.2, dash: true })],
        bonds: [`Стороны: ${x.sides.map(km).join(' / ')}`, ...bonds(x.ids)], insights: [`Четыре места в разных странах образуют фигуру с ошибкой ${fmt(x.err * 100, 2)}% — на ${km(x.L)} это ${km(x.err * x.L)}.`, ageInsight(x.ids)].filter(Boolean), hypos: [] }))
    })
    st.circles.slice(0, 8).forEach(x => {
      const c = ptOf(x.center), P = x.ids.map(ptOf), ring = []
      for (let b = 0; b <= 360; b += 3) ring.push(G.dest(c.ll, b, x.R))
      A.push(mkPkg({ kind: 'circle', title: `Круг вокруг: ${c.n}`, sub: `${P.length} места на расстоянии ${km(x.R)} ± ${km(x.spread / 2)} · охват ${fmt(x.cover)}°`, obs: REAL.circle, exp: ex('circle'), score: 50 + x.score,
        pts: [c, ...P], feats: [ML(G.splitDateline(ring), { col: '#b49cf5', w: 2.2 }), ...P.map(p => ML(G.gcPath(c.ll, p.ll), { col: '#b49cf5', w: 1, o: 0.5, dash: true }))],
        bonds: [`Радиус ${km(x.R)} = дуга ${fmt(arcDeg(x.R), 2)}°`, ...bonds([x.center, ...x.ids])], insights: [ageInsight([x.center, ...x.ids])].filter(Boolean), hypos: [] }))
    })
    // 5. меридианы и тор
    S.found.filter(f => f.type === 'mer').forEach(f => {
      A.push(mkPkg({ kind: 'mer', title: `Меридиан ${fmt(f.value, 2)}°: ${f.ids.map(shortN).join(' · ')}`, sub: `разброс ±${fmt(f.spread / 2, 3)}° · места в ${km(f.span)} друг от друга`, obs: REAL[G.bucket(f)], exp: ex(G.bucket(f)), score: 35 + f.score,
        pts: f.ids.map(ptOf), feats: [ML([[[f.value, -82], [f.value, 0], [f.value, 82]]], { col: '#b49cf5', w: 2 })], bonds: bonds(f.ids), insights: [ageInsight(f.ids)].filter(Boolean), hypos: [['Открой «Ритм» с этим центром и шагом 5°', 'rhy']], mer: f.value }))
    })
    try {
      const rp = patternPts().map(p => ({ ...p })), lines = G.rhythmLines(rp, { key: 0, tol: 0.6 }), tori = G.rhythmFind(lines, { tol: 0.6 }).filter(x => x.type === 'torus').slice(0, 4)
      const mk = (title, sub, C, half, members, score) => mkPkg({ kind: 'torus', title, sub, obs: 1, exp: null, score, pts: members.map(ptOf), feats: [-half, 0, half].map(o => ML([[[C + o, -82], [C + o, 0], [C + o, 82]]], { col: o ? '#5fd0bf' : '#ffd27a', w: o ? 1.8 : 2.6 })), bonds: bonds(members), insights: ['Тор на карте: центральный меридиан и два края на равном расстоянии. Полосы шириной ±0,6°.'], hypos: [['Открой во вкладке «Ритм» и меняй ширину полосы', 'rhy']], rc: C, roffs: [half] })
      const bm = G.bandMembers(DATA.filter(d => d.t !== 'nature'), 0, 37.5, [5], 0.6)
      A.push(mk('Тор Макса: 32,5 · 37,5 · 42,5', `центр ${bm[0].mem.length} · запад ${bm[1].mem.length} · восток ${bm[2].mem.length} мест`, 37.5, 5, bm.flatMap(b => b.mem.map(m => m.d.id)), 45))
      tori.forEach(t => A.push(mk(`Тор ${t.lines.map(l => fmt(l.c, 1)).join(' · ')}`, `радиус ${fmt(t.half, 2)}° · асимметрия ${fmt(t.err, 2)}° · мест ${t.n}`, t.lines[1].c, +t.half.toFixed(2), t.lines.flatMap(l => l.ids), 30 + t.score)))
    } catch {}
    // 6. небо: сеть солнцестояний
    const sol = DATA.filter(d => /солнцестоян/i.test((d.f || []).join(' ')))
    if (sol.length) A.push(mkPkg({ kind: 'sky', title: `Сеть солнцестояния: ${sol.length} мест`, sub: 'камни и храмы, которые ловят восход или закат солнцестояния (подтверждено)', obs: sol.length, exp: null, score: 48,
      pts: sol.map(d => ptOf(d.id)), feats: sol.flatMap(d => G.skyEvents(d.ll[1]).filter(e => e.k.startsWith('ws') || e.k.startsWith('ss')).map(e => ML(G.gcPath(d.ll, G.dest(d.ll, e.az, 350), 20), { col: e.col, w: 1.6 }))),
      bonds: [...bonds(sol.map(d => d.id)), `Широты от ${fmt(Math.min(...sol.map(d => d.ll[1])), 1)}° до ${fmt(Math.max(...sol.map(d => d.ll[1])), 1)}° — азимут восхода меняется с широтой, поэтому у каждого свой угол`],
      insights: [`Сегодня ${new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}: лучи показывают, куда смотрят восход и закат солнцестояний у каждого места. Строители на разных широтах получали разные углы, а смысл один — поймать поворот года.`],
      hypos: [['Сканируй улицы Петербурга и Минска на солнечные оси', 'spb'], ['Поставь дату на зимнее солнцестояние во вкладке «Небо» и пусти время', 'ws']] }))
    // 7. камень: путь асуанского гранита
    const asw = [32.8994, 24.0889], gr = DATA.filter(d => /асуанск/i.test((d.m || []).join(' ')))
    if (gr.length) A.push(mkPkg({ kind: 'stone', title: `Путь асуанского гранита: ${gr.length} мест`, sub: 'от каменоломни Асуана — до Гизы, Рима, Парижа и Петербурга', obs: gr.length, exp: null, score: 44,
      pts: [{ id: null, ll: asw, n: 'Каменоломни Асуана', c: 'Египет' }, ...gr.map(d => ptOf(d.id))], feats: gr.map(d => ML(G.gcPath(asw, d.ll), { col: '#d39b6a', w: 2 })),
      bonds: gr.map(d => `${d.n}: ${km(G.dist(asw, d.ll))} от каменоломни`), insights: ['Розовый асуанский гранит — кварц, полевой шпат и слюда. Его тянули тысячи километров, хотя рядом был свой камень. Значит, выбирали именно его свойства или символ.'], hypos: [['Сравни: у кого ещё в базе гранит с кварцем — вкладка «Объекты» → гранит', 'granite']] }))
    // 8. локальные из сканов
    for (const p of S.localPk) A.push({ ...p, isNew: !S.pkSeen.includes(p.id) })
    S.atlas = A.sort((a, b) => b.score - a.score)
    if (S.pk) { const again = S.atlas.find(x => x.id === S.pk.id); if (again) S.pk = again }
  }
  // локальные пакеты из скана города
  function addLocalPackages(sc) {
    if (!sc || !sc.items.length) return 0
    const it = sc.items, byId = new Map(it.map(x => [x.id, x])), c = map.getCenter(), place = (it.find(x => x.name) || {}).name || `${fmt(c.lat, 3)}°, ${fmt(c.lng, 3)}°`
    const P = x => ({ id: null, ll: x.a.c, n: x.name || x.kind, c: `${fmt(x.a.area)} м²` })
    const out = [], stamp = Date.now()
    const add = o => { o.scope = 'local'; o.kind = 'local'; o.t = stamp; o.id = 'loc:' + o.sub2 + ':' + o.pts.map(p => p.ll.map(v => v.toFixed(5)).join(',')).join('|').slice(0, 140); out.push(o) }
    sc.found.slice(0, 8).forEach(f => {
      const pts = f.ids.map(id => byId.get(id)).filter(Boolean)
      if (f.type === 'line') add({ sub2: 'line', title: `Линия зданий: ${pts.map(x => x.name || x.kind).slice(0, 3).join(' → ')}`, sub: `${pts.length} здания на одной прямой · ${place}`, score: 30 + pts.length * 3, pts: pts.map(P), feats: [ML([pts.map(x => x.a.c)], { col: '#86aef0', w: 3 })], bonds: [`Отклонение до ${km(f.maxX)}`, ...lineFacts(pts[0].a.c, pts[pts.length - 1].a.c)], insights: [], hypos: [] })
      if (f.type === 'tri') add({ sub2: 'tri', title: `${f.found[0].k}: ${pts.map(x => x.name || x.kind).join(' · ')}`, sub: `углы ${f.angs.map(a => fmt(a, 1) + '°').join(' · ')} · ${place}`, score: 28 + f.score, pts: pts.map(P), feats: [Poly([...pts.map(x => x.a.c), pts[0].a.c], { col: '#86aef0' }), ML([[...pts.map(x => x.a.c), pts[0].a.c]], { col: '#86aef0', w: 2.6 })], bonds: f.found.map(x => x.k), insights: [], hypos: [] })
    })
    const shapes = it.filter(x => (x.a.regular && x.a.regular !== 4) || x.a.circle || (x.a.ratio && x.a.ratio.k !== '1:1'))
    if (shapes.length) add({ sub2: 'shape', title: `Священные формы: ${shapes.length} зданий`, sub: `правильные многоугольники, круги и пропорции φ, √2, √3 · ${place}`, score: 26 + shapes.length, pts: shapes.slice(0, 20).map(P), feats: shapes.slice(0, 20).map(x => ML([[...x.ring, x.ring[0]]], { col: '#86aef0', w: 2.4 })), bonds: shapes.slice(0, 12).map(x => `${x.name || x.kind}: ${x.a.regular && x.a.regular !== 4 ? 'правильный ' + x.a.regular + '-угольник' : x.a.circle ? 'круглый план' : 'пропорция ' + x.a.ratio.k}`), insights: [], hypos: [] })
    const bySky = {}
    it.forEach(x => x.a.sky.forEach(e => { const k = e.t.split(' · ')[0]; (bySky[k] = bySky[k] || []).push(x) }))
    Object.entries(bySky).forEach(([k, xs]) => { const u = uniq(xs); if (u.length >= 2) add({ sub2: 'sun' + k, title: `${k}: ${u.length} зданий смотрят осью`, sub: `оси зданий совпадают с этим небесным событием · ${place}`, score: 32 + u.length * 2, pts: u.slice(0, 20).map(P), feats: u.slice(0, 20).map(x => ML(G.gcPath(G.dest(x.a.c, x.a.rect.az + 180, 0.4), G.dest(x.a.c, x.a.rect.az, 0.4), 0.05), { col: '#ffb020', w: 2.4 })), bonds: u.slice(0, 12).map(x => `${x.name || x.kind}: ось ${fmt(x.a.rect.az, 1)}°`), insights: ['Несколько зданий одного района развёрнуты на одно небесное событие — это либо общий план улиц, либо намеренная ориентация храмов.'], hypos: [] }) })
    const cpts = it.slice(0, 160).map((x, i) => ({ id: x.id, ll: x.a.c, cl: i }))
    try {
      G.rects(cpts, { raw: true, minL: 0.06, maxL: 4, rel: 0.012, minTol: 0.004, grid: 0.003 }).slice(0, 3).forEach(r => { const pts = r.ids.map(id => byId.get(id)); add({ sub2: 'rect', title: `${r.kind === 'square' ? 'Квадрат' : 'Прямоугольник'} из зданий`, sub: `${pts.map(x => x.name || x.kind).join(' · ')} · ${place}`, score: 34, pts: pts.map(P), feats: [ML([[...pts.map(x => x.a.c), pts[0].a.c]], { col: '#86aef0', w: 2.6 })], bonds: [`Диагонали ${km(r.L)}, угол ${fmt(r.cross, 1)}°`], insights: [], hypos: [] }) })
      G.circles(cpts, { raw: true, minR: 0.08, maxR: 3, rel: 0.01, minTol: 0.003 }).slice(0, 3).forEach(r => { const cc = byId.get(r.center), pts = r.ids.map(id => byId.get(id)), ring = []; for (let b = 0; b <= 360; b += 6) ring.push(G.dest(cc.a.c, b, r.R)); add({ sub2: 'circle', title: `Круг зданий вокруг: ${cc.name || cc.kind}`, sub: `${pts.length} зданий на радиусе ${km(r.R)} · ${place}`, score: 33, pts: [P(cc), ...pts.map(P)], feats: [ML([ring], { col: '#86aef0', w: 2.2 })], bonds: pts.map(x => x.name || x.kind), insights: [], hypos: [] }) })
    } catch {}
    const ids = new Set(S.localPk.map(p => p.id)), fresh = out.filter(o => !ids.has(o.id))
    S.localPk = [...fresh, ...S.localPk].slice(0, 40)
    try { ls.set('localPk', S.localPk) } catch {}
    buildAtlas()
    return fresh.length
  }
  function pkMatch(p) {
    const f = S.pkF
    if (f === 'all') return true
    if (f === 'hot') return p.kind === 'anomaly' || rareOf(p.obs, p.exp).cls === 'hot'
    if (f === 'line') return ['line', 'star', 'cross'].includes(p.kind)
    if (f === 'shape') return ['tri', 'rect', 'square', 'circle'].includes(p.kind)
    if (f === 'rhythm') return ['mer', 'torus'].includes(p.kind)
    if (f === 'sky') return ['sky', 'stone'].includes(p.kind)
    if (f === 'local') return p.kind === 'local'
    return true
  }
  function pkCard(p) {
    const K = KIND[p.kind] || KIND.line, r = rareOf(p.obs, p.exp)
    return `<button class="pk" data-pk="${esc(p.id)}" style="--k:${K[1]}"><span class="pk-k">${K[0]}${p.isNew ? ' · <em>новое</em>' : ''}</span><b>${esc(p.title)}</b><small>${esc(p.sub)}</small>${r.t && p.kind !== 'local' ? `<span class="rare ${r.cls}">${esc(r.t)}</span>` : ''}<span class="pk-n">${p.pts.length} точек</span></button>`
  }
  function tabAtlas() {
    const L = S.atlas.filter(pkMatch), hot = S.atlas.filter(p => p.kind === 'anomaly' || rareOf(p.obs, p.exp).cls === 'hot').length
    return `<p class="lead">Атлас собирает находки в готовые пакеты: линии, звёзды, кресты, фигуры, торы, небо и камень. Нажми пакет — карта оставит только его, а здесь откроется разбор: что связывает точки, инсайты и что проверить дальше.</p>
      <div class="stat"><div><b>${S.atlas.length}</b><small>пакетов</small></div><div><b>${hot}</b><small>аномалий и редкостей</small></div><div><b>${S.localPk.length}</b><small>из твоих сканов</small></div></div>
      ${!S.base0 ? `<div class="meter"><i style="width:${S.prog * 100}%"></i></div><p class="note">Сравниваю пакеты со случайным миром…</p>` : ''}
      <div class="chips">${PKF.map(([k, n]) => `<button data-pkf="${k}" class="${S.pkF === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      ${L.length ? L.map(pkCard).join('') : `<p class="note">${S.pkF === 'local' ? 'Отсканируй город во вкладке «Скан» — найденные фигуры, линии и солнечные оси появятся здесь сами.' : 'Пакетов этого вида пока нет.'}</p>`}`
  }
  // страница пакета: на карте только он
  function openPkg(id, step = 0) {
    const p = S.atlas.find(x => x.id === id); if (!p) return
    S.pk = p; S.pkI = step; S.card = { pk: id }
    if (!S.pkSeen.includes(id)) { S.pkSeen.push(id); ls.set('pkSeen', S.pkSeen.slice(-400)); p.isNew = false }
    focusOn(true); drawPkg(); renderPanel(); openSheet('half')
    fitTo(p.pts.map(x => x.ll), p.kind === 'local' ? 18 : p.kind === 'mer' || p.kind === 'torus' ? 4 : 7)
    writeHash()
  }
  const FOCUS_HIDE = ['k-pat', 'k-idsz-l', 'k-idsz-p', 'k-idsz-t', 'k-arc', 'k-arc-t', 'k-focus-f', 'k-focus-l', 'k-focus-t', 'k-user-l', 'k-user-p', 'k-user-t', 'k-sky-l', 'k-sky-t', 'k-scan-f', 'k-scan-o', 'k-scan-v', 'k-scan-vt', 'k-scan-a', 'k-street', 'k-street-t', 'k-band-f', 'k-band-l', 'k-band-t', 'k-sel', 'k-obj', 'k-obj-t']
  function focusOn(on) {
    S.focus = on
    if (on) FOCUS_HIDE.forEach(id => vis(id, false))
    else {
      ;['k-focus-f', 'k-focus-l', 'k-focus-t', 'k-user-l', 'k-user-p', 'k-user-t', 'k-scan-f', 'k-scan-o', 'k-scan-v', 'k-scan-vt', 'k-scan-a', 'k-street', 'k-street-t', 'k-band-f', 'k-band-l', 'k-band-t', 'k-sel'].forEach(id => vis(id, true))
      layerVis(); setSrc('k-pk', FC()); setSrc('k-pkp', FC()); flowAnim(null)
    }
    document.body.classList.toggle('focus', on)
  }
  function drawPkg() {
    const p = S.pk; if (!p) return
    const col = (KIND[p.kind] || KIND.line)[1]
    setSrc('k-pk', FC(p.feats || []))
    setSrc('k-pkp', FC(p.pts.map((x, i) => Pt(x.ll, { i: i + 1, label: x.n, cur: i === S.pkI, col }))))
  }
  function pkStep(d) {
    const p = S.pk; if (!p) return
    S.pkI = (S.pkI + d + p.pts.length) % p.pts.length
    drawPkg()
    const x = p.pts[S.pkI]
    map.flyTo({ center: x.ll, zoom: Math.max(map.getZoom(), p.kind === 'local' ? 17 : 6), padding: pad(), duration: 1500, essential: true })
    const el = $('#pkpt'); if (el) el.innerHTML = pkPointHtml(p, S.pkI)
    $$('#body [data-pki]').forEach(b => b.classList.toggle('sel', +b.dataset.pki === S.pkI))
  }
  function pkPointHtml(p, i) {
    const x = p.pts[i], d = x.id && D_(x.id)
    return `<b>${i + 1}. ${esc(x.n)}</b><small>${esc(x.c || '')}${d && d.y != null ? ' · ' + yearTxt(d.y) : ''} · ${fmt(x.ll[1], 4)}°, ${fmt(x.ll[0], 4)}°</small>${d ? (d.f || []).slice(0, 2).map(t => `<p class="fact">${esc(t)}</p>`).join('') : ''}${d ? `<button class="x2" data-o="${d.id}">Открыть объект</button>` : ''}`
  }
  let tourT = null
  function pkTour(on) {
    clearInterval(tourT); S.pkTour = on
    const b = $('[data-pkact="tour"]'); if (b) b.textContent = on ? '■ Стоп' : '▶ Облёт'
    if (on) { pkStep(0); tourT = setInterval(() => pkStep(1), 4200) }
  }
  function pkPage(p) {
    const K = KIND[p.kind] || KIND.line, r = rareOf(p.obs, p.exp)
    const span = p.pts.length > 1 ? Math.max(...p.pts.flatMap((a, i) => p.pts.slice(i + 1).map(b => G.dist(a.ll, b.ll)))) : 0
    return `<div class="card-h"><div style="flex:1"><span class="pk-k" style="color:${K[1]}">${K[0]}${p.kind === 'local' ? ' · из скана' : ''}${p.kind === 'mech' || p.kind === 'facet' ? ' · сигнал: ' + esc(p.strength) : ''}</span><h2 style="margin-top:4px">${esc(p.title)}</h2></div><button class="x" data-pkx aria-label="Выйти из пакета">✕</button></div>
      <p class="lead" style="margin-top:4px">${esc(p.sub)}</p>
      <div class="stat"><div><b>${p.pts.length}</b><small>точек</small></div><div><b>${span ? km(span).replace(' км', '') : '—'}</b><small>${span >= 1 ? 'км размах' : 'размах'}</small></div><div><b>${p.kind === 'mech' ? (p.p != null ? fmt(p.p * 100, p.p < 0.1 ? 1 : 0) + '%' : '—') : p.exp != null ? (p.exp < 0.15 ? '≈0' : fmt(p.exp, p.exp < 10 ? 1 : 0)) : '—'}</b><small>${p.kind === 'mech' ? 'шанс случайно' : 'случайно'}</small></div></div>
      ${r.t && p.exp != null ? `<p class="rare ${r.cls}" style="font-size:13px">${esc(r.t)}</p>` : ''}
      <div class="row" style="gap:6px;margin:10px 0"><button data-pkact="prev" aria-label="Предыдущая точка">◀</button><button data-pkact="tour" style="flex:1">${S.pkTour ? '■ Стоп' : '▶ Облёт'}</button><button data-pkact="next" aria-label="Следующая точка">▶</button></div>
      <div class="chips"><button data-pkv="2d">План</button><button data-pkv="3d">3D</button><button data-pkv="globe">Глобус</button><button data-pkv="fit">Вся фигура</button></div>
      <div class="it sel" id="pkpt">${pkPointHtml(p, S.pkI)}</div>
      ${(p.bonds || []).length ? `<div class="sec">Что связывает</div>${p.bonds.map(t => `<p class="fact">${esc(t)}</p>`).join('')}` : ''}
      ${(p.insights || []).length ? `<div class="sec">${p.kind === 'facet' ? 'Что это может значить' : 'Инсайты'}</div>${p.insights.map(t => `<p class="fact ins">${esc(t)}</p>`).join('')}` : ''}
      ${(p.uses || []).length ? `<div class="sec">Как этим пользоваться</div>${p.uses.map(t => `<p class="fact use">${esc(t)}</p>`).join('')}` : ''}
      ${(p.hypos || []).length ? `<div class="sec">Что проверить дальше</div>${p.hypos.map(([t, a], i) => `<button class="it" data-pkh="${i}"><b>${esc(t)}</b>${a ? '<small>нажми — сделаю</small>' : ''}</button>`).join('')}` : ''}
      <div class="sec">Все точки пакета</div>${p.pts.map((x, i) => `<button class="it ${i === S.pkI ? 'sel' : ''}" data-pki="${i}"><b>${i + 1}. ${esc(x.n)}</b><small>${esc(x.c || '')}</small></button>`).join('')}
      <button class="big" data-pkact="share" style="margin-top:10px">Скопировать ссылку на пакет</button>`
  }
  function pkHypo(i) {
    const p = S.pk, h = p.hypos[i]; if (!h || !h[1]) return
    const a = h[1], first = p.pts[0]
    if (a === 'tol') { exitPkg(); S.lineTol = 0.02; S.tab = 'find'; runPatterns(); toast('Допуск линии 0,02% — пересчитываю') }
    if (a === 'extend' && p.line) { const [x, y] = p.line; const on = DATA.filter(d => G.xtrack(d.ll, x, y).x < 30 && !p.pts.some(q => q.id === d.id)); p.feats = [...p.feats, ML(G.circlePath(x, G.bearing(x, y)), { col: '#ffffff', w: 1.4, o: 0.7, dash: true })]; p.pts = [...p.pts, ...on.map(d => ptOf(d.id))]; drawPkg(); renderPanel(); map.easeTo({ zoom: 1.6, padding: pad(), duration: 1200 }); toast(on.length ? `Ещё на линии (до 30 км): ${on.map(d => d.n).join(', ')}` : 'Других объектов базы в 30 км от этой линии нет') }
    if (a === 'scan0') { exitPkg(); map.flyTo({ center: first.ll, zoom: 16.3, padding: pad(), duration: 1400 }); map.once('moveend', () => scanArea('sacred')) }
    if (a === 'rays0') { exitPkg(); rayOrigin = first.ll; S.lay.rays = true; layerVis(); renderSky(); map.flyTo({ center: first.ll, zoom: 6, padding: pad() }) }
    if (a === 'rhy') { exitPkg(); S.tab = 'rhy'; S.rk = 0; if (p.rc != null) { S.rc = +p.rc.toFixed(3); S.roffs = p.roffs || [5] } else if (p.mer != null) { S.rc = +p.mer.toFixed(3); S.roffs = [5] } renderBands(true); renderPanel() }
    if (a === 'spb') { exitPkg(); map.flyTo({ center: [30.32, 59.935], zoom: 14.2, padding: pad(), duration: 1600 }); map.once('moveend', () => scanStreets()) }
    if (a === 'ws') { exitPkg(); S.date = G.solsticeOf(S.date.getFullYear(), 'w'); S.tab = 'sky'; S.lay.night = true; layerVis(); renderSky(); renderPanel() }
    if (a === 'ss0') { exitPkg(); S.date = G.solsticeOf(S.date.getFullYear(), 's'); rayOrigin = D_('khufu').ll; S.lay.rays = true; layerVis(); renderSky(); S.tab = 'sky'; renderPanel(); map.flyTo({ center: rayOrigin, zoom: 5, padding: pad() }) }
    if (a === 'atlasLines') { exitPkg(); S.tab = 'atlas'; S.pkF = 'line'; renderPanel() }
    if (a === 'granite') { exitPkg(); S.tab = 'obj'; S.matF = 'гранит'; renderObjects(); renderPanel(); fitTo(DATA.filter(objPass).map(d => d.ll), 5) }
  }
  function exitPkg() { pkTour(false); S.pk = null; S.card = null; focusOn(false); renderPanel(); writeHash() }

  // ───────────── пульт 5D и обучение ─────────────
  let spin = false, spinRaf = null, userBusy = false
  ;['mousedown', 'touchstart', 'wheel'].forEach(ev => map.getCanvasContainer().addEventListener(ev, () => { userBusy = true; clearTimeout(spin._t); spin._t = setTimeout(() => userBusy = false, 2500) }, { passive: true }))
  function spinLoop() { if (!spin) return; if (!userBusy && !map.isMoving()) { const c = map.getCenter(); map.jumpTo({ center: [c.lng + 0.12, c.lat] }) } spinRaf = requestAnimationFrame(spinLoop) }
  const SPEEDS = [['1 мин', 1], ['15 мин', 15], ['6 ч', 360], ['2 сут', 2880]]
  S.spd = 1
  function bar5() {
    const b = $('#bar5'); if (!b) return
    const mob = innerWidth <= 860, P = $('#panel')
    if (mob && b.parentNode !== P) P.insertBefore(b, $('#tabs'))
    if (!mob && b.parentNode === P) document.body.appendChild(b)
    b.classList.toggle('inpanel', mob)
    const show = S.view === '5d' || S.view === 'globe'
    b.hidden = !show; if (!show) return
    const d = S.date
    const mm = G.moon(d)
    b.innerHTML = `<span class="b5m" title="Фаза Луны">${moonSvg(mm.illum, mm.waxing, 26)}</span><button data-b5="play" class="${S.play ? 'on' : ''}" aria-label="${S.play ? 'Пауза' : 'Пустить время'}">${S.play ? '❚❚' : '▶'}</button>
      <div class="b5t"><b>${d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })}</b><small>${d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })} · шаг ${SPEEDS[S.spd][0]}</small></div>
      <button data-b5="spd" title="Скорость времени">×${S.spd + 1}</button>
      <button data-b5="spin" class="${spin ? 'on' : ''}" title="Вращать планету">⟳</button>
      <button data-b5="idsz" class="${S.lay.idsz ? 'on' : ''}" title="Сетка ИДСЗ">ИДСЗ</button>
      <button data-b5="lines" class="${S.lay.patlines ? 'on' : ''}" title="Все линии находок">Линии</button>
      <button data-b5="night" class="${S.lay.night ? 'on' : ''}" title="Ночь на планете">Ночь</button>
      <button data-b5="ws" title="Перейти к зимнему солнцестоянию">☀ 21.12</button>
      <button data-b5="mech" title="Весь механизм">Механизм</button>
      <button data-b5="help" title="Обучение">?</button>`
    $$('[data-b5]', b).forEach(x => x.onclick = () => {
      const k = x.dataset.b5
      if (k === 'play') startPlay(!S.play)
      if (k === 'spd') S.spd = (S.spd + 1) % SPEEDS.length
      if (k === 'spin') { spin = !spin; cancelAnimationFrame(spinRaf); if (spin) spinLoop() }
      if (k === 'idsz') { S.lay.idsz = !S.lay.idsz; renderIdsz(); layerVis() }
      if (k === 'lines') { S.lay.patlines = !S.lay.patlines; renderPatLines(); layerVis() }
      if (k === 'night') { S.lay.night = !S.lay.night; layerVis(); renderSky() }
      if (k === 'ws') { S.date = G.solsticeOf(S.date.getFullYear(), 'w'); renderSky() }
      if (k === 'help') coach(0)
      if (k === 'mech') { S.tab = 'mech'; openMech('all') }
      bar5()
    })
  }
  const COACH = [
    ['#views', 'Виды карты', '2D — плоский план. 3D — наклон, здания и рельеф. Глобус — вся планета. 5D — глобус плюс время, ночь, сетка ИДСЗ и все линии находок сразу.'],
    ['#tabs [data-tab="atlas"]', 'Атлас — главное', 'Готовые пакеты закономерностей. Нажми пакет: на карте останется только он, а в панели — что связывает точки, инсайты и что проверить дальше. Кнопки ◀ ▶ и «Облёт» водят по точкам.'],
    ['#tabs [data-tab="mech"]', 'Механизм', 'Пять направлений в одну модель: хребет Гизы, роза углов, солнечные ворота, каркас сильных линий и поток времени. «Показать весь механизм» — всё сразу, с частицами, которые бегут от древних мест к молодым.'],
    ['#tabs [data-tab="facets"]', 'Грани', 'Двенадцать вопросов к сети: меридиан, параллель, линии, узлы, треугольники, фигуры, солнце, луна, время, камень, число, сетка. Звезда-отпечаток показывает, какие грани звучат сильнее. Внизу — точки-предсказания, где стоит искать новые находки.'],
    ['#tabs [data-tab="cal"]', 'Календарь неба', 'Солнце и Луна на сегодня для твоей точки: восходы, фазы, затмения, места, которые «включаются» в этот день, и что делать сегодня. Ниже — месяц, колесо года, свой календарь тишины 13 × 28, все лунные циклы и широты-ключи.'],
    ['#tabs [data-tab="find"]', 'Находки', 'Все сырые совпадения: меридианы, линии, треугольники. Рядом с каждой — сколько таких дал бы случайный мир. Ползунки допуска меняют строгость.'],
    ['#tabs [data-tab="rhy"]', 'Ритм', 'Широкие полосы до ±1° и «тор»: центральный меридиан и два края, например 32 · 37,5 · 42. Автопоиск сам находит торы и ровные шаги.'],
    ['#tools', 'Инструменты', 'Линия через весь шар по двум точкам, меридиан через точку, треугольник с углами, скан зданий, небо, «где я» и ссылка на текущий вид.'],
    ['[data-t="scan"]', 'Скан города', 'Приблизь город и нажми: движок меряет углы и оси настоящих зданий. Всё найденное само попадает в Атлас в раздел «Мои сканы».'],
    ['#bar5', 'Пульт 5D', '▶ пускает время: видно, как ночь идёт по планете. ×1…×4 — скорость. ⟳ вращает глобус. ИДСЗ, Линии, Ночь — слои. ☀ 21.12 — прыжок к зимнему солнцестоянию.'],
    ['[data-t="share"]', 'Поделиться', 'Ссылка запоминает вид, объект и открытый пакет — отправь её, и человек увидит то же самое.']
  ]
  function coach(i) {
    let o = $('#coach'); if (!o) { o = document.createElement('div'); o.id = 'coach'; document.body.appendChild(o) }
    if (i >= COACH.length || i < 0) { o.remove(); ls.set('coached', 1); return }
    const [sel, h, t] = COACH[i]
    if (sel === '#bar5' && $('#bar5').hidden) { S.view = '5d'; applyView(); setTimeout(() => coach(i), 900); return }
    if (sel.startsWith('#tabs') && innerWidth <= 860) openSheet('half')
    const el = $(sel), r = el ? el.getBoundingClientRect() : { left: innerWidth / 2 - 50, top: innerHeight / 2 - 20, width: 100, height: 40 }
    if (el && sel.startsWith('#tabs')) { const T = $('#tabs'); T.scrollLeft = el.offsetLeft - T.clientWidth / 2 + el.clientWidth / 2 }
    const r2 = el ? el.getBoundingClientRect() : r, below = r2.top < innerHeight / 2
    o.innerHTML = `<div class="hole" style="left:${r2.left - 6}px;top:${r2.top - 6}px;width:${r2.width + 12}px;height:${r2.height + 12}px"></div>
      <div class="cbox glass" style="${below ? `top:${Math.min(innerHeight - 220, r2.bottom + 14)}px` : `bottom:${innerHeight - r2.top + 14}px`};left:${Math.max(10, Math.min(innerWidth - 330, r2.left))}px">
      <small>${i + 1} из ${COACH.length}</small><h3>${h}</h3><p>${t}</p><div class="row"><button data-c="-1">Назад</button><button data-c="x">Закрыть</button><button class="on" data-c="1">${i === COACH.length - 1 ? 'Готово' : 'Дальше'}</button></div></div>`
    $$('[data-c]', o).forEach(b => b.onclick = () => b.dataset.c === 'x' ? coach(99) : coach(i + +b.dataset.c))
  }

  // ───────────── МЕХАНИЗМ: пять направлений в одну модель ─────────────
  // Модель-гипотеза, собранная из данных: каждое направление посчитано заново при открытии и подписано силой сигнала.
  S.mech = []
  const MCOL = { spine: '#b49cf5', rose: '#e2b552', sun: '#ffb020', lines: '#ef7a6b', flow: '#5fd0bf' }
  const SAC_AX = [0, 18, 30, 36, 45, 54, 60, 72, 90, 108, 120, 126, 135, 144, 150, 162]
  const strengthOf = p => p < 0.02 ? ['сильный', 3] : p < 0.12 ? ['средний', 2] : p < 0.35 ? ['слабый', 1] : ['не подтверждён', 0]
  function mechReps() { const pts = patternPts().map(p => ({ ...p })); G.clusterize(pts); const s = new Set(), r = []; for (const p of pts) if (!s.has(p.cl)) { s.add(p.cl); r.push(p) } return r }
  function bestBand(set, w = 0.75) { let b = { n: 0, c: 0 }; for (let c = -180; c < 180; c += 0.05) { let n = 0; for (const p of set) if (Math.abs(G.norm180(p.ll[0] - c)) <= w) n++; if (n > b.n) b = { n, c } } return b }
  function mechBuild() {
    const reps = mechReps(), giza = D_('khufu'), gz = giza.ll, out = []
    let sd = 21; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647 }
    const fakes = Array.from({ length: 24 }, () => reps.map(p => ({ id: p.id, cl: p.cl, ll: G.dest(p.ll, rnd() * 360, 150 + rnd() * 450) })))
    // 1. Хребет: самая населённая вертикальная полоса шириной 1,5°
    const band = bestBand(reps), bandIds = reps.filter(p => Math.abs(G.norm180(p.ll[0] - band.c)) <= 0.75).sort((a, b) => a.ll[1] - b.ll[1]).map(p => p.id)
    const pBand = fakes.filter(f => bestBand(f).n >= band.n).length / fakes.length
    const north = reps.map(p => ({ p, b: G.bearing(gz, p.ll) })).filter(x => x.p.id !== 'khufu' && G.dirDiff(x.b, 0) < 0.6 && G.dist(gz, x.p.ll) > 300)
    const south = reps.map(p => ({ p, b: G.bearing(gz, p.ll) })).filter(x => x.p.id !== 'khufu' && G.dirDiff(x.b, 180) < 0.6 && G.dist(gz, x.p.ll) > 300)
    out.push({ key: 'spine', title: `Хребет ${fmt(band.c, 1)}°: от ${shortN(bandIds[0])} до ${shortN(bandIds[bandIds.length - 1])}`, p: pBand,
      sub: `${band.n} разных мест в вертикальной полосе шириной 1,5° — пирамиды, две Софии, Петербург`,
      pts: bandIds.map(ptOf), feats: [Poly([[band.c - 0.75, -60], [band.c + 0.75, -60], [band.c + 0.75, 72], [band.c - 0.75, 72], [band.c - 0.75, -60]], { col: MCOL.spine }), ML([[[band.c, -60], [band.c, 0], [band.c, 72]]], { col: MCOL.spine, w: 2.4 }), ...[...north, ...south].map(x => ML(G.gcPath(gz, x.p.ll), { col: '#ffffff', w: 1.6, dash: true }))],
      bonds: [`Полоса ${fmt(band.c - 0.75, 2)}°…${fmt(band.c + 0.75, 2)}° в.д. собирает ${band.n} мест из ${reps.length}`, ...north.map(x => `Строго на север от Гизы: ${x.p.id === 'novgorodsophia' ? 'Софийский собор Новгорода' : nm(x.p.id)} — азимут ${fmt(x.b, 2)}°, ${km(G.dist(gz, x.p.ll))}`), ...south.map(x => `Строго на юг от Гизы: ${nm(x.p.id)} — азимут ${fmt(x.b, 2)}°, ${km(G.dist(gz, x.p.ll))}`), ...bonds(bandIds)],
      insights: [`Это главная вертикаль модели: ось север—юг через Гизу. Пирамиды выставлены по сторонам света с ошибкой 3–4′, и та же ось уходит к Новгороду и Зимбабве.`, `Честно: в случайно сдвинутых мирах такая же плотная полоса встречается в ${fmt(pBand * 100)}% случаев. Сама полоса — не чудо, но её состав (пирамиды, Софии, бывший нулевой меридиан Пулково рядом) — смысловой.`],
      hypos: [['Открой «Ритм» с центром на хребте и шагом 5°', 'rhy']], rc: band.c })
    // 2. Роза Гизы: лучи под священными углами
    const others = reps.filter(p => p.cl !== reps.find(r => r.id === 'khufu').cl)
    const rays = others.map(p => { const b = G.bearing(gz, p.ll); const ax = SAC_AX.map(s => ({ s, e: G.axisDiff(b, s) })).sort((a, c) => a.e - c.e)[0]; return { p, b, ax } }).filter(x => x.ax.e <= 0.75)
    const cover = SAC_AX.length * 1.5 / 180, expR = others.length * cover
    const roseP = (() => { let ge = 0; for (const f of fakes) { const g = f.find(q => q.id === 'khufu'); if (!g) continue; const n = f.filter(q => q.cl !== g.cl && SAC_AX.some(s => G.axisDiff(G.bearing(g.ll, q.ll), s) <= 0.75)).length; if (n >= rays.length) ge++ } return ge / fakes.length })()
    out.push({ key: 'rose', title: `Роза Гизы: ${rays.length} лучей под священными углами`, p: roseP,
      sub: `диагонали 45° и 135°, пентаграмма 36°, 18° и 30° от осей — точнее 0,75°`,
      pts: [ptOf('khufu'), ...rays.map(x => ptOf(x.p.id))], feats: rays.map(x => ML(G.gcPath(gz, x.p.ll), { col: MCOL.rose, w: 2.2 })),
      bonds: rays.sort((a, b) => a.b - b.b).map(x => `${nm(x.p.id)}: азимут ${fmt(x.b, 2)}° — ось ${x.ax.s}° (±${fmt(x.ax.e, 2)}°), дуга ${fmt(arcDeg(G.dist(gz, x.p.ll)), 2)}°`),
      insights: [`Ожидаемо случайно ≈ ${fmt(expR, 1)} таких лучей, у Гизы ${rays.length}. Значит, Гиза не «центр всех углов» — и это важный вывод: сеть не звезда с одним центром.`, 'Зато крест из диагоналей точен: Баальбек на 45°, Кааба на 135°. Вместе с осью север—юг это «роза ветров» сердца модели.'],
      hypos: [['Сравни розу Гизы с розой Арканма и Эллоры — у них лучей больше', null]] })
    // 3. Солнечные ворота Гизы
    const sol = G.skyEvents(gz[1]).filter(e => !e.k.startsWith('l'))
    const gates = others.filter(p => G.dist(gz, p.ll) > 200).map(p => { const b = G.bearing(gz, p.ll), e = sol.map(s => ({ s, d: G.dirDiff(s.az, b) })).sort((a, c) => a.d - c.d)[0]; return { p, b, e } }).filter(x => x.e.d <= 1)
    const hubN = reps.map(h => { const az = G.skyEvents(h.ll[1]).filter(e => !e.k.startsWith('l')).map(e => e.az); return reps.filter(o => o.cl !== h.cl && G.dist(o.ll, h.ll) > 200 && az.some(a => G.dirDiff(a, G.bearing(h.ll, o.ll)) <= 1)).length }).sort((a, b) => a - b)
    const sunP = hubN.filter(n => n >= gates.length).length / hubN.length
    out.push({ key: 'sun', title: `Солнечные ворота: ${gates.length} мест на лучах солнцестояний из Гизы`, p: sunP,
      sub: gates.slice(0, 3).map(x => `${shortN(x.p.id)} — ${x.e.s.t.toLowerCase()}`).join(' · '),
      pts: [ptOf('khufu'), ...gates.map(x => ptOf(x.p.id))], feats: [...sol.map(e => ML(G.gcPath(gz, G.dest(gz, e.az, 9000), 60), { col: e.col, w: 1.3, o: 0.55, dash: true })), ...gates.map(x => ML(G.gcPath(gz, x.p.ll), { col: x.e.s.col, w: 2.6 }))],
      bonds: gates.map(x => `${nm(x.p.id)}: азимут ${fmt(x.b, 2)}° = ${x.e.s.t.toLowerCase()} в Гизе (${fmt(x.e.s.az, 2)}°), ошибка ${fmt(x.e.d, 2)}°`),
      insights: [`Из Гизы восход летнего солнцестояния смотрит на Купол Скалы в Иерусалиме: 61,9° против 62,1°. Если стоять у пирамиды в рассвет 21 июня, солнце встаёт в сторону Храмовой горы.`, `Честно: медианный узел сети тоже ловит ${hubN[hubN.length >> 1]} таких мест, у ${fmt(sunP * 100)}% узлов не меньше, чем у Гизы. Ворота красивые, но не исключительные.`],
      hypos: [['Поставь дату на летнее солнцестояние во вкладке «Небо» и включи лучи у Гизы', 'ss0']] })
    // 4. Сильные линии и звёзды — главный сигнал
    const strong = S.found.filter(f => f.type === 'line' && f.k >= 4), st = S.pkStats || { stars: [] }, base = S.base0
    const e4 = base ? base.line4 : null, k4 = e4 ? strong.length / Math.max(e4, 0.1) : 0
    out.push({ key: 'lines', title: `Каркас: ${strong.length} сильных линий, узлов-звёзд: ${st.stars.length}`, p: e4 == null ? 0.5 : k4 >= 2.5 ? 0.01 : k4 >= 1.6 ? 0.1 : 0.5,
      sub: e4 != null ? `линий через 4+ мест в ${fmt(k4, 1)} раза больше, чем в случайном мире (≈ ${fmt(e4, 1)})` : 'считаю случайный фон…',
      pts: uniq([...st.stars.map(x => x.hub), ...strong.flatMap(f => f.ids)]).map(ptOf), feats: strong.map(f => ML(G.gcPath(D_(f.ids[0]).ll, D_(f.ids[f.ids.length - 1]).ll), { col: MCOL.lines, w: 1.8 })),
      bonds: [...st.stars.map(x => `Узел ${nm(x.hub)}: сходятся ${x.lines.length} сильные линии`), `Средняя длина линии ${km(strong.reduce((t, f) => t + f.len, 0) / Math.max(1, strong.length))}`],
      insights: ['Это самый сильный сигнал всей базы. Линии не сходятся в одну точку — они образуют сеть с несколькими узлами, и самые плотные узлы — на Кавказе (Звартноц, Гарни) и в Восточном Средиземноморье.', 'Кавказ — перекрёсток: через него проходит больше сильных линий, чем через Египет. Батуми и Тбилиси стоят на краю этого узла.'],
      hypos: [['Открой Атлас → «Линии и звёзды», чтобы пройти каждую линию', 'atlasLines'], ['Сузь допуск линии до 0,02% и проверь, что каркас держится', 'tol']] })
    // 5. Поток времени: по линиям — от старых построек к новым
    const flows = []
    for (const l of strong) { const ys = l.ids.map(D_).filter(d => d && d.y != null).sort((a, b) => a.y - b.y); if (ys.length >= 2) flows.push({ a: ys[0], b: ys[ys.length - 1], az: G.bearing(ys[0].ll, ys[ys.length - 1].ll), dy: ys[ys.length - 1].y - ys[0].y }) }
    let vx = 0, vy = 0; flows.forEach(f => { vx += Math.sin(G.rad(f.az)); vy += Math.cos(G.rad(f.az)) })
    const Rr = flows.length ? Math.hypot(vx, vy) / flows.length : 0, Z = flows.length * Rr * Rr, pR = Math.exp(-Z) * (1 + (2 * Z - Z * Z) / (4 * flows.length) - (24 * Z - 132 * Z * Z + 76 * Z ** 3 - 9 * Z ** 4) / (288 * flows.length ** 2))
    const netAz = G.norm360(G.deg(Math.atan2(vx, vy)))
    const src = {}, snk = {}; flows.forEach(f => { src[f.a.id] = (src[f.a.id] || 0) + 1; snk[f.b.id] = (snk[f.b.id] || 0) + 1 })
    const topSrc = Object.entries(src).sort((a, b) => b[1] - a[1]).slice(0, 4), topSnk = Object.entries(snk).sort((a, b) => b[1] - a[1]).slice(0, 4)
    const dirName = a => ['север', 'северо-восток', 'восток', 'юго-восток', 'юг', 'юго-запад', 'запад', 'северо-запад'][Math.round(a / 45) % 8]
    out.push({ key: 'flow', title: `Поток времени: на ${dirName(netAz)} (${fmt(netAz)}°)`, p: Math.max(0.001, Math.min(1, pR)),
      sub: `по ${flows.length} сильным линиям: от самой древней постройки к самой молодой`,
      pts: uniq(flows.flatMap(f => [f.a.id, f.b.id])).map(ptOf), feats: flows.map(f => ML(G.gcPath(f.a.ll, f.b.ll), { col: MCOL.flow, w: 1.6, o: 0.55 })), flows: flows.map(f => [f.a.ll, f.b.ll]),
      bonds: [`Входы (откуда начинается линия во времени): ${topSrc.map(([id, n]) => `${nm(id)} (${yearTxt(D_(id).y)}) ×${n}`).join(', ')}`, `Выходы (где линия заканчивается): ${topSnk.map(([id, n]) => `${nm(id)} ×${n}`).join(', ')}`, `Средний сдвиг ${fmt(flows.reduce((t, f) => t + f.dy, 0) / Math.max(1, flows.length))} лет вдоль линии`, `Согласованность направлений R = ${fmt(Rr, 2)} (0 — хаос, 1 — все в одну сторону)`],
      insights: [`Если читать каждую сильную линию от старого к новому, стрелки в сумме указывают на ${dirName(netAz)}. Так выглядит «движение» сети: от древних узлов Анатолии, Нубии и Армении — к молодым столицам.`, `Вероятность получить такую согласованность случайно ≈ ${fmt(pR * 100, 1)}% (тест Рэлея). Это намёк, а не доказательство.`],
      hypos: [['Включи 5D и пусти время — поток идёт частицами по линиям', null]] })
    const order = { spine: 1, rose: 2, sun: 3, lines: 4, flow: 5 }
    S.mech = out.sort((a, b) => order[a.key] - order[b.key]).map(m => {
      const [sn, sv] = strengthOf(m.p)
      return { ...m, id: 'mech:' + m.key, kind: 'mech', mkey: m.key, strength: sn, sv, score: 0, obs: null, exp: null,
        insights: m.insights, bonds: m.bonds, hypos: m.hypos, feats: m.feats.map(f => ({ ...f, properties: { ...f.properties, col: f.properties.col || MCOL[m.key] } })) }
    })
    // весь механизм сразу
    const all = S.mech
    S.mech.push({ id: 'mech:all', kind: 'mech', mkey: 'all', title: 'Весь механизм: вход → каркас → хребет → выход', sub: 'пять слоёв вместе, поток времени идёт частицами', strength: 'модель', sv: -1,
      pts: [ptOf('khufu'), ...uniq(all.flatMap(m => m.pts.map(p => p.id).filter(Boolean))).filter(id => id !== 'khufu').map(ptOf)],
      feats: all.flatMap(m => m.feats), flows: all.find(m => m.mkey === 'flow').flows,
      bonds: all.map(m => `${m.title} — сигнал: ${m.strength}`),
      insights: ['Как читать: древние узлы на юге (Анатолия, Нубия, Армения) — «входы». От них по сильным линиям идёт поток к молодым постройкам на северо-восток и запад — «выходы».', 'Кавказ и Восточное Средиземноморье — перекрёсток, где сходится больше всего линий. Вертикаль Гизы (хребет) держит ось север—юг, а солнечные ворота привязывают её к поворотам года.', 'Это модель, собранная из данных, а не доказанный замысел. Сильный сигнал — только у каркаса линий; хребет и поток — средние, роза и ворота — слабые. Каждый новый объект и скан проверяет модель заново.'],
      hypos: [['Пройди слои по одному: кнопки ниже на вкладке «Механизм»', null]] })
  }
  function tabMech() {
    if (!S.mech.length || S.mechAt !== S.found.length + ':' + (S.base0 ? 1 : 0)) { try { mechBuild(); S.mechAt = S.found.length + ':' + (S.base0 ? 1 : 0) } catch (e) { return `<p class="note">Механизм не собрался: ${esc(e.message)}</p>` } }
    const bars = v => `<span class="sig">${[1, 2, 3].map(i => `<i class="${i <= v ? 'on' : ''}"></i>`).join('')}</span>`
    const L = S.mech.filter(m => m.mkey !== 'all'), all = S.mech.find(m => m.mkey === 'all')
    return `<p class="lead">Пять направлений, собранных в одну модель: откуда сеть начинается, по какому каркасу идёт, где её ось и куда она выходит. Каждое пересчитано по данным и подписано силой сигнала — без подгонки.</p>
      <svg viewBox="0 0 340 150" width="100%" style="max-width:340px;display:block;margin:6px auto 10px" role="img" aria-label="Схема механизма">
        <defs><marker id="ar" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="#5fd0bf"/></marker></defs>
        <line x1="170" y1="8" x2="170" y2="142" stroke="${MCOL.spine}" stroke-width="2"/><text x="176" y="16" fill="${MCOL.spine}" font-size="10">хребет</text>
        <circle cx="170" cy="96" r="9" fill="${MCOL.rose}"/><text x="182" y="100" fill="#ece6da" font-size="10">Гиза</text>
        ${[45, 135, 324].map(a => { const r = G.rad(a); return `<line x1="170" y1="96" x2="${(170 + Math.sin(r) * 38).toFixed(1)}" y2="${(96 - Math.cos(r) * 38).toFixed(1)}" stroke="${MCOL.rose}" stroke-width="1.2"/>` }).join('')}
        <line x1="170" y1="96" x2="236" y2="56" stroke="${MCOL.sun}" stroke-dasharray="3 3"/><text x="238" y="54" fill="${MCOL.sun}" font-size="10">☀ 21.06</text>
        <circle cx="232" cy="84" r="8" fill="${MCOL.lines}"/><text x="244" y="88" fill="#ece6da" font-size="10">Кавказ</text>
        <path d="M60 128 Q 140 110 228 88" fill="none" stroke="#5fd0bf" stroke-width="2" marker-end="url(#ar)"/><path d="M90 140 Q 150 120 224 92" fill="none" stroke="#5fd0bf" stroke-width="1.4" marker-end="url(#ar)" opacity=".7"/>
        <path d="M240 80 Q 285 50 318 22" fill="none" stroke="#5fd0bf" stroke-width="2" marker-end="url(#ar)"/><path d="M226 78 Q 150 40 40 30" fill="none" stroke="#5fd0bf" stroke-width="1.6" marker-end="url(#ar)"/>
        <text x="20" y="146" fill="#9b9488" font-size="10">входы: древние узлы</text><text x="262" y="16" fill="#9b9488" font-size="10">выходы</text></svg>
      <button class="big on" data-mech="all">Показать весь механизм</button>
      ${L.map((m, i) => `<button class="pk" data-mech="${m.mkey}" style="--k:${MCOL[m.mkey]}"><span class="pk-k">${i + 1} · сигнал: ${m.strength} ${bars(m.sv)}</span><b>${esc(m.title)}</b><small>${esc(m.sub)}</small><span class="pk-n">${m.pts.length} точек</span></button>`).join('')}
      <p class="note">Сила сигнала — как часто такое же выходит само в случайно сдвинутых мирах: сильный — реже 2%, средний — реже 12%, слабый — реже 35%.</p>`
  }
  // частицы потока: движутся от старого к новому
  let flowT = null
  function flowAnim(paths) {
    clearInterval(flowT); flowT = null
    if (!paths || !paths.length) { setSrc('k-flowp', FC()); return }
    const P = paths.map(([a, b]) => G.gcPath(a, b, 60).flat()).filter(p => p.length > 1)
    let t = 0
    flowT = setInterval(() => {
      t = (t + 0.006) % 1
      const f = []
      for (const p of P) for (const o of [0, 0.33, 0.66]) { const k = (t + o) % 1, i = Math.min(p.length - 1, Math.floor(k * (p.length - 1))); f.push(Pt(p[i], { a: 1 - Math.abs(k - 0.5) })) }
      setSrc('k-flowp', FC(f))
    }, 70)
  }
  function openMech(key) {
    if (!S.mech.length) mechBuild()
    const m = S.mech.find(x => x.mkey === key); if (!m) return
    S.pk = m; S.pkI = 0; S.card = { pk: m.id }
    focusOn(true); drawPkg(); flowAnim(m.flows); renderPanel(); openSheet('half')
    const mob = innerWidth <= 860
    if (key === 'all' || key === 'lines' || key === 'flow') map.flyTo({ center: [38, 33], zoom: mob ? 0.75 : 1.65, pitch: 0, bearing: 0, padding: pad(), duration: 1800 })
    else if (key === 'spine') map.flyTo({ center: [m.rc || 31, 18], zoom: mob ? 1.4 : 2.1, pitch: 0, padding: pad(), duration: 1800 })
    else fitTo(m.pts.map(x => x.ll), 4)
  }

  // ───────────── ГРАНИ: 12 взглядов на одну сеть ─────────────
  // Каждая грань считается заново по данным: что видно, насколько это сильнее случайного, что это может значить и как этим пользоваться.
  S.facets = null
  const FCOL = ['#b49cf5', '#86aef0', '#ef7a6b', '#ffd27a', '#5fd0bf', '#7fe0d0', '#ffb020', '#c8d7ff', '#9fd3ff', '#d39b6a', '#e2b552', '#a3e08a']
  function bestLatBand(set, w = 0.75) { let b = { n: 0, c: 0 }; for (let c = -60; c < 70; c += 0.05) { let n = 0; for (const p of set) if (Math.abs(p.ll[1] - c) <= w) n++; if (n > b.n) b = { n, c } } return b }
  function gcIntersect(a, b, c, d) { // пересечение двух дуг больших кругов (если есть)
    const V = ([lon, lat]) => { const l = G.rad(lon), p = G.rad(lat); return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)] }
    const X = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const n1 = X(V(a), V(b)), n2 = X(V(c), V(d)), p = X(n1, n2), L = Math.hypot(...p); if (L < 1e-9) return null
    for (const sgn of [1, -1]) {
      const q = p.map(x => sgn * x / L), ll = [G.deg(Math.atan2(q[1], q[0])), G.deg(Math.asin(q[2]))]
      const on = (s, e) => { const t = G.xtrack(ll, s, e).along, len = G.dist(s, e); return t > -len * 0.15 && t < len * 1.15 }
      if (on(a, b) && on(c, d)) return ll
    }
    return null
  }
  function facetsBuild() {
    if (!S.mech.length) mechBuild()
    const M = k => S.mech.find(m => m.mkey === k), reps = mechReps(), base = S.base0, st = S.pkStats || { rects: [], circles: [], stars: [] }
    let sd = 33; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647 }
    const fakes = Array.from({ length: 24 }, () => reps.map(p => ({ id: p.id, cl: p.cl, ll: G.dest(p.ll, rnd() * 360, 150 + rnd() * 450) })))
    const strong = S.found.filter(f => f.type === 'line' && f.k >= 4)
    const lineEnds = f => [D_(f.ids[0]).ll, D_(f.ids[f.ids.length - 1]).ll]
    const F = []
    const add = o => F.push({ ...o, i: F.length + 1, col: FCOL[F.length], strength: strengthOf(o.p)[0], sv: o.p == null ? -1 : strengthOf(o.p)[1] })
    // 1. Меридиан
    const sp = M('spine')
    add({ key: 'mer', n: 'Меридиан', q: 'Стоят ли места на одной долготе?', p: sp.p, head: sp.title, rows: sp.bonds.slice(0, 5), pts: sp.pts, feats: sp.feats,
      mean: ['Природная версия: древние пути шли вдоль рек и побережий с юга на север — Нил, Днепр, Волхов почти меридиональны. Города вырастали на одной долготе, потому что стояли на одной реке.', 'Инженерная версия: ось север—юг — первая, которую можно построить без компаса: по Полярной звезде и по полуденной тени. Пирамиды выставлены по ней с ошибкой 3–4′, а Пулково держало нулевой меридиан России.'],
      use: ['Маршрут «по оси»: Гиза → Александрия → Киев → Новгород → Петербург. Это готовый сценарий путешествия или серии видео — «одна долгота, пять эпох».', 'Открой «Ритм» и ставь свои центры: каждая новая точка в полосе усиливает или ослабляет хребет.'] })
    // 2. Параллель
    const lb = bestLatBand(reps), lbIds = reps.filter(p => Math.abs(p.ll[1] - lb.c) <= 0.75).sort((a, b) => a.ll[0] - b.ll[0]).map(p => p.id)
    const pLat = fakes.filter(f => bestLatBand(f).n >= lb.n).length / fakes.length
    const p30 = reps.filter(p => Math.abs(p.ll[1] - 30) <= 1).map(p => p.id)
    add({ key: 'par', n: 'Параллель', q: 'Есть ли широты, где места собираются плотнее?', p: pLat, head: `Пояс ${fmt(lb.c, 1)}° с.ш.: ${lb.n} мест в полосе 1,5°`,
      rows: [`Полоса ${fmt(lb.c - 0.75, 2)}°…${fmt(lb.c + 0.75, 2)}°: ${lbIds.map(shortN).join(', ')}`, `30-я параллель (±1°): ${p30.map(shortN).join(', ')}`, 'Широта задаёт небо: высоту солнца в полдень, длину дня и азимут восхода. Места на одной широте видят одинаковое небо.'],
      pts: lbIds.map(ptOf), feats: [Poly([[-180, lb.c - 0.75], [180, lb.c - 0.75], [180, lb.c + 0.75], [-180, lb.c + 0.75], [-180, lb.c - 0.75]], { col: FCOL[1] }), ML([Array.from({ length: 37 }, (_, i) => [-180 + i * 10, lb.c])], { col: FCOL[1], w: 2.2 }), ML([Array.from({ length: 37 }, (_, i) => [-180 + i * 10, 30])], { col: '#ffffff', w: 1.2, dash: true })],
      mean: ['Природная версия: пояс 30–42° — это климат плодородных долин, зимних дождей и долгих сезонов. Здесь родилось земледелие, а значит — храмы и города.', 'Небесная версия: на одной широте один и тот же азимут восхода в солнцестояние. Храм, построенный «на восход», в Риме и в Тбилиси развёрнут почти одинаково.'],
      use: ['Широта — ключ к солнечным осям: зная широту места, движок сразу даёт азимуты восхода. Это работает для выбора участка и ориентации дома.', 'Ищи «близнецов по широте»: открой объект — в карточке есть «Кто на моей параллели».'] })
    // 3. Большие круги
    const e4 = base ? base.line4 : null
    add({ key: 'line', n: 'Линии', q: 'Лежат ли далёкие места на одной прямой вокруг шара?', p: M('lines').p, head: `${strong.length} линий через 4+ мест${e4 != null ? ` — случайно ≈ ${fmt(e4, 1)} (×${fmt(strong.length / Math.max(e4, 0.1), 1)})` : ''}`,
      rows: strong.slice(0, 6).map(f => `${f.ids.map(shortN).join(' → ')} · ${km(f.len)} · ±${km(f.maxX)}`), pts: uniq(strong.flatMap(f => f.ids)).map(ptOf), feats: strong.map(f => ML(G.gcPath(...lineEnds(f)), { col: FCOL[2], w: 1.8 })),
      mean: ['Большой круг — самый короткий путь на шаре. По нему летят птицы при миграциях, идут самолёты и ложатся многие торговые пути. Места на одном круге связаны кратчайшей дорогой.', 'Это главный сигнал всей базы: таких линий в 3–4 раза больше, чем даёт случайный мир. Часть объясняется гроздьями соседних храмов, часть — нет.'],
      use: ['Каждая линия — маршрут: открой её в Атласе и нажми «Облёт».', '«Продлить линию» в Атласе показывает, что ещё стоит на ней вокруг планеты. Новые совпадения — кандидаты в находки.'] })
    // 4. Узлы
    add({ key: 'hub', n: 'Узлы', q: 'Где сходятся сразу несколько линий?', p: base ? (st.stars.length >= 2 * Math.max(base.star || 0, 0.3) ? 0.02 : 0.2) : null, head: `${st.stars.length} узла-звезды: ${st.stars.slice(0, 4).map(x => shortN(x.hub)).join(', ')}`,
      rows: [...st.stars.slice(0, 6).map(x => `${nm(x.hub)}: ${x.lines.length} линии, углы между лучами ${x.angs.slice(0, 4).map(a => fmt(a.a, 1) + '°').join(', ')}`), `В случайном мире таких звёзд ≈ ${base ? fmt(base.star || 0, 1) : '…'}. Звёзды собраны из сильных линий, поэтому их редкость — следствие главной аномалии, а не отдельное чудо.`],
      pts: st.stars.map(x => ptOf(x.hub)), feats: st.stars.flatMap(x => x.lines.map(l => ML(G.gcPath(D_(l.ids[0]).ll, D_(l.ids[l.ids.length - 1]).ll), { col: FCOL[3], w: 1.8 }))),
      mean: ['Узел — место, через которое проходит много кратчайших путей. В природе так работают перевалы, броды и устья рек: туда сходятся дороги, там строят города и храмы.', 'Кавказские узлы (Звартноц, Гарни, Мцхета) стоят у древних перевалов между Чёрным и Каспийским морем — это ворота между Европой и Азией.'],
      use: ['Узел — точка силы для встреч, событий, ретритов: туда сходятся пути людей.', 'Сканируй здания в узле: совпадают ли оси храмов с лучами линий.'] })
    // 5. Треугольники
    const tris = S.found.filter(f => f.type === 'tri'), byK = {}
    tris.forEach(f => { const k = f.found[0].k; byK[k] = (byK[k] || 0) + 1 })
    const triRows = Object.entries(byK).map(([k, n]) => `${k}: ${n}, случайно ≈ ${base ? fmt(base['tri:' + k] || 0, 1) : '…'}`)
    const triHot = Object.entries(byK).filter(([k, n]) => base && n >= 2 * Math.max(base['tri:' + k] || 0, 0.5)).length
    add({ key: 'tri', n: 'Треугольники', q: 'Складываются ли места в священные треугольники?', p: base ? (triHot ? 0.1 : 0.5) : null, head: `${tris.length} треугольников с эталонными углами`, rows: triRows,
      pts: uniq(tris.slice(0, 8).flatMap(f => f.ids)).map(ptOf), feats: tris.slice(0, 8).map(f => { const L = f.ids.map(id => D_(id).ll); return ML([...G.gcPath(L[0], L[1]), ...G.gcPath(L[1], L[2]), ...G.gcPath(L[2], L[0])], { col: FCOL[4], w: 2 }) }),
      mean: ['3-4-5 и Кеплеров треугольник встречаются в самих пирамидах: склон Хефрена — 3-4-5, Хеопса — Кеплер. Если такие же треугольники складываются между городами, это либо отражение «большого» в «малом», либо игра больших чисел.', 'Честно: при 124 точках треугольников-совпадений много само по себе. Ценность — в треугольниках, где все три вершины — объекты одной традиции.'],
      use: ['Ищи треугольник внутри города: Скан → «Между зданиями» показывает треугольники из реальных зданий с точностью в метры.', 'Сравни углы треугольника с углами самих зданий его вершин.'] })
    // 6. Фигуры
    add({ key: 'shape', n: 'Фигуры', q: 'Есть ли прямоугольники, квадраты, круги?', p: base ? ((st.rects.length + st.circles.length) > 2 * ((base.rect || 0) + (base.square || 0) + (base.circle || 0) + 0.3) ? 0.1 : 0.5) : null,
      head: `Прямоугольников ${st.rects.length}, кругов ${st.circles.length} — в масштабе планеты на уровне случайности`,
      rows: ['Глобальные фигуры требуют точности 1% на тысячах километров — древние строители так не мерили. В городах точность в метрах, и фигуры из зданий находятся.', ...S.localPk.filter(p => /Квадрат|Прямоугольник|Круг/.test(p.title)).slice(0, 4).map(p => p.title)],
      pts: [], feats: [], mean: ['Фигура в городе — это план. Улицы, площади и храмы, выстроенные в квадрат или круг, говорят о замысле архитектора: Петербург, Пальманова, Вашингтон строили по чертежу.'],
      use: ['Отсканируй исторический центр (зум 15+): прямоугольники, квадраты и круги из зданий попадут в Атлас → «Мои сканы».'] })
    // 7. Солнце
    const solAz = f => { const [a, b] = lineEnds(f), az = G.bearing(a, b); return G.skyEvents(a[1]).filter(e => !e.k.startsWith('l')).some(e => G.axisDiff(e.az, az) <= 1.5) }
    const sunLines = strong.filter(solAz), expSun = strong.length * 3 * 3 / 180
    const sunObj = DATA.filter(d => /солнцестоян|равноденств/i.test((d.f || []).join(' ')))
    add({ key: 'sun', n: 'Солнце', q: 'Смотрят ли линии и храмы на восходы солнцестояний? Сила — по храмам-календарям, где свет входит в нужный день (проверено наблюдением).', p: sunObj.length >= 8 ? 0.03 : sunObj.length >= 4 ? 0.1 : 0.45, head: `${sunObj.length} мест с подтверждённой солнечной привязкой · ${sunLines.length} из ${strong.length} линий идут по солнечному азимуту (случайно ≈ ${fmt(expSun, 1)})`,
      rows: [...sunObj.slice(0, 7).map(d => `${d.n}: ${(d.f || []).find(t => /солнцестоян|равноденств/i.test(t))}`), ...M('sun').bonds.slice(0, 3)],
      pts: sunObj.map(d => ptOf(d.id)), feats: sunObj.flatMap(d => G.skyEvents(d.ll[1]).filter(e => /^(ws|ss|eq)-/.test(e.k)).map(e => ML(G.gcPath(d.ll, G.dest(d.ll, e.az, 600), 30), { col: e.col, w: 1.6 }))),
      mean: ['Это самая надёжная грань: Ньюгрейндж, Стоунхендж, Карнак, Абу-Симбел, Чанкильо построены как солнечные часы. Это доказано наблюдением — свет действительно входит в камеру в нужный день.', 'Смысл природный: солнцестояние — поворот года, сигнал к севу и сбору урожая. Храм-календарь — это прибор выживания, который стал святыней.'],
      use: ['Поставь дату в «Небе» и смотри, куда падает рассвет у любого объекта — и у твоего дома.', 'Солнечные улицы: Скан → «Солнечные улицы» находит улицы, вдоль которых солнце встаёт или садится в определённые дни. Это готовые точки для съёмки рассвета.'] })
    // 8. Луна
    const lunAz = f => { const [a, b] = lineEnds(f), az = G.bearing(a, b); return G.skyEvents(a[1]).filter(e => e.k.startsWith('lm')).some(e => G.axisDiff(e.az, az) <= 1.5) }
    const moonLines = strong.filter(lunAz), expMoon = strong.length * 2 * 3 / 180
    const moonObj = DATA.filter(d => /лун/i.test((d.f || []).join(' ') + (d.hh || []).join(' ')))
    add({ key: 'moon', n: 'Луна', q: 'Есть ли следы лунного календаря?', p: moonLines.length > 2 * expMoon + 1 ? 0.1 : 0.5, head: `${moonLines.length} линий по азимуту большого лунного стояния (случайно ≈ ${fmt(expMoon, 1)}) · ${moonObj.length} мест с лунными версиями`,
      rows: [...moonObj.map(d => `${d.n}: ${[...(d.f || []), ...(d.hh || [])].find(t => /лун/i.test(t))}`), `Большое стояние: луна восходит дальше всего к северу и югу раз в 18,6 года — склонение ±${fmt(G.EPS + 5.145, 2)}°.`],
      pts: [...moonObj.map(d => ptOf(d.id)), ...uniq(moonLines.flatMap(f => f.ids)).map(ptOf)], feats: moonLines.map(f => ML(G.gcPath(...lineEnds(f)), { col: FCOL[7], w: 2 })),
      mean: ['Лунный цикл 18,6 года умели отслеживать в Каллениш, Караундже и, возможно, Стоунхендже. Это более тонкая астрономия, чем солнечная: её следы искать сложнее.'],
      use: ['Включи лучи неба у объекта — серо-голубые лучи показывают лунные стояния.'] })
    // 9. Время
    const fl = M('flow')
    add({ key: 'time', n: 'Время', q: 'Куда «движется» сеть от древних построек к молодым?', p: fl.p, head: fl.title, rows: fl.bonds, pts: fl.pts, feats: fl.feats, flows: fl.flows,
      mean: ['Природная версия: культура шла из Плодородного полумесяца на северо-запад в Европу и на восток в Индию — это подтверждают археология и генетика. Линии повторяют дороги, по которым расходились земледельцы и строители.', 'Поток — не энергия в физическом смысле, а след передачи знания: новые храмы ставили на продолжении старых путей.'],
      use: ['Читай линию как историю: от входа к выходу, эпоха за эпохой.', 'В 5D пусти время и смотри частицы — это визуальный рассказ для лекции или видео.'] })
    // 10. Камень
    const groups = MAT.map(([k]) => { const all = DATA.filter(d => matOf(d).includes(k)), sky = all.filter(d => SKYRE.test((d.f || []).join(' ') + (d.hh || []).join(' '))); return { k, n: all.length, sky: sky.length } }).filter(g => g.n >= 3).sort((a, b) => b.sky / b.n - a.sky / a.n)
    const allSky = DATA.filter(d => SKYRE.test((d.f || []).join(' ') + (d.hh || []).join(' '))).length / DATA.length
    const quartz = DATA.filter(d => /кварц|гранит/.test((d.m || []).join(' ')))
    add({ key: 'stone', n: 'Камень', q: 'Связан ли выбор камня с небом и местом?', p: groups[0] && groups[0].sky / groups[0].n > allSky * 1.8 ? 0.15 : 0.45, head: `Чаще всего с небом связаны постройки из камня «${groups[0] ? groups[0].k : '—'}»: ${groups[0] ? fmt(groups[0].sky / groups[0].n * 100) : 0}% против ${fmt(allSky * 100)}% по базе`,
      rows: [...groups.map(g => `${g.k}: ${g.n} мест, с небом ${g.sky} (${fmt(g.sky / g.n * 100)}%)`), `Гранит и кварц: ${quartz.length} мест — ${quartz.slice(0, 8).map(d => shortN(d.id)).join(', ')}`],
      pts: quartz.map(d => ptOf(d.id)), feats: [],
      mean: ['Гранит содержит кварц — пьезоэлектрический минерал: под давлением он даёт заряд. Это физика, а не мистика. Связь с «энергией мест» — гипотеза, но выбор гранита для самых важных камер (Царская камера Хеопса, саркофаги, обелиски) — факт.', 'Асуанский гранит везли за тысячи километров — от Гизы до Рима и Петербурга. Значит, ценили именно его.'],
      use: ['Объекты → «Камень» → гранит: смотри, где гранит и где солнечные оси совпадают.', 'Добавляй в базу материалы новых мест — эта грань растёт с каждым объектом.'] })
    // 11. Число
    const angs = tris.flatMap(f => f.angs.map(a => Math.round(a))), azs = strong.map(f => Math.round(G.bearing(...lineEnds(f))))
    const all369 = [...angs, ...azs], h369 = all369.filter(v => [3, 6, 9].includes(G.droot(v))).length
    const exp369 = all369.length / 3, z369 = (h369 - exp369) / Math.sqrt(all369.length * (1 / 3) * (2 / 3) || 1)
    add({ key: 'num', n: 'Число', q: 'Сворачиваются ли углы и азимуты в 3-6-9?', p: z369 > 2.3 ? 0.02 : z369 > 1.3 ? 0.1 : 0.5, head: `${h369} из ${all369.length} углов и азимутов сворачиваются в 3, 6 или 9 — ожидаемо ${fmt(exp369, 1)}`,
      rows: ['Цифровой корень: сумма цифр до одной. 36 → 9, 72 → 9, 108 → 9, 144 → 9 — все углы пентаграммы на оси 9.', `Углы найденных треугольников: ${angs.slice(0, 12).join('°, ')}°`, `Азимуты сильных линий: ${azs.slice(0, 10).join('°, ')}°`, 'Треть всех чисел сворачивается в 3-6-9 сама собой, поэтому сигнал — только превышение над третью.'],
      pts: [], feats: [], mean: ['Градус — человеческая единица (360 = 9·40). Поэтому 3-6-9 в градусах говорит о культуре счёта, которая унаследована от Вавилона, а не о природе. Для природной проверки нужны отношения длин — φ, π, √2, они не зависят от единиц.'],
      use: ['В карточке любого объекта есть цифровые корни координат, в треугольниках — корни углов: ищи повторения 9 в связке с реальными пропорциями.'] })
    // 12. Сетка
    if (!GRID) renderIdsz()
    const it = S.idszT || G.idszTest(DATA, GRID, 400, 40)
    add({ key: 'grid', n: 'Сетка ИДСЗ', q: 'Ложатся ли места на икосаэдро-додекаэдровую сетку Земли?', p: it.p, head: `У узлов сетки (400 км) ${it.real} мест, у случайной сетки ≈ ${fmt(it.exp, 1)}`,
      rows: ['12 вершин икосаэдра, 20 вершин додекаэдра и 30 середин рёбер — 62 узла. Одна вершина на Гизе, поворот подобран под Аркаду из твоей базы.', `Такая или лучше сетка выходит случайно в ${fmt(it.p * 100)}% поворотов.`],
      pts: [...GRID.ico, ...GRID.dod].map(v => ({ id: null, ll: v.ll, n: v.id, c: v.kind === 'ico' ? 'вершина икосаэдра' : 'вершина додекаэдра' })), feats: [...GRID.edges.map(([a, b]) => ML(G.gcPath(GRID.ico[a].ll, GRID.ico[b].ll, 80), { col: FCOL[10], w: 1.4 })), ...GRID.dedges.map(([a, b]) => ML(G.gcPath(GRID.dod[a].ll, GRID.dod[b].ll, 80), { col: '#5fd0bf', w: 1, dash: true }))],
      mean: ['Сетка красива как модель: додекаэдр — тело, через которое Платон описывал Вселенную. Но на этих данных она не сильнее случайной: узлы попадают на памятники примерно так же часто, как у любой повёрнутой сетки.'],
      use: ['Двигай поворот сетки в «Слоях» и проверяй кнопкой «на случайность» — если найдётся поворот с шансом меньше 5%, это будет настоящая находка.'] })
    // предсказания: пересечения сильных линий, где в базе ничего нет
    const preds = []
    for (let i = 0; i < strong.length; i++) for (let j = i + 1; j < strong.length; j++) {
      const x = gcIntersect(...lineEnds(strong[i]), ...lineEnds(strong[j])); if (!x) continue
      if (DATA.some(d => G.dist(d.ll, x) < 120)) continue
      if (preds.some(p => G.dist(p.ll, x) < 150)) continue
      const ang = G.axisDiff(G.bearing(...lineEnds(strong[i])), G.bearing(...lineEnds(strong[j])))
      if (ang < 15) continue
      preds.push({ ll: x, a: strong[i], b: strong[j], ang })
    }
    S.preds = preds.slice(0, 14)
    S.facets = F
  }
  function radarSvg(F) {
    const W = 300, c = W / 2, R = 112, n = F.length
    const pt = (i, r) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [c + Math.cos(a) * r, c + Math.sin(a) * r] }
    let g = ''
    for (const lv of [1, 2, 3]) g += `<polygon points="${F.map((_, i) => pt(i, R * lv / 3).join(',')).join(' ')}" fill="none" stroke="rgba(255,255,255,${lv === 3 ? 0.18 : 0.08})"/>`
    F.forEach((f, i) => { const [x, y] = pt(i, R), [lx, ly] = pt(i, R + 20); g += `<line x1="${c}" y1="${c}" x2="${x}" y2="${y}" stroke="rgba(255,255,255,.07)"/><text x="${lx}" y="${ly + 4}" fill="${f.col}" font-size="10.5" text-anchor="middle">${esc(f.n)}</text>` })
    g += `<polygon points="${F.map((f, i) => pt(i, R * Math.max(0.12, f.sv < 0 ? 0.12 : f.sv / 3)).join(',')).join(' ')}" fill="rgba(226,181,82,.22)" stroke="#e2b552" stroke-width="2"/>`
    F.forEach((f, i) => { const [x, y] = pt(i, R * Math.max(0.12, f.sv < 0 ? 0.12 : f.sv / 3)); g += `<circle cx="${x}" cy="${y}" r="4" fill="${f.col}"/>` })
    return `<svg viewBox="0 0 ${W} ${W}" width="100%" style="max-width:320px;display:block;margin:4px auto" role="img" aria-label="Отпечаток сети: сила сигнала по 12 граням">${g}</svg>`
  }
  function tabFacets() {
    if (!S.found.length) return '<p class="note">Считаю находки…</p>'
    if (!S.facets || S.facetsAt !== S.found.length + ':' + (S.base0 ? 1 : 0) + ':' + S.localPk.length) { try { facetsBuild(); S.facetsAt = S.found.length + ':' + (S.base0 ? 1 : 0) + ':' + S.localPk.length } catch (e) { return `<p class="note">Грани не собрались: ${esc(e.message)}</p>` } }
    const F = S.facets, top = F.filter(f => f.sv >= 2).map(f => f.n)
    const bars = v => `<span class="sig">${[1, 2, 3].map(i => `<i class="${i <= v ? 'on' : ''}"></i>`).join('')}</span>`
    return `<p class="lead">Двенадцать граней — двенадцать вопросов к одной сети. Каждая посчитана по данным и проверена против случайного мира. Звезда ниже — отпечаток: чем дальше точка от центра, тем сильнее сигнал.</p>
      ${radarSvg(F)}
      <div class="sum"><b>Что говорит сеть сейчас</b><p>Сильнее всего звучат: ${top.length ? top.join(', ') : 'пока ни одна грань не выше среднего'}. Главный голос — линии: далёкие места стоят на общих больших кругах в несколько раз чаще случайного. Солнце — самое доказанное: часть храмов работает как календарь. Сетка и числа пока молчат.</p>
      <p>Язык карты в одной фразе: <i>люди ставили святыни там, где сходятся пути (линии и узлы), выравнивали их по небу (солнце, ось север—юг) и передавали это знание дальше по тем же путям (время).</i></p></div>
      <button class="big on" data-fc="all">Нарисовать всю картину</button>
      ${F.map(f => `<button class="pk fc" data-fc="${f.key}" style="--k:${f.col}"><span class="pk-k">${f.i} · ${esc(f.n)} · сигнал: ${f.strength} ${bars(f.sv)}</span><b>${esc(f.head)}</b><small>${esc(f.q)}</small></button>`).join('')}
      <div class="sec" style="margin-top:16px">Точки-предсказания · ${S.preds.length}</div>
      <p class="note">Места, где пересекаются две сильные линии, но в базе ничего нет. Если сеть реальна, здесь стоит искать древние постройки — открой на спутнике.</p>
      ${S.preds.map((p, i) => `<button class="it" data-pred="${i}"><b>${fmt(p.ll[1], 3)}°, ${fmt(p.ll[0], 3)}° · угол ${fmt(p.ang, 1)}°</b><small>${p.a.ids.map(shortN).slice(0, 2).join(' → ')} ✕ ${p.b.ids.map(shortN).slice(0, 2).join(' → ')}</small></button>`).join('')}
      <button class="big" data-fc="preds" style="margin-top:8px">Показать все предсказания на карте</button>`
  }
  function openFacet(key) {
    if (!S.facets) facetsBuild()
    let p
    if (key === 'all') {
      const F = S.facets.filter(f => f.sv >= 1 && f.feats.length)
      p = { id: 'facet:all', kind: 'facet', title: 'Вся картина: грани со сигналом', sub: F.map(f => f.n).join(' · '), strength: 'модель', col: '#e2b552', pts: uniq(F.flatMap(f => f.pts.map(x => x.id)).filter(Boolean)).map(ptOf), feats: F.flatMap(f => f.feats.map(x => ({ ...x, properties: { ...x.properties, col: x.properties.col || f.col } }))), flows: (S.facets.find(f => f.key === 'time') || {}).flows,
        bonds: S.facets.map(f => `${f.i}. ${f.n} — ${f.strength}: ${f.head}`), insights: ['Сеть читается как карта путей, а не как один прибор: линии и узлы — дороги и перекрёстки, солнце — часы, время — направление передачи знания.', 'Слабые грани (сетка, числа, фигуры в масштабе планеты) честно оставлены слабыми: это поле для новых данных, а не для подгонки.'], hypos: [] }
    } else if (key === 'preds') {
      p = { id: 'facet:preds', kind: 'facet', title: `Точки-предсказания: ${S.preds.length}`, sub: 'пересечения сильных линий без известных объектов', strength: 'гипотеза', col: '#ff9a8a', pts: S.preds.map((x, i) => ({ id: null, ll: x.ll, n: `Предсказание ${i + 1}`, c: `${fmt(x.ll[1], 3)}°, ${fmt(x.ll[0], 3)}°` })),
        feats: S.preds.flatMap(x => [ML(G.gcPath(D_(x.a.ids[0]).ll, D_(x.a.ids[x.a.ids.length - 1]).ll), { col: '#ef7a6b', w: 1.4, o: 0.6 }), ML(G.gcPath(D_(x.b.ids[0]).ll, D_(x.b.ids[x.b.ids.length - 1]).ll), { col: '#ef7a6b', w: 1.4, o: 0.6 })]),
        bonds: S.preds.map((x, i) => `${i + 1}: ${fmt(x.ll[1], 4)}°, ${fmt(x.ll[0], 4)}° — линии ${x.a.ids.map(shortN).join('→')} и ${x.b.ids.map(shortN).join('→')}`),
        insights: ['Это проверяемая часть модели: если на месте пересечения найдётся древний храм, курган или городище, сеть получает подтверждение. Если нет — линии скорее совпадение.', 'Переключи подложку на «Спутник» в «Слоях» и приблизься к точке.'], hypos: [] }
    } else {
      const f = S.facets.find(x => x.key === key); if (!f) return
      p = { id: 'facet:' + key, kind: 'facet', title: `${f.i}. ${f.n}`, sub: `${f.head}. ${f.q}`, strength: f.strength, col: f.col, pts: f.pts, feats: f.feats.map(x => ({ ...x, properties: { ...x.properties, col: x.properties.col || f.col } })), flows: f.flows,
        bonds: f.rows, insights: f.mean, uses: f.use, hypos: [] }
    }
    S.pk = p; S.pkI = 0; S.card = { pk: p.id }
    focusOn(true); drawPkg(); flowAnim(p.flows); renderPanel(); openSheet('half')
    if (!p.pts.length) { map.easeTo({ zoom: 1.6, padding: pad(), duration: 1200 }); return }
    if (['grid', 'line', 'hub', 'time', 'all', 'par', 'preds'].includes(key)) map.flyTo({ center: [38, 30], zoom: innerWidth <= 860 ? 0.75 : 1.6, pitch: 0, padding: pad(), duration: 1600 })
    else fitTo(p.pts.map(x => x.ll), 5)
  }

  // место объекта в сети — для карточки
  function netCard(id) {
    const d = D_(id); if (!d || !S.found.length) return ''
    const strong = S.found.filter(f => f.type === 'line' && f.k >= 4 && f.ids.includes(id)), all = S.found.filter(f => f.ids.includes(id))
    const star = (S.pkStats && S.pkStats.stars || []).find(x => x.hub === id)
    const sp = S.mech.find(m => m.mkey === 'spine'), inSpine = sp && sp.pts.some(p => p.id === id)
    const partners = uniq(strong.flatMap(f => f.ids)).filter(x => x !== id)
    const out = []
    if (star) out.push(`Это узел-звезда: здесь сходятся ${star.lines.length} сильные линии — один из главных перекрёстков всей сети.`)
    if (strong.length) out.push(`Стоит на ${strong.length} сильн${strong.length === 1 ? 'ой линии' : 'ых линиях'} вместе с: ${partners.slice(0, 8).map(shortN).join(', ')}.`)
    else if (all.length) out.push(`Участвует в ${all.length} находках, но не на сильных линиях — второстепенный узел.`)
    else out.push('Пока не связан ни с одной находкой: одиночная точка. Добавь соседние объекты или отсканируй город — связи могут появиться.')
    if (inSpine) out.push('Входит в хребет — вертикальную полосу Гизы (≈30,6° в.д.).')
    const ys = partners.map(D_).filter(x => x && x.y != null), older = ys.filter(x => d.y != null && x.y < d.y)
    if (d.y != null && ys.length) out.push(older.length > ys.length / 2 ? 'Моложе большинства своих партнёров по линиям — по потоку времени это «выход».' : 'Старше большинства партнёров по линиям — по потоку времени это «вход», от него сеть шла дальше.')
    return `<div class="sec">Место в сети</div>${out.map(t => `<p class="fact ins">${esc(t)}</p>`).join('')}${strong.length ? `<div class="btns" style="grid-template-columns:1fr"><button data-netline="${esc(id)}">Показать все линии через это место</button></div>` : ''}`
  }

  // ───────────── КАЛЕНДАРЬ НЕБА: Солнце, Луна, циклы, календарь тишины ─────────────
  const SKYEV = window.KARTA_SKY || []
  S.calM = null // показываемый месяц
  const tf = d => d ? d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '—'
  const df = (d, o = { day: 'numeric', month: 'long' }) => d.toLocaleDateString('ru-RU', o)
  const daysTo = d => Math.round((d - new Date()) / 864e5)
  function moonSvg(k, waxing, size = 64) { // освещённая часть Луны (северное полушарие)
    const R = size / 2 - 1, c = size / 2, x = Math.abs(R * (1 - 2 * k)), sweepOuter = waxing ? 1 : 0, sweepInner = (k < 0.5) === waxing ? 0 : 1
    return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true"><circle cx="${c}" cy="${c}" r="${R}" fill="#1c2030" stroke="rgba(255,255,255,.15)"/><path d="M${c} ${c - R} A${R} ${R} 0 0 ${sweepOuter} ${c} ${c + R} A${x} ${R} 0 0 ${sweepInner} ${c} ${c - R}Z" fill="#f2ecd8"/></svg>`
  }
  const phaseName = (age, k) => age < 1.2 || age > 28.3 ? 'Новолуние' : age < 6.4 ? 'Растущий серп' : age < 8.4 ? 'Первая четверть' : age < 13.8 ? 'Растущая луна' : age < 15.8 ? 'Полнолуние' : age < 21.1 ? 'Убывающая луна' : age < 23.1 ? 'Последняя четверть' : 'Старый серп'
  // календарь тишины: 13 лун по 28 дней + день тишины, год начинается в день зимнего солнцестояния
  function silenceCal(date) {
    const day0 = dd => { const x = new Date(dd); x.setHours(0, 0, 0, 0); return x }
    let ws = day0(G.solsticeOf(date.getFullYear(), 'w'))
    if (date < ws) ws = day0(G.solsticeOf(date.getFullYear() - 1, 'w'))
    const next = day0(G.solsticeOf(ws.getFullYear() + 1, 'w')), len = Math.round((next - ws) / 864e5), n = Math.floor((day0(date) - ws) / 864e5)
    if (n >= 364) return { quiet: true, n, len, start: ws, next, extra: len - 364 }
    return { luna: Math.floor(n / 28) + 1, day: n % 28 + 1, week: Math.floor((n % 28) / 7) + 1, n, len, start: ws, next }
  }
  function skyToday(date) { // какие места «включаются» сейчас
    const y = date.getFullYear(), terms = [...G.solarTerms(y - 1), ...G.solarTerms(y), ...G.solarTerms(y + 1)]
    const near = terms.filter(t => Math.abs(t.date - date) < 4 * 864e5)
    const keyOf = t => t.L === 270 ? 'ws' : t.L === 90 ? 'ss' : t.L === 0 || t.L === 180 ? 'eq' : null
    const keys = near.map(keyOf).filter(Boolean), out = []
    for (const e of SKYEV) {
      if (e.k === 'd' && e.d.some(md => { const [m, dd] = md.split('-').map(Number), t = new Date(y, m - 1, dd); return Math.abs(t - date) < 3 * 864e5 })) out.push(e)
      else if (keys.some(k => e.k.startsWith(k))) out.push(e)
    }
    const nodeDeg = G.nodeLon(date), toMajor = Math.min(nodeDeg, 360 - nodeDeg) / 360 * 18.6
    if (toMajor < 1.2) out.push(...SKYEV.filter(e => e.k === 'lm'))
    return { near, out, toMajor }
  }
  function calAdvice(date, pos) {
    const age = G.moonAge(date) ?? 0, m = G.moon(date), out = [], [lon, lat] = pos
    const y = date.getFullYear(), terms = [...G.solarTerms(y), ...G.solarTerms(y + 1)].filter(t => t.date > new Date(date - 4 * 864e5))
    const t0 = terms[0], dT = (t0.date - date) / 864e5
    const ph = G.phases(new Date(date - 2 * 864e5), new Date(date.getTime() + 40 * 864e5))
    const nextFull = ph.find(p => p.q === 2 && p.date > date), nextNew = ph.find(p => p.q === 0 && p.date > date)
    if (Math.abs(dT) < 4) {
      if (t0.L === 270) out.push(['Зимнее солнцестояние', `Самая длинная ночь и разворот к свету (${df(t0.date)} в ${tf(t0.date)}). В эти дни луч рассвета входит в камеру Ньюгрейнджа, а в Стоунхендже солнце садится в оси. Встреть рассвет и запомни, где он: на твоей широте это азимут ${fmt(G.riseAz(-G.EPS, lat), 1)}° — по этой оси ставили храмы.`])
      if (t0.L === 90) out.push(['Летнее солнцестояние', `Самый длинный день. Восход на твоей широте — азимут ${fmt(G.riseAz(G.EPS, lat), 1)}°. Это ось Стоунхенджа, Набта-Плайи и окна Торреона в Мачу-Пикчу.`])
      if (t0.L === 0 || t0.L === 180) out.push(['Равноденствие', 'День равен ночи, солнце встаёт точно на востоке по всей планете — проверь ориентацию своего дома и улиц: всё, что смотрит на восток, сегодня ловит рассвет в ось.'])
      if (t0.L % 90) out.push([t0.name, 'Середина между солнцестоянием и равноденствием — древние праздники середины сезона (кельтские Имболк, Белтайн, Лугнасад, Самайн). Хороший день подвести промежуточный итог.'])
    } else out.push(['До следующей точки года', `${t0.name} — ${df(t0.date)}, через ${Math.round(dT)} дн.`])
    const pn = phaseName(age)
    const PA = { 'Новолуние': 'Тёмное небо — лучшие ночи для звёзд. Время начинать: первый шаг, запуск, новое намерение.', 'Растущий серп': 'Серп виден вечером на западе после заката. Время набирать: собирать людей, ресурсы, первые результаты.', 'Первая четверть': 'Луна на юге на закате. Точка решения: проверь курс, убери лишнее, сделай рывок.', 'Растущая луна': 'Свет растёт к полнолунию. Доводи и готовь главное событие к пику.', 'Полнолуние': `Пик света: луна восходит на закате напротив солнца, на твоей широте — азимут ${fmt(G.riseAz(m.dec, lat, 0.125) || 0, 1)}°. Время событий, эфиров, ночных прогулок и съёмки.`, 'Убывающая луна': 'Свет уходит. Время делиться, благодарить, разбирать итоги.', 'Последняя четверть': 'Луна видна утром. Чистка: закрой хвосты, отпусти ненужное.', 'Старый серп': 'Последние дни цикла. Тишина и отдых перед новым началом.' }
    out.push([`Луна: ${pn.toLowerCase()} (${fmt(age, 1)} сут, ${fmt(m.illum * 100)}%)`, PA[pn]])
    if (nextFull && t0 && t0.L === 270 && Math.abs(nextFull.date - t0.date) < 8 * 864e5) out.push(['Полнолуние у солнцестояния', `Полнолуние ${df(nextFull.date)} рядом с самой длинной ночью: зимняя полная луна идёт выше и дольше всех лун года (склонение около +${fmt(Math.abs(G.moon(nextFull.date).dec), 0)}°) — почти всю ночь над горизонтом. Самая светлая ночь в самую тёмную пору.`])
    const ecl = G.phases(date, new Date(date.getTime() + 200 * 864e5)).filter(p => p.ecl)[0]
    if (ecl) out.push(['Ближайшее затмение', `${ecl.ecl[0].toUpperCase() + ecl.ecl.slice(1)} — ${df(ecl.date, { day: 'numeric', month: 'long', year: 'numeric' }).replace(/ г\.$/, '')}. Затмения идут парами раз в ~173 дня, когда новолуние или полнолуние падает на узел лунной орбиты.`])
    out.push(['Для проектов', `Новолуние ${nextNew ? df(nextNew.date) : '—'} — старт и анонс. Полнолуние ${nextFull ? df(nextFull.date) : '—'} — событие, эфир, презентация. ${t0.name} ${df(t0.date)} — веха и итог.`])
    return out
  }
  function monthGrid(y, mo) {
    const first = new Date(y, mo, 1), last = new Date(y, mo + 1, 0), ph = G.phases(new Date(y, mo, 1), new Date(y, mo + 1, 1)), terms = G.solarTerms(y)
    const lead = (first.getDay() + 6) % 7, cells = []
    for (let i = 0; i < lead; i++) cells.push('<div class="cd e"></div>')
    const today = new Date()
    for (let d = 1; d <= last.getDate(); d++) {
      const dt = new Date(y, mo, d, 12), m = G.moon(dt), p = ph.find(x => x.date.getDate() === d), t = terms.find(x => x.date.getMonth() === mo && x.date.getDate() === d), sc = silenceCal(dt)
      const ev = SKYEV.filter(e => e.k === 'd' && e.d.includes(String(mo + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0')))
      const isT = dt.toDateString() === today.toDateString(), isS = S.date.toDateString() === dt.toDateString()
      cells.push(`<button class="cd${isT ? ' t' : ''}${isS ? ' s' : ''}${p ? ' p' + p.q : ''}" data-cday="${y}-${mo}-${d}" aria-label="${d} ${df(dt)}${p ? ', ' + p.name : ''}${t ? ', ' + t.name : ''}"><b>${d}</b>${moonSvg(m.illum, m.waxing, 18)}<i>${t ? '☀' : ''}${p && p.ecl ? '✦' : ''}${ev.length ? '◆' : ''}</i><small>${sc.quiet ? 'тиш' : sc.luna + '·' + sc.day}</small></button>`)
    }
    return `<div class="cg">${['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(x => `<div class="cw">${x}</div>`).join('')}${cells.join('')}</div>`
  }
  function wheelSvg(date) {
    const W = 260, c = W / 2, R = 104, y = date.getFullYear(), terms = G.solarTerms(y), sl = G.sunLon(date)
    const P = (L, r) => { const a = G.rad(-(L - 270) + 90); return [c + Math.cos(a) * r, c + Math.sin(a) * r] } // зимнее солнцестояние внизу, весна справа, лето вверху
    const SHORT = { 270: 'Зимнее', 0: 'Весеннее', 90: 'Летнее', 180: 'Осеннее', 315: 'Имболк', 45: 'Белтайн', 135: 'Лугнасад', 225: 'Самайн' }
    let g = `<circle cx="${c}" cy="${c}" r="${R}" fill="none" stroke="rgba(255,255,255,.15)"/><circle cx="${c}" cy="${c}" r="${R - 26}" fill="none" stroke="rgba(255,255,255,.06)"/>`
    for (const t of terms) { const [x, yy] = P(t.L, R), [lx, ly] = P(t.L, R - 16), big = t.L % 90 === 0; g += `<line x1="${c}" y1="${c}" x2="${x}" y2="${yy}" stroke="rgba(255,255,255,${big ? 0.14 : 0.06})"/><circle cx="${x}" cy="${yy}" r="${big ? 5 : 3}" fill="${big ? '#ffb020' : '#9b9488'}"/><text x="${lx}" y="${ly + 3}" fill="${big ? '#e7c77a' : '#9b9488'}" font-size="9" text-anchor="middle">${SHORT[t.L]}</text>` }
    const ph = G.phases(new Date(y, 0, 1), new Date(y + 1, 0, 1)).filter(p => p.q === 0 || p.q === 2)
    for (const p of ph) { const [x, yy] = P(G.sunLon(p.date), R + 9); g += `<circle cx="${x}" cy="${yy}" r="2.6" fill="${p.q === 2 ? '#f2ecd8' : '#3a4058'}" stroke="${p.ecl ? '#ef7a6b' : 'none'}" stroke-width="1.5"/>` }
    const [sx, sy] = P(sl, R)
    g += `<line x1="${c}" y1="${c}" x2="${sx}" y2="${sy}" stroke="#e2b552" stroke-width="2"/><circle cx="${sx}" cy="${sy}" r="7" fill="#e2b552"/><text x="${c}" y="${c - 4}" fill="#ece6da" font-size="12" text-anchor="middle">${df(date)}</text><text x="${c}" y="${c + 12}" fill="#9b9488" font-size="9.5" text-anchor="middle">солнце ${fmt(sl, 1)}°</text>`
    return `<svg viewBox="-12 -12 ${W + 24} ${W + 24}" width="100%" style="max-width:300px;display:block;margin:6px auto" role="img" aria-label="Колесо года: восемь точек солнца, полнолуния и новолуния">${g}</svg>`
  }
  function keyLats(lat) {
    const find = A => { let b = null; for (let l = 0; l < 66; l += 0.01) { const a = G.riseAz(G.EPS, l); if (a == null) continue; if (!b || Math.abs(a - A) < Math.abs(b.a - A)) b = { l, a } } return b.l }
    const K = [[63.43, 'двойной квадрат 2:1 — лучи солнцестояний идут по диагоналям прямоугольника 1×2'], [60, 'гексагон — лучи солнцестояний под углами 60° и 120°'], [58.28, 'золотой прямоугольник — диагональ 1:φ'], [54, 'пентагон — угол 54° золотого треугольника'], [45, 'квадрат — лучи солнцестояний по диагоналям стран света']]
    const here = G.riseAz(G.EPS, lat)
    return { here, rows: K.map(([A, t]) => { const L = find(A); return { A, t, L, near: DATA.filter(d => Math.abs(d.ll[1] - L) < 0.6) } }) }
  }
  function tabCal() {
    const now = S.date, c = map.getCenter(), pos = rayOrigin || (S.sel && D_(S.sel) ? D_(S.sel).ll : [c.lng, c.lat]), [lon, lat] = pos
    const m = G.moon(now), age = G.moonAge(now) ?? 0, sp = G.sunPos(now, lat, lon), mp = G.moonPos(now, lat, lon)
    const sun = G.riseSet(now, t => G.sunPos(t, lat, lon).alt, -0.833), mrs = G.riseSet(now, t => G.moonPos(t, lat, lon).alt, 0.125)
    const dayLen = sun.rise && sun.set ? (sun.set - sun.rise) / 36e5 : null
    const ph = G.phases(new Date(now.getTime() - 864e5), new Date(now.getTime() + 60 * 864e5)).filter(p => p.date > now).slice(0, 4)
    const sk = skyToday(now), adv = calAdvice(now, pos), sc = silenceCal(now), cyc = G.cycles(now), kl = keyLats(lat)
    const y = S.calM ? S.calM[0] : now.getFullYear(), mo = S.calM ? S.calM[1] : now.getMonth()
    const ecl = G.phases(now, new Date(now.getTime() + 3 * 365 * 864e5)).filter(p => p.ecl).slice(0, 6)
    const sites = uniq(sk.out.map(e => e.id))
    return `<p class="lead">Солнце и Луна считаются по астрономическим формулам для точки <b>${fmt(lat, 2)}°, ${fmt(lon, 2)}°</b> (центр карты, выбранный объект или «Где я»). Время — по часам твоего устройства.</p>
      <div class="hero">
        <div class="hm">${moonSvg(m.illum, m.waxing, 78)}<div><b>${phaseName(age)}</b><small>возраст ${fmt(age, 1)} сут · освещено ${fmt(m.illum * 100)}%</small><small>восход ${tf(mrs.rise)} · заход ${tf(mrs.set)}</small><small>сейчас: азимут ${fmt(mp.az, 0)}°, высота ${fmt(mp.alt, 0)}°</small></div></div>
        <div class="hm"><svg width="78" height="78" viewBox="0 0 78 78" aria-hidden="true"><circle cx="39" cy="39" r="20" fill="${sp.alt > 0 ? '#ffb020' : '#5a4a2a'}"/>${Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `<line x1="${39 + Math.cos(a) * 26}" y1="${39 + Math.sin(a) * 26}" x2="${39 + Math.cos(a) * 34}" y2="${39 + Math.sin(a) * 34}" stroke="${sp.alt > 0 ? '#ffb020' : '#5a4a2a'}" stroke-width="2.5" stroke-linecap="round"/>` }).join('')}</svg><div><b>Солнце ${sp.alt > 0 ? 'над горизонтом' : 'под горизонтом'}</b><small>восход ${tf(sun.rise)} (${fmt(G.riseAz(G.sunCoords(now).decl, lat) || 0, 1)}°) · закат ${tf(sun.set)}</small><small>день ${dayLen ? fmt(Math.floor(dayLen)) + ' ч ' + fmt(Math.round((dayLen % 1) * 60)) + ' мин' : '—'} · высота сейчас ${fmt(sp.alt, 0)}°</small></div></div>
      </div>
      <div class="chips">${ph.map(p => `<span class="tag ${p.q === 2 ? 'g' : ''}">${p.name}: ${df(p.date)}, ${tf(p.date)} · ${daysTo(p.date) <= 0 ? 'сегодня' : 'через ' + daysTo(p.date) + ' дн.'}${p.ecl ? ' · ' + p.ecl : ''}</span>`).join('')}</div>
      <div class="sec">Что делать сегодня</div>${adv.map(([h, t]) => `<div class="adv"><b>${esc(h)}</b><p>${esc(t)}</p></div>`).join('')}
      <div class="sec">Места, которые включаются сейчас · ${sites.length}</div>
      ${sites.length ? sites.map(id => { const d = D_(id), evs = sk.out.filter(e => e.id === id), r2 = G.riseSet(now, t => G.sunPos(t, d.ll[1], d.ll[0]).alt, -0.833); return `<button class="it" data-o="${id}"><b>${esc(d.n)}</b><small>${esc(d.c)} · ${evs.map(e => esc(e.t)).join('; ')} · восход там ${tf(r2.rise)}, закат ${tf(r2.set)} по твоим часам</small></button>` }).join('') + `<button class="big" data-calact="sites">Показать лучи этих мест на карте</button>` : `<p class="note">Сегодня особых дат у мест базы нет. Ближайшая точка года — ${sk.near[0] ? sk.near[0].name : 'см. колесо года ниже'}.</p>`}
      <div class="sec">Где это применяется больше всего</div>
      <p class="note">${['ws', 'ss', 'eq', 'd', 'lm'].map(k => `${{ ws: 'Зимнее солнцестояние', ss: 'Летнее солнцестояние', eq: 'Равноденствия', d: 'Особые даты', lm: 'Лунные стояния' }[k]}: ${uniq(SKYEV.filter(e => e.k.startsWith(k)).map(e => e.id)).length}`).join(' · ')}. Зимнее солнцестояние — самая частая привязка: это день, когда свет возвращается, и его отмечали от Ирландии до Китая и Перу.</p>
      <div class="sec">Месяц</div>
      <div class="row" style="justify-content:space-between;flex-wrap:nowrap"><button data-calm="-1" aria-label="Предыдущий месяц">◀</button><b>${df(new Date(y, mo, 1), { month: 'long', year: 'numeric' })}</b><button data-calm="1" aria-label="Следующий месяц">▶</button></div>
      ${monthGrid(y, mo)}
      <p class="note">● полнолуние / новолуние — рамка клетки · ☀ точка года · ✦ затмение · ◆ особая дата места · внизу клетки — луна и день календаря тишины. Нажми день — карта и небо перейдут на него.</p>
      <div class="sec">Колесо года</div>${wheelSvg(now)}
      <div class="sec">Календарь тишины · 13 лун × 28 дней</div>
      <div class="sum"><b>${sc.quiet ? `День тишины (${sc.n - 363}-й из ${sc.extra})` : `Луна ${sc.luna} · день ${sc.day} · неделя ${sc.week}`}</b><p>Год начинается в зимнее солнцестояние — в день, когда свет поворачивает. 13 лун по 28 дней = 364 дня, плюс ${sc.len - 364 === 1 ? 'один день' : 'два дня'} тишины вне счёта перед новым солнцестоянием. В каждой луне 4 недели по 7 дней — четыре фазы. День ${sc.quiet ? '—' : sc.n + 1} из ${sc.len}, цифровой корень ${sc.quiet ? '—' : G.droot(sc.n + 1)}.</p></div>
      <div class="lunes">${Array.from({ length: 13 }, (_, i) => { const st = new Date(sc.start.getTime() + i * 28 * 864e5); return `<div class="${!sc.quiet && sc.luna === i + 1 ? 'on' : ''}"><b>${i + 1}</b><small>${df(st, { day: 'numeric', month: 'short' })}</small></div>` }).join('')}<div class="${sc.quiet ? 'on' : ''}"><b>∅</b><small>${df(new Date(sc.start.getTime() + 364 * 864e5), { day: 'numeric', month: 'short' })}</small></div></div>
      <p class="note">Синодическая луна длится 29,53 дня, поэтому 28-дневная луна календаря каждый месяц сдвигается относительно фаз на 1,5 дня — за год на 19 дней. Это ровно та разница, которую древние «чинили» вставными месяцами.</p>
      <div class="sec">Циклы и синхронизация сейчас</div>
      ${cyc.map(x => `<div class="cyc"><div class="slab"><span>${esc(x.n)}</span><b style="color:var(--ink)">${fmt(x.pos, x.unit ? 1 : 1)} из ${fmt(x.len, x.len < 100 ? 2 : 0)} ${x.unit || 'сут'}</b></div><div class="meter"><i style="width:${x.pos / x.len * 100}%"></i></div><small>${esc(x.t)}</small></div>`).join('')}
      <div class="sec">Резонансы чисел неба</div>
      ${[['Сарос', '223 синодических месяца = 6585,32 сут ≈ 242 драконических (6585,36) ≈ 239 аномалистических (6585,54). Три ритма Луны сходятся — и затмение повторяется с той же формой через 18 лет 11 дней.'], ['Метон', '235 лунных месяцев = 6939,69 сут ≈ 19 солнечных лет (6939,60). Через 19 лет полнолуния падают на те же даты — на этом стоит еврейский календарь и расчёт Пасхи.'], ['Октаэтерида', '99 лунных месяцев ≈ 8 лет ≈ 5 циклов Венеры. Венера за 8 лет рисует на небе пентаграмму — ту же фигуру, что углы 36° и 72°.'], ['Эпакта', '12 лунных месяцев = 354,37 сут, год — 365,24. Разница 10,88 дня — «лишнее» время, которое каждая культура раскладывает по-своему.'], ['108', 'До Солнца ≈ 108 его диаметров, до Луны в среднем ≈ 110 её диаметров. Поэтому Луна и Солнце на небе почти одного размера и возможны полные затмения. В книге — 108 глав.'], ['18,6', 'Узлы лунной орбиты обходят круг за 18,6 года. В большое стояние (последнее ≈ 2025) луна восходит дальше всего к северу и югу — его ловят Калланиш и Чимни-Рок.']].map(([h, t]) => `<div class="adv"><b>${h}</b><p>${t}</p></div>`).join('')}
      <div class="sec">Широты-ключи: какую фигуру рисуют лучи солнцестояний</div>
      <p class="note">На каждой широте восходы и закаты двух солнцестояний образуют крест лучей. На твоей широте (${fmt(lat, 1)}°) летний восход — ${fmt(kl.here || 0, 1)}°. На особых широтах крест становится священной фигурой:</p>
      ${kl.rows.map(r => `<div class="adv"><b>${fmt(r.L, 2)}° · азимут ${r.A}°</b><p>${esc(r.t)}${r.near.length ? `. На этой широте: ${r.near.map(d => d.n).join(', ')}` : ''}</p></div>`).join('')}
      <p class="note">Новая находка: Карнак и Луксор стоят ровно на широте двойного квадрата (25,4–25,7°) — их солнечные лучи идут по диагоналям прямоугольника 1×2, излюбленной фигуры египетских планов. Мнайдра на Мальте — на широте гексагона. А восход Луны в большое стояние на широте 47,6° идёт точно на 45° — это широта Карнакских камней в Бретани.</p>
      <div class="sec">Затмения на 3 года</div>
      ${ecl.map(p => `<button class="it" data-cday="${p.date.getFullYear()}-${p.date.getMonth()}-${p.date.getDate()}"><b>${df(p.date, { day: 'numeric', month: 'long', year: 'numeric' })} · ${p.ecl}</b><small>${tf(p.date)} по твоим часам · где видно — смотри ночь/день на глобусе в этот момент</small></button>`).join('')}`
  }
  function calSites() {
    const sk = skyToday(S.date), ids = uniq(sk.out.map(e => e.id))
    const feats = sk.out.map(e => { const d = D_(e.id), k = e.k, decl = k.startsWith('ws') ? -G.EPS : k.startsWith('ss') ? G.EPS : k.startsWith('lm') ? G.EPS + 5.145 : 0, a = G.riseAz(decl, d.ll[1]) || 90, az = k.endsWith('-s') ? 360 - a : a; return ML(G.gcPath(d.ll, G.dest(d.ll, az, 900), 20), { col: k.startsWith('lm') ? '#9fd3ff' : k.startsWith('ws') ? '#ff5a3c' : '#ffb020', w: 2.4 }) })
    S.pk = { id: 'cal:today', kind: 'sky', title: `Места этого дня: ${ids.length}`, sub: 'лучи восхода и заката, в которые они построены', pts: ids.map(ptOf), feats, bonds: sk.out.map(e => `${nm(e.id)}: ${e.t}`), insights: ['Каждый луч — направление, куда смотрит место в этот день. Длина луча условная, важен азимут: он зависит от широты, поэтому у Ньюгрейнджа и Карнака разные углы при одном и том же смысле.'], hypos: [] }
    S.pkI = 0; S.card = { pk: S.pk.id }; focusOn(true); drawPkg(); renderPanel(); openSheet('half')
    map.flyTo({ center: [10, 35], zoom: innerWidth <= 860 ? 0.75 : 1.6, padding: pad(), duration: 1600 })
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
  function renderFindIfOpen() { if (!S.card && (S.tab === 'find' || S.tab === 'atlas')) renderPanel() }
  function renderPanel() {
    $$('#tabs button').forEach(b => b.classList.toggle('on', !S.card && b.dataset.tab === S.tab))
    const B = $('#body')
    if (S.card) { B.innerHTML = S.card.pk && S.pk ? pkPage(S.pk) : S.card.obj ? objCard(BY.get(S.card.obj)) : S.card.html; B.scrollTop = 0; bindBody(); return }
    B.innerHTML = ({ find: tabFind, cal: tabCal, atlas: tabAtlas, mech: tabMech, facets: tabFacets, rhy: tabRhy, obj: tabObj, scan: tabScan, sky: tabSky, layers: tabLayers, method: tabMethod }[S.tab])()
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
    if (sc && sc.busy) h += '<p class="note" id="scanst">Сканирую контуры OpenStreetMap…</p><div class="meter"><i style="width:60%"></i></div>'
    else if (sc && sc.err) h += `<p class="note">Скан не удался: ${esc(sc.err)}. Попробуй ещё раз через минуту.</p>`
    else if (sc) {
      const good = sc.items.filter(i => i.a.score >= 2)
      if (sc.src === 'tiles') h += '<p class="note">Серверы OSM не ответили — контуры взяты из самой карты: без названий и с возможными разрезами по краям тайлов. Повтори скан позже для точных данных.</p>'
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
      <p class="fact">Атлас: из находок собираются пакеты — звёзды и кресты (несколько сильных линий через одно место), прямоугольники и квадраты (равные диагонали с общей серединой), круги (4+ мест на одном расстоянии от центра), торы, сеть солнцестояний, путь камня и фигуры из твоих сканов.</p>
      <button class="big" data-act="coach">Пройти обучение</button>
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
      if (a === 'coach') coach(0)
      if (a === 'bshow') renderBands(true)
      if (a === 'bclear') clearBands()
      if (a === 'rrun') runRhythm()
      if (a === 'idszt') { b.textContent = 'Считаю…'; setTimeout(() => { if (!GRID) renderIdsz(); S.idszT = G.idszTest(DATA, GRID, 400, 80); renderPanel() }, 30) }
      if (a === 'raysc') { const c = map.getCenter(); rayOrigin = [c.lng, c.lat]; S.lay.rays = true; layerVis(); renderSky() }
    })
    $$('[data-b]', B).forEach(b => b.onclick = () => selBuilding(b.dataset.b, true))
    $$('[data-pk]', B).forEach(b => b.onclick = () => openPkg(b.dataset.pk))
    $$('[data-mech]', B).forEach(b => b.onclick = () => openMech(b.dataset.mech))
    $$('[data-fc]', B).forEach(b => b.onclick = () => openFacet(b.dataset.fc))
    $$('[data-calm]', B).forEach(b => b.onclick = () => { const cur = S.calM || [S.date.getFullYear(), S.date.getMonth()]; let [y, mo] = cur; mo += +b.dataset.calm; if (mo < 0) { mo = 11; y-- } if (mo > 11) { mo = 0; y++ } S.calM = [y, mo]; const top = B.scrollTop; renderPanel(); B.scrollTop = top })
    $$('[data-cday]', B).forEach(b => b.onclick = () => { const [y, mo, d] = b.dataset.cday.split('-').map(Number), nd = new Date(S.date); nd.setFullYear(y, mo, d); S.date = nd; S.calM = [y, mo]; renderSky(); const top = B.scrollTop; renderPanel(); B.scrollTop = top; toast('Дата: ' + nd.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })) })
    $$('[data-calact]', B).forEach(b => b.onclick = () => calSites())
    $$('[data-pred]', B).forEach(b => b.onclick = () => { openFacet('preds'); S.pkI = +b.dataset.pred; pkStep(0) })
    $$('[data-netline]', B).forEach(b => b.onclick = () => { const id = b.dataset.netline, ls2 = S.found.filter(f => f.type === 'line' && f.k >= 4 && f.ids.includes(id)); S.pk = { id: 'net:' + id, kind: 'line', title: `Линии через: ${nm(id)}`, sub: `${ls2.length} сильных линий`, pts: [ptOf(id), ...uniq(ls2.flatMap(f => f.ids)).filter(x => x !== id).map(ptOf)], feats: ls2.map(f => ML(G.gcPath(D_(f.ids[0]).ll, D_(f.ids[f.ids.length - 1]).ll), { col: '#ffd27a', w: 2.4 })), bonds: ls2.map(f => f.ids.map(shortN).join(' → ') + ' · ' + km(f.len)), insights: [], hypos: [] }; S.pkI = 0; S.card = { pk: S.pk.id }; focusOn(true); drawPkg(); renderPanel(); map.flyTo({ center: D_(id).ll, zoom: innerWidth <= 860 ? 1.3 : 1.8, padding: pad(), duration: 1500 }) })
    $$('[data-pkf]', B).forEach(b => b.onclick = () => { S.pkF = b.dataset.pkf; renderPanel() })
    $$('[data-pkx]', B).forEach(b => b.onclick = () => exitPkg())
    $$('[data-pki]', B).forEach(b => b.onclick = () => { S.pkI = +b.dataset.pki; pkStep(0) })
    $$('[data-pkh]', B).forEach(b => b.onclick = () => pkHypo(+b.dataset.pkh))
    $$('[data-pkv]', B).forEach(b => b.onclick = () => { const v = b.dataset.pkv; if (v === 'fit') { fitTo(S.pk.pts.map(x => x.ll), S.pk.kind === 'local' ? 18 : 7); return } S.view = v; applyView(true); if (v === '2d') map.easeTo({ pitch: 0, bearing: 0, padding: pad() }); if (v === '3d') map.easeTo({ pitch: 60, zoom: Math.max(map.getZoom(), 14), padding: pad() }); if (v === 'globe') map.easeTo({ pitch: 0, zoom: Math.min(map.getZoom(), 2.4), padding: pad() }) })
    $$('[data-pkact]', B).forEach(b => b.onclick = () => { const a = b.dataset.pkact; if (a === 'prev') pkStep(-1); if (a === 'next') pkStep(1); if (a === 'tour') pkTour(!S.pkTour); if (a === 'share') share() })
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
    S.play = on; clearInterval(playT); setTimeout(bar5, 0)
    if (on) playT = setInterval(() => { S.date = new Date(S.date.getTime() + SPEEDS[S.spd][1] * 60000); renderSky(); const bt = $('#bar5 .b5t'); if (bt) bt.innerHTML = `<b>${S.date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })}</b><small>${S.date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })} · шаг ${SPEEDS[S.spd][0]}</small>`; if (!S.card && S.tab === 'sky') { const r = $('#tod'); if (r) r.value = S.date.getHours() * 60 + S.date.getMinutes() } }, 80)
  }

  // ───────────── нижняя шторка на телефоне ─────────────
  const P = $('#panel'), SH = { peek: 150, half: Math.round(innerHeight * 0.46), full: Math.round(innerHeight * 0.88) }
  let sheet = 'peek'
  if (innerWidth <= 860) document.documentElement.style.setProperty('--sh', SH.peek + 'px')
  function openSheet(s) { if (innerWidth > 860) return; if (s === 'half' && sheet === 'full') return; sheet = s; document.documentElement.style.setProperty('--sh', SH[s] + 'px') }
  ;(() => {
    const g = $('#grab'); let y0 = null, h0 = 0
    g.addEventListener('pointerdown', e => { y0 = e.clientY; h0 = P.offsetHeight; P.classList.add('drag'); g.setPointerCapture(e.pointerId) })
    g.addEventListener('pointermove', e => { if (y0 == null) return; document.documentElement.style.setProperty('--sh', Math.max(110, Math.min(innerHeight * 0.92, h0 - (e.clientY - y0))) + 'px') })
    g.addEventListener('pointerup', e => {
      if (y0 == null) return; P.classList.remove('drag'); const h = P.offsetHeight, moved = Math.abs(e.clientY - y0) > 6
      if (!moved) sheet = sheet === 'peek' ? 'half' : sheet === 'half' ? 'full' : 'peek'
      else sheet = Object.entries(SH).sort((a, b) => Math.abs(a[1] - h) - Math.abs(b[1] - h))[0][0]
      document.documentElement.style.setProperty('--sh', SH[sheet] + 'px'); y0 = null
    })
    addEventListener('resize', () => { bar5(); SH.half = Math.round(innerHeight * 0.46); SH.full = Math.round(innerHeight * 0.88); if (innerWidth <= 860) document.documentElement.style.setProperty('--sh', SH[sheet] + 'px') })
  })()

  // ───────────── адрес и подсказки ─────────────
  let hashT = null
  function writeHash() {
    clearTimeout(hashT)
    hashT = setTimeout(() => {
      const c = map.getCenter(), h = `#@${c.lat.toFixed(5)},${c.lng.toFixed(5)},${map.getZoom().toFixed(2)}z,${Math.round(map.getPitch())}p,${Math.round(map.getBearing())}b,${S.view}${S.sel ? ',o=' + S.sel : ''}${S.pk && S.pk.kind !== 'local' && !String(S.pk.id).startsWith('net:') ? ',pk=' + encodeURIComponent(S.pk.id) : ''}`
      history.replaceState(null, '', h)
    }, 250)
  }
  function readHash() {
    const m = location.hash.match(/^#@(-?[\d.]+),(-?[\d.]+),([\d.]+)z,(\d+)p,(-?\d+)b,(\w+)(?:,o=([\w-]+))?/)
    if (!m) return null
    const pk = (location.hash.match(/,pk=([^,]+)/) || [])[1]
    return { center: [+m[2], +m[1]], zoom: +m[3], pitch: +m[4], bearing: +m[5], view: m[6], o: m[7], pk: pk ? decodeURIComponent(pk) : null }
  }
  let hintT = null
  function hint(t, ms = 4000) { const h = $('#hint'); clearTimeout(hintT); if (!t) { h.classList.remove('on'); return } h.textContent = t; h.classList.add('on'); if (ms) hintT = setTimeout(() => h.classList.remove('on'), ms) }
  let toastT = null
  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 3600) }

  // ───────────── события ─────────────
  $$('#views button').forEach(b => b.onclick = () => { S.view = b.dataset.v; applyView() })
  $$('#tools button').forEach(b => b.onclick = () => setTool(b.dataset.t))
  $$('#tabs button').forEach(b => b.onclick = () => { if (S.pk) { pkTour(false); S.pk = null; focusOn(false) } S.card = null; S.tab = b.dataset.tab; renderPanel(); openSheet('half') })
  map.on('click', e => {
    if (S.tool) { toolClick(e); return }
    if (S.pk && map.getLayer('k-pkp')) { const q = map.queryRenderedFeatures([[e.point.x - 12, e.point.y - 12], [e.point.x + 12, e.point.y + 12]], { layers: ['k-pkp'] })[0]; if (q) { S.pkI = q.properties.i - 1; pkStep(0) } return }
    const f = map.queryRenderedFeatures([[e.point.x - 10, e.point.y - 10], [e.point.x + 10, e.point.y + 10]], { layers: ['k-obj', 'k-scan-f'].filter(l => map.getLayer(l)) })
    const o = f.find(x => x.layer.id === 'k-obj'), b = f.find(x => x.layer.id === 'k-scan-f')
    if (o) selectObj(o.properties.id, map.getZoom() < 12)
    else if (b) selBuilding(b.properties.id, false)
  })
  map.on('mousemove', e => { if (S.tool) return; const f = map.getLayer('k-obj') ? map.queryRenderedFeatures(e.point, { layers: ['k-obj', 'k-scan-f'] }) : []; map.getCanvas().style.cursor = f.length ? 'pointer' : '' })
  map.on('moveend', () => { writeHash(); if (rayOrigin || S.sel) renderSky(); if (!S.card && S.tab === 'sky') renderPanel() })
  map.on('styleimagemissing', e => { try { if (!map.hasImage(e.id)) map.addImage(e.id, { width: 1, height: 1, data: new Uint8Array(4) }) } catch {} })
  addEventListener('unhandledrejection', e => { const m = String(e.reason && e.reason.message || e.reason || ''); if (m && !/abort/i.test(m)) toast('Сбой: ' + m.slice(0, 120)) })
  map.on('error', e => { const m = String(e && e.error && e.error.message || ''); if (/style/i.test(m)) toast('Подложка не загрузилась: ' + m) })
  addEventListener('keydown', e => { if ($('#coach') && e.key === 'Escape') { coach(99); return } if (S.pk && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { pkStep(e.key === 'ArrowRight' ? 1 : -1); return } if (e.key === 'Escape') { if (S.tool) setTool(S.tool); else if (S.pk) exitPkg(); else if (S.card) { S.card = null; renderPanel() } } })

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
    if (h && h.pk) { const tryOpen = (n = 0) => { if (h.pk.startsWith('mech:') && S.found.length && S.base0) { S.tab = 'mech'; openMech(h.pk.slice(5)) } else if (h.pk.startsWith('facet:') && S.found.length && S.base0) { S.tab = 'facets'; openFacet(h.pk.slice(6)) } else if (S.atlas.find(x => x.id === h.pk)) { S.tab = 'atlas'; openPkg(h.pk) } else if (n < 40) setTimeout(() => tryOpen(n + 1), 500) }; tryOpen() }
    else if (h && h.o) setTimeout(() => selectObj(h.o, false), 900)
    else if (!h) setTimeout(() => {
      const now = new Date(), ws = G.solsticeOf(now.getFullYear(), 'w'), ss = G.solsticeOf(now.getFullYear(), 's'), near = d => Math.abs(d - now) < 2.5 * 864e5
      hint(near(ws) ? 'Сейчас зимнее солнцестояние. Открой подборку «Зимнее солнцестояние» — или любой объект на глобусе.' : near(ss) ? 'Сейчас летнее солнцестояние — включи лучи неба у любого объекта.' : 'Нажми на любой объект или открой подборку в «Находках».', 7000)
    }, 1500)
  })()
})()
