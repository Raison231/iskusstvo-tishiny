// Виды карты — 108 глав в трёх живых формах: торовидный поток, спираль восхождения, подсолнух.
import * as THREE from 'three'
import { OrbitControls } from './vendor/jsm/controls/OrbitControls.js'
import { EffectComposer } from './vendor/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from './vendor/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from './vendor/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from './vendor/jsm/postprocessing/OutputPass.js'

const $ = s => document.querySelector(s)
const TITLES = window.IIT_TITLES || []
const PL = {}; (window.KRUG || []).concat(window.KRUG_X || []).forEach(r => { PL[r[0]] = { place: r[1], country: r[2], emoji: r[5] } })
const LAY = window.KRUG_LAYERS || []
const layerOf = n => n <= 100 ? Math.ceil(n / 10) - 1 : 10
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

/* ---------- прогресс из игры ---------- */
let snap = null; try { snap = JSON.parse(localStorage.getItem('iit-globe') || 'null') } catch {}
const DONE = new Set((snap && snap.done) || []), OPEN = new Set((snap && snap.open) || [1])
const st = n => DONE.has(n) ? 'done' : OPEN.has(n) ? 'open' : 'lock'
const HOME = (snap && snap.cur) || [...DONE].sort((a, b) => b - a)[0] || 1
const colOf = n => { const s = st(n); if (s === 'done') return new THREE.Color(1.75, 1.25, 0.42); if (s === 'open') { const c = new THREE.Color(LAY[layerOf(n)] ? LAY[layerOf(n)][2] : '#5fd0bf'); return c.multiplyScalar(1.35) } return new THREE.Color(0.2, 0.22, 0.3) }

/* ---------- WebGL ---------- */
const canvas = $('#gl')
let renderer
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }) } catch (e) {
  $('#err').style.display = 'block'; $('#err').innerHTML = 'Этот браузер не умеет рисовать 3D (нет WebGL). Открой «Кольцо 108» — там есть список глав.<br><br><a href="../krug/" style="color:#f0c060">Открыть Кольцо 108</a>'; throw e
}
const DPR = Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.6 : 1.75)
renderer.setPixelRatio(DPR); renderer.setSize(innerWidth, innerHeight)
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x04050a, 0.012)
const camera = new THREE.PerspectiveCamera(innerWidth < 700 ? 58 : 48, innerWidth / innerHeight, 0.1, 800)
const controls = new OrbitControls(camera, canvas)
controls.enableDamping = true; controls.dampingFactor = 0.06; controls.autoRotate = true; controls.autoRotateSpeed = 0.55; controls.enablePan = false; controls.minDistance = 6; controls.maxDistance = 90
const composer = new EffectComposer(renderer)
composer.addPass(new RenderPass(scene, camera))
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.62, 0.45, 0.62)
composer.addPass(bloom); composer.addPass(new OutputPass())
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); bloom.setSize(innerWidth, innerHeight) })

// звёзды
{
  const g = new THREE.BufferGeometry(), N = 2600, p = new Float32Array(N * 3)
  for (let i = 0; i < N; i++) { const u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2, r = 160 + Math.random() * 140, s = Math.sqrt(1 - u * u); p.set([r * s * Math.cos(t), r * u, r * s * Math.sin(t)], i * 3) }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3))
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0x9fb0d8, size: 0.7, sizeAttenuation: true, transparent: true, opacity: 0.7, fog: false })))
}

