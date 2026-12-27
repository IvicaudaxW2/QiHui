// Original QiHui explanations. All variations use saved Stockfish lines and chess.js
// legal moves (versions, authors and licenses in ../SOURCES.md).
import { Chess, coords, names } from './core.mjs'
import { pieceName, tr } from './language.mjs'

const name = t => tr(names[t], pieceName[t])
const points = {p:1,n:3,b:3,r:5,q:9}
function branch(raw, i, move) {
  const r = raw?.find(row => row.i === i)
  return [...(r?.options || []),r?.extra].find(x => x?.pv?.[0] === coords(move))?.pv
}
function legal(fen,u) {
  if (!u || typeof u !== 'string') return
  try {
    const m = new Chess(fen).move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})
    if (coords(m) === u) return m
  } catch { return }
}

// Identify a newly opened line, then verify the specific capture rather than
// relying on an attack map (a pinned attacker may not be able to move).
export function uncovered(g, hist, i) {
  const m = hist[i], actual = hist[i+1]
  if (!m || m.color !== g.side || !actual || m.promotion || m.flags.includes('e') ||
      m.flags.includes('k') || m.flags.includes('q')) return
  const pv = branch(g.raw12,i,m)
  const hit = legal(m.after,pv?.[1])
  if (!hit || !'brq'.includes(hit.piece) || !['q','r'].includes(hit.captured) ||
      hit.to === m.to || new Chess(m.before).attackers(hit.to,hit.color).includes(hit.from)) return
  const before = new Chess(m.before)
  before.remove(m.from)
  if (!before.attackers(hit.to,hit.color).includes(hit.from)) return
  const unit = name(m.piece), enemy = name(hit.piece), target = name(hit.captured)
  const title = tr(unit+'一走，'+target+'就暴露了','Moving the '+unit+' exposed your '+target)
  const prompt = tr('先别动'+unit+'。沿着对方的'+enemy+'往后看，除了这枚'+unit+'，还有谁在这条线上？',
    'Before moving your '+unit+', look past it along the enemy '+enemy+'’s line. What is behind it?')
  const warning = tr('你的'+unit+'原本挡在对方的'+enemy+'和你的'+target+'之间。'+unit+'一走，'+enemy+'就能吃'+target+
    (hit.san.endsWith('+')?'，还同时将军。':'。'),
    'Your '+unit+' was shielding your '+target+' from their '+enemy+'. Moving it allows the capture'+(hit.san.endsWith('+')?' with check.':'.'))
  const recapture = legal(hit.after,pv?.[2])
  const cost = recapture?.to === hit.to && recapture.captured === hit.piece && !m.captured &&
    points[hit.captured] > points[hit.piece] ?
    tr('即使马上吃回来，这两步也是你用'+target+'换了'+enemy+'。',
       'Even an immediate recapture trades your '+target+' for a '+enemy+'.') : ''
  const missed = coords(actual) !== coords(hit)
  const again = hist[i+2]
  const reversed = missed && again?.from === hit.to && again.to === hit.from && again.captured === hit.piece
  const response = !missed ? tr('对方抓住了这个机会。','They took the opportunity.') :
    tr('实战中对方走了'+name(actual.piece)+'，没有这样吃。','They played their '+name(actual.piece)+' instead.')
  const reversal = reversed ? tr('下一回合，你反过来用'+target+'吃了那枚'+enemy+'。',' Your '+target+' then took that very '+enemy+'.') : ''
  const follow = response + reversal
  const q = g.errors?.find(x=>x.i===i && x.fen===m.before && x.played===coords(m))
  const alt = legal(m.before,q?.answer)
  const safe = alt?.from===hit.to && !new Chess(alt.after).attackers(alt.to,hit.color).includes(hit.from)
  const idea = safe ?
    tr('先把'+target+'移出这条线，'+unit+'就不用继续替它挡着了。下次动子前，回头看看它身后是谁。',
       'Move the '+target+' off that line first. Then your '+unit+' is free from guard duty. Always look behind a piece before moving it.') :
    tr('动子前顺着对方的攻击线看一眼。你准备腾出的格子，原来替谁挡着？',
       'Trace the attack through the square you plan to leave. Which piece were you shielding?')
  return {title,prompt,warning,cost,follow,response,reversal,idea,hit,missed,reversed,safe,spots:[hit.from,m.from,hit.to]}
}

export function captureCredit(m) {
  if (!m?.captured || m.flags.includes('e') || m.promotion) return ''
  const enemy = m.color === 'w' ? 'b' : 'w'
  if (new Chess(m.before).attackers(m.to,enemy).length ||
      new Chess(m.after).attackers(m.to,enemy).length) return ''
  return tr('你看准了对方这枚'+name(m.captured)+'没人保护，吃完对方也不能立即吃回来。再看看棋盘另一边。',
    'You spotted an undefended '+name(m.captured)+' and there was no immediate recapture. Now check the rest of the board.')
}

// If the previous defender moved away, prove its old job with a legal
// alternative, the same attempted finish, and a legal recapture.
export function guardLeft(hist, raw) {
  const [setup,back,last] = hist.slice(-3)
  if (!last || !new Chess(last.after).isCheckmate() || setup.to !== last.from ||
      back.piece === 'k' || !new Chess(back.before).attackers(last.to,back.color).includes(back.from)) return
  const pv = branch(raw,hist.length-3,setup)
  const defense = legal(back.before,pv?.[1])
  if (!defense || defense.from===back.from || defense.to===back.from || defense.to===last.to) return
  const attempt = legal(defense.after,coords(last))
  const take = attempt && legal(attempt.after,back.from+last.to)
  if (!take?.captured || take.piece !== back.piece || take.captured !== last.piece) return
  const man=m=>tr(m.color==='w'?'白':'黑','')+name(m.piece)
  const a=man(last), d=man(back)
  const title=tr('谁在守住将杀的落点？','Who guarded the mating square?')
  const prep=tr((setup.captured?a+'吃掉'+name(setup.captured):a+'走到这里')+'，瞄准了圈里的格子。'+d+'也守着这里。',
    'The '+a+' lines up the mating square, but the opposing '+d+' still guards it.')
  const reason=tr('假如'+man(defense)+(defense.captured?'改吃'+name(defense.captured):'来应对')+'，'+d+'留在原位，'+a+'到这里将军就会被吃掉。',
    'If the defender plays the '+name(defense.piece)+' instead and leaves the '+d+' in place, the '+d+' can capture the '+a+' there.')
  const finish=tr('实战中，'+d+'离开了。现在'+a+'可以落在哪里，让王无路可逃？',
    'In the game the '+d+' left. Where can the '+a+' give mate now?')
  const summary=tr((setup.captured?a+'吃掉'+name(setup.captured):a+'就位')+'，下一步就能靠近对方的王。可将杀的落点还在'+d+'的防守范围内。',prep)
  return {title,prep,reason,finish,defense,attempt,take,summary}
}
