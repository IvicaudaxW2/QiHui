// Original QiHui lessons. Chess rules: Jeff Hlywa & contributors, chess.js 1.4.0
// https://github.com/jhlywa/chess.js/tree/v1.4.0 · BSD-2-Clause, see vendor/chess-LICENSE.txt.
import { Chess, coords, names } from './core.mjs'
import { tr, pieceName } from './language.mjs'
import { guardLeft } from './turning.mjs'

const other = c => c === 'w' ? 'b' : 'w'
const who = c => tr(c === 'w' ? '白' : '黑', c === 'w' ? 'White' : 'Black')
const piece = t => tr(names[t], pieceName[t])
const man = (c, t) => who(c) + tr('', ' ') + piece(t)
const kingOf = (b, color) => b.board().flat().find(p => p?.color === color && p.type === 'k').square
const diff = (a,b) => [a.charCodeAt(0)-b.charCodeAt(0), Number(a[1])-Number(b[1])]
const moveAt = (b, u) => b.move({from:u.slice(0,2), to:u.slice(2,4), promotion:u[4]})
const step = (fen, title, text, arrows=[], spots=[], m=null) => ({fen,title,text,arrows,spots,m})
const path = (a,b) => {
  const [x,y] = diff(b,a), n = Math.max(Math.abs(x),Math.abs(y))
  if (x && y && Math.abs(x) !== Math.abs(y)) return []
  return Array.from({length:Math.max(0,n-1)}, (_,i) =>
    String.fromCharCode(a.charCodeAt(0)+(i+1)*Math.sign(x)) + (Number(a[1])+(i+1)*Math.sign(y)))
}

// Removing the king exposes sliding attacks through its original square.
export function exits(fen, color) {
  const b = new Chess(fen), king = kingOf(b,color), blocked = [], safe = [], covered = []
  b.remove(king)
  for (const f of 'abcdefgh') for (const r of '12345678') {
    const s = f+r
    if (Math.max(...diff(s,king).map(Math.abs)) !== 1) continue
    if (b.get(s)?.color === color) blocked.push(s)
    else {
      const by = b.attackers(s,other(color))
      if (by.length) covered.push({s,by})
      else safe.push(s)
    }
  }
  return {king,blocked,safe,covered}
}

export function tryPlan(fen, uci, defend) {
  const b = new Chess(fen)
  let m
  try { m = moveAt(b,uci) } catch { return null }
  if (coords(m) !== uci) return null
  const reply = b.moves({verbose:true}).find(x=>x.san.endsWith('#'))
  const mate = b.isCheckmate()
  return {m,reply,mate,ok:defend ? !reply : mate}
}

// Attack maps answer a geometric question. They include pinned pieces.
export function inspectPoint(fen, sq, side) {
  const b=new Chess(fen), occupant=b.get(sq)
  const own=b.attackers(sq,side), enemy=b.attackers(sq,other(side))
  const all=[...enemy,...own]
  const label=list=>list.map(x=>piece(b.get(x).type)).join(tr('、',', '))
  const target=occupant?man(occupant.color,occupant.type):tr('空格','Empty square')
  return {title:tr('看守关系 · ','Coverage · ')+target,
    text:tr('对方看着这里的子有 '+enemy.length+' 枚'+(enemy.length?'（'+label(enemy)+'）':'')+
      '，你有 '+own.length+' 枚'+(own.length?'（'+label(own)+'）':'')+'。被牵制的子也算在内。',
      'Their coverage: '+(label(enemy)||'none')+'. Yours: '+(label(own)||'none')+'. Includes pinned pieces.'),
    spots:[sq,...all],arrows:all.slice(0,2).map(from=>[from,sq])}
}