/* ---------- общие элементы ---------- */
const sphere = new THREE.SphereGeometry(0.32, 20, 16), pickGeo = new THREE.SphereGeometry(0.95, 8, 6)
const dummy = new THREE.Object3D()
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,230,180,.55)'); g.addColorStop(1, 'rgba(255,200,120,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c) })()
function numSprite(n) {
  const c = document.createElement('canvas'); c.width = 96; c.height = 64; const x = c.getContext('2d'), s = st(n)
  x.font = '700 40px Inter, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'
  x.fillStyle = s === 'done' ? '#ffe3a1' : s === 'open' ? '#ffffff' : 'rgba(170,176,196,.75)'; x.shadowColor = 'rgba(0,0,0,.9)'; x.shadowBlur = 8; x.fillText(String(n), 48, 34)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: s === 'lock' ? 0.55 : 1, fog: true }))
  sp.scale.set(1.05, 0.7, 1); return sp
}
function source(pos, scale = 1) {
  const g = new THREE.Group()
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.9 * scale, 32, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.7, 1.4), toneMapped: false })); g.add(core)
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffe6b0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.setScalar(4.5 * scale); g.add(halo)
  g.position.copy(pos); g.userData.halo = halo; return g
}
function tube(points, radius, color, opacity, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points, closed, 'centripetal')
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(64, points.length * 6), radius, 6, closed), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }))
  m.userData.curve = curve; return m
}
function flowParticles(curves, count, color, speed) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(count * 3), seeds = []
  for (let i = 0; i < count; i++) seeds.push([Math.floor(Math.random() * curves.length), Math.random(), 0.6 + Math.random() * 0.8, (Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.35])
  g.setAttribute('position', new THREE.BufferAttribute(p, 3))
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color, size: 0.13, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }))
  const tmp = new THREE.Vector3()
  pts.userData.tick = dt => { for (let i = 0; i < count; i++) { const s = seeds[i]; s[1] = (s[1] + dt * speed * s[2]) % 1; curves[s[0]].getPointAt(s[1], tmp); p[i * 3] = tmp.x + s[3]; p[i * 3 + 1] = tmp.y + s[4]; p[i * 3 + 2] = tmp.z + s[3] * 0.6 } g.attributes.position.needsUpdate = true }
  return pts
}

