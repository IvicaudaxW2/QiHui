// Local coaching from saved Stockfish principal variations. Rules and engine credits in ../SOURCES.md.
import { Chess, coords, names } from './core.mjs'
import { pieceName, tr } from './language.mjs'
import { uncovered } from './turning.mjs'

const value = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }
const frame = (text, ...spots) => ({ text, spots })
const name = (p) => tr(names[p], pieceName[p])
const taken = (m) => (value[m.captured] || 0) + (m.promotion ? value[m.promotion] - 1 : 0)

// Reject an entire inconsistent line instead of silently joining unrelated positions.
function replayLine(fen, pv) {
  if (!Array.isArray(pv) || !pv.length) return []
  try {
    const b = new Chess(fen)
    return pv.slice(0, 6).map((u) => {
      const m = b.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
      if (coords(m) !== u) throw Error('Invalid continuation')
      return m
    })
  } catch {
    return []
  }
}

function repeat(g, hist, i, move) {
  if (!move?.captured || move.flags.includes('e')) return 1
  const u = coords(move)
  let count = 1
  for (const dir of [-2, 2]) {
    for (let j = i + dir; hist[j]; j += dir) {
      const prior = Math.min(j, j - dir)
      if (hist.slice(prior, prior + 2).some((m) =>
        [m.from, m.to].some((s) => s === move.from || s === move.to) || /[kq]/.test(m.flags))) break
      if (!g.errors?.some((q) => q.fen === hist[j].before && q.answer === u)) break
      count++
    }
  }
  return count
}

function mate(m, b) {
  const king = b.board().flat().find((p) => p?.type === 'k' && p.color !== m.color)
  const knight = m.piece === 'n' && b.attackers(king.square, m.color).includes(m.to)
  const around = b.board().flat().filter((p) => p?.color === king.color &&
    Math.max(...[0, 1].map((n) => Math.abs(p.square.charCodeAt(n) - king.square.charCodeAt(n)))) === 1)
  const block = around.length
    ? tr('圈出的棋子还挡住了自己王的退路。', 'The circled pieces block their own king’s escape.')
    : tr('王能走到的格子也全被看住了。', 'Every escape square is covered.')
  return frame(tr('将杀！', 'Checkmate! ') +
    (knight ? tr('马跳着将军，没法垫子挡。', 'A knight check cannot be blocked. ') :
      tr('挡不住将军，也吃不掉将军的子。', 'No capture or block saves the king. ')) + block,
    ...around.map((p) => p.square))
}

// A sliding defender can be cut off. Verify the line of sight again with the interposer removed.
function interference(m) {
  if (m.captured || m.promotion || m.san.includes('+') || /[kq]/.test(m.flags)) return null
  const b = new Chess(m.after)
  const clear = new Chess(m.after)
  clear.remove(m.to)
  const attacked = b.board().flat().filter((p) => p && p.color !== m.color &&
    p.type !== 'k' && b.attackers(p.square, m.color).includes(m.to))
  for (const victim of attacked) {
    if (b.attackers(victim.square, victim.color).length) continue
    for (const guard of attacked) {
      if (!clear.attackers(victim.square, victim.color).includes(guard.square) ||
          !new Chess(m.before).attackers(victim.square, victim.color).includes(guard.square)) continue
      return { guard, victim }
    }
  }
}

