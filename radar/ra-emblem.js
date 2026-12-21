/* РаДар · эмблемы архетипов: рисованные анимированные SVG.
   RAEmblem(name, size, opts) → строка <svg>. У 9 архетипов «Рентгена» — свой знак, у любых других имён — генеративный знак по хэшу. */
(function () {
  const H = s => { let h = 2166136261; for (const c of String(s || '')) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const COL = { 'Атлант': '#E8C27A', 'Перфекционист': '#CDBBFF', 'Вечный старт': '#FF8A5B', 'Скрытый король': '#FFC94D', 'Зеркало': '#8FD3FF', 'Странник': '#8EE3B4', 'Хранитель прошлого': '#E7A9C9', 'Судья обстоятельств': '#F2D492', 'Пилот': '#9AE6FF' };
  const spin = (d, rev) => `<animateTransform attributeName="transform" type="rotate" from="${rev ? 360 : 0} 50 50" to="${rev ? 0 : 360} 50 50" dur="${d}s" repeatCount="indefinite"/>`;
  const pulse = (a, b, d) => `<animate attributeName="opacity" values="${a};${b};${a}" dur="${d}s" repeatCount="indefinite"/>`;
  const L = 'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';
  /* сердцевины: рисунок в квадрате 100×100, центр 50,50 */
  const CORE = {
    'Атлант': `<g ${L} stroke-width="2.4"><circle cx="50" cy="40" r="15"/><ellipse cx="50" cy="40" rx="15" ry="5.5">${pulse(.4, 1, 3)}</ellipse><path d="M50 25v30"/><path d="M34 70h32M38 70V58M62 70V58M30 76h40"/></g>`,
    'Перфекционист': `<g ${L} stroke-width="2.2"><path d="M50 26l20.8 12v24L50 74 29.2 62V38z"/><g>${spin(14, 1)}<path d="M50 36l12.1 7v14L50 64l-12.1-7V43z" opacity=".7"/></g><circle cx="50" cy="50" r="3.5" fill="currentColor"/></g>`,
    'Вечный старт': `<g ${L} stroke-width="2.4"><path d="M28 72h44" opacity=".5"/><path d="M36 64l14-34 14 34"/><path d="M42 50h16" opacity=".7"/><path d="M50 30v-6"><animate attributeName="d" values="M50 30v-6;M50 30v-10;M50 30v-6" dur="1.6s" repeatCount="indefinite"/></path><circle cx="50" cy="72" r="3" fill="currentColor">${pulse(.3, 1, 1.6)}</circle></g>`,
    'Скрытый король': `<g ${L} stroke-width="2.4"><path d="M30 62l4-24 9 11 7-15 7 15 9-11 4 24z"/><path d="M32 70h36"/><circle cx="50" cy="34" r="2.6" fill="currentColor">${pulse(.4, 1, 2.2)}</circle><circle cx="34" cy="38" r="2" fill="currentColor"/><circle cx="66" cy="38" r="2" fill="currentColor"/></g>`,
    'Зеркало': `<g ${L} stroke-width="2.4"><path d="M46 26a24 24 0 0 0 0 48"/><path d="M54 26a24 24 0 0 1 0 48" opacity=".55">${pulse(.35, .9, 2.6)}</path><path d="M50 22v56" stroke-dasharray="2 4"/><circle cx="40" cy="50" r="3" fill="currentColor"/><circle cx="60" cy="50" r="3" fill="currentColor" opacity=".55"/></g>`,
    'Странник': `<g ${L} stroke-width="2.2"><path d="M50 74c-14 0-22-10-22-20s10-18 22-18 18 8 18 14-6 12-14 12-10-4-10-8 4-6 6-6"/><circle cx="50" cy="48" r="2.6" fill="currentColor"><animate attributeName="r" values="2.6;4;2.6" dur="2s" repeatCount="indefinite"/></circle><path d="M50 22v6M50 72v6M24 50h6M70 50h6" opacity=".5"/></g>`,
    'Хранитель прошлого': `<g ${L} stroke-width="2.4"><path d="M36 26h28M36 74h28"/><path d="M39 26c0 14 22 16 22 24S39 60 39 74M61 26c0 14-22 16-22 24s22 10 22 24"/><path d="M45 68h10" stroke-width="4">${pulse(.4, 1, 2.4)}</path></g>`,
    'Судья обстоятельств': `<g ${L} stroke-width="2.4"><path d="M50 26v46M38 72h24M28 38h44"/><g>${`<animateTransform attributeName="transform" type="rotate" values="-5 50 38;5 50 38;-5 50 38" dur="4s" repeatCount="indefinite"/>`}<path d="M28 38l-6 14h12z M72 38l-6 14h12z"/></g><circle cx="50" cy="26" r="3" fill="currentColor"/></g>`,
    'Пилот': `<g ${L} stroke-width="2.4"><path d="M50 24l7 20 19 6-19 6-7 20-7-20-19-6 19-6z"/><g>${spin(9)}<circle cx="50" cy="50" r="30" stroke-dasharray="3 9" opacity=".6"/></g><circle cx="50" cy="50" r="4" fill="currentColor"/></g>`
  };
  const gen = h => { const n = 3 + h % 6, r1 = 12 + (h >> 3) % 8, r2 = 22 + (h >> 6) % 6, pts = []; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, r = i % 2 ? r1 : r2; pts.push((50 + r * Math.cos(a)).toFixed(1) + ' ' + (50 + r * Math.sin(a)).toFixed(1)); }
    return `<g ${L} stroke-width="2.2"><path d="M${pts.join('L')}z"/><g>${spin(10 + h % 8, h & 1)}<circle cx="50" cy="50" r="${r1 - 4}" stroke-dasharray="${2 + h % 4} ${4 + (h >> 2) % 5}"/></g><circle cx="50" cy="50" r="3" fill="currentColor">${pulse(.4, 1, 2.4)}</circle></g>`; };
  window.RAEmblem = function (name, size = 64, o = {}) {
    const h = H(name), c = o.color || COL[name] || `hsl(${h % 360} 70% 75%)`, id = 'e' + h.toString(36) + Math.random().toString(36).slice(2, 6);
    const core = CORE[name] || gen(h), ticks = Array.from({ length: 24 }, (_, i) => { const a = i * Math.PI / 12, r0 = i % 6 ? 44 : 41.5; return `M${(50 + r0 * Math.cos(a)).toFixed(1)} ${(50 + r0 * Math.sin(a)).toFixed(1)}L${(50 + 46 * Math.cos(a)).toFixed(1)} ${(50 + 46 * Math.sin(a)).toFixed(1)}`; }).join('');
    return `<svg class="ra-emb" viewBox="0 0 100 100" width="${size}" height="${size}" style="color:${c};flex:none" role="img" aria-label="${String(name || 'архетип').replace(/"/g, '')}"><defs><radialGradient id="${id}" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="${c}" stop-opacity=".28"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs>
<circle cx="50" cy="50" r="48" fill="url(#${id})"/><circle cx="50" cy="50" r="47" fill="none" stroke="currentColor" stroke-opacity=".35"/>
<g stroke="currentColor" stroke-opacity=".55" stroke-width="1.2">${o.still ? '' : spin(60)}<path d="${ticks}"/></g>${core}</svg>`;
  };
  window.RAEmblem.color = n => COL[n] || `hsl(${H(n) % 360} 70% 75%)`;
})();
