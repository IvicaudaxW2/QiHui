import {translate,lang} from './language.mjs'
import {isRTL} from './locale-settings.mjs'
import {defenseEvidence,defenseText} from './defense.mjs'
import {exportActions} from './transfer-ui.mjs'
import {renderScenes,stopInline} from './inline.mjs'
import {renderRecap} from './recap.mjs'
import {fly,pausedLandings} from './motion.mjs'
import { playSound, silence } from './sound.mjs'
import { archiveOrder, chronological, gameLabel, orderNote, ordinal, playedDate } from './chronology.mjs'
import { uncovered, guardLeft, captureCredit } from './turning.mjs'
import { insight } from './insight.mjs'
import { en, tr, pieceName, sideName, resultName, band, kindName } from './language.mjs'
import { moveEN, coachEN, themeEN, historyEN, starEN, suggestEN, questionTitle } from './english.mjs'
// Descriptions describe legal moves and local practice choices. No official review text.
const man = { p: '兵', r: '车', n: '马', b: '象', q: '后', k: '王' }
export function themeText(t) {
  if (en) return themeEN(t)
  return (
    {
      漏防无保护棋子: '小心棋子被吃',
      错过吃无保护子: '对方有子可以吃',
      错过更好的吃子: '先吃哪一个？',
      错过将杀: '找机会赢棋',
      一步将杀: '一步就能赢',
      防止被将杀: '先救自己的王',
      局面转折: '换个走法试试',
      忽略将军: '当心对方将军',
      错过将军机会: '试着将军',
    }[t] ||
    t ||
    '再试一次'
  )
}
export function choice(Chess, q, u = q.answer) {
  return new Chess(q.fen).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
}
export function tellMove(m, side) {
  if (en) return moveEN(m, side)
  const you = m.color === side,
    who = you ? '你' : '对方',
    other = you ? '对方' : '你'
  const verb =
    m.flags.includes('k') || m.flags.includes('q')
      ? '把王和车一起移动了'
      : m.captured
        ? '用' + man[m.piece] + '吃掉了' + other + '的' + man[m.captured]
        : { p: '把兵往前推了', n: '跳了马', b: '移动了象', q: '移动了后', r: '移动了车', k: '移动了王' }[
            m.piece
          ]
  return (
    who +
    verb +
    (m.promotion ? '，兵变成了' + man[m.promotion] : '') +
    (m.san.endsWith('#') ? '，' + other + '的王无路可逃了。' : m.san.endsWith('+') ? '，将军！' : '。')
  )
}
export function lesson(Chess, q) {
  if (en) return coachEN(q)
  const m = choice(Chess, q),
    p = man[m.piece],
    target = man[m.captured],
    win = m.san.endsWith('#')
  const take = m.captured ? '用' + p + '吃掉对方的' + target : '把' + p + '移到这里'
  const answer = win
    ? take + '，对方的王就无路可逃了。'
    : take +
      (m.san.endsWith('+') ? '，还能将军。' : m.promotion ? '，兵就能变成' + man[m.promotion] + '。' : '。')
  const tip = win
    ? '能找到一步就赢的走法吗？'
    : m.captured
      ? '看看对方的棋子，你能吃掉哪一个？'
      : '换你走了，试试看。'
  let risk = null
  if (q.risk && q.played) {
    const actual = choice(Chess, q, q.played)
    risk = choice(Chess, { fen: actual.after, answer: q.risk })
  }
  const warning = risk?.captured
    ? '小心这枚' + man[risk.captured] + '，对方的' + man[risk.piece] + '能吃掉它。'
    : risk?.san.endsWith('+')
      ? '小心，对方的' + man[risk.piece] + '可以将军。'
      : ''
  const sameTarget = q.played && m.captured && q.played.slice(2, 4) === m.to
  const mistake =
    sameTarget && !win
      ? '你已经吃掉了' + target + '，但换成' + p + '来吃更好。'
      : {
          防止被将杀: '这一步之后，对方有办法逼得你的王无处可逃。',
          错过将杀: '这里本来有办法连续进攻，逼住对方的王。',
          漏防无保护棋子: warning || '你的棋子有危险，对方吃掉它后你没法立刻吃回来。',
          错过吃无保护子: '对方的' + target + '没人保护，你本可以吃掉它。',
          忽略将军: warning || '留意你的王。对方接下来可以将军。',
          局面转折: warning,
        }[q.theme] ||
        (win
          ? '刚才有一步能直接赢棋。'
          : m.captured
            ? '刚才有机会用' + p + '吃掉对方的' + target + '。'
            : m.san.endsWith('+')
              ? '刚才可以用' + p + '将军。'
              : '回头看看，试着换一种走法。')
  return {
    tip,
    mistake,
    answer,
    watch: mistake === warning && risk?.captured ? risk.to : null,
    hint: '看圈起来的' + p + '，它可以走到哪里？',
    ...q.story,
  }
}
// A circle has meaning only when the suggested position is actually on screen.
export function referenceLesson(Chess,q){
  const evidence=defenseEvidence(Chess,q)
  if(!evidence)return lesson(Chess,q)
  return {answer:defenseText(lang,evidence),guard:evidence.square}
}
// Start at the decision. Rewind physically undoes each move in reverse order.
export function clipPlan(hist, i, compare) {
  if (!hist[i]) throw Error(tr('找不到这步棋', 'Move not found'))
  const f = [
    { kind: 'before', ply: i },
    { kind: 'error', ply: i + 1 },
  ]
  if (hist[i + 1]) f.push({ kind: 'reply', ply: i + 2 })
  if (compare) {
    if (hist[i + 1]) f.push({ kind: 'undoReply', ply: i + 1 })
    f.push({ kind: 'rewind', ply: i }, { kind: 'reference', ply: i })
  }
  return f
}
const square = (s) => document.querySelector('#board [data-cell="' + s + '"]')
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
export function point(s) {
  square(s)?.classList.add('look')
}
// Follow the moving piece's animation clock, including pauses and speed changes.
// The same rig drives study, replay, and the strategy board.
export function glide(m, reverse, rate = 1, board = document.getElementById('board')) {
  const cell = square => board.querySelector('[data-cell="' + square + '"]')
  return fly(m,{board,cell,reverse,rate,still:reduced()})
}

export function moments(history, side, clips, best = [], Chess, stars = []) {
  return [
    ...clips.map((c) => ({ i: c.i, type: 'error', title: questionTitle(c.q), band: c.q.band })),
    ...stars.map((s) => (en ? starEN(s, history[s.i]) : s)),
  ].sort((a, b) => a.i - b.i)
}
// Keep numerals in year-month-day order even in a right-to-left selector.
function dateText(day) {
  return isRTL(lang) ? '\u2066' + day + '\u2069' : day
}
export function gameName(g, games, order = archiveOrder(games), view = 'summary') {
  const day = order === 'site' ? '' : playedDate(g.day)
  const fields = [gameLabel(g, games, order)]
  if (en) fields.push(sideName(g.side), resultName(g.result))
  else fields.push(g.side === 'w' ? '执白' : '执黑', {赢:'胜',输:'负',和:'和','?':'结果未知'}[g.result])
  if (day && view !== 'journal') fields.push(dateText(day))
  if (!day || view === 'summary') fields.push(Math.ceil(g.moves.length / 2) + (en ? ' moves' : ' 回合'))
  return fields.join(' · ')
}