function traceRole(hist,from,s,guard) {
  const start=hist.findLastIndex(m=>m.to===from)
  if(start<0 || start<hist.length-13 || start>=hist.length-3) return []
  const moves=hist.slice(start,-3)
  const first=moves[0]
  if(!new Chess(first.after).attackers(s,first.color).includes(from))return []
  const frames=[step(first.before,tr('回到第 '+(1+Math.floor(start/2))+' 回合','Back to move '+(1+Math.floor(start/2))),
    tr('先看圈出的'+guard+'。它接下来会走到哪里？','Follow the marked '+guard+'. Where will it go?'),[],[first.from])]
  for(const [j,m] of moves.entries()){
    const b=new Chess(m.after)
    if(b.get(from)?.color!==first.color || b.get(from)?.type!==first.piece)return []
    const covers=b.attackers(s,first.color).includes(from)
    const what=man(m.color,m.piece)
    const check=m.san.endsWith('+')
    const action=m.captured?tr(what+'吃掉了'+piece(m.captured)+'。',what+' takes the '+piece(m.captured)+'. '):
      tr(what+'移动了。',what+' moves. ')
    const text=j===0?tr(check && b.get(s)?.type==='k' ? guard+'沿线将军。等王离开后，只要这条线不被挡住，它就回不来。':guard+(check?'一边将军，一边':'出动后')+'看住了标出的格子。记住这个位置。',
      'The '+guard+(check?' checks the king and':'')+' covers the marked square. Remember it.'):
      m.piece==='k' && moves[j-1].san.endsWith('+') && !/[kq]/.test(m.flags)?
        tr(what+'走开解将。王走过以后，这一局就不能再王车易位了。',what+' steps out of check. Once the king moves, castling is no longer possible.'):
        action+(covers?tr('棋盘别处在变，'+guard+'仍然看住这里。','The '+guard+' still covers this square.'):
          tr('这条防线暂时被挡住了。','This line is blocked for now.'))
    frames.push(step(m.after,j?tr('留意那枚'+guard,'Keep an eye on the '+guard):tr('它从这里开始封路','The net begins here'),
      text,covers?[[from,s]]:[],covers?[s]:[from],m))
  }
  return frames
}

function resolve(fen,defend,hint) {
  const b = new Chess(fen)
  const moves = b.moves({verbose:true}).sort((a,b)=>Number(coords(b)===hint)-Number(coords(a)===hint))
  return moves.find(m=>defend ? tryPlan(fen,coords(m),true).ok : m.san.endsWith('#'))
}

export function opening(hist,side) {
  const out=[], group=hist.slice(0,16).filter(m=>m.color===side)
  if (!group.length) return out
  const center=['d4','e4','d5','e5']
  // Show a real opening decision, then the position after the player's next move.
  const j = group.findIndex(m=>['b','n'].includes(m.piece))
  const m = group[j < 0 ? Math.min(3,group.length-1) : j]
  const before = new Chess(m.before), after = new Chess(m.after)
  const control = (b,s,c) => b.isAttacked(s,c) || b.get(s)?.color===c
  const theirs = center.filter(s=>control(before,s,other(side)) && !control(before,s,side))
  const aim = center.filter(s=>after.attackers(s,side).includes(m.to) || s===m.to)
  const targets = before.moves({verbose:true}).filter(x=>['n','b'].includes(x.piece) && !x.captured &&
    (x.from[1] === (side==='w'?'1':'8')))
  let example
  for (const x of targets) {
    const b = new Chess(x.after)
    const points = center.filter(s=>b.attackers(s,side).includes(x.to))
    if (points.length && !b.isAttacked(x.to,other(side)) && !b.inCheck() && !before.inCheck() &&
        !example?.points.length) example={x,points}
  }
  out.push(step(m.before,tr('为什么要争中心？','Why fight for the center?'),
    tr('中间四格是两翼之间的近路。' + (theirs.length ? '其中有 '+theirs.length+' 格只有对方占着或看着。' : '守住这些格子，转去另一边支援会更容易。'),
    'The four central squares are shortcuts between wings. '+theirs.length+' are occupied or watched only by your opponent.'),[],center))
  out.push(step(m.after,tr('这一步照顾到哪里？','What did your move cover?'),
    tr('你走了'+piece(m.piece)+'。'+(aim.length ? '它直接占住或看住了 '+aim.length+' 个中心格。对方想进去，得先考虑交换。' : '它暂时没碰到中心。看看还有哪匹马或哪只象可以出来帮忙。'),
    'Your '+piece(m.piece)+' directly occupies or attacks '+aim.length+' central squares. Consider which knight or bishop could help.'),
    aim.filter(s=>s!==m.to).map(s=>[m.to,s]),aim,m))
  if (example && coords(example.x)!==coords(m)) {
    const {x,points}=example
    out.push(step(m.before,tr('换一个思路','Another idea'),
      tr('回到刚才。试着让圈出的'+piece(x.piece)+'出动，同时照看中心。这是练习思路，未比较优劣。',
        'Back to the same position. Develop the marked '+piece(x.piece)+' toward the center. This is an example, not a ranking.'),[],[x.from]))
    out.push(step(x.after,tr('出子也能争中心','Develop with a purpose'),
      tr('这枚'+piece(x.piece)+'离开底线，能看住圈出的中心格。这就是给新出动的棋子找一个任务。',
      'The '+piece(x.piece)+' leaves the back rank and covers the marked center. Give each piece a job.'),
      points.map(s=>[x.to,s]),points,x))
  }
  const last = group.at(-1), b = new Chess(last.after)
  const idle = ['b','c','f','g'].map(f=>f+(side==='w'?'1':'8')).filter(s=>
    b.get(s)?.color===side && ['n','b'].includes(b.get(s).type))
  out.push(step(last.after,tr('谁还在底线？','Who is still on the back rank?'),
    tr('到第 '+group.length+' 回合，'+(idle.length ? '这几个初始格上还有 '+idle.length+' 枚马或象。安全时，优先给它们找任务。' : '马和象的初始格都没有己方轻子了。接着检查王的安全。'),
      'By move '+group.length+', '+idle.length+' knights or bishops occupy their original starting squares. Check king safety before developing.'),[],idle))
  return out
}

