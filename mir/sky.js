// Небесная механика модели: где стоят солнце, луна и планеты в любую минуту.
// Возвращает прямое восхождение и склонение в градусах. Точности хватает для карты: солнце ~0,02°, луна ~1°, планеты ~0,2°.
const R = Math.PI / 180
export const mod = (a, n = 360) => ((a % n) + n) % n
export const days = ms => ms / 864e5 - 10957.5            // сутки от J2000
export const gmst = d => mod(280.46062 + 360.98564737 * d) // поворот неба

function eq (l, b) {
  const e = 23.4366 * R, L = l * R, B = b * R
  return {
    ra: mod(Math.atan2(Math.sin(L) * Math.cos(e) - Math.tan(B) * Math.sin(e), Math.cos(L)) / R),
    dec: Math.asin(Math.sin(B) * Math.cos(e) + Math.cos(B) * Math.sin(e) * Math.sin(L)) / R, lon: mod(l)
  }
}
export function sun (d) {
  const g = (357.529 + 0.98560028 * d) * R
  return eq(280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g), 0)
}
export function moon (d) {
  const L = 218.316 + 13.176396 * d, M = (134.963 + 13.064993 * d) * R, F = (93.272 + 13.22935 * d) * R
  const D = (297.85 + 12.190749 * d) * R, Ms = (357.529 + 0.98560028 * d) * R
  return eq(L + 6.289 * Math.sin(M) + 1.274 * Math.sin(2 * D - M) + 0.658 * Math.sin(2 * D) - 0.186 * Math.sin(Ms), 5.128 * Math.sin(F))
}
// Кеплеровы элементы (JPL, 1800–2050): a, e, I, L, ϖ, Ω и их изменение за век
const EL = {
  mercury: [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593, 3.7e-7, 1.906e-5, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  venus: [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, 3.9e-6, -4.107e-5, -7.889e-4, 58517.81538729, 0.00268329, -0.27769418],
  earth: [1.00000261, 0.01671123, -1.531e-5, 100.46457166, 102.93768193, 0, 5.62e-6, -4.392e-5, -0.01294668, 35999.37244981, 0.32327364, 0],
  mars: [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 1.847e-5, 7.882e-5, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  jupiter: [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -1.1607e-4, -1.3253e-4, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  saturn: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.0012506, -5.0991e-4, 0.00193609, 1222.49362201, -0.41897216, -0.28867794]
}
function helio (n, T) {
  const v = EL[n], q = [0, 1, 2, 3, 4, 5].map(i => v[i] + v[i + 6] * T), [a, e, I, L, w, O] = q
  const M = mod(L - w + 180) - 180; let E = M * R + e * Math.sin(M * R)
  for (let i = 0; i < 7; i++) E -= (E - e * Math.sin(E) - M * R) / (1 - e * Math.cos(E))
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), W = (w - O) * R, o = O * R, i = I * R
  const c = Math.cos, s = Math.sin
  return [(c(W) * c(o) - s(W) * s(o) * c(i)) * x + (-s(W) * c(o) - c(W) * s(o) * c(i)) * y,
    (c(W) * s(o) + s(W) * c(o) * c(i)) * x + (-s(W) * s(o) + c(W) * c(o) * c(i)) * y, s(W) * s(i) * x + c(W) * s(i) * y]
}
export function planet (n, d) {
  const T = d / 36525, p = helio(n, T), e = helio('earth', T), x = p[0] - e[0], y = p[1] - e[1], z = p[2] - e[2]
  return eq(Math.atan2(y, x) / R + 0.01396 * T * 100, Math.atan2(z, Math.hypot(x, y)) / R)
}
// Высота и азимут светила для точки на земле
export function altaz (lat, lon, b, g) {
  const H = (g + lon - b.ra) * R, D = b.dec * R, F = lat * R
  const alt = Math.asin(Math.sin(F) * Math.sin(D) + Math.cos(F) * Math.cos(D) * Math.cos(H))
  return { alt: alt / R, az: mod(Math.atan2(-Math.cos(D) * Math.sin(H), Math.sin(D) * Math.cos(F) - Math.cos(D) * Math.cos(H) * Math.sin(F)) / R) }
}
// Восход, полдень, закат по склонению солнца
export function sunTimes (lat, lon, ms) {
  let noon = ms
  for (let i = 0; i < 3; i++) { const d = days(noon), h = mod(gmst(d) + lon - sun(d).ra + 180) - 180; noon -= h / 360.9856 * 864e5 * (i ? 1 : 1) }
  const dec = sun(days(noon)).dec * R, F = lat * R, c = (Math.sin(-0.833 * R) - Math.sin(F) * Math.sin(dec)) / (Math.cos(F) * Math.cos(dec))
  if (c < -1) return { noon, polar: 1 }; if (c > 1) return { noon, polar: -1 }
  const dt = Math.acos(c) / R / 15 * 36e5; return { noon, rise: noon - dt, set: noon + dt, len: 2 * dt }
}
export function phase (d) { return mod(moon(d).lon - sun(d).lon) }
