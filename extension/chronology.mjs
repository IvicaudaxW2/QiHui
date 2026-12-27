import { tr } from './language.mjs'

// A PGN may omit all or part of its Date tag (PGN §8.1.1.3, Steven J. Edwards).
// https://www.saremba.de/chessgml/standards/pgn/pgn-complete.htm
// The book stores whole days, not the original game clock. Never compare two
// entries within the same day as if we knew which was played first.
export function playedDate(day) {
  if (!Number.isSafeInteger(day)) return ''
  const date = new Date(day * 86400000)
  if (!(date.getUTCFullYear() >= 1 && date.getUTCFullYear() <= 9999)) return ''
  return date.toISOString().slice(0, 10)
}

export function orderedDays(games) {
  return games.every((g, i) => playedDate(g.day) && (!i || g.day <= games[i - 1].day))
}

export function archiveOrder(games, local = games.some(g => g.source === 'pgn')) {
  if (!local) return 'site'
  if (games.length < 2) return 'single'
  if (!orderedDays(games)) return 'numbered'
  return games.some((g, i) => i && g.day === games[i - 1].day) ? 'same-day' : 'dated'
}
export const chronological = order => order === 'site' || order === 'dated'

export function orderNote(order) {
  if (order === 'numbered') return tr('按局号排列，实际对局顺序不确定。', 'Game numbers do not tell you when the games were played.')
  if (order === 'same-day') return tr('同一天的对局用编号区分。', 'Numbers distinguish games played on the same day.')
  if (order === 'single') return ''
  return tr('按时间从新到旧排列', 'Newest games first')
}

// Keep stable storage keys and server positions out of display numbering.
export function ordinal(g, games) {
  const pos = games.findIndex(x => x === g || (g?.key && x.key === g.key))
  return pos < 0 ? null : games.length - pos
}

export function gameLabel(g, games, order = archiveOrder(games)) {
  const n = ordinal(g, games)
  if (!n) return tr('未收录对局', 'Unlisted game')
  const tag = !chronological(order) ? '' : n === games.length ? tr('最新', 'Latest') : n === 1 ? tr('最早', 'Earliest') : ''
  return tr('第 ' + n + ' 局', 'Game ' + n) + (tag ? ' · ' + tag : '')
}