/* ---------- три вида ---------- */
const MODES = {
  torus: {
    title: 'Торовидный поток',
    cap: '108 глав лежат на одной линии, которая 9 раз проходит через центр тора — к Источнику и обратно. Каждый виток несёт 12 глав: это 12 лучей кольца, а 9 витков — ось 3-6-9.',
    cam: [0, 13, 27],
    build(G) {
      const R = 9, r = 3.7, P = t => { const u = t * Math.PI * 2, v = t * Math.PI * 2 * 9; return new THREE.Vector3((R + r * Math.cos(v)) * Math.cos(u), r * Math.sin(v), (R + r * Math.cos(v)) * Math.sin(u)) }
      const line = []; for (let i = 0; i < 1080; i++) line.push(P(i / 1080))
      const t1 = tube(line, 0.04, new THREE.Color(1.2, 0.9, 0.45), 0.45, true); G.add(t1)
      const field = new THREE.Mesh(new THREE.TorusGeometry(R, r, 36, 144), new THREE.MeshBasicMaterial({ color: 0x3a5a8c, wireframe: true, transparent: true, opacity: 0.06, depthWrite: false })); field.rotation.x = Math.PI / 2; G.add(field)
      G.add(flowParticles([t1.userData.curve], 1400, new THREE.Color(1.3, 1.05, 0.7), 0.035))
      const src = source(new THREE.Vector3(0, 0, 0), 1.1); G.add(src)
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 40, 8, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.4, 1.2), transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); G.add(beam)
      const pos = {}; for (let n = 1; n <= 108; n++) pos[n] = P((n - 1) / 108)
      for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; pos[109 + k] = new THREE.Vector3(2.6 * Math.cos(a), 7.5, 2.6 * Math.sin(a)) }
      return { pos, src }
    }
  },
  helix: {
    title: 'Спираль восхождения',
    cap: 'Первая половина книги (1–54) и вторая (55–108) — две нити одной спирали. Каждая ступень соединяет главу с её антиподом: n и n + 54 стоят на противоположных меридианах планеты. Наверху — Источник и пять особых глав.',
    cam: [22, 4, 40],
    build(G) {
      const Rr = 4.6, step = 0.56, y0 = -15, pos = {}, A = [], B = []
      for (let k = 1; k <= 54; k++) { const a = k * Math.PI * 2 / 9, y = y0 + (k - 1) * step; pos[k] = new THREE.Vector3(Rr * Math.cos(a), y, Rr * Math.sin(a)); pos[k + 54] = new THREE.Vector3(Rr * Math.cos(a + Math.PI), y, Rr * Math.sin(a + Math.PI)); A.push(pos[k]); B.push(pos[k + 54]) }
      const ta = tube(A, 0.05, new THREE.Color(1.2, 0.85, 0.4), 0.5), tb = tube(B, 0.05, new THREE.Color(0.45, 0.9, 1.35), 0.5); G.add(ta, tb)
      const rg = new THREE.BufferGeometry(), rp = [], rc = []
      for (let k = 1; k <= 54; k++) { const a = pos[k], b = pos[k + 54]; rp.push(a.x, a.y, a.z, b.x, b.y, b.z); const both = DONE.has(k) && DONE.has(k + 54), any = st(k) !== 'lock' || st(k + 54) !== 'lock'; const c = both ? [2.2, 1.6, 0.6] : any ? [0.7, 0.9, 1.2] : [0.18, 0.2, 0.28]; rc.push(...c, ...c) }
      rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3))
      G.add(new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })))
      G.add(flowParticles([ta.userData.curve, tb.userData.curve], 900, new THREE.Color(1.1, 1.05, 0.95), 0.05))
      const top = y0 + 54 * step + 2.2, src = source(new THREE.Vector3(0, top, 0), 1); G.add(src)
      const axis = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, top - y0 + 2, 8, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 1.2, 1.3), transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); axis.position.y = (top + y0) / 2; G.add(axis)
      for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; pos[109 + k] = new THREE.Vector3(2.4 * Math.cos(a), top + 0.2, 2.4 * Math.sin(a)) }
      return { pos, src, target: new THREE.Vector3(0, 0, 0) }
    }
  },
  flower: {
    title: 'Подсолнух',
    cap: 'Главы лежат как семечки подсолнуха: каждая следующая на 137,5° дальше. Сами собой проявляются спирали 8, 13 и 21 — числа Фибоначчи. Нажми на главу, и увидишь три её спирали-родни.',
    cam: [0, 24, 15],
    build(G) {
      const pos = {}, ga = Math.PI * (3 - Math.sqrt(5))
      for (let n = 1; n <= 108; n++) { const r = 1.15 * Math.sqrt(n + 1.5), a = n * ga; pos[n] = new THREE.Vector3(r * Math.cos(a), 1.2 - 0.028 * r * r, r * Math.sin(a)) }
      for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 - Math.PI / 2; pos[109 + k] = new THREE.Vector3(14.2 * Math.cos(a), -4.6, 14.2 * Math.sin(a)) }
      ;[[13, new THREE.Color(0.35, 0.5, 0.8), 0.22], [21, new THREE.Color(0.7, 0.5, 0.25), 0.2]].forEach(([k, c, o]) => { for (let s = 1; s <= k; s++) { const pts = []; for (let n = s; n <= 108; n += k) pts.push(pos[n]); if (pts.length > 2) G.add(tube(pts, 0.025, c, o)) } })
      const src = source(new THREE.Vector3(0, 1.6, 0), 0.9); G.add(src)
      const disc = new THREE.Mesh(new THREE.CircleGeometry(13.5, 96), new THREE.MeshBasicMaterial({ color: 0x0d1630, transparent: true, opacity: 0.35, depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.position.y = -4; G.add(disc)
      return { pos, src, target: new THREE.Vector3(0, -1, 0) }
    }
  }
}

/* ---------- сборка вида ---------- */
let MODE = null, G = null, NODES = null, PICK = null, POS = {}, SPRITES = [], born = 0, SRC = null, LINKS = null
const N_ALL = 113
function setMode(m, keepSel) {
  if (!MODES[m]) m = 'torus'
  if (G) { scene.remove(G); G.traverse(o => { if (o.geometry && o.geometry !== sphere && o.geometry !== pickGeo) o.geometry.dispose(); if (o.material) { if (o.material.map && o.material.map !== glowTex) o.material.map.dispose(); o.material.dispose() } }) }
  MODE = m; G = new THREE.Group(); scene.add(G)
  const def = MODES[m], out = def.build(G); POS = out.pos; SRC = out.src
  NODES = new THREE.InstancedMesh(sphere, new THREE.MeshBasicMaterial({ toneMapped: false }), N_ALL)
  PICK = new THREE.InstancedMesh(pickGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), N_ALL)
  for (let i = 0; i < N_ALL; i++) { const n = i + 1; NODES.setColorAt(i, colOf(n)); dummy.position.copy(POS[n]); dummy.scale.setScalar(0.001); dummy.updateMatrix(); NODES.setMatrixAt(i, dummy.matrix); dummy.scale.setScalar(1); dummy.updateMatrix(); PICK.setMatrixAt(i, dummy.matrix) }
  G.add(NODES, PICK)
  SPRITES = []; for (let n = 1; n <= N_ALL; n++) { const sp = numSprite(n); sp.position.copy(POS[n]).add(new THREE.Vector3(0, 0.72, 0)); sp.material.opacity = 0; G.add(sp); SPRITES.push(sp) }
  LINKS = new THREE.Group(); G.add(LINKS)
  born = performance.now()
  $$('#seg button').forEach(b => b.classList.toggle('on', b.dataset.m === m))
  const cap = $('#cap'); cap.innerHTML = `<b>${esc(def.title)}</b>${esc(def.cap)}`; cap.classList.remove('off'); clearTimeout(capT); capT = setTimeout(() => cap.classList.add('off'), 9000)
  const tgt = out.target || new THREE.Vector3()
  flyCam(new THREE.Vector3(...def.cam).multiplyScalar(innerWidth < 700 ? (m === 'helix' ? 0.92 : 1.35) : 1), tgt, 1800, true)
  try { history.replaceState(null, '', '#' + m + (keepSel && SEL ? ',' + SEL : '')) } catch {}
  if (keepSel && SEL) setTimeout(() => select(SEL), 900)
  else closeCard()
}
const $$ = s => [...document.querySelectorAll(s)]
let capT = 0

