import { landingKind, playSound, silence } from './sound.mjs'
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
// Only the primary piece owns the sound, even when both king and rook move.
const pausedLandings = new WeakMap()
function soundOnLanding(animation, move, contact) {
  let scheduled = false, done = false
  function tick() {
    if (done || animation.playState === 'idle') return
    if (animation.playState === 'paused') {
      // stop() cancels queued sounds. Re-arm only if contact is still ahead.
      if (animation.currentTime >= contact) return
      scheduled = false
      pausedLandings.set(animation, tick)
      return
    }
    const remaining = contact - animation.currentTime
    if (!scheduled && remaining <= 270) {
      const frameAge = Math.max(0, performance.now() - document.timeline.currentTime)
      const delay = Math.max(0, remaining - frameAge) / 1000
      scheduled = playSound(landingKind(move), delay)
      if (scheduled && move.san.endsWith('+')) playSound('check', delay)
    }
    if (remaining > 0) requestAnimationFrame(tick)
    else done = true
  }
  animation.finished.then(tick, () => {})
  requestAnimationFrame(tick)
}
// Animate on the old board. A captured piece stays visible until the moving piece lands.
// Keyframed takeoff, travel, landing. Keep the centre of the moving piece
// over its ground shadow; only the knight takes a high arc.
export function glide(m, reverse, rate = 1) {
  const rank = m.from[1],
    pairs = [[m.from, m.to]]
  if (m.flags.includes('k')) pairs.push(['h' + rank, 'f' + rank])
  if (m.flags.includes('q')) pairs.push(['a' + rank, 'd' + rank])
  const animations = [],
    still = reduced(),
    duration = Math.round(
      Math.min(1180, 720 + Math.hypot(m.to.charCodeAt(0) - m.from.charCodeAt(0), m.to[1] - rank) * 76) / rate,
    )
  const animate = (node, keys) => animations.push(node.animate(keys, { duration, fill: 'forwards' }))
  const clamp = (t) => Math.max(0, Math.min(1, t)),
    ease = (t) => t * t * (3 - 2 * t)
  for (const [index, pair] of pairs.entries()) {
    const [a, b] = (reverse ? pair.reverse() : pair).map(square),
      icon = a?.querySelector('svg')
    if (!icon || !b) continue
    const src = a.getBoundingClientRect(),
      dst = b.getBoundingClientRect(),
      x = dst.x - src.x,
      y = dst.y - src.y,
      W = src.width
    const knight = m.piece === 'n',
      rook = index === 1
    const boardTop = document.getElementById('board').getBoundingClientRect().top
    const height = W * (knight ? 0.47 : rook ? 0.09 : m.piece === 'p' ? 0.13 : 0.1)
    a.style.zIndex = rook ? '4' : '6'
    a.classList.add('lift')
    b.classList.add('landing')
    const victim = (!reverse && m.flags.includes('e') ? square(m.to[0] + rank) : b)?.querySelector('svg')
    if (still) {
      animate(icon, [{ opacity: 1 }, { opacity: 0.64 }, { opacity: 1 }])
      continue
    }
    const shade = a.querySelector('.pieceGround')
    const travel = [],
      shadow = []
    icon.style.transformOrigin = '50% 87%'
    icon.style.willChange = 'transform'
    for (let i = 0; i <= 48; i++) {
      const t = i / 48,
        u = clamp((t - (rook ? 0.23 : 0.14)) / (rook ? 0.6 : 0.67)),
        p = ease(u)
      const arc = 4 * u * (1 - u),
        up = Math.min(height * arc, Math.max(0, src.top - boardTop + y * p + W * 0.025))
      const prep = Math.sin(Math.PI * clamp(t / 0.17)),
        land = Math.sin(Math.PI * clamp((t - 0.805) / 0.12)),
        settle = Math.sin(Math.PI * clamp((t - 0.92) / 0.08))
      const scale = 1 + arc * (knight ? 0.125 : 0.07)
      const compression = 0.062 * prep + (knight ? 0.12 : 0.082) * land - 0.024 * settle
      const angle = Math.sign(x) * (Math.sin(u * 2 * Math.PI) * (knight ? 7 : 2.6) - prep * 1.6)
      const transform =
        'translate(' +
        x * p +
        'px,' +
        (y * p - up) +
        'px) rotate(' +
        angle +
        'deg) scale(' +
        (scale + compression * 0.65) +
        ',' +
        (scale - compression) +
        ')'
      travel.push({ offset: t, transform })
      const lift = clamp(up / (W * 0.45 || 1))
      shadow.push({
        offset: t,
        transform:
          'translate(' +
          x * p +
          'px,' +
          y * p +
          'px) scale(' +
          (1 - 0.23 * lift + 0.04 * land) +
          ',' +
          (1 - 0.12 * lift + 0.06 * land) +
          ')',
        opacity: 1 - 0.63 * lift,
      })
    }
    animate(icon, travel)
    if (shade) animate(shade, shadow)
    if (victim) {
      const under = victim.parentElement?.querySelector('.pieceGround')
      if (under)
        animate(under, [
          { opacity: 1 },
          { offset: 0.64, opacity: 1, transform: 'scale(1)' },
          { offset: 0.84, opacity: 0, transform: 'scale(.25)' },
          { opacity: 0 },
        ])
      const tilt = Math.sign(x || y) * 14
      animate(victim, [
        { opacity: 1, transform: 'none', offset: 0 },
        { opacity: 1, transform: 'none', offset: 0.64 },
        { opacity: 0.9, transform: 'scale(1.03,.96)', offset: 0.7 },
        { opacity: 0, transform: 'translateY(12%) rotate(' + tilt + 'deg) scale(.25)', offset: 0.84 },
        { opacity: 0 },
      ])
    }
    if (!rook && !reverse) {
      const ring = document.createElement('span')
      ring.className = 'touchdown'
      b.append(ring)
      animate(ring, [
        { opacity: 0, transform: 'scale(.42)' },
        { opacity: 0, transform: 'scale(.42)', offset: 0.74 },
        { opacity: 0.8, transform: 'scale(.72)', offset: 0.84 },
        { opacity: 0, transform: 'scale(1.12)' },
      ])
      if (m.captured)
        for (let i = 0; i < 5; i++) {
          const dot = document.createElement('span')
          dot.className = 'spark'
          b.append(dot)
          const phi = ((i + 0.25) * Math.PI * 2) / 5
          animate(dot, [
            { opacity: 0 },
            { opacity: 0, transform: 'none', offset: 0.71 },
            { opacity: 1, offset: 0.81 },
            {
              opacity: 0,
              transform:
                'translate(' + Math.cos(phi) * W * 0.68 + 'px,' + Math.sin(phi) * W * 0.64 + 'px) scale(.36)',
            },
          ])
        }
    }
  }
  // Captured pieces start to tip at 70%. The ordinary landing ring peaks at 84%.
  if (!reverse && animations.length) soundOnLanding(animations[0], m, duration * (still ? 1 : m.captured ? .71 : .79))
  return animations
}