// Original Qihui king, 48-unit drawing. Shards retain a lit face and a recessed edge.
let mateCleanup = null
export function clearMate() {
  mateCleanup?.()
  mateCleanup = null
}
export function shatter(m, Chess) {
  if (!m?.san.endsWith('#')) return
  const pos = new Chess(m.after)
  if (!pos.isCheckmate()) return
  clearMate()
  const king = pos
    .board()
    .flat()
    .find((p) => p?.type === 'k' && p.color === pos.turn())
  const cell = square(king.square),
    icon = cell?.querySelector('svg')
  if (!icon) return
  cell.classList.remove('check')
  playSound('mate', .1)
  const layer = document.createElement('span')
  layer.className = 'mateStage'
  layer.setAttribute('aria-hidden', 'true')
  cell.append(layer)
  const all = [],
    still = reduced()
  const run = (node, frames, duration, delay = 0) => {
    if (still) {
      Object.assign(node.style, frames.at(-1))
      return
    }
    all.push(node.animate(frames, { duration, delay, fill: 'both' }))
  }
  const solid = icon.cloneNode(true)
  solid.classList.add('wholeKing')
  layer.append(solid)
  run(
    solid,
    [
      { opacity: 1, transform: 'none' },
      { opacity: 1, transform: 'translateY(2%) scale(1.02,.97)', offset: 0.98 },
      { opacity: 0 },
    ],
    104,
  )
  // Separate the upper facets first. Each row specifies the center, resting place,
  // angle and release time. Keep all fragments within the losing king's square.
  const cuts = [
    ['0,0 48,0 48,11 29,11 25,15 18,11 0,11', 24, 8, 18, 34, -66, 10],
    ['0,11 18,11 19,19 12,24 0,21', 13, 17, 7, 37, -110, 0],
    ['18,11 25,15 29,11 31,21 24,25 19,19', 24, 18, 29, 30, 51, 16],
    ['29,11 48,11 48,24 36,23 31,21', 35, 17, 41, 38, 77, 0],
    ['0,21 12,24 19,19 24,25 18,30 0,30', 16, 25, 11, 30, -32, 45],
    ['24,25 31,21 36,23 48,24 48,31 30,30', 33, 26, 37, 32, 89, 34],
    ['18,30 24,25 30,30 26,35 22,35', 24, 30, 23, 36, 32, 70],
    ['0,30 18,30 22,35 20,39 0,37', 17, 34, 14, 40, -19, 141],
    ['30,30 48,31 48,37 33,38 26,35', 31, 34, 34, 40, 41, 145],
    ['20,39 22,35 26,35 33,38 28,48 22,48', 25, 39, 25, 41, -6, 166],
    ['0,37 20,39 22,48 0,48', 14, 41, 11, 43, 9, 180],
    ['33,38 48,37 48,48 28,48', 35, 41, 37, 43, -5, 190],
  ]
  const shadow = document.createElement('i')
  shadow.className = 'ground'
  layer.append(shadow)
  run(
    shadow,
    [
      { opacity: 0.13, transform: 'scaleX(.58)' },
      { opacity: 0.23, transform: 'scaleX(1)' },
    ],
    490,
  )
  for (const [j, [polygon, cx, cy, tx, ty, angle, lag]] of cuts.entries()) {
    const chip = document.createElement('span')
    chip.className = 'stone'
    const cut =
      'polygon(' +
      polygon
        .split(' ')
        .map((pt) =>
          pt
            .split(',')
            .map((v) => (Number(v) / 48) * 100 + '%')
            .join(' '),
        )
        .join(',') +
      ')'
    const front = icon.cloneNode(true)
    front.style.clipPath = cut
    front.classList.add('facet')
    for (const z of [2.4, 1.2]) {
      const edge = front.cloneNode(true)
      edge.style.transform = 'translateY(' + z + '%)'
      edge.style.filter = king.color === 'w' ? 'brightness(.64) saturate(.55)' : 'brightness(.62)'
      chip.append(edge)
    }
    chip.append(front)
    layer.append(chip)
    chip.style.transformOrigin = (cx / 48) * 100 + '% ' + (cy / 48) * 100 + '%'
    const frames = [],
      drop = ty - cy,
      lift = cy > 31 ? 0.4 : 1.5 + (j % 3) * 0.65
    const flight = Math.sqrt(drop + lift) + Math.sqrt(lift)
    const duration = flight * 62
    const timeline = duration + 155
    for (let f = 0; f <= 52; f++) {
      const t = f / 52,
        ms = t * timeline,
        u = Math.min(1, ms / duration),
        a = (ms - duration) / 155
      const bounce = a > 0 ? 4 * a * (1 - a) : 0
      const h = (flight * u - Math.sqrt(lift)) ** 2 - lift - bounce * Math.min(2, drop * 0.1)
      const slide = (tx - cx) * (1 - (1 - u) ** 1.35)
      const fall = angle * (u * 0.91 + 0.09 * Math.max(a, 0))
      const scale = 1 - 0.12 * u,
        tilt = 1 - 0.38 * Math.sin(u * 2.35) ** 2
      frames.push({
        offset: t,
        transform:
          'translate(' +
          (slide / 48) * 100 +
          '%,' +
          (h / 48) * 100 +
          '%) rotate(' +
          fall +
          'deg) scale(' +
          scale +
          ',' +
          tilt * scale +
          ')',
      })
    }
    run(chip, frames, timeline, 100 + lag)
  }
  cell.classList.add('breaking')
  // Soft fade after the fragments have come to rest, as requested.
  run(
    layer,
    [{ opacity: 0 }, { opacity: 1, offset: 0.006 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }],
    1370,
    0,
  )
  const clean = () => {
    all.forEach((a) => a.cancel())
    layer.remove()
    cell.classList.remove('breaking', 'fallen')
  }
  mateCleanup = clean
  if (still) {
    cell.classList.add('fallen')
    return
  }
  Promise.all(all.map((a) => a.finished)).then(
    () => {
      if (mateCleanup === clean) {
        cell.classList.add('fallen')
        layer.remove()
      }
    },
    () => {},
  )
}

// Build each branch from the same legal position. Count squares controlled by
// this particular piece, including squares defended behind a friendly pawn.
function centerLesson(Chess, piece, make, state) {
  const area = make('section', 'centerLesson')
  const picture = make('div', 'boardDemo')
  const board = make('div', 'miniPosition')
  board.setAttribute('role', 'img')
  const caption = make(
    'div',
    'demoLegend',
    tr(
      '金框标出中心四格，绿点标出这枚棋子看住的格子。',
      'Gold marks the center. Green dots show the squares this piece controls.',
    ),
  )
  picture.append(board, caption)
  const content = make('div', 'demoCopy')
  const title = tr('示范局面 · 白方第 2 步', 'Example · White’s second move')
  content.append(
    make('small', '', title),
    make('h3', '', tr('同一匹马，往哪边跳更有用？', 'Where can this knight help most?')),
  )
  const choices = make('div', 'demoOptions')
  choices.setAttribute('role', 'group')
  choices.setAttribute('aria-label', tr('比较第 2 步', 'Compare the second move'))
  const desc = make('div', 'demoReadout')
  desc.setAttribute('aria-live', 'polite')
  const action = make('strong', ''),
    why = make('p', '')
  desc.append(action, why)
  const cases = [
    en
      ? [
          'g1f3',
          'Inward',
          'The knight protects the central pawn and covers another central square. Black has to think twice before pushing a pawn there.',
        ]
      : [
          'g1f3',
          '马往里跳',
          '它多保护了中间的白兵，还盯住了斜前方的空格。黑兵如果一下推进到那个空格，白马就能吃它。一次跳马，同时帮了进攻和防守。',
        ],
    en
      ? [
          'g1h3',
          'To the edge',
          'The knight covers the flank but cannot defend the central pawn. Some of its possible destinations are off the board.',
        ]
      : [
          'g1h3',
          '马往边跳',
          '马贴着棋盘右边，往右的几个落点都在棋盘外。它能照应侧翼，但够不到中间的白兵。想帮上那枚兵，还得再调动。',
        ],
    en
      ? [
          'h2h4',
          'Flank pawn',
          'The pawn controls just one diagonal. It cannot help the pawn in the middle, and the knight remains on the back rank.',
        ]
      : [
          'h2h4',
          '推边兵',
          '这枚兵能管住左前方一格。想从右边进攻时它有用，但眼下帮不到中间的白兵，右边的马也还在原地。',
        ],
  ]
  const btns = []
  const center = ['d4', 'e4', 'd5', 'e5']
  function drawCase(index) {
    state.knightChoice = String(index)
    const [uci, , reason] = cases[index]
    const pos = new Chess()
    pos.move('d4')
    pos.move('d5')
    const move = pos.move({ from: uci.slice(0, 2), to: uci.slice(2) })
    board.replaceChildren()
    let count = 0,
      total = 0
    for (const [i, p] of pos.board().flat().entries()) {
      const sq = 'abcdefgh'[i % 8] + (8 - (i >> 3))
      const inMiddle = center.includes(sq)
      const hit = pos.attackers(sq, 'w').includes(move.to)
      if (hit) {
        total++
        if (inMiddle) count++
      }
      const cell = make(
        'span',
        ((i + (i >> 3)) % 2 ? 'leaf' : 'cream') +
          (hit ? ' covered' : '') +
          (inMiddle ? ' coreSquare' : '') +
          (move.to === sq ? ' chosenMan' : ''),
      )
      if (p) cell.innerHTML = piece(p.type, p.color === 'w')
      board.append(cell)
    }
    action.textContent = tr(
      '看住 ' + total + ' 格，其中 ' + count + ' 格在中心',
      total === 1 && count === 0
        ? 'Controls one square outside the center.'
        : 'Controls ' + total + ' squares, including ' + count + ' in the center',
    )
    why.textContent = translate(reason)
    board.setAttribute('aria-label', translate(cases[index][1]) + ' · ' + action.textContent)
    btns.forEach((b, j) => b.setAttribute('aria-pressed', String(j === index)))
  }
  for (const [i, [, label]] of cases.entries()) {
    const b = make('button', '', label)
    b.onclick = () => drawCase(i)
    choices.append(b)
    btns.push(b)
  }
  content.append(
    choices,
    desc,
    make(
      'p',
      'demoAside',
      tr(
        '这是从同一局面出发的三种走法。看住的格子多，不代表每一格都能安全地跳过去。',
        'All three moves start from the same position. A controlled square may still be unsafe.',
      ),
    ),
  )
  area.append(picture, content)
  const selected = Number(state.knightChoice)
  drawCase(Number.isInteger(selected) && cases[selected] ? selected : 0)
  return area
}

