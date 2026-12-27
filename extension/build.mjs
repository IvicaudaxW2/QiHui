// Local chess.js 1.4.0 and Stockfish.js 19 Lite variations. Credits in ../SOURCES.md.
// Build from archived positions, never treat a continuation as the opponent's actual move.
import {Chess,coords} from './core.mjs'
const center=['d4','e4','d5','e5']
const move=(board,u)=>board.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})
const sight=(b,from,to,side)=>b.attackers(to,side).includes(from)
function targets(b,side){
 return [...new Set([...b.board().flat().filter(p=>p&&p.color!==side&&p.type!=='k').map(p=>p.square),...center])]
   .filter(t=>b.get(t)?.color!==side)
}
export function pinned(fen,sq,side){
 if(!fen)return false
 const b=new Chess(fen)
 if(b.inCheck()||b.get(sq)?.color!==side)return false
 b.remove(sq)
 return b.isAttacked(b.findPiece({color:side,type:'k'})[0],side==='w'?'b':'w')
}
export function live(b,from,to,side){
 if(!sight(b,from,to,side))return false
 // A geometrical defender may be pinned. Model the capture on the protected square.
 const probe=new Chess(b.fen()), piece=probe.remove(from)
 probe.remove(to);probe.put(piece,to)
 return !probe.isAttacked(probe.findPiece({color:side,type:'k'})[0],side==='w'?'b':'w')
}
function relation(b,first,last,side,goals){
 const one=first.to,two=last.to
 for(const t of goals){
   if([one,two].every(x=>live(b,x,t,side))){
     return {kind:b.get(t)?'attack':'center',a:one,b:two,target:t}
   }
 }
 for(const [x,y] of [[one,two],[two,one]])if(live(b,x,y,side))
   return {kind:'cover',a:x,b:y,target:y}
}
const iEarly=fen=>Number(fen.split(' ')[5])<6
export function lineFor(fen,pv){
 if(!Array.isArray(pv)||pv.length<3)return
 const b=new Chess(fen),side=b.turn(),seq=[],own=[],links=[]
 if(b.inCheck())return
 for(const u of pv.slice(0,5)){
   const m=move(b,u)
   if(m.captured||m.promotion||/[+#]/.test(m.san)||b.isGameOver())break
   if(m.color===side){
     if((m.piece==='r'&&m.from[1]===m.to[1]&&iEarly(fen))||m.piece==='k'||own.some(p=>p.to===m.from))break
     if(own.length){
       const goals=targets(b,side)
       const r=own.slice().reverse().map(p=>relation(b,p,m,side,goals)).find(Boolean)
       if(!r)break
       links.push(r)
     }
     own.push(m)
   }
   seq.push(m)
 }
 if(!links.length)return
 // The first task must already work immediately, before the opponent plays.
 const first=own[0],opening=links[0]
 if(first.to===opening.a&&!live(new Chess(first.after),first.to,opening.target,side))return
 const steps=seq.slice(0,own.length*2-1)
 return {steps,own,links,path:steps.map(coords)}
}
const memo=new WeakMap()
function choices(g){
 if(memo.get(g)?.rows===g.raw12&&g.raw12)return memo.get(g).found
 const b=new Chess(),found=[]
 const rows=new Map((g.raw12||[]).map(r=>[r.i,r]))
 for(let i=0;i<Math.min(54,g.moves?.length||0);i++){
   const opts=rows.get(i)?.options,best=opts?.[0]
   if(i>=2&&b.turn()===g.side&&best&&!best.mate&&Math.abs(best.cp)<450&&!b.inCheck()){
     const lines=[]
     for(const o of opts){
       if(o.mate||!Number.isFinite(o.cp)||best.cp-o.cp>45||!o.pv?.length)continue
       let plan
       try{plan=lineFor(b.fen(),o.pv)}catch{continue}
       if(!plan)continue
       const {links,own}=plan
       const main=links[0].kind
       const last=new Chess(own.at(-1).after)
       const nearKing=main==='attack'&&last.attackers(links[0].target,g.side==='w'?'b':'w').some(x=>last.get(x)?.type==='k')
       const score=(nearKing?125:0)+100*links.length+(main==='attack'?36:main==='center'?54:0)+
         (main==='center'&&links[1]?.kind==='cover'?16:0)+
         (pinned(own[2]?.before,own[1].to,g.side)?40:0)+
         (new Set(own.map(p=>p.piece)).size*5)+(g.moves[i]!==o.pv[0]?4:0)-(best.cp-o.cp)/3
       lines.push({...plan,score})
     }
     if(lines.length){
       lines.sort((a,b)=>b.score-a.score)
       const route=lines[0],source=b.fen().split(' ').slice(0,4).join(' ')
       const id=g.key+'/build/'+i+'/'+route.path.join('-')
       found.push({id,i,side:g.side,fen:b.fen(),source,route,lines,played:g.moves[i],
         near:opts.filter(o=>!o.mate&&best.cp-o.cp<=45).map(o=>o.pv?.[0]),num:1+Math.floor(i/2)})
     }
   }
   try{move(b,g.moves[i])}catch{break}
 }
 memo.set(g,{rows:g.raw12,found})
 return found
}
// Deduplicate transpositions and rotate tactical goals before repeating a motif.
export function buildSet(games){
 const pool=[],seen=new Set(),out=[]
 for(const [idx,g] of games.entries()){
   if(!g.raw12?.length)continue
   const items=choices(g)
   for(const q of items)pool.push({...q,number:games.length-idx})
 }
 pool.sort((a,b)=>b.route.score-a.route.score||b.number-a.number)
 const counts=new Map()
 while(pool.length){
   const rank=x=>x.route.score-160*(counts.get(x.route.links[0].kind)||0)
   const best=pool.reduce((a,b)=>rank(a)>=rank(b)?a:b)
   pool.splice(pool.indexOf(best),1)
   if(seen.has(best.source)||seen.has('game'+best.number))continue
   seen.add(best.source);seen.add('game'+best.number)
   const tag=best.route.links[0].kind
   counts.set(tag,(counts.get(tag)||0)+1)
   out.push(best)
 }
 return out
}