/* ---------- камера ---------- */
let FLY = null
function flyCam(pos, target, dur = 1400, intro = false) {
  const from = camera.position.clone(), ft = controls.target.clone()
  if (intro) from.copy(pos.clone().multiplyScalar(2.2).add(new THREE.Vector3(0, 10, 0)))
  FLY = { from, to: pos.clone(), ft, tt: target.clone(), t0: performance.now(), dur }
}
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2

/* ---------- выбор главы ---------- */
let SEL = 0
const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.64, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.2, 1.8), transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }))
ring.visible = false; scene.add(ring)
function select(n) {
  if (!POS[n]) return
  SEL = n; ring.visible = true; ring.position.copy(POS[n])
  controls.autoRotate = false; $('#sAuto').classList.remove('on')
  const p = POS[n], out = p.clone().setY(0).normalize()
  if (!isFinite(out.x)) out.set(0, 0, 1)
  const camPos = MODE === 'flower' ? p.clone().add(new THREE.Vector3(0, 13, 11)) : p.clone().add(out.multiplyScalar(12)).add(new THREE.Vector3(0, 4.5, 0))
  flyCam(camPos, p, 1300)
  links(n); fillCard(n)
  try { history.replaceState(null, '', '#' + MODE + ',' + n) } catch {}
}
// связи главы: в торе — 12 глав её витка-луча, в спирали — антипод, в подсолнухе — спирали 8/13/21
function links(n) {
  while (LINKS.children.length) { const o = LINKS.children.pop(); o.geometry.dispose(); o.material.dispose() }
  if (n > 108) return
  if (MODE === 'flower') {
    [[8, new THREE.Color(2.2, 1.5, 0.5)], [13, new THREE.Color(0.6, 1.4, 2.2)], [21, new THREE.Color(1.6, 0.8, 2.0)]].forEach(([k, c]) => { const pts = []; let s = n; while (s - k >= 1) s -= k; for (let x = s; x <= 108; x += k) pts.push(POS[x]); if (pts.length > 1) LINKS.add(tube(pts, 0.06, c, 0.95)) })
  } else if (MODE === 'helix') {
    const a = n <= 54 ? n + 54 : n - 54; LINKS.add(tube([POS[n], POS[n].clone().lerp(POS[a], 0.5).setY(POS[n].y + 0.001), POS[a]], 0.07, new THREE.Color(2.4, 2.2, 1.9), 0.95))
  } else {
    const r = []; for (let k = 1 + (n - 1) % 9; k <= 108; k += 9) r.push(POS[k]); LINKS.add(tube(r, 0.05, new THREE.Color(1.6, 1.1, 2.2), 0.85, true))
  }
}

