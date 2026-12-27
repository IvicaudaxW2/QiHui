// QiHui teaching rules. No external annotations enter selection. See docs/policy.md
// for the Lichess prior and docs/lessons.md for the evidence and ranking limits.
import {Chess,coords,names as cn} from './core.mjs'
import {lineMoves} from './finish.mjs'
const en={k:'king',q:'queen',r:'rook',b:'bishop',n:'knight',p:'pawn'}
const v={q:9,r:5,b:3,n:3,p:1}
const center=['d4','e4','d5','e5']
const moves=m=>new Chess(m.after).moves({verbose:true})
const takeBack=m=>moves(m).some(x=>x.captured&&x.to===m.to)
const gain=m=>v[m.captured]||0

// Estimate how tempting the played move is relative to the engine's *known*
// close alternatives, never interpret missing MultiPV moves as mistakes.
export function contrast(s){
 if(!s.probs||s.forced||s.best.mate||s.played.mate)return 0
 const good=s.options.filter(o=>!o.mate&&s.best.cp-o.cp<=50)
 const support=good.reduce((p,o)=>p+(s.probs.get(o.pv[0])||0),0)
 const p=s.prob||0
 return p/(p+support+.08)
}

function detail(type,marks,zh,eng){
 function words([title,tip,mistake,answer]){
  return {title,tip,hint:tip,intro:tip,mistake,answer,intent:answer,rethink:tip}
 }
 const story=words(zh)
 return {teaching:type,marks,title:story.title,story,coaching:words(eng)}
}
function opening(s,m){
 if(s.i>=20||!['b','n'].includes(m.piece)||m.from[1]!== (m.color==='w'?'1':'8')||
    m.captured||s.pos.inCheck()||/[+#]/.test(m.san))return
 const b=new Chess(m.after)
 if(b.isAttacked(m.to,b.turn()))return
 const targets=center.filter(t=>b.attackers(t,m.color).includes(m.to)&&
   !s.pos.attackers(t,m.color).includes(m.from)&&!b.get(t)&&b.isAttacked(t,b.turn()))
 if(!targets.length)return
 const rival=b.get(b.attackers(targets[0],b.turn())[0]).type
 return {targets,rival}
}
function action(m,r){
 return ['把'+cn[m.piece]+'从底线调出来，和对方的'+cn[r]+'争同一个中心格。对方从这里推进时，你就多了一枚能反击的棋子。',
 'Develop the '+en[m.piece]+' to contest a central square with their '+en[r]+'. If they advance there, you have another piece ready to challenge them.']
}
function slow(s){
 if(s.i>=16||s.m.piece!=='p'||s.m.captured||!('abgh'.includes(s.m.from[0]))||
    s.best.cp-s.played.cp<80||s.best.cp< -60||s.played.cp< -180||s.best.cp>260||
    /[+#]/.test(s.m.san)||s.played.pv.length<2||s.best.pv.length<3)return
 const op=opening(s,s.alt)
 if(!op)return
 const b=new Chess(s.m.after)
 if(b.board().flat().some(p=>p&&p.color!==s.m.color&&p.type!=='p'&&b.attackers(p.square,s.m.color).includes(s.m.to)))return
 const [,reply]=lineMoves(s.m.before,s.played.pv.slice(0,2))
 if(reply.captured||/[+#]/.test(reply.san))return
 const [zh,eng]=action(s.alt,op.rival)
 return detail('develop',[s.alt.to,...op.targets],[
 '这枚'+cn[s.alt.piece]+'可以先出来','对方已经盯住中间。你能从底线调谁来帮忙？',
 '边兵往前推了，中间却没多一个帮手。',zh],[
 'Bring the '+en[s.alt.piece]+' into play','Which piece on the back rank could contest the center?',
 'The flank pawn advanced without adding any pressure in the center.',eng])
}
export function example(s){
 const {m,alt,best,played,reply,afterReply}=s
 if(s.forced||best.mate||played.mate||best.pv[0]===s.u||best.pv.length<3||
    best.cp-played.cp<80||m.promotion||alt.promotion)return
 const [a,b,c]=lineMoves(m.before,best.pv.slice(0,3))
 if([a,b,c].some(x=>x.promotion||x.san.includes('#')||x.flags.includes('e')))return
 if(best.cp>=0&&best.cp-played.cp>=150&&gain(a)>=3&&gain(a)-gain(m)>=2&&
    gain(a)-gain(b)+gain(c)>=2&&(!c.captured||!takeBack(c))&&
    (!b.captured||b.to===a.to||c.to===b.to&&c.captured)&&!s.pos.inCheck()){
  const back=moves(a).find(x=>x.to===a.to&&x.captured)
  if(back&&(gain(a)-v[a.piece]<2||moves(a).some(x=>x.to===a.to&&(x.promotion||x.san.includes('#')))))return
  const again=reply?.from===a.to&&afterReply?.to===reply.to&&afterReply.captured===a.captured
  const p=cn[a.piece],t=cn[a.captured],pe=en[a.piece],te=en[a.captured]
  const swap=b.captured&&c.to===b.to&&b.to!==a.to
  if(back){
   const q=detail('trade',[a.from,a.to,back.from],[
    '用'+p+'换'+t+'，这笔交换划算','假如对方吃回来，双方各少了什么？',
    again?'你后来还是吃到了'+t+'。不过，对方原本有机会把它挪走。':'你走了'+cn[m.piece]+'，放过了用'+p+'换'+t+'的机会。',
    '先用'+p+'吃'+t+'。即使对方用'+cn[back.piece]+'吃回来，你也只花了'+(p==='马'?'一匹':'一枚')+p+'就换到更值钱的'+t+'。'+(swap?'如果对方改吃你的'+cn[b.captured]+'，'+cn[c.piece]+'能吃回'+cn[b.piece]+'。':'')],[
    'A favorable exchange','What will each side lose after a recapture?',
    again?'You caught the '+te+' later, but it had time to move.':'There was a chance to trade a '+pe+' for a '+te+'.',
    'Take the '+te+' with your '+pe+'. Even if their '+en[back.piece]+' recaptures, you traded up.'+(swap?' If they take your '+en[b.captured]+' instead, your '+en[c.piece]+' can recapture.':'')])
   q.retake=coords(back)
   return q
  }
  return detail('capture',[a.from,a.to],[
   '这枚'+t+'已经能吃了','先别急着调子。哪枚对方的棋子被盯住了，吃它还不会被直接吃回来？',
   again?'实战里你下一步还是吃到了'+t+'。可它已经有机会换位置了。':'你走了'+cn[m.piece]+'，给了对方一回合处理受攻的'+t+'。',
   '用'+p+'吃'+t+'，对方不能马上吃回这枚'+p+'。'+(swap?'如果对方用'+cn[b.piece]+'吃你的'+cn[b.captured]+'，你还有'+cn[c.piece]+'能吃回'+cn[b.piece]+'。':'')],[
   'The '+te+' is available now','Which enemy piece can you take without an immediate recapture?',
   again?'You caught the '+te+' a move later, but it had a chance to move.':'Moving the '+en[m.piece]+' gave them a turn to deal with the attack on their '+te+'.',
   'Take the '+te+' with your '+pe+'. It cannot be recaptured immediately.'+(swap?' If their '+en[b.piece]+' takes your '+en[b.captured]+', your '+en[c.piece]+' can recapture.':'')])
 }
 if(a.san.endsWith('+')&&!a.captured&&a.to===c.from&&gain(c)>=3&&
    !b.captured&&!takeBack(c)&&played.pv.length>=2){
  const [,hit]=lineMoves(m.before,played.pv.slice(0,2))
  if(hit.from===c.to&&hit.to===a.from&&hit.captured===a.piece&&m.from!==a.from&&gain(hit)>gain(c)){
   const unique=moves(a).length===1
   const p=cn[a.piece],t=cn[c.captured],pe=en[a.piece],te=en[c.captured]
   return detail('tempo',[a.to,c.to],[
    '救'+p+'还能反过来捉'+t,'试着把'+p+'挪到一个能将军的位置。它还看着谁？',
    '你走了'+cn[m.piece]+'，对方的'+t+'就能吃你的'+p+'。'+(reply&&coords(reply)!==coords(hit)?'实战里对方没这么走。':''),
    p+'将军，同时瞄着'+t+'。'+(unique?'对方只有一种解将办法。接着就能吃'+t+'。':'如果对方用'+cn[b.piece]+'解将，接着就能吃'+t+'。')],[
    'Save the '+pe+' with a counterattack','Where can the '+pe+' give check and attack a second target?',
    'After your '+en[m.piece]+' moved, their '+te+' could take your '+pe+'.'+(reply&&coords(reply)!==coords(hit)?' They missed it in the game.':''),
    'Give check and attack the '+te+'. '+(unique?'There is only one reply. Then take the '+te+'.':'Against the shown defense you can take the '+te+'.')])
  }
 }
 return slow(s)
}

// Improve a developing move only if there is an actual contest on the board.
export function develop(s,h){
 const op=opening(s,s.m)
 if(!op||!h||s.best.cp-s.played.cp>50||s.played.mate||s.best.mate||h.link)return h
 const [reason,why]=action(s.m,op.rival)
 return {...h,weight:op.targets.length===2?9:7,title:'出'+cn[s.m.piece]+'争中心',reason,marks:[s.m.to,...op.targets],
  english:{title:'Contest the center',reason:why}}
}
// Keep the old per-game limit. Never trade away an original mistake or a
// checkmating move. Group nearby finishes by depth before ranking other ideas.
export function choose(rows,errors,extra,candidates,stars,adapt){
 const byPly=new Map(rows.map(s=>[s.i,s]))
 const pool=[],kept=[],seen=new Map()
 const weight=s=>adapt?contrast(s):0
 const cap=errors.length+stars.length
 for(const q of [...errors,...extra]){
  const s=byPly.get(q.i)
  const finish=q.band==='收尾机会'
  if(finish){
   const key=q.finish?.depth||1,prev=seen.get(key)
   if(prev&&q.i-prev.i<=6){
    if(prev.answer===q.answer)continue
    pool.push({q,score:3+weight(s)})
    continue
   }
   seen.set(key,q)
  }
  if(!finish){
   q.priority+=weight(s)*.65
   q.contrast=weight(s)
  }
  if(!extra.includes(q))kept.push(q)
  else pool.push({q,score:(q.teaching==='develop'?6.5:9)+weight(s)*3+Math.min(1,q.loss*5)})
 }
 const available=new Set(stars)
 const picked=[]
 for(const h of candidates){
  const s=byPly.get(h.i)
  if(!available.has(h)&&!h.marks)continue
  if(h.link||s.m.san.endsWith('#')){if(available.has(h))picked.push(h);continue}
  // A second capture on the same line belongs in the preceding combination.
  const link=stars.find(x=>x.link&&x.i===h.i-4)
  const mid=link&&byPly.get(h.i-2)?.m
  if(mid&&mid.to===s.m.from&&s.m.captured&&mid.piece===s.m.piece){
   link.reason+='接着，同一枚'+cn[mid.piece]+'又吃到了'+cn[s.m.captured]+'。'
   link.english.reason+=' The same '+en[mid.piece]+' then took their '+en[s.m.captured]+'.'
   link.span=5
   continue
  }
  pool.push({h,score:h.marks?(h.marks.length===3?9:7):Math.min(12,h.score)})
 }
 for(const {q,h} of pool.sort((a,b)=>b.score-a.score)){
  if(picked.length+kept.length>=cap)break
  if(q){
   if(q.teaching&&kept.some(x=>Math.abs(q.i-x.i)<=2&&x.answer===q.answer))continue
   kept.push(q)
  }else if(!kept.some(x=>x.i===h.i)&&!picked.some(x=>x.title===h.title&&Math.abs(h.i-x.i)<4))picked.push(h)
 }
 errors.splice(0,errors.length,...kept.sort((a,b)=>a.i-b.i))
 stars.splice(0,stars.length,...picked)
}
// Only elaborate on an existing quiet decision. Show actual legal replies,
// rather than inferring a defense from a geometric attack by a pinned piece.
export function support(s,old){
 const {m,alt:a,pos}=s
 if(old.coaching||a.captured||a.promotion||m.promotion||s.best.mate||s.played.mate||
    pos.inCheck()||/[+#]/.test(a.san)||!['p','b','n','r','q'].includes(a.piece))return
 const b=new Chess(a.after)
 const threats=moves(m).filter(h=>h.captured&&gain(h)>=3&&h.to!==m.to&&!h.promotion)
 for(const hit of moves(a)){
  if(!hit.captured||hit.promotion)continue
  const actual=threats.find(t=>coords(t)===coords(hit))
  if(!actual||moves(actual).some(t=>t.to===hit.to&&t.captured))continue
  const back=moves(hit).find(x=>x.from===a.to&&x.to===hit.to&&x.captured&&!x.promotion)
  if(!back||gain(hit)>gain(back)||pos.attackers(hit.to,m.color).includes(a.from))continue
  const q=detail('support',[a.to,hit.to],[
   '让'+cn[a.piece]+'来接应'+cn[hit.captured],'哪枚棋子可以过来帮忙？',
   '你走完后，对方可以用'+cn[hit.piece]+'吃你的'+cn[hit.captured]+'。',
   '先走'+cn[a.piece]+'，给'+cn[hit.captured]+'多一层保护。如果对方照样吃，刚调来的'+cn[a.piece]+'就可以吃回'+cn[hit.piece]+'。'],[
   'Bring in a defender','Which piece can help?',
   'After your move their '+en[hit.piece]+' can take your '+en[hit.captured]+'.',
   'Move your '+en[a.piece]+' to help defend your '+en[hit.captured]+'. If they still take, this '+en[a.piece]+' can recapture.'])
  q.supportLine=[coords(a),coords(hit),coords(back)]
  q.risk=coords(hit)
  return q
 }
 if(s.i>=18||m.piece!=='p'||m.captured||!['a','b','g','h'].includes(m.from[0])||
    !['b','n','p'].includes(a.piece)||takeBack(a)||s.played.pv.length<2)return
 const target=center.find(t=>b.attackers(t,m.color).includes(a.to)&&
   !pos.attackers(t,m.color).includes(a.from)&&!new Chess(m.after).attackers(t,m.color).includes(m.to))
 if(!target||(b.get(target)&&b.get(target).color!==m.color))return
 const ally=b.get(target)
 const next=lineMoves(m.before,s.played.pv.slice(0,2))[1]
 if(next.captured||/[+#]/.test(next.san))return
 const what=cn[a.piece],piece=en[a.piece]
 return detail('develop',[a.to,target],[
  '边兵可以等一等','哪一步能给中间多添一个帮手？',
  '边兵推上去，中间就少了一次补强的机会。',
  '先走'+what+'。'+(ally?'它能保护中间的'+cn[ally.type]+'，让这枚棋子不用独自守住中心。':'对方想占住这个中心格时，就得先考虑这枚'+what+'。')],[
  'The flank pawn can wait','What would help in the center?',
  'The flank pawn adds no support in the center.',
  'Move the '+piece+' first. '+(ally?'It backs up your central '+en[ally.type]+'.':'An opponent moving into the marked square must now reckon with your '+piece+'.')])
}