// Aggregates are local observations, not strength scores. Count positions and games separately.
export function patterns(games, entries, replay, Chess, coords) {
  const lines = []
  const episodes = [],
    openings = [],
    loose = [],
    missed = [],
    wins = [],
    defense = []
  let total = 0
  for (const g of games) {
    const hist = replay(g).history({ verbose: true }),
      mine = hist.filter((m) => m.color === g.side)
    const first = mine.slice(0, 8)
    if (first.length === 8) {
      const end = first[7],
        index = hist.indexOf(end),
        fen = end.after,
        rank = g.side === 'w' ? '1' : '8'
      const idle = [...'bcfg']
        .map((f) => f + rank)
        .filter((s) => !hist.slice(0, index + 1).some((m) => m.from === s || m.to === s))
      openings.push({ g, index, fen, idle, pawns: first.filter((m) => m.piece === 'p').length })
    }
    if (mine.at(-1)?.san.endsWith('#')) wins.push(g)
    const map = new Map(hist.map((m, i) => [m.before, i]))
    for (const q of entries(g)) {
      const i = map.get(q.fen),
        m = hist[i],
        reply = hist[i + 1]
      if (!m || m.color !== g.side || coords(m) !== q.played) continue
      total++
      const sample = { g, q, m, reply, i, turn: Math.floor(i / 2) + 1, fen: m.after }
      const line = q.coaching ? null : uncovered(g,hist,i)
      if (line) lines.push({ ...sample, line })
      if (q.mate || q.theme === '一步将杀' || choice(Chess, q).san.endsWith('#')) missed.push(sample)
      else if (q.theme === '防止被将杀') defense.push(sample)
      else if (q.theme === '漏防无保护棋子' && q.risk) {
        const target = q.risk.slice(2, 4)
        if (new Chess(m.after).get(target)?.color === g.side)
          loose.push({
            ...sample,
            target,
            elsewhere: target !== m.to,
            taken: !!reply?.captured && reply.to === target,
          })
      }
    }
  }
  // Look for a recurring threat to the same queen, then verify the actual capture.
  for (const end of otherCaptures(loose)) {
    const history = replay(end.g).history({ verbose: true })
    const first = loose.find(
      (r) =>
        r.g === end.g &&
        r.target === end.target &&
        r.q.risk === end.q.risk &&
        r.turn <= end.turn - 3 &&
        r.m.piece === 'q' &&
        r.m.to === r.target &&
        r.m.san.endsWith('+') &&
        r.reply?.piece === 'k' &&
        !history
          .slice(r.i + 1, end.i + 1)
          .some(
            (m) =>
              m.from === r.target ||
              m.to === r.target ||
              m.from === r.q.risk.slice(0, 2) ||
              m.to === r.q.risk.slice(0, 2),
          ),
    )
    if (!first) continue
    const repeats = loose.filter(
      (x) => x.g === end.g && x.i >= first.i && x.i <= end.i && x.q.risk === end.q.risk,
    ).length
    if (repeats >= 3) episodes.push({ first, end, repeats })
  }
  function otherCaptures(list) {
    return list.filter((r) => r.taken && r.reply.captured === 'q' && coords(r.reply) === r.q.risk)
  }
  const tally = (list) => new Set(list.map((x) => x.g)).size
  const dormant = openings.filter((o) => o.idle.length >= 2)
  const other = loose.filter((x) => x.elsewhere)
  const checks = missed.filter((x) => x.m.san.endsWith('+'))
  const finished = new Set([...wins, ...missed.map((x) => x.g)])
  return {
    episodes,
    lines,
    openings,
    dormant,
    loose,
    other,
    missed,
    checks,
    defense,
    wins,
    total,
    opportunities: finished.size,
    missGames: tally(missed),
    looseGames: tally(loose),
    elseGames: tally(other),
    recover: tally(missed.filter((x) => wins.includes(x.g))),
  }
}

export function overview({ games, entries, replay, Chess, coords, visit, piece, prepare, train, log, dueItems, begin, local }) {
  const el = (id) => document.getElementById(id)
  const make = (tag, cls, label = '') => {
    const b = document.createElement(tag)
    b.className = cls
    b.textContent = translate(label)
    return b
  }
  const a = patterns(games, entries, replay, Chess, coords)
  const panel=el('overviewPanel')
  const wins=games.filter(g=>g.result==='赢').length
  const draws=games.filter(g=>g.result==='和').length
  const losses=games.filter(g=>g.result==='输').length
  const unknown=games.length-wins-draws-losses
  el('scope').textContent=tr(games.length+' 局　'+wins+' 胜　'+draws+' 和　'+losses+' 负',[games.length+(games.length===1?' game':' games'),wins+(wins===1?' win':' wins'),draws+(draws===1?' draw':' draws'),losses+(losses===1?' loss':' losses')].join(' · '))
  if(unknown)el('scope').textContent+=' · '+tr('结果未知','Unknown')+' × '+unknown
  const note=orderNote(archiveOrder(games,local))
  el('breakdown').textContent=note
  el('breakdown').hidden=!note
  el('breakdown').dir='auto'
  renderRecap({games,entries,visit,Chess,piece,patterns:a,centerLesson,replay,train,log,dueItems,begin,local})
  const tabs = [el('globalTab'), el('gameTab')]
  function select(n) {
    panel.hidden = n !== 0
    el('perGamePanel').hidden = n !== 1
    tabs.forEach((b, j) => {
      b.setAttribute('aria-selected', String(j === n))
      b.tabIndex = j === n ? 0 : -1
    })
    if (n === 1) prepare()
  }
  tabs.forEach((button, j) => {
    button.onclick = () => select(j)
    button.onkeydown = (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
      e.preventDefault()
      const n = e.key === 'Home' ? 0 : e.key === 'End' ? 1 : 1 - j
      select(n)
      tabs[n].focus()
    }
  })
  select(0)
  return a
}