/* ---------- карточка ---------- */
function fillCard(n) {
  const s = st(n), L = LAY[layerOf(n)] || ['', '', '#fff'], p = PL[n] || {}
  $('#cN').innerHTML = `ГЛАВА ${n} · <span style="color:${L[2]}">СЛОЙ ${L[0]}</span><span class="bd ${s}">${s === 'done' ? 'пройдена' : s === 'open' ? 'открыта' : 'в тумане'}</span>`
  $('#cT').textContent = TITLES[n - 1] || ''
  $('#cP').textContent = s === 'lock' ? '🌫️ Место на планете скрыто туманом' : `${p.emoji || ''} ${p.place || ''} · ${p.country || ''}`
  let rel = ''
  if (n <= 108) {
    if (MODE === 'torus') rel = `Виток ${Math.floor((n - 1) / 12) + 1} из 9 · луч числа ${1 + (n - 1) % 9}: 12 глав через 30° подсвечены.`
    if (MODE === 'helix') { const a = n <= 54 ? n + 54 : n - 54; rel = `Ступень ${n <= 54 ? n : n - 54} из 54 · антипод — глава ${a} «${TITLES[a - 1]}».` }
    if (MODE === 'flower') rel = `Спирали Фибоначчи через главу: 8 (золотая), 13 (голубая), 21 (фиолетовая). Соседи по спирали: ${[n - 13, n + 13, n - 21, n + 21].filter(x => x >= 1 && x <= 108).join(', ')}.`
  } else rel = 'Особая глава — над кольцом, рядом с Источником.'
  $('#cR').textContent = rel
  const prev = n === 1 ? 108 : n === 109 ? 108 : n - 1, next = n === 108 ? 1 : n === 113 ? 109 : n + 1
  $('#cA').innerHTML = `<button id="cPv" aria-label="Предыдущая">◀</button>${s === 'lock' ? `<button class="g" id="cRing">На глобусе</button>` : `<button class="pri g" id="cGo">${s === 'done' ? 'Перечитать' : 'Войти в главу'}</button><button id="cRing" aria-label="На глобусе">◎</button>`}<button id="cNx" aria-label="Следующая">▶</button>`
  $('#cPv').onclick = () => select(prev); $('#cNx').onclick = () => select(next)
  $('#cRing').onclick = () => { location.href = '../krug/#' + n }
  if ($('#cGo')) $('#cGo').onclick = () => goGame(n)
  $('#card').classList.add('on'); document.body.classList.add('card'); $('#cap').classList.add('off')
}
function closeCard() { $('#card').classList.remove('on'); document.body.classList.remove('card'); SEL = 0; ring.visible = false; if (LINKS) while (LINKS.children.length) { const o = LINKS.children.pop(); o.geometry.dispose(); o.material.dispose() } }
$('#cX').onclick = () => { closeCard(); try { history.replaceState(null, '', '#' + MODE) } catch {} }
function goGame(n) {
  try { sessionStorage.setItem('iit-go', '1'); if (n) sessionStorage.setItem('iit-gch', String(n)); sessionStorage.setItem('iit-ret-url', 'vid/#' + MODE); sessionStorage.setItem('iit-ret-lbl', 'Виды карты') } catch {}
  location.href = '../'
}
$('#back').addEventListener('click', e => { e.preventDefault(); goGame(0) })

