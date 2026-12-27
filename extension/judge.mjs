// Original Qihui rules. Sources, definitions, limitations and thresholds in SOURCES.md.
// Only compare root scores from the player's side. Never estimate an Elo from a win rate.
import { Chess, coords, names as N } from './core.mjs'
import {example,develop,choose,support} from './teach.mjs'
import {policies} from './profile.mjs'
import {findFinish} from './finish.mjs'
import {relay,activity,exposure,coaching} from './strategy.mjs'
import { replay } from './sync.mjs'
const value = { k: 100, q: 9, r: 5, b: 3, n: 3, p: 1 }
const center = ['d4', 'e4', 'd5', 'e5']
const move = (b, u) => b.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
const mate = (m) => m?.san.endsWith('#'),
  check = (m) => m?.san.endsWith('+')
const mathExpected = (o) => (o.wdl[0] + o.wdl[1] / 2) / 1000
const exact = (o) => o.mate !== 0

const safeMate = (o) => o.mate > 0
const mix = (o, r) => {
  if (exact(o)) return Number(safeMate(o))
  // Dampen the very sharp engine self-play curve for players who convert fewer chances.
  const engine = 0.18 + 0.49 * r
  return engine * mathExpected(o) + (1 - engine) / (1 + Math.exp(-o.cp / (232 - 124 * r)))
}
const bucket = (b, m) =>
  mate(m)
    ? '一步将杀'
    : b.isCheck()
      ? '应对将军'
      : m.captured
        ? '吃子选择'
        : check(m)
          ? '主动将军'
          : b.moveNumber() <= 10
            ? '开局调动'
            : '攻守调动'
const castled=m=>m.flags.includes('k')||m.flags.includes('q')
const direct = (b, m) =>
  b
    .moves({ verbose: true })
    .find(
      (x) =>
        x.captured &&
        (x.to === m.to || (x.flags.includes('e') && x.from[1] === m.to[1] && x.to[0] === m.to[0])),
    )
