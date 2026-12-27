import { Chess } from './core.mjs'
import { en, pieceName as p, kindName } from './language.mjs'
const mate = (m) => m.san.endsWith('#')
const check = (m) => m.san.endsWith('+')
const values = { p: 1, b: 3, n: 3, r: 5, q: 9, k: 100 }
const castle = (m) => m.flags.includes('k') || m.flags.includes('q')
const play = (fen, u) => new Chess(fen).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
const names = {
  漏防无保护棋子: 'Protect a piece',
  错过吃无保护子: 'Look for a free capture',
  错过更好的吃子: 'Compare captures',
  错过将杀: 'Find the win',
  一步将杀: 'Mate in one',
  防止被将杀: 'Protect your king',
  局面转折: 'Find a better plan',
  忽略将军: 'Watch for check',
  错过将军机会: 'Look for check',
  挡住威胁: 'Counter a threat',
  马的双攻: 'Knight fork',
}
export const themeEN = (t) => names[t] || 'Try another move'
export function moveEN(m, side) {
  const you = m.color === side
  const verb = castle(m)
    ? 'castled'
    : m.captured
      ? 'took the ' + p[m.captured] + ' with the ' + p[m.piece]
      : 'moved the ' + p[m.piece]
  return (
    (you ? 'You ' : 'Your opponent ') +
    verb +
    (m.promotion ? ' and promoted to a ' + p[m.promotion] : '') +
    (mate(m) ? ' for checkmate.' : check(m) ? ', giving check.' : '.')
  )
}
export const suggestEN = (m) =>
  castle(m)
    ? 'Castle.'
    : (m.captured ? 'Take the ' + p[m.captured] + ' with your ' : 'Move your ') +
      p[m.piece] +
      (m.promotion ? ' and promote to a ' + p[m.promotion] : '') +
      (mate(m) ? ' for mate.' : check(m) ? ' with check.' : '.')
