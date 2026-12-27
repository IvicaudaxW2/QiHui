// Chess rules: Jeff Hlywa & contributors, chess.js 1.4.0, BSD-2-Clause (see ../SOURCES.md).
// PGN §§8–9, rec.games.chess, coordinated by Steven J. Edwards:
// https://www.saremba.de/chessgml/standards/pgn/pgn-complete.htm
import { Chess, coords } from './core.mjs'

const maxBytes = 1024 * 1024
const markers = ['1-0', '0-1', '1/2-1/2', '*']
const start = new Chess().fen()
const tags = new Set(['result','fen','setup','variant','date','utcdate','time','utctime'])

// Keep only mainline SAN and the few tags needed for validation and ordering.
// A marker inside a comment, a quoted tag or a variation cannot end a game.
function* records(text) {
  const tokens = /^%[^\r\n]*|;[^\r\n]*|\{[^}]*\}?|\[\s*(\w+)\s*"((?:\\[^\r\n]|[^"\\\r\n])*)"\s*\]|\[[^\]\r\n]*\]?|[()}\]*]|\$\d+|\d+\.+|[^\s{}();[\]*$]+|\$/gm
  let game, depth = 0
  for (const [s, name, value] of text.matchAll(tokens)) {
    if (s.startsWith(';') || s.startsWith('%') || (s.startsWith('{') && s.endsWith('}'))) continue
    const tag = name?.toLowerCase()
    if (!depth && s.startsWith('[') && (game?.san.length || (tag === 'event' && game?.event))) {
      yield game
      game = undefined
    }
    game ??= { headers: {}, san: [] }
    if (s === '(') depth++
    else if (s === ')') {
      if (depth) depth--
      else game.reason = 'invalid'
    } else if (depth) continue
    else if (s.startsWith('[')) {
      if (!tag) game.reason = 'invalid'
      if (tag === 'event') game.event = true
      if (tags.has(tag)) {
        if (Object.hasOwn(game.headers, tag)) game.reason = 'invalid'
        game.headers[tag] = value
      }
    } else if (markers.includes(s)) {
      yield { ...game, marker: s }
      game = undefined
    } else if (/^\d+\.+$/.test(s)) {
      // "1." starts White's turn, whereas "1..." continues with Black.
      const ply = 2 * (parseInt(s, 10) - 1) + Number(s.endsWith('...'))
      if (game.pendingNumber || ply !== game.san.length) game.reason ??= 'invalid'
      game.pendingNumber = true
    } else if (!/^\$\d+$/.test(s)) {
      game.pendingNumber = false
      if (game.san.length === 500) game.reason = 'limit'
      else game.san.push(s)
    }
  }
  if (depth) game.reason = 'invalid'
  if (game) yield game
}

function parse({ headers: h, san, marker, reason, pendingNumber }, side) {
  if(pendingNumber)return {reason:'invalid'}
  if (reason) return { reason }
  if ((h.fen != null && h.fen.trim() !== start) || (h.setup != null && !['0','1'].includes(h.setup)) ||
      (h.setup === '1' && !h.fen) || (h.variant != null && !/^(?:standard|chess|normal)$/i.test(h.variant)))
    return { reason: 'start' }
  if (!san.length || (h.result != null && !markers.includes(h.result))) return { reason: 'invalid' }
  // Chess.loadPgn replaces the Result header with the marker, hiding disagreements.
  if (marker && h.result && marker !== h.result) return { reason: 'conflict' }

  const board = new Chess(), moves = []
  try {
    for (const token of san) {
      if (token.length > 32 || board.isInsufficientMaterial()) return { reason: 'invalid' }
      const move = board.move(token.replace(/^0-0(-0)?/, s => s.replaceAll('0', 'O')), { strict: true })
      if (move.from === move.to) return { reason: 'invalid' } // chess.js also accepts a null move.
      moves.push(coords(move))
    }
  } catch {
    return { reason: 'invalid' }
  }

  // Repetition and the 50-move rule alone do not prove a draw was claimed.
  const forced = board.isCheckmate() ? (board.turn() === 'w' ? '0-1' : '1-0')
    : board.isStalemate() || board.isInsufficientMaterial() ? '1/2-1/2' : null
  const given = marker ?? h.result ?? '*'
  if (forced && given !== '*' && given !== forced) return { reason: 'conflict' }
  const score = forced ?? given
  const result = score === '*' ? '?' : score === '1/2-1/2' ? '和'
    : (score === '1-0') === (side === 'w') ? '赢' : '输'
  return { moves, result }
}

function timestamp(h) {
  for (const [date, time] of [[h.utcdate, h.utctime], [h.date, h.time]]) {
    if (!/^\d{4}\.\d\d\.\d\d$/.test(date)) continue
    const day = date.replaceAll('.', '-')
    const clock = /^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(time) ? time : '00:00:00'
    const stamp = Date.parse(day + 'T' + clock + 'Z')
    if (Number.isFinite(stamp) && new Date(stamp).toISOString().startsWith(day)) return stamp
  }
  return null
}

const identity = g => g.side + ':' + g.moves.join(' ')
async function gameKey(id) {
  const bytes = new TextEncoder().encode('pgn:' + id)
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('')
}

export async function readBook(raw, side, prior = [], dates = new Map()) {
  const fail = reason => ({ games: [], skipped: [{ index: 1, reason }], duplicates: 0 })
  if (typeof raw !== 'string' || !['w', 'b'].includes(side)) return fail('invalid')
  if (raw.length > maxBytes || new Blob([raw]).size > maxBytes) return fail('limit')

  const seen = new Map(prior.map(g=>[identity(g),{...g}])), rows = [], skipped = [], updates=[]
  let index = 0, duplicates = 0
  for (const record of records(raw)) {
    if (++index > 100) {
      skipped.push({ index, reason: 'limit' })
      break
    }
    const { moves, result, reason } = parse(record, side)
    if (reason) {
      skipped.push({ index, reason })
      continue
    }
    const id = identity({ side, moves })
    if (seen.has(id)) {
      const current=seen.get(id)
      if(result!=='?'&&current.result!=='?'&&result!==current.result){
        skipped.push({index,reason:'conflict'})
        continue
      }
      if(result!=='?'&&current.result==='?'){
        current.result=result
        if(prior.some(g=>g.key===current.key))updates.push({key:current.key,result})
        continue
      }
      duplicates++
      continue
    }
    const key = await gameKey(id)
    const game={key,side,moves,result,source:'pgn'}
    const stamp=timestamp(record.headers)
    if(stamp!=null)dates.set(key,Math.floor(stamp/86400000))
    seen.set(id,game)
    rows.push({stamp,game})
  }
  if (!index) return fail('invalid')
  if (rows.every(r => r.stamp != null)) rows.sort((a, b) => b.stamp - a.stamp)
  const games = rows.map(({ game }, i) => ({ ...game, idx: i + 1 }))
  return {games,skipped,duplicates,...(updates.length?{updates}:{})}
}
