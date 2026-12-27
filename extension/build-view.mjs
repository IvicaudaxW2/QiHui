import {Chess,names} from './core.mjs'
import {tr,pieceName} from './language.mjs'
import {live,pinned} from './build.mjs'
const name=t=>tr(names[t],pieceName[t])
const on=(sq,role)=>document.querySelector('#board [data-cell="'+sq+'"]')?.classList.add(role)
export const planName=r=>r.kind==='center'?tr('合力控中心','Share the center'):r.kind==='attack'?tr('一起施压','Build pressure'):tr('互相接应','Find support')
export const origin=q=>tr('第 '+q.number+' 局 · 第 '+q.num+' 回合','Game '+q.number+' · Move '+q.num)
function purpose(r){
 if(r.kind==='cover')return tr('如果对方来吃，队友有机会回吃。','If they take, a teammate can recapture.')
 if(r.kind==='attack')return tr('两枚子同时施压。吃之前，还要数对方有几个守卫。','Two pieces bear down on one target. Count the defenders before taking.')
 return tr('对方再想占住这里，就要同时应付两枚子。','An opponent occupying this square now has to deal with two pieces.')
}
export function question(plan,k){
 const {own,links}=plan,r=links[Math.max(0,k-1)],m=own[k]
 if(k===own.length){
  const last=links.at(-1)
  if(last.kind==='cover')return tr('先别走棋。点一下能保护金圈里那枚子的队友。','No move needed. Tap a teammate guarding the piece in gold.')
  return last.kind==='attack'?tr('不用走棋。两枚绿圈里的子在一起瞄准谁？点一下它。','No move needed. Tap an enemy piece both green pieces attack.'):
   tr('不用走棋。点一下两枚绿圈里的子共同看住的空中心格。','No move needed. Tap an empty central square both green pieces control.')
 }
 const p=name(m.piece)
 if(!k){
   if(r.kind==='cover')return m.to===r.a?tr('先用'+p+'看住金圈里的空格。下一步，队友就能去那里落脚。','Use your '+p+' to cover the gold square so a teammate can land there.'):
     tr('先把'+p+'放到金圈里。想想下一步，谁能过来保护它？','Bring your '+p+' to the gold square. Who could protect it next?')
   if(r.kind==='center'&&m.piece==='p')return tr('把'+((m.from[0]<'e')===(m.color==='w')?'左':'右')+'侧的兵往前推，让它斜着看住金圈。这样对手想占中心，就得防着被吃。','Advance a pawn on the '+(((m.from[0]<'e')===(m.color==='w'))?'left':'right')+' to cover the gold square diagonally. This makes the center harder to occupy.')
   return tr('用'+p+'盯住金圈，先别占上去。下一步再找帮手。','Use your '+p+' to control the gold square without landing on it. Bring help next.')
 }
 const before=new Chess(m.before)
 if(r.kind==='cover'){
  if(m.to===r.a){
   const ally=name(before.get(r.b).type)
   if(pinned(m.before,r.b,m.color)&&!pinned(m.after,r.b,m.color))
    return tr('对方牵制了你的'+ally+'，它一动，王就会被将军。用'+p+'挡在王前，顺便保护它。','Your '+ally+' is pinned to the king. Interpose your '+p+' and guard it at the same time.')
   return tr('用'+p+'接应金圈里的'+ally+'。如果它被吃，谁能回吃？','Bring your '+p+' to guard the circled '+ally+'. Think about a recapture.')
  }
  return tr('把'+p+'走到绿圈里那枚子保护的地方。想想它能从哪里回吃。','Move your '+p+' onto a square guarded by the piece in green.')
 }
 return tr('让'+p+'也盯住金圈里的'+(r.kind==='attack'?'目标':'中心格')+'，和绿圈里的队友一起施压。','Bring your '+p+' to bear on the gold square alongside the green piece.')
}
export function quizOptions(plan){
 const r=plan.links.at(-1),b=new Chess(plan.own.at(-1).after),side=plan.own[0].color
 if(r.kind==='cover')return b.attackers(r.b,side).filter(x=>live(b,x,r.b,side))
 const goals=r.kind==='center'?['d4','e4','d5','e5'].filter(s=>!b.get(s)):
  b.board().flat().filter(p=>p&&p.color!==side&&p.type!=='k').map(p=>p.square)
 return goals.filter(t=>live(b,r.a,t,side)&&live(b,r.b,t,side))
}
export function explain(plan,answer){
 const r=plan.links.at(-1),b=new Chess(plan.own.at(-1).after)
 const a=name(b.get(r.kind==='cover'?answer:r.a).type),d=name(b.get(r.b).type)
 if(r.kind==='cover'){
   if(pinned(plan.own.at(-1).before,r.b,plan.own[0].color)&&!pinned(plan.own.at(-1).after,r.b,plan.own[0].color)){
     const helper=name(plan.own.at(-1).piece)
     return tr(a+'守着'+d+'。刚才出'+helper+'还挡住了对方的攻击线，'+d+'现在可以自由活动了。','Your '+a+' guards the '+d+'. Moving the '+helper+' also broke the pin, freeing the '+d+'.')
   }
   return tr(a+'接应了'+d+'。','Your '+a+' backs up the '+d+'. ')+purpose(r)
 }
 if(r.kind==='attack'){
   const side=plan.own[0].color,other=side==='w'?'b':'w'
   const target=name(b.get(answer).type)
   const defenders=b.attackers(answer,other)
   if(defenders.some(x=>b.get(x).type==='k'))
     return tr('假如下一步能用'+d+'吃掉这个'+target+'，'+a+'会守住落点，对方的王就不能回吃。还要看对手会不会先补防。','If your '+d+' takes the '+target+', the '+a+' covers its landing square. Their king cannot recapture. They may reinforce first.')
   return tr(a+'和'+d+'都瞄准了这个'+target+'。对方有 '+defenders.length+' 枚子看守这里，先算一遍交换再动手。','Both pieces attack the '+target+'. Opposing pieces covering it: '+defenders.length+'. Check the exchange first.')
 }
 return tr(a+'和'+d+'盯住了同一个格子。','Your '+a+' and '+d+' share a target. ')+purpose(r)
}
export function paintGoal(plan,k,answer,hint=false){
 const r=plan.links[Math.min(plan.links.length-1,Math.max(0,k-1))]
 const goal=s=>on(s,'aimGold'),ally=s=>on(s,'aimGreen')
 if(k===plan.own.length){
   if(r.kind==='cover')goal(r.b)
   else {ally(r.a);ally(r.b)}
   if(answer){
     if(r.kind==='cover'){ally(answer);lines([[answer,r.b]])}
     else{goal(answer);lines([[r.a,answer],[r.b,answer]])}
   }
   return
 }
 if(!k||r.kind!=='cover'||plan.own[k].to===r.a)goal(r.target)
 if(k&&r.a!==plan.own[k].to)ally(r.a)
 if(hint){on(plan.own[k].from,'buildFrom');on(plan.own[k].to,'buildTo')}
}
function lines(pairs){
 const board=document.getElementById('board'),cells=[...board.querySelectorAll('[data-cell]')]
 const xy=s=>{const i=cells.findIndex(c=>c.dataset.cell===s);return [i%8+.5,Math.floor(i/8)+.5]}
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('viewBox','0 0 8 8');svg.setAttribute('class','linkDiagram');svg.setAttribute('aria-hidden','true')
 for(const [a,b] of pairs){
   const [x,y]=xy(a),[u,v]=xy(b),len=Math.hypot(u-x,v-y)
   const line=document.createElementNS(svg.namespaceURI,'line')
   for(const [key,value] of Object.entries({x1:x+.36*(u-x)/len,y1:y+.36*(v-y)/len,x2:u-.36*(u-x)/len,y2:v-.36*(v-y)/len}))line.setAttribute(key,value)
   svg.append(line)
 }
 board.append(svg)
}