/* ---------- касания: тап выбирает главу, движение крутит ---------- */
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(); let down = null
canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() } })
canvas.addEventListener('pointerup', e => {
  if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t; down = null
  if (moved > 8 || dt > 500) return
  ptr.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ptr, camera)
  const hit = ray.intersectObject(PICK)[0]; if (hit) select(hit.instanceId + 1)
})
$$('#seg button').forEach(b => b.onclick = () => setMode(b.dataset.m, true))
$('#sAuto').onclick = () => { controls.autoRotate = !controls.autoRotate; $('#sAuto').classList.toggle('on', controls.autoRotate) }
$('#sHome').onclick = () => select(HOME)
$('#sRing').onclick = () => { location.href = '../krug/' + (SEL ? '#' + SEL : '') }
addEventListener('keydown', e => { if (!SEL) return; if (e.key === 'ArrowRight') $('#cNx').click(); if (e.key === 'ArrowLeft') $('#cPv').click(); if (e.key === 'Escape') $('#cX').click() })

/* ---------- кадр ---------- */
const clock = new THREE.Clock(), easeBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2) }
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05), now = performance.now()
  // рождение глав: волна от первой к последней
  if (NODES) {
    const age = now - born, pulse = 1 + 0.12 * Math.sin(now / 420)
    for (let i = 0; i < N_ALL; i++) {
      const n = i + 1, k = Math.min(1, Math.max(0, (age - i * 14) / 650)), s = st(n)
      const base = s === 'lock' ? 0.62 : s === 'done' ? 1.25 : 1.05
      const sc = (k > 0 ? easeBack(k) : 0.001) * base * (MODE === 'helix' ? 0.85 : 1) * (s !== 'lock' && n === SEL ? pulse * 1.35 : 1) * (n > 108 ? 1.2 : 1)
      dummy.position.copy(POS[n]); dummy.scale.setScalar(Math.max(sc, 0.001)); dummy.updateMatrix(); NODES.setMatrixAt(i, dummy.matrix)
      SPRITES[i].material.opacity = k * (s === 'lock' ? 0.5 : 1)
    }
    NODES.instanceMatrix.needsUpdate = true
  }
  if (G) G.traverse(o => { if (o.userData.tick) o.userData.tick(dt) })
  if (SRC) { const s = 4.2 + Math.sin(now / 900) * 0.5; SRC.userData.halo.scale.setScalar(s) }
  if (ring.visible) { ring.lookAt(camera.position); const s = 1 + 0.18 * Math.sin(now / 300); ring.scale.setScalar(s) }
  if (FLY) { const t = Math.min(1, (now - FLY.t0) / FLY.dur), e = ease(t); camera.position.lerpVectors(FLY.from, FLY.to, e); controls.target.lerpVectors(FLY.ft, FLY.tt, e); if (t >= 1) FLY = null }
  controls.update(); composer.render()
  requestAnimationFrame(frame)
}

/* ---------- старт ---------- */
const h = String(location.hash || '').replace('#', '').split(','), startMode = MODES[h[0]] ? h[0] : 'torus', startSel = +h[1] || 0
setMode(startMode)
requestAnimationFrame(frame)
setTimeout(() => $('#boot').classList.add('off'), 400)
if (startSel) setTimeout(() => select(startSel), 2000)
