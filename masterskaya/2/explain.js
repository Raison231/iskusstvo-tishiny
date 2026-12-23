/* Мастерская Тишины — «Журнал мастера»: объясняет, что происходит в схеме и почему.
   Разбирает цепи на отдельные контуры, ищет разрывы, замыкания, перевёрнутые детали
   и считает закон Ома на настоящих числах из симуляции. */
(() => {
  const PD = window.M_PARTS, E = window.M_ENGINE, TAU = Math.PI * 2
  const n2 = v => (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2)).replace('.', ',')
  const V = v => n2(v) + ' В', A = i => Math.abs(i) < 1 ? (Math.abs(i * 1000) < 10 ? (i * 1000).toFixed(1) : (i * 1000).toFixed(0)).replace('.', ',') + ' мА' : n2(i) + ' А', W = p => n2(p) + ' Вт'
  const name = p => { const d = PD[p.type]; let n = d.n.replace(/ 6 В$/, ''); n = n.charAt(0).toLowerCase() + n.slice(1); return n + (p.id && p.id.length <= 3 ? ' ' + p.id : '') + (p.type === 'battery' ? ' ' + (p.cfg.hide ? '?' : String(p.cfg.V).replace('.', ',')) + ' В' : '') }
  const Name = p => { const s = name(p); return s.charAt(0).toUpperCase() + s.slice(1) }
  const SRC = new Set(['battery', 'solar', 'generator', 'peltier', 'earth', 'rod'])
  const KEY = new Set(['switch', 'button', 'photo', 'thermo', 'hall'])
  // сопротивления для закона Ома (Ом)
  const RES = p => ({ lamp: 12, resistor: p.cfg.R, heater: 4, buzzer: 100, coil: 3, motor: 2, generator: 1.5, laser: 100, peltier: 2, inductor: 0.4, battery: 0.5, solar: 12, led: 10 })[p.type]
  const HOW = {
    battery: 'Батарея — «насос» для зарядов: держит разницу потенциалов между «+» и «−». Ток идёт только по замкнутому кругу снаружи.',
    lamp: 'Лампа — тонкая спираль: ток её раскаляет, и она светит. Яркость растёт с мощностью P = U·I.',
    led: 'Светодиод — полупроводник: пропускает ток только от A к K и съедает около 2 В. Ток ему ограничивают резистором.',
    resistor: 'Резистор «тормозит» ток: I = U / R. Последовательно сопротивления складываются.',
    switch: 'Выключатель просто разрывает или замыкает круг.',
    button: 'Педаль — выключатель, на который нажимает шар.',
    photo: 'Фотодатчик — выключатель, которым управляет свет (порог 150 люкс).',
    thermo: 'Термореле — выключатель из биметалла: замыкается выше 60 °C.',
    heater: 'Нагреватель превращает всю электрическую мощность в тепло: P = U² / R.',
    motor: 'Мотор: ток в магнитном поле даёт силу и вращение. Раскрутившись, он сам вырабатывает «противо-ЭДС», и ток падает.',
    generator: 'Генератор — мотор наоборот: вращение даёт напряжение U = k·ω.',
    relay: 'Реле: ток катушки (>30 мА) намагничивает сердечник, тот притягивает контакт. Две независимые цепи — управляющая и силовая.',
    laser: 'Лазер светит узким лучом; зеркала поворачивают его на 90°, свет приходит в датчик как сигнал без проводов.',
    capacitor: 'Конденсатор копит заряд: q = C·U. С катушкой он раскачивает энергию туда-обратно.',
    inductor: 'Катушка сопротивляется изменению тока и хранит энергию в магнитном поле.',
    peltier: 'Элемент Пельтье даёт напряжение от разницы температур: 0,05 В на градус.',
    solar: 'Солнечная панель: свет выбивает электроны в кремнии — получается ток.',
    coil: 'Электромагнит: ток в витках делает из сердечника магнит.',
    buzzer: 'Зуммер пищит, когда через него идёт больше 20 мА.',
    tap: 'Вода падает с ускорением свободного падения и скатывается по наклонам — как шары, только мелкие.',
    valve: 'Электроклапан — кран с электромагнитом: ток больше 100 мА открывает воду.',
    kettle: 'Чтобы вскипятить воду, её нужно нагреть до 100 °C. Дальше вся энергия идёт не в нагрев, а в превращение воды в пар.',
    candle: 'Огню нужны топливо, кислород и жар. Вода отнимает жар — и пламя гаснет.',
    pot: 'Растению нужны вода и свет: из них и углекислого газа оно строит себя.',
    wheel: 'Колесо-турбина превращает движение воды или пара во вращение. Касаясь генератора, оно даёт ток.',
    cloud: 'Молния бьёт в самое высокое место. Громоотвод перехватывает удар и отдаёт заряд в цепь.',
    earth: 'Медь и цинк в сырой земле — это гальванический элемент, как батарейка: около 0,9 В.',
    whistle: 'Пар срывается с острой кромки свистка и раскачивает воздух — так рождается звук.'
  }
  function circuits(S) {
    const pr = [...Array(S.net.count).keys()], f = k => { while (pr[k] !== k) { pr[k] = pr[pr[k]]; k = pr[k] } return k }
    S.el.forEach(e => { pr[f(e.a)] = f(e.b) })
    const map = new Map()
    S.el.forEach(e => { const r = f(e.a); if (!map.has(r)) map.set(r, []); map.get(r).push(e) })
    return [...map.values()]
  }
  // описание простого кольца: батарея → … → батарея
  function ring(els) {
    if (els.length > 7) return null
    const deg = {}; els.forEach(e => { deg[e.a] = (deg[e.a] || 0) + 1; deg[e.b] = (deg[e.b] || 0) + 1 })
    if (!Object.values(deg).every(d => d === 2)) return null
    const src = els.find(e => SRC.has(e.p.type)); if (!src) return null
    const seq = [src.p]; let node = src.a, prev = src
    for (let k = 0; k < els.length; k++) { const nx = els.find(e => e !== prev && (e.a === node || e.b === node)); if (!nx || nx === src) break; seq.push(nx.p); node = nx.a === node ? nx.b : nx.a; prev = nx }
    return seq.length === els.length ? seq : null
  }
  function openKeys(els) { return els.filter(e => (KEY.has(e.p.type) && !e.p.s.closed) || (e.p.type === 'relay' && e.k === 'rk' && !e.p.s.closed)).map(e => e.p) }
  function whyOpen(p, S) {
    const [cx, cy] = E.center(p), k = Math.floor(cy) * S.w + Math.floor(cx)
    switch (p.type) {
      case 'switch': return 'разомкнут — нажми на него, пока механизм работает'
      case 'button': return 'не нажата — шар ещё не докатился'
      case 'photo': return `в темноте: ${Math.round((S.light[k] || 0))} люкс, а нужно больше 150. Поднеси свет ближе — свет слабеет как 1/r²`
      case 'thermo': return `холодное: ${Math.round(S.heat[k] || 20)} °C, а замкнётся выше 60 °C`
      case 'hall': return 'ждёт магнит — толкни ротор'
      case 'relay': return p.cfg.nc ? 'разомкнуто: это НЗ, а его катушка под током' : `ждёт: ток катушки ${A(p.s.i || 0)}, а нужно больше 30 мА`
    }
    return 'контакт разомкнут'
  }
  function explain(S, G, L) {
    const items = [], push = (k, t) => items.push({ k, t })
    let head = '', tone = 'ok'
    const wired = new Set(); G.wires.forEach(w => { wired.add(w.a + ':' + w.ta); wired.add(w.b + ':' + w.tb) })
    // висячие детали
    G.parts.forEach(p => {
      const T = PD[p.type].T; if (!T.length || PD[p.type].tesla) return
      const n = T.filter((_, k) => wired.has(p.uid + ':' + k)).length
      if (n === 0 && !['sun'].includes(p.type)) push('warn', `${Name(p)} не подключён${p.type === 'lamp' || p.type === 'battery' ? 'а' : ''} — висит в воздухе. Без проводов ток к нему не дойдёт.`)
      else if (n < T.length && p.type !== 'relay') push('warn', `У «${name(p)}» подключён только один вывод. Ток должен войти и выйти — нужен второй провод.`)
      else if (p.type === 'relay' && n < 4) push('warn', `У реле подключено ${n} из 4 выводов: слева — катушка (управление), справа — контакт (силовая цепь).`)
    })
    const cs = circuits(S); let k = 0
    cs.forEach(els => {
      const parts = [...new Set(els.map(e => e.p))], srcs = els.filter(e => SRC.has(e.p.type) && !(e.p.type === 'relay'))
      const loads = parts.filter(p => !SRC.has(p.type))
      if (els.length === 1 && SRC.has(els[0].p.type) && !(els[0].p.s && els[0].p.s.short)) return // одинокая батарея — уже сказали выше
      k++
      const tag = cs.length > 1 ? `Цепь ${k}: ` : ''
      if (!srcs.length) { if (loads.some(p => PD[p.type].T.length)) push('warn', `${tag}${loads.map(name).join(', ')} — в этой цепи нет источника. Току неоткуда взяться: нужна батарея, панель, генератор или Пельтье.`); return }
      const src = srcs[0].p, Isrc = Math.abs(src.s.i || 0)
      if (src.type === 'battery' && src.s.short) { tone = 'bad'; push('bad', `${tag}Короткое замыкание! «+» и «−» батареи соединены почти без нагрузки. Ток ${A(Math.abs(src.s.i))} = ${String(src.cfg.V).replace('.', ',')} В / 0,5 Ом (только внутреннее сопротивление батареи). В жизни провод раскалится, а батарея вздуется. Поставь нагрузку в разрыв.`); return }
      if (Isrc < 1e-3 && !(src.type === 'generator' && !(src.s.omega))) {
        const ok = openKeys(els)
        if (ok.length) push('info', `${tag}Ток не идёт: ${ok.map(p => name(p) + ' ' + whyOpen(p, S)).join('; ')}.`)
        else if (src.type === 'peltier') push('info', `${tag}Пельтье пока холодный (ΔT = ${Math.round((src.s.T || 20) - 20)} °C) — нагрей его соседом-нагревателем.`)
        else if (src.type === 'solar') push('info', `${tag}Панели темно — поставь её рядом с окном или под луч лазера.`)
        else if (src.type === 'generator') push('info', `${tag}Генератор стоит — его вал должен касаться мотора или ротора.`)
        else if (!loads.some(p => p.type === 'capacitor' || (p.type === 'led' && (p.s.burned || (p.s.v || 0) < -0.5)) || (p.type === 'lamp' && p.s.burned))) push('warn', `${tag}Круг не замкнут: ток вышел из «+», но не может вернуться к «−». Проследи путь пальцем — где разрыв?`)
        return
      }
      // кольцо — расскажем путь и посчитаем закон Ома
      const seq = ring(els)
      if (seq && src.type === 'battery') {
        const Rsum = seq.reduce((s, p) => s + (RES(p) || 0), 0), nLed = seq.filter(p => p.type === 'led' && !p.s.burned).length, U = src.cfg.V
        const motor = seq.some(p => p.type === 'motor')
        push('ok', `${tag}Круг замкнут: ${seq.map(name).join(' → ')} → «−». ${motor ? 'Ток сначала большой, а когда мотор разгонится — падает: он сам вырабатывает встречное напряжение.' : `Закон Ома: I = ${nLed ? '(' + String(U).replace('.', ',') + ' − ' + nLed * 2 + ')' : String(U).replace('.', ',')} / ${n2(Rsum)} Ом ≈ ${A(Math.max(0, (U - 2 * nLed) / Rsum))}. Мультиметр: ${A(Math.abs(src.s.i))}.`}`)
      } else push('ok', `${tag}Ток идёт: источник «${name(src)}» отдаёт ${A(Math.abs(src.s.i))} при ${V(Math.abs(src.s.v))}. ${parts.length > 4 ? 'Цепь разветвлённая: ток делится по веткам, а в узлах сходится обратно (закон Кирхгофа).' : ''}`)
      // параллельные лампы
      const lamps = loads.filter(p => p.type === 'lamp')
      if (lamps.length > 1) { const sameV = lamps.every(q => Math.abs((q.s.v || 0) - (lamps[0].s.v || 0)) < 0.05 && Math.abs(q.s.v) > 0.5); push('info', sameV && Math.abs(lamps[0].s.v) > (src.cfg && src.cfg.V ? src.cfg.V * 0.8 : 5) ? 'Лампы стоят параллельно: каждая получает полное напряжение, а ток из батареи складывается.' : 'Лампы стоят последовательно: напряжение делится между ними, ток через всех одинаковый.') }
    })
    // детали — живые показания
    G.parts.forEach(p => {
      const s = p.s || {}
      switch (p.type) {
        case 'lamp': if (s.burned) { tone = 'bad'; push('bad', `${Name(p)} перегорела: мощность была больше 7,5 Вт (2,5 номинала). Поставь последовательно резистор или вторую лампу.`) } else if (Math.abs(s.i) > 1e-3) { const br = s.br || 0; push(br > 1.3 ? 'warn' : 'ok', `${Name(p)}: ${V(Math.abs(s.v))} · ${A(Math.abs(s.i))} · ${W(Math.abs(s.P))} → яркость ${Math.round(br * 100)}%.${br < 0.3 ? ' Тускло: напряжение поделилось с другими деталями.' : br > 1.3 ? ' Перекал: лампа на 6 В, а на ней больше — она быстро перегорит.' : ''}`) } break
        case 'led': if (s.burned) { tone = 'bad'; push('bad', `${Name(p)} сгорел: ток был больше 60 мА. Резистор считают так: R = (U − 2 В) / 0,02 А.`) } else if (s.on) push('ok', `${Name(p)} горит: ${A(s.i)} (норма около 20 мА).`) ; else if ((s.v || 0) < -0.5) push('warn', `${Name(p)} подключён наоборот: на аноде «−». Ток через светодиод идёт только от A к K — поменяй провода местами.`); else if (Math.abs(s.v || 0) > 0.2) push('info', `${Name(p)}: всего ${V(s.v)}, а ему нужно больше 2 В, чтобы открыться.`); break
        case 'heater': if ((s.heatP || 0) > .1) push('info', `${Name(p)}: ${W(s.heatP)} тепла, клетка ${Math.round(s.T || 20)} °C. Фитиль загорится, когда сосед раскалится выше 230 °C.`); break
        case 'motor': if (Math.abs(s.i) > 1e-3) push('info', `${Name(p)}: ${Math.round(Math.abs(s.omega || 0) * 60 / TAU)} об/мин, ток ${A(Math.abs(s.i))}.`); break
        case 'generator': if (Math.abs(s.omega || 0) > 1) push('info', `${Name(p)} даёт ${V(Math.abs(0.02 * (s.omega || 0)))}: U = k·ω = 0,02 × ${Math.round(Math.abs(s.omega))} рад/с. Чем быстрее вал — тем больше вольт.`); break
        case 'relay': push('info', `Реле: катушка ${A(Math.abs(s.i || 0))} ${Math.abs(s.i || 0) > 0.03 ? '> 30 мА — сердечник притянул контакт' : '< 30 мА — сил не хватает'}, контакт ${s.closed ? 'замкнут' : 'разомкнут'} (${p.cfg.nc ? 'НЗ' : 'НР'}).`); break
        case 'laser': if (s.on) { const hit = [...(S.beamHit || [])].map(k => G.parts.find(q => E.cellsOf(q).some(([x, y]) => y * S.w + x === k))).filter(Boolean); push('ok', `Лазер светит${hit.length ? ' и попадает в: ' + [...new Set(hit.map(name))].join(', ') : ', но луч ни во что не попал'}.`) } else if (wired.has(p.uid + ':0')) push('info', `Лазер не светит: нужно больше 30 мА от «+» к «−» (сейчас ${A(s.i || 0)}).`); break
        case 'peltier': if ((s.T || 20) > 25) push('info', `Пельтье: ΔT = ${Math.round((s.T || 20) - 20)} °C → ${V(0.05 * ((s.T || 20) - 20))} без нагрузки.`); break
        case 'buzzer': if (s.on) push('ok', `${Name(p)} пищит: ${A(Math.abs(s.i))}.`); break
        case 'kettle': if ((s.w || 0) <= 0) push('warn', 'Котелок пустой — без воды нечему кипеть. Налей воду краном или клапаном.'); else if (s.boil) push('ok', `Вода кипит: 100 °C, пар уходит вверх (осталось ${Math.round(s.w)} капель).`); else push('info', `Вода в котелке ${Math.round(s.Tw || 20)} °C — до кипения ${Math.max(0, 100 - Math.round(s.Tw || 20))} °C. Нужен огонь или нагреватель прямо под ним.`); break
        case 'pot': { const need = p.cfg.need || 25; if ((s.w || 0) >= need) push('ok', `Цветок напоён: ${s.w} капель — он распустился.`); else push('info', `Цветок получил ${s.w || 0} из ${need} капель.`) } break
        case 'candle': if (s.lit) push('ok', 'Свеча горит и греет клетку над собой.'); else if (s.wasLit) push('info', 'Свеча погасла — вода отняла жар.'); else push('info', 'Свеча не горит: её зажигают фитиль, раскалённый нагреватель, лазер или молния.'); break
        case 'wheel': if (Math.abs(s.omega || 0) > 1) push('info', `Колесо крутится: ${Math.round(Math.abs(s.omega) * 60 / TAU)} об/мин — его толкает ${S.steam && S.steam.length ? 'пар' : S.wind ? 'ветер' : 'вода'}.`); else push('info', 'Колесо стоит: поставь его под струю воды, над кипящим котелком или на ветер.'); break
        case 'tap': if (!s.closed) push('info', 'Кран закрыт — нажми на него, пока механизм работает.'); break
      }
    })
    if (S.tesla) { const R = S.tesla; if (!R.ok) { tone = tone === 'bad' ? 'bad' : 'warn'; push('warn', 'Тесла: ' + R.why[0] + '.') } else push('ok', `Тесла: f₁ = ${n2(R.f1 / 1e3)} кГц, f₂ = ${n2(R.f2 / 1e3)} кГц, расстройка ${Math.round(R.det * 100)}% → передача ${Math.round(R.eta * 100)}%, разряд ${Math.round(R.len)} см.`) }
    if (S.freq && S.freq.f) push('info', `Контур звенит: ${n2(S.freq.f)} Гц. Формула f = 1 / (2π√(LC)).`)
    // итог
    if (items.some(i => i.k === 'bad')) { tone = 'bad'; head = items.find(i => i.k === 'bad').t.split(/[.!:]/)[0] }
    else if (items.some(i => i.k === 'warn')) { tone = 'warn'; head = 'Есть что поправить' }
    else if (items.some(i => i.k === 'ok')) head = items.find(i => i.k === 'ok').t.split('.')[0]
    else if (items.length) { head = items[0].t.split(/[.:]/)[0]; tone = 'warn' }
    else { head = 'Ток пока не идёт'; tone = 'warn' }
    // как это работает — по типам на доске
    const types = [...new Set(G.parts.map(p => p.type))].filter(t => HOW[t]).slice(0, 3)
    return { head, tone, items, how: types.map(t => HOW[t]) }
  }
  window.M_EXPLAIN = explain
})()