export function historyEN(q) {
  if (!en) return q.personal
  const hit = q.personal?.match(/(\d+)\s*\/\s*(\d+)/)
  if (!hit) return 'Few similar positions. The estimate leans on your overall play.'
  return (
    kindName(q.kind) +
    ' · ' +
    hit[1] +
    ' of ' +
    hit[2] +
    ' similar chances in other games ' +
    (q.kind === '一步将杀' ? 'ended in immediate mate.' : 'met the reference standard.')
  )
}
function targets(m) {
  const b = new Chess(m.after)
  const hit = (s) => b.attackers(s, m.color).includes(m.to)
  const enemies = b
    .board()
    .flat()
    .filter((x) => x && x.color !== m.color && x.type !== 'k' && hit(x.square))
    .sort((a, b) => values[b.type] - values[a.type])
  const center = ['e4', 'd4', 'e5', 'd5'].filter(hit).length
  const take = b.moves({ verbose: true }).some((x) => x.captured && x.to === m.to)
  return { enemies, center, take }
}
function mateReason(m, guard) {
  const b = new Chess(m.after)
  const king = b
    .board()
    .flat()
    .find((x) => x && x.type === 'k' && x.color !== m.color)
  const n = p[m.promotion || m.piece]
  const adjacent =
    king &&
    Math.abs(king.square.charCodeAt(0) - m.to.charCodeAt(0)) <= 1 &&
    Math.abs(king.square[1] - m.to[1]) <= 1
  const defender = guard || b.attackers(m.to, m.color)[0]
  if (adjacent && defender && b.attackers(king.square, m.color).includes(m.to)) {
    const who = p[b.get(defender).type]
    return (
      'Your ' +
      (who === n ? 'other ' : '') +
      who +
      ' protects the ' +
      n +
      '. The king cannot capture it or step away.'
    )
  }
  if (m.piece === 'n' && b.attackers(king.square, m.color).includes(m.to))
    return 'A knight check cannot be blocked. The knight is safe and the king has no escape.'
  return 'This covers every escape. Your opponent cannot capture the attacker or block the check.'
}
export function starEN(s, m) {
  if(s.english)return {...s,...s.english,personal:historyEN(s)}
  const { enemies, center, take } = targets(m)
  const who = p[m.piece],
    what = p[m.captured]
  let title, reason
  if (mate(m)) {
    title = 'Checkmate'
    reason = mateReason(m)
  } else if (m.promotion) {
    title = 'Promotion'
    reason = 'Your pawn reached the last rank and became a ' + p[m.promotion] + '.'
  } else if (m.captured && values[m.piece] < values[m.captured]) {
    title = 'Winning exchange'
    reason =
      'You took a ' +
      what +
      ' with a ' +
      who +
      '. Even if the ' +
      who +
      ' is recaptured, you gain material in this exchange.'
  } else if (check(m) && enemies.some((e) => values[e.type] >= 3)) {
    title = 'Check with a second threat'
    reason =
      'Your opponent must answer check while your ' + who + ' also attacks the ' + p[enemies[0].type] + '.'
  } else if (m.captured && !take) {
    title = 'Winning a ' + what
    reason =
      'Your ' +
      who +
      ' captures the ' +
      what +
      ' and cannot be taken back immediately.' +
      (check(m) ? ' It gives check too.' : '')
  } else if (castle(m)) {
    title = 'Castling'
    reason = 'Your king leaves the center and your rook comes closer to the action in one move.'
  } else if (new Chess(m.before).isCheck()) {
    title = 'Escaping check'
    reason = 'You answered the check while keeping the ' + who + ' out of immediate danger.'
  } else if (s.title === '一子同时攻两处' && enemies.length >= 2) {
    title = 'Double attack'
    reason = 'Your ' + who + ' attacks two pieces at once. Your opponent has to consider both threats.'
  } else if (s.title.includes('救回')) {
    title = 'Saving your ' + who
    reason = 'A less valuable piece was attacking your ' + who + '. This move takes it out of danger.'
  } else if (check(m)) {
    title = 'Forcing check'
    reason =
      'This check leaves only ' +
      new Chess(m.after).moves().length +
      ' legal replies, making the continuation easier to calculate.'
  } else {
    title = 'Control the center'
    reason =
      'Your ' +
      who +
      ' covers ' +
      center +
      ' central square' +
      (center === 1 ? '' : 's') +
      '. Your opponent has to plan around it.'
  }
  return { ...s, title, reason, personal: historyEN(s) }
}
const lessons = new WeakMap()
export function coachEN(q) {
  if(q.coaching)return {...q.coaching}
  if (lessons.has(q)) return lessons.get(q)
  const alt = play(q.fen, q.answer),
    actual = q.played && play(q.fen, q.played)
  const threat = q.risk && actual && play(actual.after, q.risk)
  const who = p[alt.piece],
    guard = q.story?.guard
  let title = themeEN(q.theme || q.title),
    tip = 'Check for threats and captures before you move.',
    answer = '',
    mistake = ''
  const intro = suggestEN(alt)
  if (mate(alt)) {
    title = actual ? 'Missed mate in one' : 'Mate in one'
    tip = 'Can the king escape, block or capture your attacker?'
    mistake =
      actual && check(actual)
        ? 'You gave check, but your opponent could still escape it.'
        : 'Your move gave your opponent another turn.'
    if (q.band === '收尾机会') mistake += ' You kept the advantage but could have won immediately.'
    else if (threat?.captured)
      mistake += ' Their ' + p[threat.piece] + ' can take your ' + p[threat.captured] + '.'
    answer = intro + ' ' + mateReason(alt, guard)
  } else if (!actual) {
    tip =
      q.id === 'sample1'
        ? 'Can your queen escape with a threat of its own?'
        : 'Can your knight attack two valuable pieces at once?'
    answer =
      intro +
      (q.id === 'sample1'
        ? ' Your queen now attacks the rook and threatens a mating attack.'
        : ' The knight attacks both the queen and the rook.')
  } else {
    const { enemies, center, take } = targets(alt)
    if (threat && mate(threat)) {
      title = 'Prevent checkmate'
      tip = 'What would your opponent play to win immediately?'
      mistake = 'Their ' + p[threat.piece] + ' can now deliver checkmate in one move.'
      answer = intro + ' It prevents immediate mate.'
    } else if (threat?.captured) {
      title = 'Protect your ' + p[threat.captured]
      tip = 'Look beyond the last move. Which piece could be taken?'
      mistake =
        'Their ' +
        p[threat.piece] +
        ' can take your ' +
        p[threat.captured] +
        (q.theme === '漏防无保护棋子'
          ? ', and you cannot immediately recapture.'
          : '. Check the cost of the exchange.')
      if (alt.to === threat.from && alt.captured) answer = intro + ' That removes the attacker.'
      else if (alt.from === threat.to && !take)
        answer = intro + ' It takes your piece out of immediate danger.'
    } else if (threat && check(threat)) {
      title = 'Watch for check'
      mistake = 'Their ' + p[threat.piece] + ' can give check, forcing you to spend a move on defense.'
    } else if (alt.captured) {
      title = 'Compare captures'
      mistake = 'You missed a more promising exchange involving their ' + p[alt.captured] + '.'
    } else if (enemies.length) {
      title = 'Attack the ' + p[enemies[0].type]
      mistake = 'Your move passed up a chance to put pressure on their ' + p[enemies[0].type] + '.'
    } else if (center) {
      title = 'Fight for the center'
      mistake = 'Your move left a stronger way to contest the center unused.'
    } else
      mistake =
        'The engine found a stronger line. Check what the opponent can do after your ' +
        p[actual.piece] +
        ' moves.'
    if (!answer) {
      const why = check(alt)
        ? 'Your opponent has to deal with check first.'
        : alt.captured && !take
          ? 'Your opponent cannot recapture this piece right away.'
          : enemies.length
            ? 'Your ' +
              who +
              ' attacks their ' +
              p[enemies[0].type] +
              '. They have to account for that threat.'
            : center
              ? 'The ' +
                who +
                ' covers ' +
                center +
                ' central square' +
                (center === 1 ? '' : 's') +
                ' and limits enemy movement.'
              : new Chess(alt.before).isCheck()
                ? 'This resolves the check. Compare the positions around your king.'
                : alt.captured
                  ? 'Count the value of the pieces remaining after both captures.'
                  : 'Compare the squares this ' + who + ' controls before and after the move.'
      answer = intro + ' ' + why
    }
  }
  const result = {
    title,
    guard,
    tip,
    intro: tip,
    mistake,
    answer,
    intent: answer,
    hint: 'Look at the highlighted ' + who + '. Where can it go?',
    rethink: 'Try again. ' + tip,
  }
  lessons.set(q, result)
  return result
}
export const questionTitle = (q) => (en ? coachEN(q).title : q.title || q.theme)
