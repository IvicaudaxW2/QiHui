// Qihui original UCI adapter. Stockfish.js 19.0.2 Lite, GPLv3, see SOURCES.md.
// Scores and PVs are always from the side to move at the same root.
export async function makeEvaluator(worker, signal) {
  let pv = 1
  const send = (cmd) => worker.postMessage(cmd)
  function ask(cmd, end, lines = 1) {
    return new Promise((ok, fail) => {
      const rows = new Map()
      const abort = () => stop(Error('分析中止'))
      const timeout = setTimeout(() => stop(Error('引擎超时')), 60000)
      function stop(err, v) {
        clearTimeout(timeout)
        signal?.removeEventListener('abort', abort)
        worker.onmessage = null
        err ? fail(err) : ok(v)
      }
      if (signal?.aborted) return abort()
      signal?.addEventListener('abort', abort, { once: true })
      worker.onerror = () => stop(Error('引擎加载失败'))
      worker.onmessage = ({ data }) => {
        if (data.startsWith(end)) {
          if (end !== 'bestmove') return stop(null, [])
          const a = [...rows.values()].sort((a, b) => a.rank - b.rank)
          if (!a.length || a[0].pv[0] !== data.split(' ')[1]) return stop(Error('缺少完整的候选走法'))
          return stop(null, a)
        }
        const m =
          /^info depth (\d+) .*?multipv (\d+) score (cp|mate) (-?\d+) wdl (\d+) (\d+) (\d+) .*? pv (.+)/.exec(
            data,
          )
        if (!m || +m[2] > lines) return
        const moves = m[8].trim().split(/\s+/).slice(0, 6)
        if (!moves.every((u) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u))) return
        rows.set(+m[2], {
          depth: +m[1],
          rank: +m[2],
          cp: m[3] === 'cp' ? +m[4] : Math.sign(+m[4]) * (10000 - Math.abs(+m[4])),
          mate: m[3] === 'mate' ? +m[4] : 0,
          wdl: [+m[5], +m[6], +m[7]],
          pv: moves,
        })
      }
      send(cmd)
    })
  }
  await ask('uci', 'uciok')
  send('setoption name UCI_ShowWDL value true')
  await ask('isready', 'readyok')
  async function evaluate(fen, depth, n, restrict = '') {
    if (n !== pv) {
      send('setoption name MultiPV value ' + n)
      pv = n
    }
    send('position fen ' + fen)
    return ask('go depth ' + depth + (restrict ? ' searchmoves ' + restrict : ''), 'bestmove', n)
  }
  return async function rate(history, side, progress = () => {}, depth = 12) {
    send('ucinewgame')
    await ask('isready', 'readyok')
    const rows = []
    for (const [i, m] of history.entries()) {
      if (m.color !== side) continue
      const u = m.from + m.to + (m.promotion || '')
      const options = await evaluate(m.before, depth, 3)
      const hit = options.find((o) => o.pv[0] === u)
      const played = hit || (await evaluate(m.before, depth, 1, u))[0]
      if (played.pv[0] !== u || options.some((o) => o.depth < depth) || played.depth < depth)
        throw Error('走法复核失败 ' + i)
      rows.push({ i, options, extra: hit ? null : played })
      progress(rows.length)
    }
    return rows
  }
}
