// Тяжёлый поиск закономерностей и пакетов — в отдельном потоке, чтобы карта не подвисала.
importScripts('geo.js')
self.onmessage = e => {
  const { id, pts, opts, runs } = e.data
  try {
    const t0 = Date.now()
    GEO.clusterize(pts)
    const found = GEO.findPatterns(pts, opts)
    const pk = GEO.packStats(pts, found)
    self.postMessage({ id, stage: 'found', found, pk, ms: Date.now() - t0 })
    const base = runs ? GEO.packBaseline(pts, opts, runs, 11, p => self.postMessage({ id, stage: 'progress', p })) : null
    self.postMessage({ id, stage: 'done', found, pk, base, ms: Date.now() - t0 })
  } catch (err) { self.postMessage({ id, stage: 'error', error: String(err && err.message || err) }) }
}