// Group actual decisions in game order. Keep engine suggestions separate from the reply.
function purpose(Chess, m, reply, alt, threat, g, q) {
  if (q.story?.intent) return q.story.intent
  const after = new Chess(alt.after),
    side = g.side,
    name = man[alt.piece]
  if (alt.san.endsWith('#')) {
    const lead =
      m.san.endsWith('+') && reply
        ? reply.captured && reply.to === m.to
          ? '实战中，对方直接吃掉了将军的棋子。'
          : reply.piece === 'k'
            ? '你将军后，对方的王还有地方躲。'
            : '你将军后，对方还有办法挡住进攻。'
        : ''
    return lead + '换成这一步，对方既不能把王移到安全格，也没法挡住攻击或吃掉将军的棋子，所以当场就赢。'
  }
  if (q.theme === '防止被将杀') {
    const actual = new Chess(m.after)
    const loss = actual.moves({ verbose: true }).find((x) => x.san.endsWith('#'))
    if (loss && !after.moves({ verbose: true }).some((x) => x.san.endsWith('#')))
      return '实战走完，对方用' + man[loss.piece] + '就能一步将杀。建议走法消除了这个立即输棋的威胁。'
  }
  if (threat?.captured) {
    const victim = man[threat.captured],
      attacker = man[threat.piece]
    if (alt.captured && alt.to === threat.from)
      return '先吃掉威胁你的' + attacker + '，它就没有机会再来吃你的' + victim + '。'
    if (alt.from === threat.to && !after.attackers(alt.to, after.turn()).includes(threat.from))
      return (
        '原地的' +
        victim +
        '在对方' +
        attacker +
        '的攻击范围内。这样移动后，它就离开了这枚' +
        attacker +
        '能直接吃到的位置。'
      )
    if (after.get(threat.to)?.color === side && after.get(threat.to)?.type === threat.captured) {
      const take = after.moves({ verbose: true }).find((x) => x.from === threat.from && x.to === threat.to)
      if (take) {
        const ret = new Chess(take.after).moves({ verbose: true }).find((x) => x.to === take.to)
        if (ret)
          return (
            '如果对方仍用' +
            attacker +
            '吃你的' +
            victim +
            '，你就能用' +
            man[ret.piece] +
            '吃回来。这样交换是否划算，还要看双方各损失了什么。'
          )
      } else if (alt.san.endsWith('+'))
        return '对方必须先应付将军，这一手就不能直接用' + attacker + '吃掉你的' + victim + '。'
    }
  }
  if (alt.san.endsWith('+'))
    return '将军会迫使对方先保住王。趁它应对时，看看你的下一步能不能赢子，或继续封住王的退路。'
  if (alt.captured) {
    if (m.captured && m.to === alt.to && m.piece === 'k')
      return '两种走法都能吃到同一枚棋子。让' + name + '去吃，王能留在原位，不必亲自走到前面。'
    const ret = after.moves({ verbose: true }).some((x) => x.to === alt.to && x.captured)
    if (!ret) return '吃完后，对方下一步不能直接吃回这枚' + name + '。这就是这次吃子机会值得先看的原因。'
    return (
      '这里要把交换算完。用' +
      name +
      '吃掉对方的' +
      man[alt.captured] +
      '之后，先看对方会用谁吃回来，再决定要不要换。'
    )
  }
  const middle = ['d4', 'e4', 'd5', 'e5'].filter((s) => after.attackers(s, side).includes(alt.to))
  if (middle.length)
    return (
      '这一步让' + name + '看住了中心的 ' + middle.length + ' 格。对方想占这些格子时，就得先考虑会不会被吃。'
    )
  if (threat?.san.endsWith('+'))
    return '对方一旦将军，你就得先救王。把这次将军提前算进去，才能判断自己的计划还有没有时间完成。'
  return (
    '比较两种走法时，先看' +
    name +
    '移动后能帮到谁，再看对方最直接的回应。这样才知道下回合还能不能继续原来的计划。'
  )
}