export function moments(history, side, clips, best = [], Chess, stars = []) {
  return [
    ...clips.map((c) => ({ i: c.i, type: 'error', title: questionTitle(c.q), band: c.q.band })),
    ...stars.map((s) => (en ? starEN(s, history[s.i]) : s)),
  ].sort((a, b) => a.i - b.i)
}
export function gameName(g, games) {
  const at = games.indexOf(g)
  if (en)
    return (
      (at === 0 ? 'Latest' : at === games.length - 1 ? 'Earliest' : 'Game ' + g.idx) +
      ' · ' +
      sideName(g.side) +
      ' · ' +
      resultName(g.result) +
      ' · ' +
      Math.ceil(g.moves.length / 2) +
      ' moves'
    )
  const place = at === 0 ? '最新' : at === games.length - 1 ? '最早' : '第 ' + g.idx + ' 局'
  return (
    place +
    ' · 执' +
    (g.side === 'w' ? '白' : '黑') +
    ' · ' +
    { 赢: '胜', 输: '负', 和: '和' }[g.result] +
    ' · ' +
    Math.ceil(g.moves.length / 2) +
    ' 回合'
  )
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
function centerLesson(Chess, piece, make) {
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
    action.textContent = en
      ? 'Controls ' + total + ' squares, including ' + count + ' in the center'
      : '看住 ' + total + ' 格，其中 ' + count + ' 格在中心'
    why.textContent = reason
    board.setAttribute('aria-label', cases[index][1] + '，' + action.textContent)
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
  drawCase(0)
  return area
}

// Aggregates are local observations, not strength scores. Count positions and games separately.
export function patterns(games, entries, replay, Chess, coords) {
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

export function overview({ games, entries, replay, Chess, coords, visit, piece, prepare, exercise }) {
  const el = (id) => document.getElementById(id)
  const make = (tag, cls, label = '') => {
    const b = document.createElement(tag)
    b.className = cls
    b.textContent = label
    return b
  }
  const a = patterns(games, entries, replay, Chess, coords)
  const { openings, dormant, loose, other, missed, checks, total } = a
  const panel = el('overviewPanel')
  panel.replaceChildren()
  const score = ['赢', '和', '输'].map(
    (s, i) =>
      games.filter((g) => g.result === s).length +
      (en ? [' wins', ' draws', ' losses'] : [' 胜', ' 和', ' 负'])[i],
  )
  el('scope').textContent = en
    ? games.length + ' games · ' + score.join(' · ')
    : games.length + ' 局　' + score.join('　')
  const opener = dormant.length >= openings.length * 0.6 && openings.length >= 3
  const exposed = other.length >= loose.length / 2 && a.elseGames >= 3
  const head = make('div', 'insight')
  const focus = en
    ? opener
      ? 'Bring your knights and bishops into play'
      : exposed
        ? 'Check the other side of the board'
        : missed.length
          ? 'Look for escape squares before giving check'
          : 'Choose a position to revisit'
    : opener && exposed
      ? '先让更多棋子出场，落子前再看一眼全盘'
      : opener
        ? '开局时，多给马和象出场的机会'
        : exposed
          ? '落子之前，看看另一边的棋子'
          : missed.length
            ? '将军前，先看看对方怎么解围'
            : '从实战里找下一步练习目标'
  head.append(make('h2', '', focus))
  const intro = en
    ? opener && exposed
      ? 'You often leave pieces on the back rank. Later on, pieces away from the action can be left undefended. Look at both sides before moving.'
      : 'These patterns come from your own games. A single move cannot tell us how far ahead you planned.'
    : opener && exposed
      ? '你在开局常把马和象留在后排。走到中途，出问题的也常是刚才没动的棋子。这两点值得练，但仅靠棋谱还无法判断你有没有长线计划。'
      : '下面用实际走过的局面来找练习重点。一次失误只能说明当时的选择，无法单独衡量长线规划能力。'
  head.append(make('p', '', intro))
  panel.append(head)
  const questions = games.flatMap(entries)
  const opportunities = questions.filter((q) => q.band === '收尾机会').length
  const stars = games.reduce((n, g) => n + (g.stars?.length || 0), 0)
  const counts = {}
  for (const g of games)
    for (const [kind, v] of Object.entries(g.skillCounts?.by || {})) {
      const r = (counts[kind] ??= { ok: 0, n: 0 })
      r.ok += v.ok
      r.n += v.n
    }
  if (games.some((g) => g.skillCounts)) {
    const card = make('section', 'levelCard')
    card.append(make('h3', '', tr('你的关键回合', 'Your key moments')))
    const row = make('div', 'levelNumbers')
    for (const [label, n] of [
      ['精选亮点', stars],
      ['失误', total - opportunities],
      ['收尾机会', opportunities],
    ]) {
      const cell = make('div', '')
      cell.append(
        make('strong', '', n),
        make(
          'span',
          '',
          en ? { 精选亮点: 'Highlights', 失误: 'Mistakes', 收尾机会: 'Faster finishes' }[label] : label,
        ),
      )
      row.append(cell)
    }
    card.append(
      row,
      make(
        'p',
        '',
        tr(
          '收尾机会单独计数。你还能保持优势，但原本这一步就能赢。同一局反复出现的机会按回合计算。',
          'Faster finishes are counted separately. You kept the advantage but could have won immediately. Each move counts once.',
        ),
      ),
    )
    const stats = make('div', 'levelRows')
    for (const [kind, { ok, n }] of Object.entries(counts).sort((a, b) => b[1].n - a[1].n)) {
      if (n < 8) continue
      const bar = make('div', 'levelLine'),
        track = make('div', 'levelTrack'),
        fill = make('div', '')
      fill.style.width = (100 * ok) / n + '%'
      track.append(fill)
      bar.append(make('span', '', kindName(kind)), track, make('b', '', ok + ' / ' + n))
      stats.append(bar)
    }
    card.append(
      make('h4', '', tr('哪些局面你更有把握？', 'Where do you play best?')),
      stats,
      make(
        'p',
        '',
        tr(
          '右侧是接近参考走法的次数 / 可比较的次数。一步将杀只看有没有当场赢。少于 8 次的类型暂不画条形图。',
          'Each bar shows good decisions out of comparable positions. For mate in one, only immediate wins count. Categories need eight examples.',
        ),
      ),
    )
    const detail = make('details', '')
    if (en) {
      detail.append(
        make('summary', '', 'How are moves selected?'),
        make(
          'p',
          '',
          'Your other games set the standard for each decision. We compare your choice with the best engine line using material evaluations and expected outcomes. Forced moves and ordinary positions with a large advantage on either side are excluded from the skill estimate.',
        ),
        make(
          'p',
          '',
          'Familiar positions have a tighter threshold. A blunder costs at least 2.5 times the personal threshold or allows an avoidable mate in one. Each game prioritizes the largest relative loss. Up to five spaced highlights are selected for their teaching value. Other good moves are possible.',
        ),
      )
    } else {
      detail.append(
        make('summary', '', '这些标记怎么选的？'),
        make(
          'p',
          '',
          '先看引擎首选要解决的问题，再看你的实战。只有一种走法的局面和已经大幅领先或落后的普通局面不参加能力估计。普通局面同时比较子力估值和胜和负折算的得分，一步将杀单独核对。',
        ),
        make(
          'p',
          '',
          games.length > 1
            ? '评每局时只用其他 ' +
                (games.length - 1) +
                ' 局。你越熟悉一类局面，标准越细。遇到不熟悉的局面，更重视明显损失，也更鼓励有战术目的的好棋。同类样本少时多参考整体表现。'
            : '只有一局时使用中性起点，积累更多对局后再个性化。',
        ),
        make(
          'p',
          '',
          '每局最多 5 个有具体理由的亮点，相邻两步只选一个。未入选的走法也可能很好。失误不限制数量。损失达到这类局面的个人门槛的 2.5 倍，或给了对方原本可避免的一步将杀，记为明显失误。每局优先练超过个人门槛倍数最高的一步。建议走法仅供练习，其他好走法也可能成立。棋回本机估计，未使用多邻国的模型或官方逐步评语。',
        ),
      )
    }
    const first = games[0],
      actions = make('div', 'exampleActions')
    const go = (title, g, q, action) => {
      const b = make('button', 'idea', title)
      b.onclick = () => visit(g, q, action)
      actions.append(b)
    }
    const highlight = first.stars?.find((s) => !s.title.includes('将杀')) || first.stars?.[0]
    if (highlight)
      go(
        '★ ' +
          (en
            ? starEN(highlight, replay(first).history({ verbose: true })[highlight.i]).title
            : highlight.title),
        first,
        null,
        { range: true, start: highlight.i, stop: highlight.i + 1 },
      )
    const miss = entries(first).find((q) => q.focus && q.band !== '收尾机会')
    if (miss)
      go(
        en ? 'Move ' + miss.num + ' · ' + band(miss.band) : '第 ' + miss.num + ' 回合 · ' + miss.band,
        first,
        miss,
        'pair',
      )
    const close = entries(first).find((q) => q.band === '收尾机会')
    if (close)
      go(
        en ? 'Move ' + close.num + ' · Faster finish' : '第 ' + close.num + ' 回合 · 收尾机会',
        first,
        close,
        'pair',
      )
    if (highlight || miss || close)
      card.append(make('h4', '', tr('从最新一局看例子', 'From your latest game')), actions)
    card.append(detail)
    panel.append(card)
  }
  el('breakdown').textContent = en
    ? games.length +
      ' games, newest first · ' +
      stars +
      ' highlights · ' +
      (total - opportunities) +
      ' mistakes · ' +
      opportunities +
      ' faster finishes'
    : games.length +
      ' 局，按从新到旧排列。共 ' +
      stars +
      ' 个精选亮点、' +
      (total - opportunities) +
      ' 处失误、' +
      opportunities +
      ' 次收尾机会。'

  // Diagrams show positions after the user's move. All examples jump to their own game.
  function topic(phase, title, body, tip, sample, marks, action, alt, win = false) {
    const section = make('section', 'pattern')
    const board = make('button', 'glimpse'),
      data = new Chess(sample.fen).board().flat()
    if (sample.g.side === 'b') data.reverse()
    const label = en
      ? 'Game ' +
        sample.g.idx +
        (action?.range
          ? ' · Moves ' + sample.turn + '–' + action.to
          : sample.turn
            ? ' · Move ' + sample.turn
            : ' · First 8 moves')
      : '第 ' +
        sample.g.idx +
        ' 局' +
        (action?.range
          ? ' · 第 ' + sample.turn + ' 至 ' + action.to + ' 回合'
          : sample.turn
            ? ' · 第 ' + sample.turn + ' 回合'
            : ' · 前 8 步')
    let finishLink
    if (win && a.wins.includes(sample.g)) {
      const finish = make('button', 'idea', tr('看本局将杀', 'Watch checkmate'))
      finish.onclick = () => visit(sample.g, null, 'mate')
      finishLink = finish
    }
    const play = () => visit(sample.g, sample.q, action)
    board.setAttribute('aria-label', tr('回放', 'Replay ') + label)
    board.onclick = play
    for (const [i, p] of data.entries()) {
      const cell = make(
        'span',
        ((i + (i >> 3)) % 2 ? 'leaf' : 'cream') + (p && marks.includes(p.square) ? ' watch' : ''),
      )
      if (p) cell.innerHTML = piece(p.type, p.color === 'w')
      board.append(cell)
    }
    const text = make('div', 'note')
    const intent = en
      ? {
          Opening:
            'A knight near the center can defend a pawn and attack across the board. On the edge it loses possible destinations.',
          Awareness:
            'Moving a defender can open a line to another piece. Scan for captures across the whole board.',
          Threats:
            'Giving check can buy time. The threat to your queen may still be there when the check is over.',
          Finishing:
            'Check forces a response. Mate means there is no way to escape, block or capture the attacker.',
          Defense: 'Sliding pieces can attack as soon as the last piece blocking their line moves away.',
        }[phase]
      : {
          开局: '棋盘正中间的四格连接左右两边。马跳到靠近中心的位置，常常既能保护自己的兵，又能拦住对方的兵。马在边线上，朝外跳的几个落点就没了。',
          全盘观察:
            '每走一步，你都可能撤走一枚棋子的保护，或者让出一条原本被挡住的直线或斜线。对手可以趁机去吃另一边的棋子。',
          连续几回合:
            '将军可以让对手忙着救王，但没法保证你的后一直安全。等对方躲开将军，原来的威胁就可能再次出现。',
          收尾: '将军只是逼对方现在就救王。如果对方有办法解围，下回合就可能反过来吃你的棋子。只有所有解围办法都行不通，才叫将杀。',
          防守: '车沿直线走，象沿斜线走，后两种都能走。挡在中间的棋子一挪开，就可能直接让自己的王暴露在攻击下。',
        }[phase.split(' · ')[0]]
    text.append(
      make('small', '', phase),
      make('h3', '', title),
      make('p', 'fact', body),
      make('p', 'because', intent),
      make('p', 'habit', tip),
    )
    const actions = make('div', 'insightActions')
    const view = make('button', 'playExample', '▶  ' + label)
    view.onclick = play
    actions.append(view)
    if (alt) {
      const better = make('button', 'idea', tr('看建议走法', 'See suggestion'))
      better.onclick = () => visit(sample.g, sample.q, 'better')
      actions.append(better)
    }
    if (finishLink) actions.append(finishLink)
    text.append(actions)
    section.append(board, text)
    panel.append(section)
  }
  if (openings.length) {
    const ex = [...openings].sort((a, b) => b.idle.length - a.idle.length || b.pawns - a.pawns)[0]
    const count = openings.filter((o) => o.pawns >= 5).length
    const story =
      ex.pawns === 8
        ? '第 ' + ex.g.idx + ' 局，你的前 8 步全在走兵。'
        : count + ' 局里，你至少有 5 步在走兵。'
    if (en) {
      topic(
        'Opening',
        opener ? 'Develop your pieces earlier' : 'When did your pieces come out?',
        dormant.length +
          ' of ' +
          openings.length +
          ' games with eight moves still had at least two knights or bishops at home. In ' +
          count +
          ' games you played at least five pawn moves.',
        'Before pushing a flank pawn, look for a knight move that does two jobs.',
        ex,
        ex.idle,
        'opening',
        false,
      )
    } else {
      topic(
        '开局 · 棋子配合',
        opener ? '马和象出场偏晚' : '马和象什么时候出场？',
        '你走满 8 步的 ' +
          openings.length +
          ' 局中，' +
          dormant.length +
          ' 局还有至少两枚马或象留在起始格。' +
          story,
        '没有急着要救的棋子时，推边兵前先看看，跳马能不能同时照顾两个地方。',
        ex,
        ex.idle,
        'opening',
        false,
      )
    }
    panel.append(centerLesson(Chess, piece, make))
  }
  if (loose.length) {
    const ex =
      other.find((x) => x.taken && x.m.piece === 'p') || other.find((x) => x.taken) || other[0] || loose[0]
    const note = ex.taken
      ? '第 ' + ex.g.idx + ' 局，' + tellMove(ex.m, ex.g.side) + tellMove(ex.reply, ex.g.side)
      : '其中 ' + loose.filter((x) => x.taken).length + ' 次对方下一手就吃掉了被标记的棋子。'
    if (en) {
      topic(
        'Awareness',
        'What else can they take?',
        loose.length +
          ' positions in ' +
          a.looseGames +
          ' games allowed a capture without an immediate recapture. In ' +
          other.length +
          ' of them the target was a piece you had not just moved.',
        'Before committing, imagine the most dangerous reply.',
        ex,
        [ex.target],
        'pair',
        true,
      )
    } else {
      topic(
        '全盘观察 · 对方的下一步',
        exposed ? '遇险的常是另一枚棋子' : '哪枚棋子可能被吃？',
        '有 ' +
          a.looseGames +
          ' 局、' +
          loose.length +
          ' 个局面里，对方能吃你的棋子，你下一步却不能直接吃回来。其中 ' +
          other.length +
          ' 次，受威胁的是你这步没动的棋子，分布在 ' +
          a.elseGames +
          ' 局。' +
          note,
        '想好一步后，先替对手看一眼。除了刚动的棋子，对方还能吃谁？',
        ex,
        [ex.target],
        'pair',
        true,
      )
    }
  }
  if (a.episodes.length) {
    const { first, end, repeats } = a.episodes[0],
      attacker = man[end.reply.piece]
    if (en) {
      topic(
        'Threats',
        'Is the threat still there?',
        'In game ' +
          first.g.idx +
          ', your queen gave check on move ' +
          first.turn +
          '. Their ' +
          pieceName[end.reply.piece] +
          ' could already take it, but only did so on move ' +
          end.turn +
          '.',
        'Check whether your attacking piece is safe after the reply.',
        first,
        [first.m.to, first.q.risk.slice(0, 2)],
        { range: true, start: first.i, stop: end.i + 2, to: end.turn },
        false,
      )
    } else {
      topic(
        '连续几回合 · 进攻与防守',
        '上一次的威胁，还在吗？',
        '第 ' +
          first.g.idx +
          ' 局第 ' +
          first.turn +
          ' 回合，你用后将军。对方的' +
          attacker +
          '当时就能吃你的后，却先走了王。到第 ' +
          end.turn +
          ' 回合，' +
          attacker +
          '真的吃掉了后。这段棋里，同一个威胁在 ' +
          repeats +
          ' 个失误点出现。',
        '每次进攻后，回头检查负责进攻的棋子。对手暂时没有吃它，下一轮还可能再来。',
        first,
        [first.m.to, first.q.risk.slice(0, 2)],
        { range: true, start: first.i, stop: end.i + 2, to: end.turn },
        false,
      )
    }
  }
  if (missed.length) {
    const ex = missed.find((x) => x.q.band !== '收尾机会') || checks[0] || missed[0]
    const outcome =
      a.missGames === a.recover
        ? '这 ' + a.recover + ' 局最后都赢了。'
        : a.recover
          ? '其中 ' + a.recover + ' 局后来仍然将杀获胜。'
          : ''
    if (en) {
      topic(
        'Finishing',
        'Can their king still escape?',
        'You missed mate in one ' +
          missed.length +
          ' times across ' +
          a.missGames +
          ' games. In ' +
          checks.length +
          ' of those positions you gave a check that could be answered.',
        'Test each possible reply before choosing a check.',
        ex,
        [ex.m.to],
        'pair',
        true,
        true,
      )
    } else {
      topic(
        '收尾 · 一步将杀',
        checks.length ? '将军后，对方还有路吗？' : '还有更快的赢法',
        '你有 ' +
          a.opportunities +
          ' 局可以一步将杀，' +
          a.missGames +
          ' 局至少错过一次。' +
          outcome +
          '共错过 ' +
          missed.length +
          ' 次，其中 ' +
          checks.length +
          ' 次你也将了军，对方却能解围。',
        '将军前，检查对方的王能不能逃、能不能挡、能不能吃掉将军的棋子。',
        ex,
        [ex.m.to],
        'pair',
        true,
        true,
      )
    }
  }
  if (a.defense.length) {
    const ex = a.defense[0]
    if (en) {
      topic(
        'Defense',
        'Look behind the piece you move',
        a.defense.length + ' moves allowed an immediate checkmate.',
        'Look at the lines between your king and the opposing rooks, bishops and queen.',
        ex,
        [ex.m.to],
        'pair',
        true,
      )
    } else {
      topic(
        '防守 · 王的安全',
        '挪开棋子前，看看身后',
        '有 ' + a.defense.length + ' 处失误会让对方有机会一步将杀。',
        '先看你的王和对方的后、车、象之间，是否只挡着一枚棋子。',
        ex,
        [ex.m.to],
        'pair',
        true,
      )
    }
  }
  const end = make('div', 'nextPlan')
  if (en) {
    end.append(
      make('h3', '', 'Try this for three games'),
      make(
        'p',
        '',
        'Bring two pieces into play early. Before each move, predict a reply and plan your response. Afterwards, replay one position where the reply surprised you.',
      ),
    )
  } else {
    end.append(
      make('h3', '', '接下来 3 局，试一个小计划'),
      make(
        'p',
        '',
        opener
          ? '开局先找两枚能互相照应的马或象。之后每走一步，告诉自己对方最可能怎么回，再想好你准备怎么接。局后回看，看看哪一步和你预想的不一样。'
          : '每次落子前先想一遍对方最可能的回应，再想好接下来自己怎么走。局后找一处与预想不一样的地方回看。',
      ),
    )
  }
  panel.append(end)
  if (exercise)
    for (const [kind, label, n] of [
      ['mate', '练一步将杀', missed.length],
      ['loose', '练保护棋子', loose.length],
      ['defense', '练保护王', a.defense.length],
      ['start', '精选练习', total],
    ]) {
      if (!n) continue
      const btn = make('button', 'idea', label)
      btn.onclick = () => exercise(kind)
      end.append(btn)
    }
  panel.append(
    make(
      'p',
      'method',
      tr(
        '棋回根据实战和本机分析整理，非多邻国官方评语。重复出现的机会按回合分别统计。前 8 步是本工具的观察范围，遇到具体威胁时应优先应对。',
        'QiHui generates this review locally. Opening statistics cover your first eight moves. Always respond to urgent threats first.',
      ),
    ),
  )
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
    if (en) {
      result.push({
        i,
        q,
        turn: Math.floor(i / 2) + 1,
        main: L.title,
        actual: moveEN(m, g.side) + ' ' + (reply ? moveEN(reply, g.side) : 'The game ended here.'),
        suggestion: suggestEN(alt),
        mistake: L.mistake,
        intent: L.intent,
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
    const actual = tellMove(m, g.side) + (reply ? tellMove(reply, g.side) : '对局到这里结束。')
    const threat = q.risk ? choice(Chess, { fen: m.after, answer: q.risk }) : null
    const main = themeText(q.theme)
    result.push({
      i,
      q,
      turn: Math.floor(i / 2) + 1,
      main: q.title || main,
      actual,
      suggestion,
      mistake,
      intent: purpose(Chess, m, reply, alt, threat, g, q),
    })
  }
  return result
}
export function journal({
  host,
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
    a.textContent = s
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
  for (const g of games) {
    const label = gameName(g, games)
    select.add(new Option(label, g.idx))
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
    const prev = addAction(tr('‹ 较新', '‹ Newer'), () => render(games[at - 1])),
      next = addAction(tr('较早 ›', 'Older ›'), () => render(games[at + 1]))
    prev.disabled = at === 0
    next.disabled = at === games.length - 1
    const endings = rows.filter((r) => r.q.band === '收尾机会').length
    if (en) {
      bar.append(
        prev,
        node(
          'strong',
          'Game ' + g.idx + ' · ' + (rows.length - endings) + ' mistakes · ' + endings + ' faster finishes',
        ),
        next,
      )
      page.append(bar)
    } else {
      bar.append(
        prev,
        node(
          'strong',
          (g === games[0] ? '最新一局' : g === games.at(-1) ? '最早一局' : '第 ' + g.idx + ' 局') +
            ' · ' +
            (rows.length - endings) +
            ' 处失误 · ' +
            endings +
            ' 次收尾机会',
        ),
        next,
      )
      page.append(bar)
    }
    const counts = new Map()
    for (const r of rows) counts.set(r.main, (counts.get(r.main) || 0) + 1)
    const ordered = [...counts].sort((a, b) => b[1] - a[1])
    const conclusion = en
      ? ordered.map(([kind, count]) => kind + ' × ' + count).join(', ')
      : ordered.map(([kind, count]) => kind + ' ' + count + ' 次').join('，')
    page.append(
      node(
        'p',
        rows.length
          ? conclusion + tr('。', '.')
          : !g.stars
            ? tr('这局还没有完成本机分析。', 'Analysis is pending.')
            : tr('本机没有筛出需要重练的走法。', 'No practice positions selected.'),
        'takeaway',
      ),
    )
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
    page.append(actions)
    const good = node('div', '', 'goodSteps'),
      hist = replay(g).history({ verbose: true })
    const bright = moments(hist, g.side, rows, g.best, Chess, g.stars).filter((e) => e.type === 'star')
    good.append(
      node(
        'b',
        bright.length
          ? tr('精选亮点 · ', 'Highlights · ') + bright.length
          : Array.isArray(g.stars)
            ? tr(
                '本局暂未选出亮点。只有接近参考走法、又能说清具体好处的棋步才会入选。',
                'No highlights selected. Only instructive moves close to the engine line are marked.',
              )
            : tr('亮点还在分析中。', 'Finding highlights…'),
      ),
    )
    for (const event of bright) {
      const label = en
        ? '★ Move ' + (1 + Math.floor(event.i / 2)) + ' · ' + event.title
        : '★ 第 ' + (1 + Math.floor(event.i / 2)) + ' 回合 · ' + event.title
      const block = node('article', '')
      block.append(
        addAction(label, () => visit(g, null, { range: true, start: event.i, stop: event.i + 1 })),
        node('p', event.reason),
        node('small', event.personal),
      )
      good.append(block)
    }
    page.append(good)
    const list = node('ol', '', 'mistakeList')
    for (const [j, r] of rows.entries()) {
      const item = node('li', '', r.q.band === '收尾机会' ? 'mistakeItem finish' : 'mistakeItem')
      const header = node('div', '', 'rowHead')
      header.append(
        node('b', String(j + 1), 'num'),
        node('strong', band(r.q.band) + ' · ' + r.main),
        node(
          'small',
          en
            ? (r.q.focus ? 'Priority · ' : '') + 'Move ' + r.turn
            : (r.q.focus ? '优先练 · ' : '') + '第 ' + r.turn + ' 回合',
        ),
      )
      const original = node('p', r.actual, 'realLine')
      const explain = node('p', r.mistake, 'whyLine')
      const better = node('p', tr('建议　', 'Suggestion · ') + r.suggestion, 'tryLine')
      const row = node('div', '', 'rowActions')
      row.append(
        addAction(tr('▶ 回看这一段', '▶ Play clip'), () => visit(g, r.q, 'pair'), 'journalLink'),
        addAction(tr('看建议走法', 'See suggestion'), () => visit(g, r.q, 'better'), 'journalLink'),
      )
      item.append(
        header,
        original,
        explain,
        better,
        node('p', r.intent, 'intent'),
        node('small', historyEN(r.q), 'levelNote'),
        row,
      )
      list.append(item)
    }
    page.append(list)
  }
  select.onchange = () => render(games.find((g) => g.idx === Number(select.value)))
  render(games.find((g) => g.idx === focus) || games[0])
}

export function attachPlayer({
  library,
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
    say = (id, t) => (el(id).textContent = t),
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
  let paired = null,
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

  on('better', () => example('reference'))
  on('fromWhole', () => example('reference'))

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
    openingEnd = null
    stop()
    cancel()
    paired = null
    clearMate()
    active = false
  }
  function pos(j) {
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
  function controls() {
    const c = current(),
      input = el('scrub')
    input.max = Math.max(1, frames.length - 1)
    input.value = k
    input.style.setProperty?.('--progress', (100 * k) / input.max + '%')
    for (const id of ['scrub', 'togglePlay', 'restart', 'end']) el(id).disabled = !frames.length
    el('prev').disabled = k === 0 && pending === null
    el('forward').disabled = last() && pending === null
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
      c = current(),
      q = c?.q,
      L = q && lesson(Chess, q)
    paint(fen, m, first, g)
    first = false
    const star = !clip() && eventAt.get(ply)?.type === 'star'
    const who = m?.color === g.side ? '你' : '对方'
    if (kind === 'empty')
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
    } else if (kind === 'undoReply')
      caption(tr('正在倒回', 'Rewinding'), tr('先退回对方刚走的这一步。', 'Undoing the reply first.'), 'back')
    else if (kind === 'rewind') {
      point(q.answer.slice(0, 2))
      caption(tr('回到你走之前', 'Before your move'), L.rethink || L.hint, 'back')
    } else if (kind === 'reply' || (paired !== null && k === paired + 2))
      caption(tr('实战 · 对方回应', 'Game · Reply'), L?.reply || tellMove(m, g.side), 'reply')
    else if (star)
      caption(
        tr('★ 棋回精选 · ', '★ Highlight · ') + eventAt.get(ply).title,
        eventAt.get(ply).reason || tellMove(m, g.side),
        'star',
      )
    else if (q) {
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
          ? '对局结束，你' + { 赢: '赢了', 输: '输了', 和: '和对方打平了' }[g.result]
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
      after.kind === 'reference'
        ? after.m
        : prior.kind === 'reference'
          ? prior.m
          : hist[Math.max(prior.ply, after.ply) - 1]
    const reverse = m?.after === prior.fen && m?.before === after.fen
    if (!m || (!reverse && (prior.fen !== m.before || after.fen !== m.after))) return seek(j)
    const alt = after.kind === 'reference',
      err = after.kind === 'error' || (!clip() && clips.some((c) => c.i === j - 1)),
      who = m.color === g.side ? '你' : '对方'
    if (en) {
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
    } else {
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
      if (clip() && el('chain').checked && chosen === clips.length - 1) return startClip(0, true)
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
    stop()
    cancel()
    k = 0
    chosen = Math.max(0, Math.min(j, clips.length - 1))
    frames = clips.length ? clipPlan(hist, clips[chosen].i, el('compare').checked) : []
    render()
    if (auto && frames.length) play()
  }
  function setMode(next, auto = false, j = 0) {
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
    for (const x of all) select.add(new Option(gameName(x, all), x.idx))
    select.value = g.idx
    hist = replay(g).history({ verbose: true })
    const jobs = new Map(entries(g).map((q) => [q.fen, q]))
    clips = []
    const list = el('clipSelect')
    list.replaceChildren()
    for (const [i, m] of hist.entries()) {
      const q = jobs.get(m.before)
      if (m.color === g.side && q && coords(m) === q.played) {
        list.add(new Option(clips.length + 1 + ' · ' + band(q.band) + ' · ' + questionTitle(q), clips.length))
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
    open(g, q, action === 'whole' ? 'whole' : 'clips', action !== 'better')
    if (action === 'chain') el('chain').checked = true
    if (action === 'better') example('reference')
  }
  return {
    open,
    visit,
    leave,
    stop,
    snapshot: () => ({ mode, k, chosen, comparison: frames.some((f) => f.kind === 'reference') }),
    restore: (game, x) => {
      open(game, null, x.mode, false)
      if (clip()) {
        startClip(x.chosen, false)
        if (x.comparison && current()) frames = clipPlan(hist, current().i, true)
      }
      seek(x.k)
    },
    first: () => seek(0),
  }
}
