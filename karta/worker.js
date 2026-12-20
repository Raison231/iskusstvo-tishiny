// Тяжёлый поиск закономерностей — в отдельном потоке, чтобы карта не подвисала.
importScripts('geo.js')
self.onmessage = e => {
  const { id, pts, opts, runs } = e.data
  try {
    const t0 = Date.now()
    const found = GEO.findPatterns(pts, opts)
    self.postMessage({ id, stage: 'found', found, ms: Date.now() - t0 })
    const base = runs ? GEO.baseline(pts, { ...opts, onProgress: p => self.postMessage({ id, stage: 'progress', p }) }, runs) : null
    self.postMessage({ id, stage: 'done', found, base, ms: Date.now() - t0 })
  } catch (err) { self.postMessage({ id, stage: 'error', error: String(err && err.message || err) }) }
}
