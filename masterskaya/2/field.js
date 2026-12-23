/* Мастерская Тишины 2.0 — живой звук поля.
   Каждая работающая деталь — голос. Основа 108 Гц: это ля при строе 432 Гц, две октавы вниз.
   Согласие механизма слышно буквально: чем оно ниже, тем сильнее голоса расходятся (биение) и тем громче шум. */
(() => {
  let A = null, out = null, wet = null, nz = null, V = [], on = false, base = 108, mute = false
  const STEP = [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8, 2, 9 / 4]
  const RAT = { battery: 1, resistor: 1.5, lamp: 2, led: 3, buzzer: 4, heater: 1.25, motor: .75, generator: 1.5, fan: 1.5, capacitor: 2.5, inductor: 1.25, coil: .5, laser: 5, photo: 4, thermo: 3, relay: 2.25, wheel: 1.5, candle: 2.5, kettle: 1.25, solar: 2, peltier: 1.5, rotor: .75, earth: 1, valve: 3, hall: 4, switch: 3, button: 3 }
  function init() {
    if (A) { if (A.state === 'suspended') A.resume(); return }
    try { A = new (window.AudioContext || window.webkitAudioContext)() } catch { return }
    const cp = A.createDynamicsCompressor(); out = A.createGain(); out.gain.value = 0; out.connect(cp).connect(A.destination)
    const n = Math.floor(A.sampleRate * 2.6), ir = A.createBuffer(2, n, A.sampleRate)
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2) }
    const rv = A.createConvolver(); rv.buffer = ir; wet = A.createGain(); wet.gain.value = .5; wet.connect(rv).connect(out)
    for (let i = 0; i < 7; i++) { const o = A.createOscillator(), g = A.createGain(), f = A.createBiquadFilter(); o.type = i % 2 ? 'sine' : 'triangle'; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0; o.connect(f).connect(g); g.connect(out); g.connect(wet); o.start(); V.push({ o, g }) }
    const b = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1
    const s = A.createBufferSource(); s.buffer = b; s.loop = true; const f = A.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = .6; nz = A.createGain(); nz.gain.value = 0; s.connect(f).connect(nz).connect(out); s.start()
  }
  const to = (p, v, t = .18) => p.setTargetAtTime(v, A.currentTime, t)
  function loud(p) { const s = p.s || {}; if (s.burned) return 0; switch (p.type) { case 'capacitor': return Math.min(1, Math.abs(s.v || 0) / 6); case 'led': return s.on ? .7 : 0; case 'candle': return s.lit ? .5 : 0; case 'kettle': return s.boil ? .9 : Math.min(.5, ((s.Tw || 20) - 20) / 160); case 'laser': return s.on ? .5 : 0; case 'rotor': case 'wheel': case 'fan': return Math.min(1, Math.abs(s.omega || 0) / 40); case 'battery': return Math.min(.8, Math.abs(s.i || 0) * 1.5); case 'relay': return s.closed ? .4 : 0; default: return Math.min(1, Math.abs(s.P || 0) / 3) } }
  window.M_AIR = {
    start(root, m) { mute = !!m; if (mute) return; init(); if (!A) return; on = true; base = 108 * STEP[(root || 9) - 1] / (root > 5 ? 2 : 1); to(out.gain, .5, .3) },
    set(parts, m) { // раз в ~120 мс: громкость голосов и расстройка
      if (!on || !A || mute) return
      const L = parts.map(p => [p, loud(p)]).filter(x => x[1] > .02).sort((a, b) => b[1] - a[1]).slice(0, V.length), d = (1 - m.R) * 42
      V.forEach((v, i) => { const q = L[i]; if (!q) { to(v.g.gain, 0); return } let f = base * (RAT[q[0].type] || 1); while (f > 900) f /= 2; to(v.o.frequency, f, .05); v.o.detune.setTargetAtTime((i % 2 ? 1 : -1) * d * (.4 + i * .17), A.currentTime, .2); to(v.g.gain, .055 * q[1] / Math.sqrt(1 + i * .5)) })
      to(nz.gain, L.length ? Math.pow(1 - m.R, 1.5) * .03 : 0)
    },
    chord() { // цель достигнута: шум исчезает, остаётся чистый аккорд, потом тишина
      if (!on || !A || mute) return
      const R = [1, 1.5, 2, 2.5, 3, 4, 5]; to(nz.gain, 0, .1)
      V.forEach((v, i) => { v.o.detune.setTargetAtTime(0, A.currentTime, .15); to(v.o.frequency, base * R[i], .12); v.g.gain.setTargetAtTime(.05 / (1 + i * .35), A.currentTime + i * .13, .25); v.g.gain.setTargetAtTime(0, A.currentTime + 2.1 + i * .05, .7) })
    },
    breath(k, up) { if (mute) return; init(); if (!A) return; on = true; base = 108; to(out.gain, .5, .3); const R = [1, 1.5, 2, 2.5, 3]; for (let i = 0; i <= k; i++) { V[i].o.detune.value = 0; V[i].o.frequency.value = base * R[i]; to(V[i].g.gain, up ? .05 : .012, up ? 1.1 : 1.4) } },
    stop() { on = false; if (!A) return; V.forEach(v => to(v.g.gain, 0, .25)); to(nz.gain, 0, .1) },
    mute(m) { mute = m; if (A && m) { on = false; to(out.gain, 0, .05) } }
  }
})()