function describe(m) {
  if (!m) return ''
  if (m.flags.includes('q') || m.flags.includes('k')) return '让王和车易位'
  const v = m.captured
    ? '用' + N[m.piece] + '吃' + N[m.captured]
    : { q: '走后', r: '走车', b: '走象', k: '走王', n: '跳马', p: '推兵' }[m.piece]
  return v + (m.promotion ? '升变为' + N[m.promotion] : '') + (mate(m) ? '将杀' : check(m) ? '将军' : '')
}
function setup(g, rows) {
  const hist = replay(g).history({ verbose: true }),
    mine = hist.map((m, i) => (m.color === g.side ? i : -1)).filter((i) => i >= 0)
  if (rows.length !== mine.length) throw Error('分析步数与棋谱不符')
  return rows.map(({ i, options, extra }, j) => {
    const m = hist[i],
      u = coords(m),
      pos = new Chess(m.before),
      legal = pos.moves({ verbose: true })
    const best = options[0],
      played = extra || options.find((x) => x.pv[0] === u)
    if (
      i !== mine[j] ||
      played?.pv[0] !== u ||
      !best ||
      options.length !== Math.min(3, legal.length) ||
      ![...options, played].every((z) => z.depth >= 12 && z.wdl.reduce((s, n) => s + n, 0) === 1000)
    )
      throw Error('无法匹配实战走法')
    const wins = legal.filter(mate),
      alt =
        wins.find((a) => coords(a) === best.pv[0]) || wins[0] || legal.find((a) => coords(a) === best.pv[0])
    if (!alt || (wins.length && !mate(legal.find((a) => coords(a) === best.pv[0]))))
      throw Error('将杀与引擎不符')
    const kind = bucket(pos, alt),
      forced = legal.length === 1
    // Fixed, player-independent training target, evaluated only in other games.
    const comparable = !forced && (wins.length > 0 || Math.abs(best.cp) < 400)
    const hit = wins.length
      ? mate(m)
      : best.cp - played.cp <= 60 && mathExpected(best) - mathExpected(played) <= 0.13
    return {
      i,
      m,
      pos,
      best,
      played,
      alt,
      forced,
      options,
      u,
      legal,previous:hist[i-1],reply: hist[i + 1],
      afterReply: hist[i + 2],
      kind,
      comparable,
      hit,
      wins,
    }
  })
}
function counts(rows) {
  const by = {},
    sum = { n: 0, ok: 0 }
  for (const s of rows)
    if (s.comparable) {
      const k = (by[s.kind] ??= { n: 0, ok: 0 })
      k.n++
      sum.n++
      if (s.hit) {
        k.ok++
        sum.ok++
      }
    }
  return { by, sum }
}
export function personal(c, kind) {
  const { n, ok } = c.by[kind] || { n: 0, ok: 0 }
  const base = (c.sum.ok + 5) / (c.sum.n + 10)
  const rate = (ok + 18 * base) / (n + 18)
  return { n, ok, rate, cut: 0.105 + 0.13 * (1 - rate), margin: 0.034 + 0.022 * (1 - rate) }
}
function note(kind, skill) {
  return skill.n >= 8
    ? '其余对局里，遇到「' +
        kind +
        '」这类局面，你有 ' +
        skill.ok +
        ' / ' +
        skill.n +
        ' 次' +
        (kind === '一步将杀' ? '当场将杀。' : '接近参考走法。')
    : '同类局面不足 8 次，主要参考你在其他局面的表现。'
}
function path(fen, o) {
  const b = new Chess(fen)
  return o.pv.slice(0, 4).map((u) => move(b, u))
}
function winLine(m) {
  const b = new Chess(m.after),
    king = b
      .board()
      .flat()
      .find((p) => p?.color === b.turn() && p.type === 'k')
  const guards = b.attackers(m.to, m.color),
    guard = guards.find((s) => b.get(s).type !== 'k') || guards[0]
  const near =
    king &&
    Math.abs(king.square.charCodeAt(0) - m.to.charCodeAt(0)) <= 1 &&
    Math.abs(king.square[1] - m.to[1]) <= 1
  const who = N[m.promotion || m.piece]
  const checking = b.attackers(king.square, m.color).includes(m.to)
  if (checking && near && guard) {
    const p = b.get(guard).type
    return {
      guard,
      text:
        (p === m.piece ? '另一枚' : '你的') +
        N[p] +
        '护着' +
        (p === m.piece ? '这枚' : '') +
        who +
        '，对方的王不能吃它，也没有安全格可逃。',
    }
  }
  if (!checking) return { text: '你挪开了挡路的棋子，露出将军线路。对手既不能挡住，也不能救走王。' }
  if (m.piece === 'n') return { text: '马的将军没法挡。对方既吃不到马，王也走不出攻击范围。' }
  return { text: who + '封住了王，王没有安全格，对方也没法挡住将军或吃掉进攻的棋子。' }
}
function merit(m, pre, reply) {
  const b = new Chess(m.after),
    name = N[m.piece],
    opp = b.turn()
  if (mate(m)) return { title: '将杀收官', reason: winLine(m).text, weight: 100 }
  if (m.promotion)
    return {
      title: '兵升变为' + N[m.promotion],
      reason:
        '你把兵送到底线，换来了能' +
        (m.promotion === 'q' ? '横走、斜走和直走的后。' : '参与进攻的' + N[m.promotion] + '。'),
      weight: 8,
    }
  const take = direct(b, m)
  const enemy = b
    .board()
    .flat()
    .filter(
      (p) =>
        p?.color === opp &&
        p.type !== 'k' &&
        value[p.type] >= 3 &&
        b.attackers(p.square, m.color).includes(m.to),
    )
  const targets = enemy.sort((a, b) => value[b.type] - value[a.type])
  if (m.captured && value[m.captured] > value[m.piece] && (!check(m) || value[m.captured] >= 3)) {
    const gain = '用' + name + '换到' + N[m.captured]
    return {
      title: gain,
      reason:
        '你用' +
        name +
        '吃掉了更值钱的' +
        N[m.captured] +
        '。' +
        (reply?.to === m.to && reply.captured
          ? '对方虽然吃了回来，这次交换你仍赚了。'
          : take
            ? '即使对方马上吃回来，这两步交换仍然划算。'
            : '对方下一步还不能直接吃回来。'),
      weight: 8,
    }
  }
  if (check(m) && !take && targets.length)
    return {
      title: '将军同时捉' + N[targets[0].type],
      reason:
        '对方必须先应付将军。你的' +
        name +
        '同时盯住了对方的' +
        N[targets[0].type] +
        '，让对手多了一件要处理的事。',
      weight: 8,
    }
  if (!take && m.captured)
    return {
      title: '吃掉对方的' + N[m.captured],
      reason:
        '你用' +
        name +
        '吃掉了' +
        N[m.captured] +
        '，对方下一步不能直接吃回来。' +
        (check(m) ? '这步还将了军，对方得先救王。' : ''),
      weight: value[m.captured] >= 3 ? 6 : 3,
    }
  if (!take && targets.length > 1)
    return {
      title: '一子同时攻两处',
      reason:
        '你的' +
        name +
        '同时盯住对方的' +
        N[targets[0].type] +
        '和' +
        (targets[0].type === targets[1].type ? '另一枚' : '') +
        N[targets[1].type] +
        '。对方得兼顾两处。',
      weight: 7,
    }
  if (m.flags.includes('k') || m.flags.includes('q'))
    return {
      title: '易位安顿王',
      reason: '王离开中路，车也往中间靠了一步。用一次走棋同时调整了两枚棋子。',
      weight: 4,
    }
  if (pre.isCheck() && !take)
    return {
      title: '稳住王的安全',
      reason:
        m.piece === 'k'
          ? '你把王移出了攻击线，化解将军。' +
            (m.captured ? '这步还吃掉了' + N[m.captured] + '。' : '现在可以重新安排防守。')
          : '你用' + name + (m.captured ? '吃掉了将军的棋子' : '挡住了进攻线路') + '，让王留在了原位。',
      weight: 4,
    }
  if (
    !take &&
    'qrbn'.includes(m.piece) &&
    pre.attackers(m.from, opp).some((s) => value[pre.get(s).type] < value[m.piece]) &&
    !b.isAttacked(m.to, opp)
  ) {
    return {
      title: '及时救回' + name,
      reason:
        '原来的位置有价值更低的棋子盯着你的' + name + '，就算换回来也可能吃亏。这步让它离开了攻击范围。',
      weight: 5,
    }
  }
  if (
    !take &&
    m.piece === 'n' &&
    '18'.includes(m.from[1]) &&
    center.filter((s) => b.attackers(s, m.color).includes(m.to)).length >= 2
  )
    return {
      title: '跳马照应中心',
      reason: '马从后排跳出来，同时看住中心的两个格。对方想占住中路时，就得先留意这匹马。',
      weight: 3,
    }
  if (check(m) && !take && b.moves().length <= 2)
    return {
      title: '限制对方的应手',
      reason:
        '这次将军后，对方只剩' +
        (b.moves().length === 1 ? '一种' : '两种') +
        '合法走法。可选的回应越少，你越容易算清下一步。',
      weight: 4,
    }
  if (
    !take &&
    m.piece === 'p' &&
    center.includes(m.to) &&
    pre.moveNumber() < 9 &&
    center.some((s) => b.attackers(s, m.color).includes(m.to))
  )
    return {
      title: '抢占中路',
      reason: '兵在中心站住了，还斜着看住另一个中心格。对方的棋子从那里经过就要当心。',
      weight: 2,
    }
  return null
}
function explain(s) {
  const { m, alt, pos, reply, best, played } = s
  const line = path(m.before, played),
    better = path(m.before, best)
  const danger = line[1],
    rec = line[2],
    same = m.to === alt.to && m.captured && alt.captured
  let title = '',
    bad = '',
    why = '',
    theme = '',
    guard = null
  const hint = merit(alt, pos, better[1])
  const sameReply = reply && danger && coords(danger) === coords(reply)
  if (mate(alt)) {
    theme = '一步将杀'
    title = '错过一步将杀'
    const win = winLine(alt)
    guard = win.guard || null
    const exit = reply || danger
    bad = check(m)
      ? '这次将军后，' +
        (exit?.piece === 'k'
          ? '对方的王还能' + (exit.captured ? '吃掉进攻的棋子。' : '逃走。')
          : exit?.captured
            ? '对方还能吃掉将军的棋子。'
            : '对方还能挡住。')
      : '你选择了' + describe(m) + '，留给对方再走一步的机会。'
    if (danger?.captured && danger.to === m.to && value[danger.captured] > value[m.captured || 'p'])
      bad +=
        '对方的' +
        N[danger.piece] +
        (sameReply ? '随即吃掉了' : '还能吃掉') +
        '你的' +
        N[danger.captured] +
        '。'
    why =
      (same ? '同一枚' + N[m.captured] + '，换成' + N[alt.piece] + '来吃。' : '试试' + describe(alt) + '。') +
      win.text
    if (
      same &&
      exit?.piece === 'k' &&
      !exit.captured &&
      new Chess(alt.after).attackers(exit.to, m.color).includes(alt.to)
    )
      why = '换成' + N[alt.piece] + '吃同一枚' + N[alt.captured] + '，还能封住刚才那条退路。' + win.text
  } else if (mate(danger) && !new Chess(alt.after).moves({ verbose: true }).some(mate)) {
    theme = '防止被将杀'
    title = '先防一步将杀'
    bad =
      '这步给了对方用' +
      N[danger.piece] +
      '一步将杀的机会。' +
      (sameReply ? '实战中对方抓住了。' : '实战中对方没走这一步。')
    why = '先' + describe(alt) + '，对方就没有一步将杀。'
  } else if (
    danger?.captured &&
    (!rec?.captured || rec.to !== danger.to || value[danger.captured] > value[danger.piece]) &&
    (!m.captured || value[m.captured] < value[danger.captured])
  ) {
    const enemy = N[danger.piece],
      victim = N[danger.captured]
    const again = direct(new Chess(danger.after), danger)
    title =
      (again ? (value[danger.piece] < value[danger.captured] ? '交换吃亏' : '先算清交换') : '留意被吃的') +
      (!again ? victim : '')
    theme = again ? '局面转折' : '漏防无保护棋子'
    const desc = (danger.to === m.to ? '刚走的' : '没动的') + victim
    bad =
      '对方的' +
      enemy +
      (sameReply ? '吃掉了' : '可以吃掉') +
      '你' +
      desc +
      '。' +
      (!again
        ? '你下一步不能直接吃回来。'
        : value[danger.piece] < value[danger.captured]
          ? '就算吃回来，也换掉了更值钱的棋子。'
          : '要先算清双方接下来的交换。')
    if (
      again &&
      danger.to === m.to &&
      sameReply &&
      s.afterReply?.to === danger.to &&
      s.afterReply.captured &&
      value[danger.piece] === value[danger.captured]
    ) {
      bad =
        '对方的' +
        enemy +
        '吃掉了你的' +
        victim +
        '，你又吃回了' +
        enemy +
        '。这两枚棋子价值相近，关键在于你放过了另一边的机会。'
    }
    const after = new Chess(alt.after)
    const stops = !after
      .moves({ verbose: true })
      .some((x) => x.to === danger.to && x.captured === danger.captured)
    if (alt.from === danger.to && !direct(after, alt))
      why = '让' + N[alt.piece] + '先离开受攻击的位置，对方下一步就不能直接吃它。'
    else if (alt.to === danger.from && alt.captured)
      why = '先吃掉正在威胁你的' + enemy + '，就能解除这一路的攻击。'
    else if (stops && after.get(danger.to)?.color === m.color)
      why = '先' + describe(alt) + '，对方就不能立刻吃掉原来那枚' + victim + '。'
  } else if (alt.captured && (!direct(new Chess(alt.after), alt) || value[alt.captured] > value[alt.piece])) {
    title = same ? '换个棋子来吃' : '先看能吃到什么'
    theme = '错过更好的吃子'
    bad = same
      ? '你吃对了目标，但还有一种吃法更有利。'
      : '你选择了' + describe(m) + '，错过了用' + N[alt.piece] + '吃' + N[alt.captured] + '的机会。'
  } else if (check(danger)) {
    title = '留意对手的将军'
    theme = '忽略将军'
    bad =
      '你走完后，对方' + (sameReply ? '用' : '可以用') + N[danger.piece] + '将军。应付将军要占用你的下一步。'
  } else if (safeMate(best) && !safeMate(played)) {
    title = '错过连续进攻'
    theme = '错过将杀'
    bad = '这步后，引擎没有再找到原来的连续将杀机会。'
  } else {
    title = '先算对方的回应'
    theme = '局面转折'
    const p = plan(s, better, line)
    title = p.title
    bad = p.bad
    why = p.why
  }
  if (
    !why &&
    alt.piece === 'p' &&
    alt.captured === 'p' &&
    better[1]?.piece === 'p' &&
    better[1].to === alt.to &&
    better[1].captured &&
    'bg'.includes(better[1].from[0])
  ) {
    const file = better[1].from[0]
    if (pos.get(file + (m.color === 'w' ? '8' : '1'))?.type !== 'k')
      why = '先让中路的兵斜着吃兵。对方如果用邻兵吃回来，就会把那枚兵从原来的防线上引开。'
  }
  if (
    !why &&
    danger?.captured &&
    danger.to === m.to &&
    alt.from !== m.from &&
    !direct(new Chess(alt.after), alt) &&
    !pos.isAttacked(m.from, danger.color)
  )
    why = '先不动这枚' + N[m.piece] + '，它在原位没有受到攻击。'
  if (
    !why &&
    danger?.captured &&
    danger.to === m.to &&
    alt.from === m.from &&
    alt.captured &&
    value[alt.captured] >= value[alt.piece]
  )
    why = '用同一枚' + N[m.piece] + '改吃' + N[alt.captured] + '，就算它被吃回来，换到的棋子也不比它便宜。'
  if (why.startsWith('先不动这枚')) why += plan(s, better, line).why
  if (!why)
    why =
      hint?.reason.replace('对方虽然吃了回来，这次交换你仍赚了。', '即使对方吃回来，这次交换你仍赚了。') ||
      plan(s, better, line).why ||
      '换成' +
        describe(alt) +
        '。' +
        (better[1] && better[2]
          ? '如果对方' + describe(better[1]) + '，你可以' + describe(better[2]) + '。'
          : '这条路线在本机比较中更有利。')

  const tip = mate(alt)
    ? '对方的王还有哪些退路？试着这一步全部封住。'
    : mate(danger)
      ? '先替对方看一眼，哪一步会直接将杀你？'
      : theme === '漏防无保护棋子'
        ? '看看棋盘另一边，哪枚棋子快被吃了？'
        : '先找将军、吃子和对方的威胁，再决定怎么走。'
  return {
    theme,
    title,
    risk: danger && (danger.captured || check(danger) || mate(danger)) ? coords(danger) : null,
    story: { guard, tip, intro: tip, mistake: bad, answer: why, intent: why, rethink: '再看一次。' + tip },
  }
}

