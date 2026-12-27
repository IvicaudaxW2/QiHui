// Rules: chess.js 1.4.0 by Jeff Hlywa, see ../SOURCES.md and vendor.
import { Chess } from './vendor/rules.mjs'
export { Chess }
export const coords = (m) => m.from + m.to + (m.promotion || '')
export const names = { p: '兵', r: '车', n: '马', b: '象', q: '后', k: '王' }
export function notation(fen, uci) {
  if (!fen) return uci.slice(0, 2) + ' → ' + uci.slice(2, 4)
  const g = new Chess(fen),
    m = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  return (
    names[m.piece] +
    ' ' +
    m.from +
    (m.captured ? ' × ' : ' → ') +
    m.to +
    (m.promotion ? ' 升' + names[m.promotion] : '') +
    (g.isCheckmate() ? ' 将杀' : g.inCheck() ? ' 将军' : '')
  )
}
export const samples = [
  [
    '一步将杀',
    'e4 e5 Bc4 Nc6 Qh5 Nf6',
    'h5f7',
    '后和象都瞄准了黑王旁边的同一个兵。',
    '后吃掉 f7 的兵，c4 的象正好保护后。黑王无处可逃。',
  ],
  [
    '挡住威胁',
    'e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5 Qg5 Nxf7',
    'g5g2',
    '白马同时攻击了车和后。看看后能否带着下一步的将杀威胁离开。',
    '后吃 g2 的兵，反过来攻击 h1 的车。白方还要当心后到 e4 将军。',
  ],
  [
    '马的双攻',
    'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5',
    'g5f7',
    '马可以跳到一个同时攻击后和车的格子。',
    '马吃 f7 的兵，攻击 d8 的后和 h8 的车。这一题只练双攻图形，不代表引擎首选。',
  ],
].map(([title, line, answer, hint, note], i) => {
  const game = new Chess()
  line.split(' ').forEach((s) => game.move(s))
  return { id: 'sample' + i, title, fen: game.fen(), side: game.turn(), answer, hint, note, source: '示例题' }
})
// chess.js accepts restarted move numbers inside a single move stream.
// Ignore headers, comments and variations when checking for another game.
function repeatedStart(text) {
  let depth = 0, started = false
  // Move numbers are optional in pasted text. A later White move numbered 1
  // cannot follow existing main-line moves, even if those had no numbers.
  for (const token of text.matchAll(/\[(?:"(?:\\.|[^"\\])*"|[^\]"])*\]|\{[^}]*\}|;[^\n]*|[()]|\d+\.+|[^\s{}();[\]]+/g)) {
    const s = token[0]
    if (s === '(') depth++
    else if (s === ')') depth--
    else if (!depth && !['[','{',';'].includes(s[0])) {
      if (started && s === '1.') return true
      started = true
    }
  }
  return false
}
export function parsePgn(text) {
  if (text.length > 100000 || !text.trim() || repeatedStart(text) || (text.match(/\[Event\s+"/gi) || []).length > 1)
    throw Error('请一次导入一盘完整棋谱。')
  const game = new Chess()
  try {
    game.loadPgn(text.trim())
  } catch {
    throw Error('棋谱无法解析。请使用标准 PGN，例如 1. e4 e5 2. Nf3 Nc6。')
  }
  const moves = game.history({ verbose: true })
  if (!moves.length || moves.length > 500) throw Error('请提供 1 到 500 个半回合的单局棋谱。')
  return moves
}
export function readResults(s) {
  const t = s.replace(/\s/g, '')
  if (/^[赢输和]+$/.test(t)) return t
  return Array.from(t.matchAll(/(?:动态Elo|\d+Elo分)([赢输和])/gi), (m) => m[1]).join('')
}