export function reviewRows(g, hist, entries, Chess, coords) {
  const byFen = new Map(entries.map((q) => [q.fen, q]))
  const result = []
  for (const [i, m] of hist.entries()) {
    const q = byFen.get(m.before)
    if (!q || m.color !== g.side || q.played !== coords(m)) continue
    const alt = choice(Chess, q),
      reply = hist[i + 1],
      L = lesson(Chess, q)
    const line = q.coaching ? null : uncovered(g,hist,i)
    if (en) {
      result.push({
        i,
        q,
        turn: Math.floor(i / 2) + 1,
        line,
        main: line?.title || L.title,
        actual: moveEN(m, g.side) + ' ' + (reply ? moveEN(reply, g.side) : 'The game ended here.') + ' ' + captureCredit(m),
        suggestion: suggestEN(alt),
        mistake: line ? line.warning+' '+line.cost : L.mistake,
        intent: line?.idea || L.intent,
      })
      continue
    }
    const file = alt.to.charCodeAt(0) - alt.from.charCodeAt(0),
      rank = alt.to[1] - alt.from[1],
      side = g.side === 'w' ? 1 : -1
    const x = file * side,
      y = rank * side
    const direction = (x > 0 ? '右' : x < 0 ? '左' : '') + (y > 0 ? '前' : y < 0 ? '后' : '')
    const where =
      alt.piece === 'n'
        ? '马往' + direction + '方跳'
        : alt.flags.includes('k') || alt.flags.includes('q')
          ? '让王和车一起移动'
          : man[alt.piece] + '往' + direction + '方走' + Math.max(Math.abs(file), Math.abs(rank)) + '格'
    const reason = alt.san.endsWith('#')
      ? '，这一步就能赢。'
      : alt.san.endsWith('+')
        ? '，先将军。'
        : alt.promotion
          ? '，升变成' + man[alt.promotion] + '。'
          : '。'
    const suggestion = alt.captured
      ? '用' + man[alt.piece] + '吃掉对方的' + man[alt.captured] + reason
      : where + reason
    const mistake = L.mistake.replace('刚才', '这里').replace('小心这枚', '留意这枚')
    const actual = tellMove(m, g.side) + (reply ? tellMove(reply, g.side) : '对局到这里结束。') + captureCredit(m)
    const threat = q.risk ? choice(Chess, { fen: m.after, answer: q.risk }) : null
    const main = themeText(q.theme)
    result.push({
      i,
      q,
      turn: Math.floor(i / 2) + 1,
      line,
      main: line?.title || q.title || main,
      actual,
      suggestion,
      mistake: line ? line.warning+line.cost : mistake,
      intent: line?.idea || (q.coaching&&q.story.intent) || purpose(Chess, m, reply, alt, threat, g, q),
    })
  }
  return result
}
export function journal({
  host,
  local,
  games,
  entries,
  replay,
  Chess,
  coords,
  visit,
  focus,
  selectGame = () => {},
}) {
  host.replaceChildren()
  const node = (tag, s, cls) => {
    const a = document.createElement(tag)
    a.textContent = translate(s)
    if (cls) a.className = cls
    return a
  }
  const title = node('div', '', 'journalTop')
  title.append(node('h2', tr('选择对局', 'Select game')))
  const select = node('select', '')
  select.setAttribute('aria-label', tr('选择要看的对局', 'Game to review'))
  title.append(select)
  host.append(title)
  const page = node('div', '', 'gamePage')
  host.append(page)
  const addAction = (name, fn, cls) => {
    const b = node('button', name, cls)
    b.onclick = fn
    return b
  }
  const views = new Map(),
    finishes = new Set()
  const records = (g) => {
    if (!views.has(g.idx)) {
      const board = replay(g)
      if (board.isCheckmate()) finishes.add(g.idx)
      views.set(g.idx, reviewRows(g, board.history({ verbose: true }), entries(g), Chess, coords))
    }
    return views.get(g.idx)
  }
  const order = archiveOrder(games, local)
  // Consecutive games may share one date heading. Never collect separate
  // runs of the same date: that would silently reorder a mixed import.
  let group, lastDay
  for (const g of games) {
    const day = order === 'site' ? '' : playedDate(g.day)
    if (day && day !== lastDay) {
      group = document.createElement('optgroup')
      group.dir = 'ltr'
      group.label = day
      select.append(group)
    }
    const label = gameName(g, games, order, 'journal')
    const option = new Option(translate(label), g.idx)
    option.dir = isRTL(lang) ? 'rtl' : 'ltr'
    const parent = day ? group : select
    parent.append(option)
    lastDay = day
  }
  const render = (g) => {
    if (!g) return
    selectGame(g)
    host.dataset.game = g.idx
    select.value = g.idx
    page.replaceChildren()
    const rows = records(g),
      at = games.indexOf(g)
    const bar = node('div', '', 'gameBar')
    const byDate = chronological(order)
    const nav = step => {
      const earlierInList = step < 0
      const target = games[at + step]
      const name = !target ? '' : byDate
        ? (earlierInList ? tr('‹ 较新', '‹ Newer') : tr('较早 ›', 'Older ›'))
        : (earlierInList ? '‹ ' : '') + gameLabel(target, games, order) + (earlierInList ? '' : ' ›')
      const cls = earlierInList ? 'gamePrev' : 'gameNext'
      const button = addAction(name, () => {
        render(target)
        // The old button was removed. At a boundary return to the picker
        // instead of reversing direction on the next press of Enter.
        const again = page.querySelector('.' + cls + ':enabled')
        const focusTarget = again || select
        focusTarget.focus({preventScroll:true})
      }, cls)
      button.disabled = !target
      button.hidden = !target
      return button
    }
    const endings = rows.filter(r => r.q.band === '收尾机会').length
    const points = rows.length - endings
    const day = order === 'site' ? '' : playedDate(g.day)
    const details = [day ? Math.ceil(g.moves.length / 2) + (en ? ' moves' : ' 回合') : gameLabel(g, games, order)]
    if (points) details.push(points + (en ? ' review points' : ' 处复习点'))
    if (endings) details.push(endings + (en ? ' faster finishes' : ' 次收尾机会'))
    const status = node('strong', details.join(' · '))
    if (day) {
      const date = node('time', day)
      date.dateTime = day
      date.dir = 'ltr'
      status.append(date)
    }
    bar.append(nav(-1), status, nav(1))
    page.append(bar)
    const hist = replay(g).history({ verbose: true })
    const guard = guardLeft(hist, g.raw12)
    const actions = node('div', '', 'gameActions')
    const firstTry = rows.find((r) => r.q.focus)
    if (firstTry)
      actions.append(
        addAction(
          en ? 'Start with move ' + firstTry.turn : '先练第 ' + firstTry.turn + ' 回合',
          () => visit(g, firstTry.q, 'pair'),
          'journalLink',
        ),
      )
    if (rows.length)
      actions.append(
        addAction(
          tr('▶ 连看本局错题', '▶ Play all clips'),
          () => visit(g, rows[0].q, 'chain'),
          'journalPlay',
        ),
      )
    actions.append(addAction(tr('看整局', 'Full game'), () => visit(g, null, 'whole'), 'journalLink'))
    if (finishes.has(g.idx))
      actions.append(
        addAction(tr('看将杀', 'See mate'), () => visit(g, null, 'mate'), 'journalLink watchMate'),
      )
    page.append(actions,exportActions(g,ordinal(g,games)))
    const bright = moments(hist,g.side,rows,g.best,Chess,g.stars).filter(e=>e.type==='star')
    if(!bright.length&&!rows.length&&!guard)page.append(node('p',tr('这局暂无复盘片段。','No review clips yet.')))
    renderScenes(page,g,hist,rows,bright,guard,visit,tellMove)
  }
  select.onchange = () => render(games.find((g) => g.idx === Number(select.value)))
  render(games.find((g) => g.idx === focus) || games[0])
}