// Leave the whole game out, including the moves after this decision.
export function judge(games, raw, {human=true,adapt=true}={}) {
  const sets = games.map((g, i) => setup(g, raw[i]))
  const profiles=policies(sets)
  return games.map((g, j) => {
    const training = counts(sets.flatMap((s, k) => (k === j ? [] : s))),
      errors = [],
      candidates = [], extra=[]
    const profile={model:profiles[j],choices:0,captures:0,expected:0,costly:0,quiet:0,development:0,early:0,castled:false,available:false,castlePick:false,priorCaptures:0,combinations:0,finishes:0}
    let priorFinish=null
    for (const s of sets[j]) {
      const { i, m, pos, best, played, alt, forced, options, u, reply, kind } = s
      if(castled(m))profile.castled=true
      if(s.legal.some(castled))profile.available=true
      if(!castled(m)&&castled(alt))profile.castlePick=true
      if(i<20&&'nb'.includes(m.piece)&&m.from[1]===(m.color==='w'?'1':'8'))profile.development++
      if(i<20)profile.early++
      if (forced && !mate(m)) continue
      const skill = personal(training, kind),
        B = mix(best, skill.rate),
        loss = Math.max(0, B - mix(played, skill.rate))
      const gap = options.length > 1 ? Math.max(0, B - mix(options[1], skill.rate)) : 0
      const missed = s.wins.length && !mate(m),
        danger = played.mate < 0 && best.mate >= 0
      const finish=findFinish(s)
      if(finish)profile.finishes++
      const isChoice=!forced&&!pos.inCheck()&&s.legal.some(x=>x.captured)&&s.legal.some(x=>!x.captured)
      const capture=!!m.captured&&isChoice
      if(isChoice){
        profile.choices++
        profile.priorCaptures+=s.baseCapture
        profile.expected+=s.legal.reduce((v,x)=>v+(x.captured?s.probs.get(coords(x)):0),0)
        if(capture){
          profile.captures++
          if(loss>=skill.cut)profile.costly++
          if((finish||missed)&&!s.legal.find(x=>coords(x)===(finish?.paths[0][0]||coords(alt))).captured)profile.quiet++
        }
      }
      const prob=s.prob??1
      const loose=!missed&&!finish&&!danger&&u!==coords(alt)&&best.cp>played.cp&&played.mate===0&&exposure(s)
      const teachLoose=loose&&best.cp-played.cp>=65&&(!m.captured||loss>=.04)&&
        (loss>.012||best.cp-played.cp>=130)&&best.cp>-500
      const teachCastle=castled(alt)&&!castled(m)&&!check(m)&&!m.captured&&i<42&&best.cp-played.cp>=45
      const urgency=human?Math.min(.18,prob*.48):0
      const decision=loss>=skill.cut*(1-urgency)
      const repeated=finish&&priorFinish&&priorFinish.depth===finish.depth&&priorFinish.paths[0][0]===finish.paths[0][0]
      priorFinish=finish
      const personalText = note(kind, skill)
      const standard=missed||danger||decision||finish||teachLoose||teachCastle
      const idea=!missed&&!finish&&!danger&&!teachLoose&&example(s)
      if (!mate(m) && (standard||idea) && coords(alt) !== u) {
        if(repeated&&!decision&&!danger)continue
        const answer=finish?.paths[0][0]||coords(alt)
        const band =
          (missed||finish) && !danger && loss < skill.cut
            ? '收尾机会'
            : danger || loss >= 2.5 * skill.cut
              ? '明显失误'
              : !decision&&!missed ? '值得留意' : '失误'
        const detail = !missed&&coaching(s,finish,danger,!decision&&teachLoose?loose:null,!decision&&teachCastle)||explain(s)
        if (band==='收尾机会'&&finish&&m.captured){
          detail.story.mistake='你用'+N[m.piece]+'吃掉了'+N[m.captured]+'，仍占优势。再找找有没有更快结束对局的办法。'
          detail.coaching.mistake='Your capture kept the advantage. Can you finish the game faster?'
        }
        if (band === '收尾机会'&&!finish) detail.story.mistake += '你仍占优，这里练的是更快结束对局。'
        const help=!idea&&!missed&&!finish&&!danger&&support(s,detail)
        const target=standard?errors:extra
        target.push({
          ...detail,...(help||{}),
          ...(idea?{...idea,theme:['trade','capture'].includes(idea.teaching)?'错过更好的吃子':'局面转折'}:{}),
          fen: m.before,
          side: g.side,
          played: u,
          answer,prob,capture,quiet:capture&&!!(finish||missed)&&!s.legal.find(x=>coords(x)===answer).captured,priority:loss/skill.cut+(danger?3:0)+(missed ? .7:finish?.depth?0.35:0)+(human?prob*.4:0),
          source: '实战 · 第 ' + g.idx + ' 局',
          id: g.key + '/' + m.before + '|' + u,
          idx: g.idx,
          num: Math.floor(i / 2) + 1,
          i,
          mate: !!mate(alt),
          band,
          personal: personalText,
          kind,
          loss,
        })
        if(standard)continue
      }
      const link=!mate(m)&&relay(s)
      const practical=link&&loss<=skill.margin&&played.cp>=100&&best.mate===0
      if (!practical&&(
        loss > skill.margin ||
        (!mate(m) &&
          (played.mate < 0 ||
            best.cp - played.cp > Math.round(65 + 45 * (1 - skill.rate)) ||
            (safeMate(best) && !safeMate(played))))
      ))
        continue
      const h = link||activity(s)||merit(m, pos, reply)
      if(link)profile.combinations++
      if (!h) continue
      const score = h.weight + gap * 8 + (1 - skill.rate) * 3 - 12 * loss
      // Rarity alone does not make a move good. Reserve the boost for a tactic
      // or a position with a single engine stand-out and little human support.
      const rare=human&&(link||(gap>.09&&coords(alt)===u))&&prob<.15
      const bonus=rare?Math.min(1.7,-Math.log(Math.max(.001,prob))*.4):0
      if (score+bonus >= 4.5)
        candidates.push({
          i,
          title: h.title,
          reason: h.reason,
          personal: personalText,
          kind,
          type: 'star',
          score:score+bonus, rare:!!rare, link:h.link, english:h.english,prob,
        })
    }
    const stars = []
    for (const h of candidates.sort((a, b) => b.score - a.score || a.i - b.i)) {
      if(stars.length>=Math.min(8,Math.max(4,Math.ceil(sets[j].length/6))))break
      if(h.link||stars.every(t=>Math.abs(t.i-h.i)>=4||t.title!==h.title))stars.push(h)
    }
    for(const h of candidates){
      const updated=develop(sets[j].find(s=>s.i===h.i),h)
      if(updated!==h)Object.assign(h,updated)
    }
    choose(sets[j],errors,extra,candidates,stars,human&&adapt)
    const pick = [...errors].sort(
      (a, b) => b.priority-a.priority,
    )[0]
    if (pick) pick.focus = true
    return {
      ...g,
      errors,
      stars: stars.sort((a, b) => a.i - b.i),
      skillCounts: counts(sets[j]),
      profile,model: 'level-3',
    }
  })
}