export function planLesson(hist, side, raw=[]) {
  const last = hist.at(-1)
  if (!last || !new Chess(last.after).isCheckmate()) return null
  const loss = side !== last.color, back = hist.at(-2), before = hist.at(-3)
  const defender = other(last.color), king = kingOf(new Chess(last.after),defender)
  const out=[], line=path(last.from,last.to)
  let trace=[]
  const checkers=new Chess(last.after).attackers(king,last.color)
  const moved = line.includes(back?.from) && 'rbq'.includes(last.piece)
  const k = man(defender,'k')
  const attacker=man(last.color,last.piece)
  const roles=exits(last.after,defender)
  // Trace the piece closing an escape square only while it actually covers that square.
  if(before && back.piece!=='k') {
    const start = new Chess(before.before)
    const newCover=roles.covered.find(({s,by})=>by.includes(before.to) && !start.get(s) &&
      new Chess(before.after).attackers(s,last.color).includes(before.to) &&
      !start.isAttacked(s,last.color) && before.to!==last.from)
    const helper = roles.covered.flatMap(({s,by})=>by.map(from=>({s,from}))).find(({s,from})=>
      from!==last.to && start.get(from)?.color===last.color && start.attackers(s,last.color).includes(from) &&
      ![before.from,back.to,before.to].includes(from) && !start.get(s))
    if(newCover && !moved){
      const {s}=newCover, guard=man(before.color,before.piece)
      out.push(step(before.before,tr('哪一格还能逃？','Find an escape square'),
        tr('圈里的空格现在还没有受到攻击。留意对方接下来走的'+piece(before.piece)+'。',
          'The marked empty square is not attacked yet. Watch their '+piece(before.piece)+'.'),[],[s]))
      out.push(step(before.after,tr('对方封住了一条退路','An escape closes'),
        tr(guard+'看住了这里。'+(before.piece===last.piece?'记住，将军的可能是另一枚'+piece(last.piece)+'。':'现在再看，谁能接着将军？'),
          'The '+guard+' now controls this square. Which other piece could give check?'),[[before.to,s]],[s],before))
    }else if (helper) {
      const {s,from}=helper, guard=man(last.color,start.get(from).type)
      trace=traceRole(hist,from,s,guard)
      out.push(step(before.before,tr('先看王的退路','Start with the exits'),
        tr(guard+'已经看住了标出的格子。就算这里空着，'+k+'也不能往这里逃。',
          'The '+guard+' already controls this escape square. The '+k+' cannot flee here.'),
          [[from,s]], [s]))
    }
    if (moved && line.includes(before.from)) {
      out.push(step(before.after,tr('第一道屏障移开了','The first blocker moves'),
        tr(man(before.color,before.piece)+'离开了'+attacker+'的进攻线。现在只剩圈出的'+piece(back.piece)+'挡在中间。',
        'The '+man(before.color,before.piece)+' left the line. Only the marked '+piece(back.piece)+' still blocks the '+attacker+'.'),
        [[last.from,back.from]], [back.from],before))
    } else if (moved) {
      out.push(step(back.before,tr('这枚棋子还有一个任务','A hidden defensive job'),
        tr('圈出的'+piece(back.piece)+'挡住了'+attacker+'。动它之前，先顺着这条线往回看。','The marked '+piece(back.piece)+' blocks the '+attacker+'. Look down this line before moving it.'),
        [[last.from,back.from]],[back.from],before))
    }
  }
  const guard = guardLeft(hist,raw)
  if (guard) {
    out.push(step(before.before,tr('先看进攻方的下一步','First, spot the attack'),
      tr('记住圈里的'+attacker+'。它下一步会瞄准哪里？','Watch the marked '+attacker+'. What will it target next?'),[],[before.from]))
    out.push(step(back.before,guard.title,guard.prep,[[before.to,last.to],[back.from,last.to]],[last.to],before))
    out.push(step(back.before,tr('如果守在原地呢？','What if the guard stays?'),guard.reason,[[back.from,last.to]],[last.to]))
    out.push(step(last.before,tr('守卫离开了','The guard leaves'),guard.finish,[[last.from,last.to]],[last.to],back))
  } else if (back) {
    const msg = moved ? tr('最后一道屏障也移开了。'+attacker+'现在可以沿线直达标出的格子。',
      'The last blocker moves. The '+attacker+' now has a clear path to the marked square.') :
      tr(man(back.color,back.piece)+'刚走完。轮到'+who(last.color)+'方，哪一步能封死王的退路？',
      'The '+man(back.color,back.piece)+' just moved. Can '+who(last.color)+' end the game now?')
    out.push(step(last.before,moved?tr('整条路通了','The line opens'):tr('还差最后一步','One move to go'),msg,
      moved?[[last.from,last.to]]:[],moved?[last.to]:[last.from],back))
  }
  out.push(step(last.after,tr('将杀是怎样形成的？','How does the mate work?'),
    tr(checkers.map(s=>man(last.color,new Chess(last.after).get(s).type)).join('和')+'将军。'+
      (roles.blocked.length ? '王身边有 '+roles.blocked.length+' 格被自己人占住。' : '王身旁没有空当可以逃。')+'也没有合法的吃子或挡将。',
      'Checkmate. '+roles.blocked.length+' adjacent squares are occupied by allies. No capture or block can save the king.'),
    checkers.map(s=>[s,king]),roles.blocked,last))
  const guards = new Map()
  for (const {s,by} of roles.covered) {
    const guard = by.find(x=>!checkers.includes(x)) || by[0]
    if (!guards.has(guard)) guards.set(guard,[])
    guards.get(guard).push(s)
  }
  for(const [from,points] of guards) {
    const p=new Chess(last.after).get(from)
    const protects=points.includes(last.to) && from!==last.to
    out.push(step(last.after,protects?tr('为什么王不能吃？','Why can’t the king capture?'):tr('谁封住了退路？','Who shuts the exits?'),
      tr(man(p.color,p.type)+'看住了标出的 '+points.length+' 格。'+(protects ? '王一旦吃掉'+attacker+'，自己就会被攻击。' : checkers.includes(from) ? '将军的同时，它还封住了退路。' : '它不用亲自将军，守住退路就能帮同伴完成将杀。'),
        'The '+man(p.color,p.type)+' covers '+points.length+' marked square(s). '+(protects ? 'Taking the checking piece would expose the king.' : 'The king cannot step into an attack.')),
      points.slice(0,2).map(s=>[from,s]),points))
  }
  let index=hist.length-(loss?2:1), hint, answer
  if(index>=0) {
    const row=raw?.find(r=>r.i===index)
    hint=loss?row?.options?.[0]?.pv?.[0]:coords(last)
    answer=resolve(hist[index].before,loss,hint)
  }
  const drill=answer ? {fen:hist[index].before,defend:loss,answer,real:hist[index],moved} : null
  return {out,trace,drill,loss,opening:opening(hist,side),turn:Math.ceil(hist.length/2)}
}

// Verify the recorded decision, then test the engine reply on that exact board.
// Actual mate endings already have their own lesson.
export function nearMiss(hist, side, raw=[]) {
  for (const row of raw || []) {
    const i=row.i, played=hist[i], actualReply=hist[i+1]
    if (!actualReply || played?.color!==side || actualReply.san.endsWith('#')) continue
    const line=[...(row.options || []),row.extra].find(x=>x?.pv?.[0]===coords(played))
    if (line?.mate!==-1 || !line.pv[1]) continue
    const reply=new Chess(played.after).moves({verbose:true})
      .find(m=>coords(m)===line.pv[1] && m.san.endsWith('#'))
    if (!reply) continue
    const lesson=planLesson([...hist.slice(0,i+1),reply],side,raw)
    if (lesson?.drill) return {lesson,i}
  }
  return null
}