export function attachPlayer({
  library,
  local,
  entries,
  activate,
  paint,
  practice,
  Chess,
  replay,
  coords,
  selectGame = () => {},
}) {
  const el = (id) => document.getElementById(id),
    say = (id, t) => (el(id).textContent = translate(t)),
    hide = (id, b) => (el(id).hidden = b),
    on = (id, fn) => (el(id).onclick = fn)
  let g,
    hist = [],
    clips = [],
    frames = [],
    k = 0,
    chosen = 0,
    mode = 'clips',
    active = false,
    playing = false,
    timer,
    anims = [],
    version = 0,
    first = true,
    pending = null
  const clip = () => mode === 'clips',
    speed = () => Number(el('rate').value),
    current = () =>
      clip() ? clips[chosen] : clips.find((c) => c.i === k - 1 || (paired === c.i && k === c.i + 2))
  const last = () => k === frames.length - 1
  let deep = null,
    paired = null,
    openingEnd = null
  let events = [],
    buttons = [],
    eventAt = new Map()
  function markJump(mark) {
    if (clip() || !active) return
    seek(mark.i)
    if (mark.type === 'error') {
      paired = mark.i
      playing = true
    }
    stepTo(mark.i + 1)
  }
  function rail() {
    const box = el('marks')
    box.replaceChildren()
    buttons = []
    events = moments(hist, g.side, clips, g.best, Chess, g.stars)
    eventAt = new Map(events.map((x) => [x.i + 1, x]))
    const counts = { star: 0, error: 0 }
    for (const event of events) {
      const b = document.createElement('button'),
        star = event.type === 'star'
      const finish = event.band === '收尾机会'
      b.className = 'mark ' + event.type + (finish ? ' finish' : '')
      b.textContent = star ? '★' : finish ? '◇' : '!'
      b.dataset.ply = event.i + 1
      b.title =
        (star ? tr('亮点', 'Highlight') : band(event.band)) +
        ' ' +
        ++counts[event.type] +
        tr(' · 第 ', ' · Move ') +
        (Math.floor(event.i / 2) + 1) +
        tr(' 回合 · ', ' · ') +
        event.title
      b.setAttribute('aria-label', b.title)
      b.onclick = () => markJump(event)
      const gap = document.createElement('span')
      gap.style.flex = String(event.i - (buttons.length ? events[buttons.length - 1].i : 0)) + ' 0 0'
      gap.setAttribute('aria-hidden', 'true')
      box.append(gap, b)
      buttons.push(b)
    }
    const tail = document.createElement('span')
    tail.style.flex = String(hist.length - (events.at(-1)?.i ?? 0) - 1) + ' 0 0'
    box.append(tail)
    for (const type of ['star', 'error']) {
      const b = el(type + 'Count')
      b.textContent =
        type === 'star'
          ? counts.star
            ? tr('★ 精选 ', '★ Best ') + counts.star
            : Array.isArray(g.stars)
              ? tr('暂未精选', 'None yet')
              : tr('待分析', 'Pending')
          : tr('错题 ', 'Clips ') + counts.error
      b.disabled = !counts[type]
      b.onclick = () => {
        const group = events.filter((t) => t.type === type)
        markJump(group.find((t) => t.i >= k) || group[0])
      }
    }
  }
  function updateRail() {
    hide('points', clip())
    el('study').classList.toggle('fullGame', !clip())
    if (clip()) return
    const p = paired !== null ? paired + 1 : (pending ?? k)
    let focus
    for (const [idx, b] of buttons.entries()) {
      const isHere = events[idx].i + 1 === p
      b.setAttribute('aria-current', String(isHere))
      if (isHere) focus = b
    }
    const box = el('marks')
    if (
      focus &&
      (focus.offsetLeft < box.scrollLeft + 4 ||
        focus.offsetLeft + focus.offsetWidth > box.scrollLeft + box.clientWidth - 4)
    )
      box.scrollLeft = focus.offsetLeft - box.clientWidth / 2 + focus.offsetWidth / 2
    if (!p) box.scrollLeft = 0
  }

  let dots = []
  function buildMistakes() {
    const row = el('clipDots')
    row.replaceChildren()
    dots = []
    for (const [j, c] of clips.entries()) {
      const b = document.createElement('button')
      b.className = c.q.band === '收尾机会' ? 'finish' : ''
      b.textContent = j + 1
      b.title =
        band(c.q.band) +
        ' ' +
        (j + 1) +
        tr(' · 第 ', ' · Move ') +
        (Math.floor(c.i / 2) + 1) +
        tr(' 回合 · ', ' · ') +
        questionTitle(c.q)
      b.setAttribute('aria-label', b.title)
      b.onclick = () => startClip(j, true)
      row.append(b)
      dots.push(b)
    }
    say('clipCount', tr('错题 ', 'Clips · ') + clips.length)
    el('clipBack').onclick = () => startClip(chosen - 1, true)
    el('clipAhead').onclick = () => startClip(chosen + 1, true)
  }
  function updateMistakes() {
    const c = current(),
      isClip = clip()
    el('study').classList.toggle('focusMode', isClip)
    hide('clipRail', !isClip || !c)
    hide('choices', !isClip || !c)
    hide('scrub', isClip && !!c)
    hide('fromWhole', isClip || !c)
    if (!isClip || !c) return
    const row = el('clipDots'),
      activeDot = dots[chosen]
    for (const [i, dot] of dots.entries()) dot.setAttribute('aria-current', String(i === chosen))
    if (
      activeDot &&
      (activeDot.offsetLeft < row.scrollLeft + 2 ||
        activeDot.offsetLeft + activeDot.offsetWidth > row.scrollLeft + row.clientWidth - 2)
    )
      row.scrollLeft = activeDot.offsetLeft - row.clientWidth / 2 + activeDot.offsetWidth / 2
    el('clipBack').disabled = chosen === 0
    el('clipAhead').disabled = chosen === clips.length - 1
    const stage = frames[pending ?? k]?.kind
    el('mine').setAttribute('aria-pressed', String(['error', 'reply'].includes(stage)))
    el('better').setAttribute('aria-pressed', String(stage === 'reference'))
    say(
      'origin',
      band(c.q.band) +
        ' ' +
        (chosen + 1) +
        ' / ' +
        clips.length +
        tr(' · 第 ', ' · Move ') +
        (Math.floor(c.i / 2) + 1) +
        tr(' 回合', ''),
    )
  }
  function example(kind) {
    const c = current()
    if (!c || !active) return
    const index = clips.indexOf(c)
    if (!clip()) {
      const played = k - c.i
      setMode('clips', false, index)
      k = played
    }
    stop()
    cancel()
    // Travel between branches through their shared decision position.
    // Replaying the same move backs it up first. Each step is cancellable.
    const before = frames[k]?.kind
    const here =
      before === 'reply' ? 2 : before === 'reference' ? 3 : ['error', 'undoReply'].includes(before) ? 1 : 0
    frames = clipPlan(hist, c.i, true)
    const ref = frames.length - 1,
      origin = ref - 1
    const target = frames.findIndex((f) => f.kind === kind)
    if (target < 1) return startClip(index, false)
    const path = []
    k = here === 3 ? ref : here
    if (here === 3) path.push(origin)
    if (here === 2) path.push(1)
    if (here === 1 || here === 2) path.push(0)
    path.push(target)
    stepTo(path.shift(), path, true)
  }
  on('mine', () => example('error'))

  on('better', () => current()?.q.finish ? visit(g,current().q,'solution') : example('reference'))
  on('fromWhole', () => current()?.q.finish ? visit(g,current().q,'solution') : example('reference'))

  function cancel() {
    silence()
    clearTimeout(timer)
    version++
    for (const a of anims) a.cancel()
    anims = []
    pending = null
  }
  function button() {
    say(
      'togglePlay',
      playing || anims.some((a) => a.playState === 'running')
        ? tr('Ⅱ　暂停', 'Ⅱ Pause')
        : pending !== null
          ? tr('▶　继续', '▶ Resume')
          : last()
            ? tr('↻　重播', '↻ Replay')
            : tr('▶　播放', '▶ Play'),
    )
    el('togglePlay').setAttribute('aria-pressed', String(playing))
  }
  function stop() {
    if (pending !== null) silence()
    playing = false
    clearTimeout(timer)
    for (const a of anims) a.pause()
    button()
  }
  function leave() {
    exitDeep(false)
    openingEnd = null
    stop()
    cancel()
    paired = null
    clearMate()
    active = false
  }
  function pos(j) {
    if (deep) return frames[j]
    const f = frames[j] || { kind: 'empty', ply: 0 },
      p = f.ply
    const m =
      f.kind === 'reference'
        ? choice(Chess, current().q)
        : ['whole', 'error', 'reply'].includes(f.kind)
          ? hist[p - 1]
          : null
    return { ...f, m, fen: m?.after || hist[p - 1]?.after || hist[0]?.before || new Chess().fen() }
  }
  function caption(title, text, tone = 'actual') {
    say('phase', title)
    say('context', text)
    el('board').dataset.tone = tone
    el('phase').dataset.tone = tone
    el('coach').dataset.tone = tone
  }
  function explainIndex() {
    return current()?.i ?? (eventAt.get(k)?.type === 'star' ? k - 1 : -1)
  }
  function exitDeep(redraw = true) {
    if (!deep) return
    stop()
    cancel()
    ;({ frames, k, paired } = deep)
    deep = null
    el('study').classList.remove('deep')
    hide('branches', true)
    if (redraw) render()
  }
  on('explain', () => {
    if (deep) return exitDeep()
    const i = explainIndex()
    const lines = insight(g, hist, i, tellMove)
    if (!lines.length) return
    stop()
    cancel()
    deep = { frames, k, paired, i }
    openingEnd = paired = null
    el('study').classList.add('deep')
    const box = el('branches')
    box.replaceChildren()
    hide('branches', false)
    for (const line of lines) {
      const b = document.createElement('button')
      b.textContent = translate(line.label)
      b.dataset.kind = line.kind
      b.onclick = () => {
        stop()
        cancel()
        deep.line = line
        frames = line.frames
        for (const tab of box.children) tab.setAttribute('aria-pressed', String(tab === b))
        k = 0
        render()
        play()
      }
      box.append(b)
    }
    const preferred = frames[k]?.kind === 'reference' ? 'better' : 'actual'
    ;(box.querySelector('[data-kind="' + preferred + '"]') || box.firstChild).click()
  })
  function controls() {
    const c = current(),
      input = el('scrub')
    input.max = Math.max(1, frames.length - 1)
    input.value = k
    input.style.setProperty?.('--progress', (100 * k) / input.max + '%')
    for (const id of ['scrub', 'togglePlay', 'restart', 'end']) el(id).disabled = !frames.length
    el('prev').disabled = k === 0 && pending === null
    el('forward').disabled = last() && pending === null
    if (deep) {
      say('explain', tr('返回回放', 'Back'))
      say('origin', k + ' / ' + (frames.length - 1))
      button()
      return
    }
    const i = explainIndex()
    hide('explain', i < 0 || !g.raw12?.some((r) => r.i === i && Array.isArray(r.options)))
    say('explain', tr('看懂这步', 'Explore'))
    hide('replayQ', !c)
    hide('thisClip', !c || clip())
    hide('nextClip', !clip() || clips.length < 2)
    say(
      'nextClip',
      chosen === clips.length - 1 ? tr('回到第一处', 'First clip') : tr('下一处错题', 'Next clip'),
    )
    say(
      'origin',
      en
        ? clip()
          ? clips.length
            ? 'Clip ' + (chosen + 1) + ' / ' + clips.length
            : 'No clips'
          : k + ' / ' + hist.length
        : clip()
          ? clips.length
            ? '第 ' + (chosen + 1) + ' / ' + clips.length + ' 处'
            : '暂无错题'
          : k + ' / ' + hist.length + ' 步',
    )
    el('clipSelect').value = chosen
    button()
    updateRail()
    updateMistakes()
  }
  function render(effect = false) {
    clearMate()
    const { kind, fen, m, ply } = pos(k),
      c = deep ? null : current(),
      q = c?.q,
      L = q && (kind==='reference'?referenceLesson(Chess,q):lesson(Chess,q))
    paint(fen, m, first, g)
    first = false
    const star = !deep && !clip() && eventAt.get(ply)?.type === 'star'
    const who = m?.color === g.side ? '你' : '对方'
    if (deep) {
      const { line, i } = deep
      const title = tr('第 ' + (Math.floor(i / 2) + 1) + ' 回合', 'Move ' + (Math.floor(i / 2) + 1))
      caption(title + ' · ' + line.label + (line.kind === 'actual' ? '' : tr('（推演）', ' · What if')),
        frames[k].text, line.kind === 'actual' ? 'actual' : 'reference')
      frames[k].spots.forEach(point)
    } else if (kind === 'empty')
      caption(
        tr('本局暂无错题片段', 'No clips in this game'),
        g.errors === undefined
          ? tr('可以先看整局，或选另一局。', 'Try the full game or choose a different one.')
          : tr('可以播放整局，或换一局看看。', 'Replay the full game or select another.'),
      )
    else if (kind === 'before') {
      const t = hist[c.i]
      point(t.from)
      caption(
        band(q.band) + ' · ' + questionTitle(q),
        L.intro || '留意圈起来的' + man[t.piece] + '，看看你当时怎么走。',
      )
    } else if (kind === 'reference') {
      caption(tr('✓ 建议走法', '✓ Suggested move'), L.answer, 'reference')
      if (L.guard) point(L.guard)
      q.marks?.forEach(point)
    } else if (kind === 'undoReply')
      caption(tr('正在倒回', 'Rewinding'), tr('先退回对方刚走的这一步。', 'Undoing the reply first.'), 'back')
    else if (kind === 'rewind') {
      point(q.answer.slice(0, 2))
      caption(tr('回到你走之前', 'Before your move'), L.rethink || L.hint, 'back')
    } else if (kind === 'reply' || (paired !== null && k === paired + 2))
      caption(tr('实战 · 对方回应', 'Game · Reply'), L?.reply || tellMove(m, g.side), 'reply')
    else if (star) {
      ;(eventAt.get(ply).marks||eventAt.get(ply).link)?.forEach(point)
      caption(
        tr('★ 棋回精选 · ', '★ Highlight · ') + eventAt.get(ply).title,
        eventAt.get(ply).reason || tellMove(m, g.side),
        'star',
      )
    } else if (q) {
      caption(band(q.band) + ' · ' + questionTitle(q), L.mistake, q.band === '收尾机会' ? 'finish' : 'error')
      if (L.watch) point(L.watch)
    } else if (!m)
      caption(
        tr('从开局看起', 'Starting position'),
        en
          ? 'You play ' + sideName(g.side) + '. White moves first.'
          : '你执' + (g.side === 'w' ? '白' : '黑') + '，白方先走。',
      )
    else if (en)
      caption(
        ply === hist.length
          ? 'Game over · ' + resultName(g.result)
          : m.color === g.side
            ? 'Your move'
            : 'Opponent’s move',
        moveEN(m, g.side),
      )
    else
      caption(
        ply === hist.length
          ? g.result==='?'?'棋谱结束，结果未知':'对局结束，你' + { 赢: '赢了', 输: '输了', 和: '和对方打平了' }[g.result]
          : who + '的走法',
        tellMove(m, g.side),
      )
    if (m) {
      square(m.to)?.classList.add('arrived')
      if (m.san.endsWith('#') || m.san.endsWith('+')) {
        const king = new Chess(fen)
          .board()
          .flat()
          .find((p) => p?.type === 'k' && p.color !== m.color)
        if (king) square(king.square)?.classList.add('check')
      }
    }
    if (m) {
      const badge =
        kind === 'reference'
          ? '✓'
          : star
            ? '★'
            : q && kind !== 'reply' && !(paired !== null && k === paired + 2)
              ? q.band === '收尾机会'
                ? '◇'
                : '!'
              : ''
      const tile = square(m.to)
      if (badge && tile) tile.dataset.badge = badge
    }
    if (effect && m) shatter(m, Chess)
    controls()
  }
  function schedule() {
    clearTimeout(timer)
    if (!active || !playing || pending !== null) return
    if (deep) {
      if (last()) return stop()
      const pause = Math.max(2300, frames[k].text.length * (en ? 45 : 105))
      timer = setTimeout(() => stepTo(k + 1), pause / speed())
      return
    }
    if (openingEnd !== null && k >= openingEnd) {
      openingEnd = null
      return stop()
    }
    if (!clip() && paired !== null && k >= Math.min(paired + 2, hist.length)) return stop()
    if (last() && !(clip() && el('chain').checked && chosen + 1 < clips.length)) return stop()
    const stage = frames[k].kind
    const pause =
      stage === 'error' || (!clip() && paired !== null)
        ? 3500
        : { before: 730, reply: 2200, undoReply: 320, rewind: 1650, reference: 4400 }[stage] ||
          (current() || eventAt.has(k) ? 3700 : 1000)
    const delay = Math.max(pos(k).m?.san.endsWith('#') ? 1600 : 0, pause / speed())
    timer = setTimeout(() => {
      if (!playing || !active) return
      if (last()) startClip(chosen + 1, true)
      else stepTo(k + 1)
    }, delay)
  }
  function stepTo(j, path = [], direct = false) {
    cancel()
    render()
    if (j === k || !frames[j]) return schedule()
    if (direct && j === frames.length - 1 && frames[j].kind === 'reference' && k === 0) k = j - 1
    const prior = pos(k),
      after = pos(j)
    const m =
      deep ? (j > k ? after.m : prior.m) : after.kind === 'reference'
        ? after.m
        : prior.kind === 'reference'
          ? prior.m
          : hist[Math.max(prior.ply, after.ply) - 1]
    const reverse = m?.after === prior.fen && m?.before === after.fen
    if (!m || (!reverse && (prior.fen !== m.before || after.fen !== m.after))) return seek(j)
    const alt = after.kind === 'reference',
      err = after.kind === 'error' || (!clip() && clips.some((c) => c.i === j - 1)),
      who = m.color === g.side ? '你' : '对方'
    // Keep the question visible while the piece travels in a guided line.
    if (!deep && en) {
      caption(
        reverse
          ? 'Rewinding'
          : alt
            ? '✓ Suggested move'
            : after.kind === 'reply'
              ? 'Reply'
              : m.color === g.side
                ? 'Your move'
                : 'Opponent’s move',
        reverse
          ? 'Returning the ' + pieceName[m.piece] + ' to its previous square.'
          : alt
            ? 'Watch the ' + pieceName[m.piece] + '.'
            : moveEN(m, g.side),
        reverse ? 'back' : alt ? 'reference' : err ? 'error' : after.kind === 'reply' ? 'reply' : 'actual',
      )
    } else if (!deep) {
      caption(
        reverse
          ? tr('正在倒回', 'Rewinding')
          : alt
            ? tr('✓ 建议走法', '✓ Suggested move')
            : after.kind === 'reply'
              ? '对方回应'
              : err
                ? '我的走法'
                : who + '的走法',
        reverse
          ? '把' + man[m.piece] + '退回原位。'
          : alt
            ? '这一次，看看' + man[m.piece] + '能走到哪里。'
            : tellMove(m, g.side),
        reverse ? 'back' : alt ? 'reference' : err ? 'error' : after.kind === 'reply' ? 'reply' : 'actual',
      )
    }
    el('board')
      .querySelectorAll('[data-badge]')
      .forEach((b) => delete b.dataset.badge)
    el('board')
      .querySelectorAll('.lit,.look,.check,.arrived')
      .forEach((b) => b.classList.remove('lit', 'look', 'check', 'arrived'))
    pending = j
    const token = version
    anims = glide(m, reverse, speed() * (reverse ? (direct ? 1.7 : 1.32) : 1))
    controls()
    Promise.all(anims.map((a) => a.finished))
      .then(() => {
        if (token !== version || !active) return
        k = j
        pending = null
        anims = []
        if (path.length) {
          stepTo(path.shift(), path, direct)
          return
        }
        if (direct && clip() && frames[k].kind === 'error' && hist[current().i + 1]) {
          frames = clipPlan(hist, current().i, false)
          playing = true
        }
        if (direct && !el('compare').checked && frames[k].kind !== 'reference')
          frames = clipPlan(hist, current().i, false)
        render(!reverse)
        schedule()
      })
      .catch((e) => {
        if (e.name !== 'AbortError') console.error(e)
      })
  }
  function play() {
    if (!active || !frames.length) return
    if (!clip() && paired !== null && (last() || k >= paired + 2)) paired = null
    playing = true
    if (pending !== null) {
      for (const a of anims) {
        a.play()
        pausedLandings.get(a)?.()
        pausedLandings.delete(a)
      }
      button()
      return
    }
    if (last()) {
      if (clip() && !el('compare').checked && frames.at(-1)?.kind === 'reference')
        return startClip(chosen, true)
      if (!deep && clip() && el('chain').checked && chosen === clips.length - 1) return startClip(0, true)
      k = 0
      render()
    }
    button()
    schedule()
  }
  function toggle() {
    if (playing || anims.some((a) => a.playState === 'running')) stop()
    else play()
  }
  function seek(n, effect = false) {
    openingEnd = null
    stop()
    cancel()
    paired = null
    k = Math.max(0, Math.min(n, frames.length - 1))
    render(effect)
  }
  function jump(by) {
    openingEnd = null
    stop()
    paired = null
    if (pending !== null) {
      const j = pending
      seek(Math.sign(j - k) === by ? j : k)
      return
    }
    stepTo(k + by)
  }
  function startClip(j, auto) {
    exitDeep(false)
    stop()
    cancel()
    k = 0
    chosen = Math.max(0, Math.min(j, clips.length - 1))
    frames = clips.length ? clipPlan(hist, clips[chosen].i, el('compare').checked) : []
    render()
    if (auto && frames.length) play()
  }
  function setMode(next, auto = false, j = 0) {
    exitDeep(false)
    openingEnd = null
    stop()
    cancel()
    paired = null
    mode = next
    el('whole').setAttribute('aria-pressed', String(!clip()))
    el('mistakes').setAttribute('aria-pressed', String(clip()))
    hide('clipOptions', !clip())
    hide('clipSelect', !clip() || clips.length < 2)
    if (clip()) return startClip(j, auto)
    frames = Array.from({ length: hist.length + 1 }, (_, ply) => ({ kind: 'whole', ply }))
    k = j
    render()
    if (auto) play()
  }
  function open(game, focus = null, how = 'whole', auto = false) {
    if (!game) return
    leave()
    activate()
    active = true
    g = game
    selectGame(g)
    first = true
    const select = el('gameSelect')
    select.replaceChildren()
    const all = library()
    const order = archiveOrder(all, local)
    for (const x of all) select.add(new Option(translate(gameName(x, all, order, 'playback')), x.idx))
    select.value = g.idx
    hist = replay(g).history({ verbose: true })
    const jobs = new Map(entries(g).map((q) => [q.fen, q]))
    clips = []
    const list = el('clipSelect')
    list.replaceChildren()
    for (const [i, m] of hist.entries()) {
      const q = jobs.get(m.before)
      if (m.color === g.side && q && coords(m) === q.played) {
        list.add(new Option(translate(clips.length + 1 + ' · ' + band(q.band) + ' · ' + questionTitle(q)), clips.length))
        clips.push({ i, q })
      }
    }
    rail()
    buildMistakes()
    el('chain').checked = false
    const j = clips.findIndex((c) => c.q.fen === focus?.fen)
    setMode(
      how === 'clips' && !clips.length ? 'whole' : how,
      auto,
      j < 0 ? 0 : how === 'whole' ? clips[j].i + 1 : j,
    )
  }
  on('whole', () => {
    const c = current()
    if (clip() && c) {
      setMode('whole', false, c.i)
      markJump({ i: c.i, type: 'error' })
    } else setMode('whole', true)
  })
  on('mistakes', () => {
    const here = clips.indexOf(current())
    setMode(
      'clips',
      true,
      here >= 0
        ? here
        : Math.max(
            0,
            clips.findIndex((c) => c.i >= k),
          ),
    )
  })
  on('restart', () => seek(0))
  on('end', () => seek(frames.length - 1, true))
  on('prev', () => jump(-1))
  on('forward', () => jump(1))
  on('togglePlay', toggle)
  on('replayQ', () => {
    const c = current()
    if (c) {
      leave()
      practice(c.q)
    }
  })
  on('thisClip', () => {
    const j = clips.indexOf(current())
    if (j >= 0) setMode('clips', true, j)
  })
  on('nextClip', () => startClip((chosen + 1) % clips.length, true))
  el('compare').onchange = () => startClip(chosen, playing)
  el('clipSelect').onchange = (e) => startClip(+e.target.value, true)
  el('rate').onchange = schedule
  el('scrub').oninput = (e) => seek(Number(e.target.value))
  el('gameSelect').onchange = (e) =>
    open(
      library().find((x) => x.idx === +e.target.value),
      null,
      'whole',
      false,
    )
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && active) stop()
  })
  document.addEventListener('keydown', (e) => {
    if (
      !active ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      document.querySelector('dialog[open]') ||
      ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)
    )
      return
    if (deep && e.key === 'Escape') return exitDeep()
    if (['ArrowRight', 'ArrowLeft'].includes(e.key)) {
      e.preventDefault()
      jump(e.key === 'ArrowRight' ? 1 : -1)
    }
    if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
      e.preventDefault()
      toggle()
    }
  })
  function visit(g, q, action) {
    stopInline()
    if (action?.range) {
      open(g, null, 'whole')
      seek(action.start)
      openingEnd = action.stop
      play()
      return
    }
    if (action === 'opening') {
      open(g, null, 'whole')
      openingEnd = Math.min(hist.length, g.side === 'w' ? 15 : 16)
      play()
      return
    }
    if (action === 'mate') {
      open(g, null, 'whole')
      seek(hist.length - 1)
      stepTo(hist.length)
      return
    }
    open(g, q, action === 'whole' ? 'whole' : 'clips', !['better','explain','solution'].includes(action))
    if (action === 'explain'||action==='solution') {
      el('explain').click()
      if(action==='solution')el('branches').querySelector('[data-kind="better"]')?.click()
    }
    if (action === 'chain') el('chain').checked = true
    if (action === 'better') example('reference')
  }
  return {
    open,
    visit,
    leave,
    stop,
    snapshot: () => ({ mode, k: deep?.k ?? k, chosen, openingEnd, comparison: (deep?.frames ?? frames).some((f) => f.kind === 'reference') }),
    restore: (game, x) => {
      open(game, null, x.mode, false)
      if (clip()) {
        startClip(x.chosen, false)
        if (x.comparison && current()) frames = clipPlan(hist, current().i, true)
      }
      seek(x.k)
      // Manual seeking clears the excerpt. A language change keeps its stop point.
      if (!clip() && Number.isSafeInteger(x.openingEnd) && k < x.openingEnd && x.openingEnd <= hist.length)
        openingEnd = x.openingEnd
    },
    first: () => seek(0),
  }
}
