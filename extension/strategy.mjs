import {Chess,coords,names as zh} from './core.mjs'
import {lineMoves} from './finish.mjs'
const en={b:'bishop',r:'rook',n:'knight',k:'king',q:'queen',p:'pawn'}
const val={k:100,q:9,r:5,b:3,n:3,p:1}
const center=['d4','e4','d5','e5']
const check=m=>/[+#]$/.test(m.san)
const castle=m=>m.isKingsideCastle()||m.isQueensideCastle()
const king=(b,c)=>b.board().flat().find(p=>p?.color===c&&p.type==='k').square
const dist=(a,b)=>Math.max(Math.abs(a.charCodeAt(0)-b.charCodeAt(0)),Math.abs(a[1]-b[1]))
// A discovered attack needs an actual line opening AND a payoff. A pinned
// geometric attacker alone does not count. Verify the next friendly capture.
export function relay(s){
 const {m,afterReply:next,pos}=s
 if(!next?.captured||!['b','r','q'].includes(next.piece)||val[next.captured]<3)return
 const b=new Chess(m.after),support=b.get(next.from),target=b.get(next.to)
 if(!support||support.color!==m.color||support.type!==next.piece||next.from===m.to||
    !target||target.color===m.color||target.type!==next.captured||s.reply.to===next.to||
    !b.attackers(next.to,m.color).includes(next.from)||pos.attackers(next.to,m.color).includes(next.from))return
 const act=check(m)?'将军':m.captured?'吃掉'+zh[m.captured]:'让路'
 return {title:zh[m.piece]+act+'，'+zh[next.piece]+'接力',weight:15,
  reason:'你移开'+zh[m.piece]+'，给'+zh[next.piece]+'让出攻击线。'+(check(m)?'对手必须先解将。':'')+'下一步，你的'+zh[next.piece]+'吃到了'+zh[next.captured]+'。',
  english:{title:'Opening a line for your '+en[next.piece],reason:'Your '+en[m.piece]+' cleared a path for the '+en[next.piece]+'. '+(check(m)?'They had to answer the check. ':'')+'On your next turn the '+en[next.piece]+' took their '+en[next.captured]+'.'},
  link:[next.from,m.from,next.to]}
}
export function activity(s) {
 const {m,pos}=s
 if(s.i>19||m.captured||check(m)||castle(m)||pos.inCheck())return
 const b=new Chess(m.after), extra=center.filter(c=>b.attackers(c,m.color).includes(m.to)&&!pos.attackers(c,m.color).includes(m.from))
 if(!extra.length||b.isAttacked(m.to,b.turn()))return
 if('bn'.includes(m.piece)&&m.from[1]===(m.color==='w'?'1':'8'))
  return {weight:5,title:'出动'+zh[m.piece]+'，照看中心',reason:'这枚'+zh[m.piece]+'走出底线，多看住了 '+extra.length+' 个中心格。对方想从中间冲进来，就要先考虑它能不能吃回去。',
    english:{title:'Develop with a purpose',reason:'Your '+en[m.piece]+' left the back rank and now covers '+(extra.length===1?'one more central square.':'more squares in the center.')+' That makes it harder for your opponent to advance through the center.'}}
 if(m.piece==='p'&&center.includes(m.to))
  return {weight:5,title:'给中心加一道保护',reason:'这枚兵站上中心，还控制着旁边的中心格。下一步想想哪匹马能跟上来，和它互相照应。',
   english:{title:'A foothold in the center',reason:'Your pawn occupies one central square and attacks another. Look for a knight that can support the advance.'}}
}
export function exposure(s){
 const {m,pos,played}=s
 const b=new Chess(m.after)
 if(check(m)||played.mate>0)return
 const unsafe=b.board().flat().filter(p=>{
  if(!p||p.color!==m.color||p.type==='k'||!b.isAttacked(p.square,b.turn())||b.isAttacked(p.square,m.color))return false
  return m.to===p.square||!pos.isAttacked(p.square,b.turn())||pos.isAttacked(p.square,m.color)
 }).sort((a,b)=>val[b.type]-val[a.type])
 if(!unsafe.length)return
 const legal=b.moves({verbose:true})
 for(const p of unsafe){
  const hit=legal.find(a=>a.to===p.square&&a.captured)
  if(hit&&!new Chess(hit.after).moves({verbose:true}).some(a=>a.to===hit.to&&a.captured))
    return {p:p.type,square:p.square,hit:coords(hit),by:hit.piece}
 }
}
export function coordination(s,sequence){
 const last=sequence.at(-1),first=sequence[0],end=new Chess(last.after)
 const who=last.promotion||last.piece, k=king(end,end.turn())
 const guard=end.attackers(last.to,last.color).find(sq=>sq!==last.to)
 const direct=end.attackers(k,last.color).includes(last.to)
 const defended=guard&&direct&&dist(last.to,k)===1
 const g=guard&&end.get(guard).type
 const open=defended&&guard!==first.to&&s.pos.get(guard)?.color===first.color&&
   !s.pos.attackers(last.to,first.color).includes(guard)&&new Chess(first.after).attackers(last.to,first.color).includes(guard)
 return {guard:defended?guard:null,link:defended?[guard,last.to]:[last.from,last.to],
   zh:defended?(open?'第一步让开了'+zh[g]+'的路线。':'')+zh[g]+'保护最后落下的'+zh[who]+'，对方的王不能把它吃掉。':
     (direct?zh[who]+'最后将军，':'最后一步打开将军线路，')+'对方既挡不住，也没有安全格可逃。',
   en:defended?(open?'The first move opens a line. ':'')+'Your '+en[g]+' protects the '+en[who]+' delivering mate. The king cannot take it.':
     'The last check leaves no legal capture, block or escape.'}
}
const stepZh=m=>castle(m)?'王车易位':(m.captured?'用'+zh[m.piece]+'吃'+zh[m.captured]:'走'+zh[m.piece])+(check(m)?'将军':'')
const stepEn=m=>castle(m)?'castle':(m.captured?'take the '+en[m.captured]+' with your '+en[m.piece]:'move your '+en[m.piece])+(check(m)?' with check':'')
function lesson(theme,title,tip,mistake,answer,name,hint,bad,why){
 return {theme,title,story:{tip,intro:tip,mistake,answer,intent:answer,rethink:tip},
  coaching:{title:name,tip:hint,hint,intro:hint,mistake:bad,answer:why,intent:why,rethink:hint}}
}
export function coaching(s,finish,danger,loose,castling){
 const {m,alt}=s
 if(danger){
  const d=-s.played.mate
  const cause=lineMoves(m.before,s.played.pv.slice(0,2))[1]
  const detail=lesson('防止被将杀','先挡住对方的杀招','先找对方下一次将军。哪枚棋子能过来解围？',
   '你'+stepZh(m)+'后，'+(cause?'对方可以先'+stepZh(cause)+'。':'')+'引擎预计对方能在 '+d+' 步内将杀。实战可能另有应对。',
   '先'+stepZh(alt)+'，避开这条将杀路线。再看哪些棋子能帮王挡住下一次进攻。',
   'Stop the mating attack','Look for their next check. Who can help your king?',
   'The engine sees mate against you within '+d+' move(s). '+(cause?'They can '+stepEn(cause).replace('your ', 'their ')+'.':''),
   'First '+stepEn(alt)+' to avoid that mating line. Then look for pieces that can guard your king.')
  if(cause)detail.risk=coords(cause)
  return detail
 }
 if(finish){
  const seq=lineMoves(m.before,finish.paths[0]),support=coordination(s,seq),first=seq[0]
  const q=lesson('错过将杀','有'+(finish.depth===2?'两':'三')+'步将杀','先看王能往哪儿逃，再找谁能接应最后一步。',
   '你选择了'+stepZh(m)+'。'+(m.captured?'吃子前，先看看对方的王还有几条路。':'这步没有保留同样快的强制将杀。'),
   '先'+stepZh(first)+'。'+(finish.replies===1?'对方只有一种应法。':'对方有 '+finish.replies+' 种应对，挡不住这次将杀。')+'这条路线里，'+support.zh,
   'Mate in '+finish.depth,'Look for escape squares and a supporting piece.',
   'You chose to '+stepEn(m)+'. There was a faster forced mate.',
   'First '+stepEn(first)+'. '+(finish.replies===1?'They have only one legal reply. ':'All '+finish.replies+' replies allow mate. ')+support.en)
  q.finish={...finish,support}
  return q
 }
 if(castling)return lesson('局面转折','给王一个安全的位置','先看王和车能不能一起动。','这一步放过了引擎推荐的易位机会。',
  '易位把王移到侧翼，也让车靠近中路。下一步先看车前面有没有能打开的线路。',
  'Castle while you can','Can the king and rook move together?','You passed up the engine’s preferred chance to castle.',
  'Castling moves the king off the center and brings a rook closer to the action. Look for a file to open.')
 if(loose){
  const q=lesson('漏防无保护棋子','别让'+zh[loose.p]+'落单','看一眼没动的棋子。落子后谁在保护它们？',
   '你'+stepZh(m)+'后，对方的'+zh[loose.by]+'能吃掉你的'+zh[loose.p]+'，而你不能当场吃回去。',
   '比较一下先'+stepZh(alt)+'，再看对方还能不能照原计划吃子。',
   'Watch your '+en[loose.p],'Check what will still be defended after you move.',
   'Their '+en[loose.by]+' can take your '+en[loose.p]+' without an immediate recapture.',
   'Compare this with the engine suggestion to '+stepEn(alt)+'. Check what they can still take.')
  q.risk=loose.hit;return q
 }
}