function explain(ms, j, side, target, describe) {
  const m = ms[j], prev = ms[j - 1], next = ms[j + 1], later = ms[j + 2]
  const b = new Chess(m.after)
  const mine = m.color === side
  const who = mine ? tr('你', 'Your') : tr('对方', 'Their')
  const piece = name(m.piece)
  if (b.isCheckmate()) return mate(m, b)
  if (b.isStalemate()) return frame(tr('王没被将军，却没有一步合法走法。这是逼和。', 'No legal move, but no check. That’s stalemate.'))
  if (mine && target?.captured && next?.from === target.to && next.piece === target.captured &&
      m.to !== target.to && m.from !== target.from && !target.flags.includes('e')) {
    return frame(tr('先别急着看刚走的' + piece + '。你本来可以用' + name(target.piece) +
      '吃' + name(target.captured) + '。对方下一步会怎么走？',
      'You could have taken the ' + name(target.captured) + ' with your ' + name(target.piece) +
      '. What can your opponent do now?'), target.from, target.to)
  }
  if (!mine && target?.captured && m.from === target.to && m.piece === target.captured &&
      !target.flags.includes('e') && !b.moves({verbose:true}).some((x) => x.from === target.from && x.to === m.to)) {
    return frame(tr('对方把' + piece + '挪开了。下次先看看能吃什么，再决定要不要走别的子。',
      'The ' + piece + ' moved out of reach. Scan for captures before moving another piece.'), m.to)
  }
  if (m.promotion || m.flags.includes('e')) return frame(describe(m, side))
  if (next?.captured && next.to === m.to && !next.flags.includes('e')) {
    if (b.inCheck() && !m.captured)
      return frame(tr(piece + '将军了，可' + name(next.piece) + '能直接吃掉它。将军前，先替对方找一步解围的棋。',
        'Check, but the ' + name(next.piece) + ' can take the ' + piece + '. Before checking, look for a reply.'), next.from)
    if (m.captured && taken(m) === taken(next))
      return frame(tr('用' + piece + '吃' + name(m.captured) + '。如果被吃回来，双方子力相当。再看谁先动。',
        'The ' + piece + ' takes the ' + name(m.captured) + '. After a recapture the trade is even. Who moves next?'), next.from)
    return frame(tr(describe(m, side) + '留意圈里的' + name(next.piece) + '，它能吃掉这枚' + piece + '。',
      describe(m, side) + ' The circled ' + name(next.piece) + ' can take that ' + piece + '.'), next.from)
  }
  const cut = !mine && interference(m)
  if (cut) {
    const guard = name(cut.guard.type), victim = name(cut.victim.type)
    return frame(tr('对方的' + piece + '插到中间，既攻击你的' + guard + '，又切断了它保护' + victim +
      '的路线。现在这枚' + victim + '没人保护了。',
      'Their ' + piece + ' attacks your ' + guard + ' and cuts off its defense of your ' + victim +
      '. The ' + victim + ' is now undefended.'), cut.guard.square, cut.victim.square)
  }
  // Only teach a double attack if the continuation actually follows up on one target.
  const attacks = b.board().flat().filter((p) => p && p.color !== m.color &&
    b.attackers(p.square, m.color).includes(m.to))
  const a = attacks.find((p) => p.type === 'k') || attacks.find((p) => p.square === next?.from)
  const d = attacks.find((p) => p !== a && p.square === later?.to && later.from === m.to && later.captured && !later.flags.includes('e'))
  if (a && d && a.type === 'k') {
    return frame(tr(who + '的' + piece + '一边将军，一边瞄着' + name(d.type) + '。被将的一方得先救王。',
      who + ' ' + piece + ' checks the king and attacks the ' + name(d.type) + '. Check must be answered first.'), a.square, d.square)
  }
  if (a && d && m.piece !== 'k') {
    return frame(tr(who + '的' + piece + '同时盯住了' + name(a.type) + '和' + name(d.type) + '。救走一个，另一个呢？',
      who + ' ' + piece + ' attacks the ' + name(a.type) + ' and the ' + name(d.type) + '. If one moves, what about the other?'), a.square, d.square)
  }
  if (prev && next?.from === prev.to && next.captured && next.to !== m.to && !next.flags.includes('e') &&
      new Chess(prev.after).get(next.to)?.color === m.color &&
      new Chess(prev.after).attackers(next.to, prev.color).includes(prev.to) &&
      new Chess(prev.after).attackers(m.from, prev.color).includes(prev.to) &&
      b.attackers(next.to, prev.color).includes(prev.to)) {
    return frame(tr(piece + '走开了，可' + name(prev.piece) + '还盯着' + name(next.captured) + '。看清第二个目标了吗？',
      'The ' + piece + ' moved away, but the ' + name(prev.piece) + ' still attacks the ' + name(next.captured) + '.'), prev.to, next.to)
  }
  if (m.captured && prev?.captured && prev.to === m.to && !m.flags.includes('e')) {
    const diff = (taken(m) - taken(prev)) * (mine ? 1 : -1)
    return frame(tr('只算这两步，' + (diff ? (diff > 0 ? '你多得了 ' : '你少了 ') + Math.abs(diff) + ' 分子力。' :
      '双方各换掉约 ' + taken(m) + ' 分子力。') + (mine ? '接下来轮到对方。' : '现在轮到你抢先手。'),
      'This exchange alone is ' + (diff ? (diff > 0 ? '+' : '') + diff + ' for you.' : 'even.') +
      (mine ? ' They move next.' : ' Your move now.')))
  }
  if (m.captured && m.piece !== 'k' && !b.moves({ verbose:true }).some((x) => x.to === m.to && x.captured)) {
    return frame(tr(who + '用' + piece + '吃掉了' + name(m.captured) + '。' + (mine ? '对方' : '你') + '下一步没法直接吃回这枚' + piece + '。',
      who + ' ' + piece + ' takes the ' + name(m.captured) + '. There is no immediate recapture.'), m.to)
  }
  return frame(describe(m, side))
}