function impact(m) {
  const b = new Chess(m.after),
    side = m.color
  const hit = (s) => b.attackers(s, side).includes(m.to)
  const squ = b
    .board()
    .flat()
    .filter((p) => p && hit(p.square) && p.type !== 'k')
  const pick = (ally) =>
    squ.filter((p) => (p.color === side) === ally).sort((a, b) => value[b.type] - value[a.type])[0]
  return { foe: pick(false), ally: pick(true), center: center.filter(hit).length, canTake: direct(b, m) }
}
function plan(s, better, line) {
  const { m, alt, pos } = s,
    danger = line[1],
    t = impact(alt),
    mine = impact(m),
    r = better[1],
    next = better[2]
  const label = N[alt.piece],
    them = N[m.piece],
    why = [],
    bad = []
  let title = '先算对方的回应'
  const a =
      alt.piece === 'p' && !alt.captured && !alt.promotion && 'de'.includes(alt.from[0])
        ? '把' +
          (alt.from[0] === 'd' ? '后' : '王') +
          '这一列的兵往前推' +
          (Math.abs(alt.to[1] - alt.from[1]) === 2 ? '两格' : '一格')
        : describe(alt),
    counter = danger && impact(danger)
  const inner = center.includes(alt.to)
  if (pos.isCheck() && m.piece === 'k' && alt.piece !== 'k' && pos.getCastlingRights(m.color).k) {
    title = '还能保留易位'
    bad.push('王一动，这局就不能再易位。')
    why.push('用' + label + '挡住将军，既能救王，也保留了以后让王和车一起易位的机会。')
  } else if (
    m.captured &&
    danger?.captured &&
    danger.captured === m.captured &&
    alt.captured &&
    check(alt) &&
    next?.captured
  ) {
    title = '先将军再吃子'
    bad.push('你吃掉了对方的' + N[m.captured] + '，但对方也能马上吃掉你的' + N[danger.captured] + '。')
    why.push(
      '先' + a + '，逼对手救王。如果对方' + describe(r) + '，你仍能' + describe(next) + '，多赚了一次进攻。',
    )
  } else if (check(alt)) {
    title = '先用将军争取时间'
    why.push(
      a +
        '，对方必须先救王。' +
        (next?.captured
          ? '如果对方' + describe(r) + '，你就能' + describe(next) + '。'
          : '你能趁它解围时重新安排进攻。'),
    )
  } else if (alt.captured) {
    title = m.captured ? '比较两种交换' : '趁现在交换'
    if (r?.captured && r.to === alt.to) {
      why.push(
        '先' +
          a +
          '。如果对方' +
          describe(r) +
          '，' +
          (r.piece === 'k' && r.from[0] === 'e'
            ? '王就离开了原位，不能再易位。'
            : next
              ? '你还可以' + describe(next) + '。'
              : '双方都损失了一枚棋子。'),
      )
    } else why.push('先' + a + '，对方要把损失算进接下来的交换。')
  } else if (t.foe) {
    title = '先给对方的' + N[t.foe.type] + '施压'
    why.push(
      '先' +
        a +
        '，' +
        (inner ? '占住中心，还能攻击对方的' : label + '就盯上了对方的') +
        N[t.foe.type] +
        '。' +
        (r?.from === t.foe.square
          ? '如果它退开，你就有时间' + (next ? describe(next) : '调整其他棋子') + '。'
          : next?.captured && next.to === t.foe.square
            ? '如果对方' + describe(r) + '，你就能' + describe(next) + '。'
            : '对方得考虑怎么处理这个威胁。'),
    )
  } else if (inner || t.center > mine.center) {
    title = alt.piece === 'n' ? '让马照顾中心' : '先争中路'
    why.push(
      (inner ? '先让' + label + '占住中心' : '换个落点，' + label + '能看住中心的 ' + t.center + ' 格') +
        '，' +
        (t.ally ? '还照顾到了自己的' + N[t.ally.type] + '。' : '对手想从中路通过时就多了一道阻力。'),
    )
  } else if (t.ally && alt.piece !== 'k') {
    title = '先照应自己的' + N[t.ally.type]
    why.push('这样走，' + label + '能照应自己的' + N[t.ally.type] + '。对方想吃它时，得先算你能不能吃回来。')
  } else if (alt.piece === 'k') {
    title = '让王也参与残局'
    why.push('在残局里，王也能帮忙。先向中间靠，王能控制身边的格子，限制对方棋子的落点。')
  } else if (alt.piece === 'b' || alt.piece === 'n') {
    title = '让' + label + '先加入战斗'
    why.push(
      '先调动' +
        label +
        '，它从新位置能照应 ' +
        new Chess(alt.after)
          .board()
          .flat()
          .map((_, i) => 'abcdefgh'[i % 8] + (8 - (i >> 3)))
          .filter((sq) => new Chess(alt.after).attackers(sq, m.color).includes(alt.to)).length +
        ' 个格子。' +
        (r && next ? '如果对方' + describe(r) + '，你就能' + describe(next) + '。' : ''),
    )
  } else if (alt.piece === 'r') {
    title = '给车找一条通路'
    why.push(
      '车沿直线发力，换到这条线可以改变它能照应的范围。' +
        (next && r ? '如果对方' + describe(r) + '，你可以' + describe(next) + '。' : ''),
    )
  } else if (alt.piece === 'p') {
    const dest = 'abcdefgh'.indexOf(alt.to[0]),
      dir = alt.color === 'w' ? 1 : -1
    const files = [dest - 1, dest + 1].filter((n) => n >= 0 && n <= 7)
    const opp = files
      .flatMap((n) => [1, 2].map((d) => 'abcdefgh'[n] + (+alt.to[1] + d * dir)))
      .map((sq) => pos.get(sq))
      .find((p) => p && p.color !== alt.color && p.type === 'p')
    title = opp ? '用兵争取空间' : '先给兵找个支点'
    why.push(
      '让这枚兵先推进，能看住斜前方的' +
        (files.length === 2 ? '两个格子' : '一个格子') +
        '。' +
        (opp
          ? '对方的邻兵想再往前走，就得先留意这里。'
          : r && next
            ? '如果对方' + describe(r) + '，你可以' + describe(next) + '。'
            : ''),
    )
  }
  if (!bad.length) {
    if (m.piece === 'n' && !mine.center && t.center > 0 && 'ah'.includes(m.to[0]))
      bad.push('马贴着边线，能跳的地方少了，也看不住中心四格。')
    else if (m.piece === 'p' && !mine.center && 'abfgh'.includes(m.to[0]) && pos.moveNumber() <= 10 && inner)
      bad.push('这步兵往前走了，却没看住中心四格。对方可以先在中路布置棋子。')
    else if (
      m.piece === 'p' &&
      m.captured === 'p' &&
      danger?.to === m.to &&
      danger?.captured &&
      danger.piece === 'p' &&
      center.includes(m.to) &&
      inner
    )
      bad.push('你吃掉了中间的兵，但对方可以用另一枚兵吃回来，重新占住中心。')
    else if (danger?.captured)
      bad.push(
        '你' +
          describe(m) +
          '后，对方可以' +
          describe(danger) +
          '。' +
          (line[2]?.captured && line[2].to === danger.to ? '双方会继续交换。' : '这次回应得先算进去。'),
      )
    else if (counter?.foe)
      bad.push(
        '你' + describe(m) + '后，对方可以' + describe(danger) + '，盯住你的' + N[counter.foe.type] + '。',
      )
    else if (t.foe && !mine.foe)
      bad.push(
        '实战这步没有直接威胁对方的' +
          N[t.foe.type] +
          '，对方有时间' +
          (danger ? describe(danger) : '调整位置') +
          '。',
      )
    else if (danger && center.includes(danger.to))
      bad.push('你' + describe(m) + '后，对方有时间' + describe(danger) + '占住中路。')
    else
      bad.push(
        '你' +
          describe(m) +
          '后，' +
          (danger ? '对方有时间' + describe(danger) + '。' : '还得再等一回合。') +
          (alt.captured
            ? '眼前的交换机会可能就消失了。'
            : alt.piece === 'k'
              ? '你的王还没有参与这边的战斗。'
              : '先比较另一种走法能多做什么。'),
      )
  }
  return { bad: bad.join('').replaceAll('吃后后', '吃掉对方的后，随后'), why: why.join(''), title }
}
