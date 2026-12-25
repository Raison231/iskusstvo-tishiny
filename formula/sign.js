/* Подпись человека и печати глав. Код Четырёх Векторов считается так же, как на странице разборов (razbor/, code16). */
import { build, strokes } from './solids.js'
const { PI, cos, sin } = Math, TAU = 2 * PI
export const VEC = ['Внутренний мир', 'Действия', 'Реализация', 'Суть'], POWER = ['Пространство', 'Вектор', 'Контакт', 'Поток', 'Архитектор', 'Лёгкость', 'Связь', 'Энергия', 'Материя', 'Источник']
const sum = s => String(s).split('').reduce((a, b) => a + +b, 0)
export function code (ds) {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(ds || ''); if (!m) return null; const d = +m[1], mo = +m[2], y = +m[3], q = new Date(Date.UTC(y, mo - 1, d)); if (q.getUTCDate() !== d || q.getUTCMonth() !== mo - 1 || y < 1000) return null
  const ch = x => { const a = [x]; while (a[a.length - 1] > 9) a.push(sum(a[a.length - 1])); return a }, two = a => a.find(x => x > 9 && x < 100) || a[0], s1 = d, s2 = sum(m[1] + m[2] + m[3]), s3 = s1 + s2, s4 = s1 + s2 + s3
  return [s1, s2, s3, s4].map(x => { const c = ch(x); return [c[c.length - 1], two(c)] }) }
const RU = 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя', EN = 'abcdefghijklmnopqrstuvwxyz'
export const letters = n => [...n.toLowerCase()].map(c => RU.indexOf(c) + 1 || EN.indexOf(c) + 1).filter(Boolean)
/* Подпись — лотос. Читается снаружи внутрь: кольцо имени, затем четыре ряда лепестков — внутренний мир, действия, реализация, суть.
   Цифра вектора = число лепестков. Число-проводник («25» в «7 через 25»): первая цифра поднимает ряд, вторая задаёт число слоёв в лепестке.
   Кольцо имени: у каждой буквы свой сектор, волн в нём столько, какой цифровой корень у номера буквы в алфавите. */
export function sign (name, C) {
  const s = [], L = letters(name).slice(0, 24), at = (r, u, z) => [r * cos(u - PI / 2), r * sin(u - PI / 2), z], ring = (r, z = 0) => Array.from({ length: 181 }, (_, i) => at(r, i / 180 * TAU, z)), K = L.length || 1
  for (const m of [1, -1]) s.push(Array.from({ length: K * 60 + 1 }, (_, i) => { const x = i / 60, q = Math.min(K - 1, Math.floor(x)), k = 1 + (L[q] - 1) % 9, h = sin(TAU * k * (x - q)); return at(1.42 + m * 0.055 * h, x / K * TAU, 0.05 * m * h) })); s.push(ring(1.34), ring(1.5)); for (let q = 0; q < K; q++) s.push([at(1.34, q / K * TAU, 0), at(1.5, q / K * TAU, 0)])
  C.forEach(([n, q], i) => { const [a, b] = q > 99 ? [1, 1] : q > 9 ? [Math.floor(q / 10), q % 10] : [n, n], [r0, r1] = [[0.66, 1.28], [0.44, 0.94], [0.25, 0.64], [0.08, 0.36]][i], z0 = i * 0.12, up = [0.1, 0.3, 0.5, 0.66][i] * (0.75 + 0.06 * a), S = 3 + b % 3, o = i % 2 ? PI / n : 0
    for (let k = 1; k <= S; k++) s.push(Array.from({ length: 361 }, (_, j) => { const u = j / 360 * TAU, w = (0.5 + 0.5 * cos(n * (u + o))) ** 0.85 * (0.4 + 0.6 * k / S); return at(r0 + (r1 - r0) * w, u, z0 + up * w * w) })); s.push(ring(r0, z0)) })
  s.push([[0, 0, 0], [0, 0, 0.36]], ring(0.045, 0.36)); return s }

/* Печать главы: тело слоя в центре, лепестки по цифровому корню номера, на ободе столько делений, какой номер у главы. */
const LAYER = ['', 't', 'a', 'c', 'j', 'e', 's', 'p', 'b', 'w', 'x'], BASE = ['I', 'T', 'C', 'O', 'D']
export const sealSpec = n => n > 108 ? ['xD', 'xI', 'xO', 'xjD', 'xaD'][n - 109] : LAYER[n <= 100 ? Math.ceil(n / 10) - 1 : 10] + BASE[n % 5]
export function seal (n) {
  let sp = sealSpec(n); if (sp === 'xT' || sp === 'xC') sp = sp === 'xT' ? 'xaT' : 'xaC'; const m = build(sp), R = Math.max(...m.v.map(p => Math.hypot(...p))), s = strokes({ ...m, v: m.v.map(p => p.map(x => x / R * 0.6)) }), c = r => Array.from({ length: 145 }, (_, i) => [r * cos(i / 144 * TAU), r * sin(i / 144 * TAU), 0]), k = 1 + (n - 1) % 9
  for (const f of [0, PI]) s.push(Array.from({ length: 361 }, (_, i) => { const a = i / 360 * TAU - PI / 2, r = 0.785 + 0.115 * cos(k * (a + PI / 2) + f); return [r * cos(a), r * sin(a), 0.05 * sin(k * a + f)] })); s.push(c(0.93), c(1.05)); for (let i = 0; i < n; i++) { const a = i / n * TAU - PI / 2; s.push([[0.93 * cos(a), 0.93 * sin(a), 0], [1.05 * cos(a), 1.05 * sin(a), 0]]) } return s }