export function insight(g, hist, i, describe) {
  const m = hist[i], row = g.raw12?.find((r) => r.i === i)
  if (!m || m.color !== g.side || !Array.isArray(row?.options)) return []
  const q = g.errors?.find((x) => x.fen === m.before && x.played === coords(m))
  const find = (u) => replayLine(m.before, [...row.options, row.extra].find((o) => o?.pv?.[0] === u)?.pv)
  const better = q?.finish ? replayLine(m.before,q.finish.paths[0]) : q && q.answer !== coords(m) ? find(q.answer) : []
  const played = find(coords(m))
  const count = repeat(g, hist, i, better[0])
  const exchange = hist[i + 2]?.captured && hist[i + 2].to === hist[i + 1].to
  const line = q && !q.coaching && uncovered(g,hist,i)
  const actual = hist.slice(i, i + (count > 1 || !q ? 6 : exchange || line?.reversed ? 3 : 2))
  const cut = actual[1] && interference(actual[1])
  const combo=g.stars?.find(x=>x.i===i&&(x.link||x.marks))
  const result = []
  function add(kind, label, ms, intro, spots = []) {
    const frames = [{ fen: m.before, text: intro, spots }]
    let opportunity = kind === 'actual' ? better[0] : null
    ms.forEach((move, j) => {
      if (j > 0 && j % 2 === 0 && opportunity &&
          !g.errors.some((x) => x.fen === move.before && x.answer === coords(opportunity))) opportunity = null
      const tip = explain(ms, j, g.side, opportunity, describe)
      if (kind === 'better' && j === 0 && cut && !move.captured && !move.san.endsWith('#') &&
          new Chess(move.after).attackers(cut.victim.square, g.side).includes(move.to)) {
        tip.text = tr('先用' + name(move.piece) + '保护' + name(cut.victim.type) + '。即使' +
          name(cut.guard.type) + '和它之间的路线被挡住，它也有照应。',
          'Use your ' + name(move.piece) + ' to defend the ' + name(cut.victim.type) +
          '. It no longer relies on the ' + name(cut.guard.type) + ' alone.')
        tip.spots = [cut.victim.square, move.to]
      }
      if (opportunity?.captured && j % 2 === 1 && ms[j + 1] &&
          g.errors.some((x) => x.fen === move.after && x.answer === coords(opportunity)) &&
          !opportunity.flags.includes('e')) {
        tip.text = tr('对方走了' + name(move.piece) + '，但' + name(opportunity.captured) + '还在原地。你仍然能吃它。',
          'They moved a ' + name(move.piece) + '. The same capture is still available.')
        tip.spots = [opportunity.from, opportunity.to]
      }
      if (line && kind !== 'better' && j === 0) {
        tip.text = line.warning
        tip.spots = [line.hit.from,line.hit.to]
      }
      if (line && kind === 'actual' && j === 1) tip.text = line.response
      if (line?.reversed && kind === 'actual' && j === 2) tip.text = line.reversal
      if (line && kind === 'reply' && j === 2 && line.cost) tip.text = line.cost
      if (line?.safe && kind === 'better' && j === 0) tip.text = line.idea
      if(combo&&kind==='actual'&&j===0){
        tip.spots=combo.link||combo.marks
        tip.text=tr(combo.reason,combo.english.reason)
      }
      if(q?.teaching&&j===0&&(kind==='actual'||kind==='better')){
        const key=kind==='actual'?'mistake':'answer'
        tip.text=tr(q.story[key],q.coaching[key])
        tip.spots=kind==='better'?q.marks:q.teaching==='develop'?[q.marks[1]]:[move.from,move.to]
      }
      if(q?.finish&&kind==='better'&&j===ms.length-1){
        const {support}=q.finish
        tip.spots=support.link
        tip.text=tr(support.zh,support.en)
      }
      frames.push({ fen: move.after, m: move, ...tip })
    })
    // Close the lesson on the payoff when an even exchange led to a second capture.
    const [first, back, attack, escape, take] = ms
    if (take?.captured && first.captured && back.captured && back.to === first.to &&
        taken(first) === taken(back) && !attack.captured && !escape.captured &&
        attack.to === take.from && !ms.slice(0, 5).some((x) => x.promotion || x.flags.includes('e') || x.san.endsWith('#')) &&
        frames[3].spots.includes(escape.from) && frames[3].spots.includes(take.to) &&
        !new Chess(take.after).moves({verbose:true}).some((x) => x.to === take.to && x.captured)) {
      frames.length = 6
      frames[5].text = tr('先等价交换，再用' + name(attack.piece) + '同时攻击两处，这才多吃到一枚' +
        name(take.captured) + '。下次换子前，想想换完谁能先出手。',
        'An even trade, then a double attack wins a ' + name(take.captured) + '. Before trading, ask who gets to attack next.')
      frames[5].spots = [take.to]
    }
    result.push({ kind, label, frames })
  }
  const opening = count > 1
    ? tr('同一个机会连续出现了 ' + count + ' 回合。看圈里的' + name(better[0].piece) + '能吃到谁？',
      'The same chance came up ' + count + ' turns in a row. What can the circled ' + name(better[0].piece) + ' take?')
    : tr('从你落子前看起。留意对方的回应，哪颗子的位置变了？',
      'Start before your move. Watch which piece moves in reply.')
  add('actual', tr('实战', 'Game'), actual, line?.prompt || opening, line?.spots || (count > 1 ? [better[0].from] : [m.from]))
  if (played.length > 1 && actual[1] && coords(played[1]) !== coords(actual[1]))
    add('reply', tr('另一种回应', 'Other reply'), played,
      tr('保留你的第一步，换一种对方的应法。这是本机推演。', 'Same first move, different reply. A local engine line.'))
  if (better.length)
    add('better', tr('建议走法', 'Suggestion'), better,
      tr('从同一局面换你走。圈里的' + name(better[0].piece) + '能做什么？这是本机推演。',
        'Same position. What can the circled ' + name(better[0].piece) + ' do? A local engine line.'), [better[0].from])
  if(q?.supportLine&&q.supportLine.some((u,k)=>u!== (better[k]&&coords(better[k])))){
    const help=replayLine(m.before,q.supportLine)
    if(help.length===3){
      add('support',tr('如果对方吃子','If they take'),help,tr('看谁能吃回来。','Who can recapture?'),[help[0].from])
      const end=result.at(-1).frames.at(-1)
      end.text=tr('刚才调来的'+name(help[0].piece)+'正好能吃回'+name(help[1].piece)+'。','The '+name(help[0].piece)+' you just moved can recapture the '+name(help[1].piece)+'.')
    }
  }
  if(q?.retake&&better[1]&&q.retake!==coords(better[1])){
    const exchange=replayLine(m.before,[q.answer,q.retake])
    if(exchange.length){
      add('trade',tr('如果吃回来','If they recapture'),exchange,
        tr('同一个起点。看双方各少了什么。','Watch what each side gives up.'),[better[0].from])
      const end=result.at(-1).frames.at(-1)
      end.text=tr('你用'+name(better[0].piece)+'换到了更值钱的'+name(better[0].captured)+'。',
        'Your '+name(better[0].piece)+' traded for a more valuable '+name(better[0].captured)+'.')
    }
  }
  if(q?.finish?.paths[1]) {
    const other=replayLine(m.before,q.finish.paths[1])
    if(other.length)add('defense',tr('换种防守','Different defense'),other,
      tr('还是同一步起手。看对方换个应法，谁来接力？','Same first move. Who can finish after a different defense?'),[other[0].from])
  }
  return result
}
