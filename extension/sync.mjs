import { Chess } from './core.mjs'
export function replay(g) {
  if (!['b', 'w'].includes(g.side) || (!['赢', '输', '和'].includes(g.result) && !(g.source==='pgn'&&g.result==='?')) || !g.moves?.length)
    throw Error('无效棋谱')
  const board = new Chess()
  for (const u of g.moves) {
    if (board.isCheckmate() || board.isStalemate()) throw Error('终局后还有走法')
    board.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
  }
  if (board.isCheckmate() && (g.side === board.turn() ? '输' : '赢') !== g.result) throw Error('将杀胜负不符')
  if (board.isStalemate() && g.result !== '和') throw Error('逼和结果不符')
  const result = g.result==='?' ? '*' : g.result === '和' ? '1/2-1/2' : (g.result === '赢') === (g.side === 'w') ? '1-0' : '0-1'
  board.header(
    'White',
    g.side === 'w' ? 'Me' : 'Other',
    'Black',
    g.side === 'b' ? 'Me' : 'Other',
    'Result',
    result,
    'Site',
    g.source==='pgn' ? 'Local PGN' : 'Duolingo',
  )
  return board
}
export function tally(games) {
  const themes = new Map()
  for (const g of games) {
    const set = new Set()
    for (const q of g.errors ?? []) {
      const row = themes.get(q.theme) ?? { theme: q.theme, count: 0, games: 0 }
      row.count++
      if (!set.has(q.theme)) row.games++
      set.add(q.theme)
      themes.set(q.theme, row)
    }
  }
  return [...themes.values()].sort((a, b) => b.games - a.games || b.count - a.count)
}
// Use only validated, finished games from the current signed-in list.
// Never identify a game by its position, player name, opponent or opening.
// A prior session may have stopped after filtering rows, before committing.
export function incompleteList({count,available}) {
  return available!=null && count!==Math.min(available,100)
}

export async function collect(send, progress, signal, checkpoint, previous = [], protectedGames = previous) {
  const { count, available, version, entries } = await send({ type: 'list' })
  if (!count) throw Error('实际返回 ' + available + ' 局，识别到 0 个有效编号。读取器 ' + (version ?? '初版'))
  // The reader can filter invalid or duplicate IDs before returning entries.
  // Never publish that filtered subset as a complete refresh.
  if (!Number.isInteger(count) || count<1 || count>100 ||
      !Array.isArray(entries) || entries.length!==count ||
      entries.some(e=>!e?.key) || new Set(entries.map(e=>e.key)).size!==count ||
      incompleteList({count,available})) {
    throw Error('未校验通过完整列表')
  }
  const cached = new Map(previous.filter((g) => /^[0-9a-f]{64}$/.test(g.key)).map((g) => [g.key, g]))
  // Upgrade archives validated by the preceding preview without re-fetching them.
  for (const [key, g] of cached) {
    if (g.checked === 1) continue
    try {
      replay(g)
      cached.set(key, { ...g, checked: 1 })
    } catch {
      cached.delete(key)
    }
  }
  const games = [],
    skips = []
  let reused = 0,
    downloads = 0
  for (let i = 0; i < count; i++) {
    signal.throwIfAborted()
    const e = entries?.[i],
      old = e?.complete && cached.get(e.key)
    if (
      old &&
      (!e.side || old.side === e.side) &&
      (!e.result || old.result === e.result) &&
      (!e.length || old.moves.length === e.length) &&
      (!e.listedMoves || e.listedMoves.every((u, j) => old.moves[j] === u)) &&
      old.moves.length &&
      old.checked === 1
    ) {
      const idx = i + 1
      const copy = { ...old, idx }
      if (old.errors) copy.errors = old.errors.map((q) => ({ ...q, idx, source: '实战 · 第 ' + idx + ' 局' }))
      games.push(copy)
      reused++
      continue
    }
    if (downloads++ > 0) await new Promise((r) => setTimeout(r, 450))
    signal.throwIfAborted()
    progress('正在读取新棋谱 · 第 ' + (i + 1) + ' 局')
    const { game, skip } = await send({ type: 'game', i })
    if (skip) {
      skips.push([i + 1, skip])
      continue
    }
    if (!game || (e?.key && e.key !== game.key)) throw Error('当前对局列表发生变化，已保留上次记录。')
    try {
      replay(game)
      games.push({ ...game, idx: i + 1, checked: 1 })
    } catch {
      skips.push([i + 1, '棋步不合法或与结果不符'])
    }
  }
  signal.throwIfAborted()
  const result = { games, skips, available, count, processed: count, reused, downloads }
  if (!games.length) throw Error('没有通过校验的已结束棋谱，已保留上次记录。')
  const known = new Set(protectedGames.map(g => g.key))
  if (skips.some(([i]) => known.has(entries?.[i-1]?.key))) throw Error('已保存的棋局未能重新核对')
  checkpoint(result)
  return result
}

export async function analyze(games, progress, signal, checkpoint) {
  const { judge } = await import('./judge.mjs')
  const { makeEvaluator } = await import('./evaluator.mjs')
  const pending = games.map((g, i) => ({ g, i })).filter(({ g }) => !g.raw12)
  const workers = [],
    limit = Math.min(
      pending.length,
      Math.max(1, Math.min(3, Math.floor((globalThis.navigator?.hardwareConcurrency || 2) / 2))),
    )
  const cancel = new AbortController()
  const abort = () => cancel.abort()
  signal.throwIfAborted()
  signal.addEventListener('abort', abort, { once: true })
  let cursor = 0,
    done = 0
  const run = async () => {
    const worker = new Worker('vendor/stockfish-19-lite-single.js')
    workers.push(worker)
    const rate = await makeEvaluator(worker, cancel.signal)
    while (cursor < pending.length) {
      cancel.signal.throwIfAborted()
      const { i, g } = pending[cursor++]
      const moves = replay(g).history({ verbose: true })
      const n = moves.filter((m) => m.color === g.side).length
      const rows = await rate(moves, g.side, (t) =>
        progress(
          '已分析 ' + done + '/' + pending.length + ' 局 · 第 ' + (i + 1) + ' 局 ' + t + '/' + n + ' 步',
        ),
      )
      cancel.signal.throwIfAborted()
      g.raw12 = rows
      done++
      await checkpoint(false)
    }
  }
  try {
    await Promise.all(Array.from({ length: limit }, run))
  } finally {
    abort()
    signal.removeEventListener('abort', abort)
    for (const w of workers) w.terminate()
  }
  signal.throwIfAborted()
  progress('正在按其余对局的表现筛选亮点与练习')
  const updated=globalThis.location?.protocol==='chrome-extension:'
    ? await new Promise((resolve,reject)=>{
      const w=new Worker('review-worker.mjs',{type:'module'})
      const close=()=>{w.terminate();signal.removeEventListener('abort',cancelReview)}
      const cancelReview=()=>{close();reject(signal.reason)}
      signal.addEventListener('abort',cancelReview,{once:true})
      w.onmessage=({data})=>{close();data.error?reject(Error(data.error)):resolve(data.games)}
      w.onerror=()=>{close();reject(Error('无法完成本机复盘'))}
      try{w.postMessage(games)}catch(e){close();reject(e)}
    })
    : judge(games,games.map(g=>g.raw12))
  signal.throwIfAborted()
  updated.forEach((g, i) => {
    Object.assign(games[i], g)
    delete games[i].best
  })
  await checkpoint(true)
}
