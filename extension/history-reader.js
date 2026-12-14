// Compatibility notes in SOURCES.md. Restricted to the signed-in user's history page.
// The browser supplies its normal same-origin session. Do not copy headers, cookies or user IDs.
;(() => {
  const page = () =>
    location.origin === 'https://www.duolingo.cn' && /^\/chess-matches\/?$/.test(location.pathname)
  if (!page()) return
  function ownList() {
    for (const entry of performance.getEntriesByType('resource').reverse()) {
      const u = new URL(entry.name, location.href)
      if (u.origin === location.origin && /^\/chess\/1\/\d+\/matches\/?$/.test(u.pathname)) {
        return u.pathname.replace(/\/$/, '')
      }
    }
  }
  async function read(path) {
    if (!page()) throw Error('离开了对战记录页')
    const resp = await fetch(path, {
      mode: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(38000),
    })
    if (!resp.ok) throw Error('多邻国返回 ' + resp.status + '，已停止读取')
    if (!resp.headers.get('content-type')?.includes('json')) throw Error('未返回棋谱数据，请确认登录状态')
    return resp.json()
  }
  const color = (c) => ({ white: 'w', black: 'b', w: 'w', b: 'b' })[String(c).toLowerCase()]
  const ended = (m) =>
    ['white', 'black', 'draw', 'win', 'loss', 'won', 'lost'].includes(String(m?.outcome).toLowerCase())
  let items = [],
    base,
    active = false
  async function rowKey(row) {
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(base + '/' + row.matchId))
    const key = Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join('')
    return key
  }
  async function handle(msg) {
    if (!page()) throw Error('请重新打开对战记录页')
    if (msg.type === 'list') {
      for (let i = 0; i < 30 && !ownList(); i++) await new Promise((r) => setTimeout(r, 350))
      base = ownList()
      if (!base) {
        const text = document.body?.innerText || ''
        if (!page() || (/登录|注册|Log in|Sign in/i.test(text) && !text.includes('对战记录')))
          throw Error('对战记录页尚未登录，请在此测试窗口登录多邻国中国站。')
        throw Error(
          text.includes('对战记录')
            ? '对战记录页已显示，未识别到棋谱列表。'
            : '中国站未加载对战记录页，请检查登录或网络。',
        )
      }
      const res = await read(base + '?matchesLimit=100')
      if (!Array.isArray(res.matchHistory)) throw Error('中国站返回的列表格式有变化')
      const seen = new Set()
      const rows = res.matchHistory.slice(0, 100)
      items = rows.filter((m) => {
        const key = String(m?.matchId ?? '')
        if (
          !key ||
          key.length > 512 ||
          /[\u0000-\u001f\u007f]/.test(key) ||
          typeof m.matchId === 'object' ||
          key === '.' ||
          key === '..' ||
          seen.has(key)
        )
          return false
        seen.add(key)
        return true
      })
      const entries = await Promise.all(
        items.map(async (row) => {
          const side = color(row.playerColor),
            outcome = String(row.outcome ?? '').toLowerCase()
          const result = !ended(row)
            ? null
            : outcome === 'draw'
              ? '和'
              : color(outcome)
                ? side
                  ? color(outcome) === side
                    ? '赢'
                    : '输'
                  : null
                : ['win', 'won'].includes(outcome)
                  ? '赢'
                  : '输'
          const complete =
            row.isCompleted !== false &&
            row.isFinished !== false &&
            !/^(active|ongoing|in_progress)$/i.test(row.status)
          return {
            key: await rowKey(row),
            complete,
            side,
            result,
            length: row.moveHistory?.length || 0,
            listedMoves: Array.isArray(row.moveHistory) && row.moveHistory.length ? row.moveHistory : null,
          }
        }),
      )
      return { entries, version: 8, count: items.length, available: res.matchHistory.length }
    }
    if (msg.type !== 'game' || !Number.isInteger(msg.i) || !items[msg.i] || ownList() !== base)
      throw Error('会话或对局列表已变化')
    const row = items[msg.i]
    if (
      row.isCompleted === false ||
      row.isFinished === false ||
      /^(active|ongoing|in_progress)$/i.test(row.status)
    )
      return { skip: '未结束' }
    const response = await read(base + '/' + encodeURIComponent(row.matchId))
    const g = response.match ?? response
    if (g.matchId != null && String(g.matchId) !== String(row.matchId)) return { skip: '编号不一致' }
    if ((!ended(row) && !ended(g)) || g.isCompleted === false || g.isFinished === false)
      return { skip: '未确认结束' }
    const side = color(g.playerColor) ?? color(row.playerColor)
    if (!side || (color(row.playerColor) && color(row.playerColor) !== side)) return { skip: '执棋方不明' }
    const moves = g.moveHistory
    if (
      !Array.isArray(moves) ||
      !moves.length ||
      moves.length > 1000 ||
      !moves.every((s) => typeof s === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(s))
    )
      return { skip: '逐步记录缺失或格式不符' }
    if (Array.isArray(row.moveHistory) && row.moveHistory.length > moves.length)
      return { skip: '走法数量不符' }
    const outcome = String(ended(g) ? g.outcome : row.outcome).toLowerCase()
    const result =
      outcome === 'draw'
        ? '和'
        : color(outcome)
          ? color(outcome) === side
            ? '赢'
            : '输'
          : ['win', 'won'].includes(outcome)
            ? '赢'
            : '输'
    if (ended(row)) {
      const raw = String(row.outcome).toLowerCase()
      const listed =
        raw === 'draw'
          ? '和'
          : color(raw)
            ? color(raw) === side
              ? '赢'
              : '输'
            : ['win', 'won'].includes(raw)
              ? '赢'
              : '输'
      if (listed !== result) throw Error('列表与详情的胜负不一致，已保留原记录。')
    }
    if (
      Array.isArray(row.moveHistory) &&
      row.moveHistory.length &&
      row.moveHistory.some((u, i) => u !== moves[i])
    )
      throw Error('列表和详情的走法不同，已保留原记录。')
    const key = await rowKey(row)
    return { game: { key, side, result, moves } }
  }
  chrome.runtime.onMessage.addListener((msg, sender, done) => {
    if (
      sender.id !== chrome.runtime.id ||
      !sender.url?.startsWith(chrome.runtime.getURL('index.html')) ||
      !['list', 'game', 'ready'].includes(msg?.type)
    )
      return
    if (msg.type === 'ready') {
      done({ ready: page() })
      return
    }
    if (active) {
      done({ error: '已有任务在读取对局' })
      return
    }
    active = true
    const finish = (result) => {
      active = false
      done(result)
    }
    handle(msg).then(finish, (e) => finish({ error: e.message }))
    return true
  })
  const button = document.createElement('button')
  button.textContent = '棋回 · Sync'
  button.style.cssText =
    'position:fixed;right:24px;bottom:30px;background:#11584e;color:white;font:600 16px system-ui;border:none;border-radius:12px;padding:14px 20px;box-shadow:0 3px 12px #183d3629;cursor:pointer;z-index:2000'
  button.onclick = (e) => {
    if (e.isTrusted && page() && document.body.innerText.includes('对战记录'))
      chrome.runtime.sendMessage({ type: 'review' })
  }
  function update() {
    button.hidden = !page() || !document.body.innerText.includes('对战记录')
  }
  update()
  document.body.append(button)
  const watch = new MutationObserver(() => {
    if (button.isConnected) update()
    else watch.disconnect()
  })
  watch.observe(document.body, { childList: true, subtree: true })
})()
