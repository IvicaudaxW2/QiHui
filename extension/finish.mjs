// QiHui original proof search. Pinned chess.js 1.4.0 (BSD-2-Clause, see SOURCES.md).
// Numeric moves are internal to that version. Only touch a scratch board; verify
// displayed variations again through the public SAN/coordinate API.
import {Chess,coords} from './core.mjs'
const sq=x=>'abcdefgh'[x&7]+(8-(x>>4))
const id=m=>sq(m.from)+sq(m.to)+(m.promotion||'')
const visit=(b,m,f)=>{b._makeMove(m);try{return f()}finally{b._undoMove()}}
function mateNow(b){
 const us=b.turn()
 for(const m of b._moves({legal:false})){
  if(visit(b,m,()=>b.isCheck()&&!b._isKingAttacked(us)&&b.isCheckmate()))return id(m)
 }
}
function two(b,m){
 return visit(b,m,()=>{
  const replies=b._moves()
  if(!replies.length)return
  const lines=[]
  for(const r of replies){
   const last=visit(b,r,()=>mateNow(b))
   if(!last)return
   lines.push([id(m),id(r),last])
  }
  return lines
 })
}
function winning(b,pref,only){
 const moves=b._moves()
 moves.sort((a,c)=>Number(id(c)===pref)-Number(id(a)===pref))
 for(const m of moves){
  if(only&&id(m)!==pref)continue
  const solutions=two(b,m)
  if(solutions)return solutions
 }
}
function three(b,first){
 const m=b._moves().find(m=>id(m)===first)
 if(!m)return
 return visit(b,m,()=>{
  const all=[]
  for(const r of b._moves()){
   const branches=visit(b,r,()=>{
    const now=mateNow(b)
    return now?[[now]]:winning(b)
   })
   if(!branches)return
   for(const path of branches)all.push([first,id(r),...path])
  }
  return all.length?all:undefined
 })
}
export function lineMoves(fen,path){
 const b=new Chess(fen)
 return path.map(u=>b.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]}))
}
export function findFinish(s) {
 const {m,best,played,u,wins,forced}=s
 if(forced||wins.length||best.pv[0]===u||best.mate<0||(!best.mate&&best.cp<450))return
 const b=new Chess(m.before)
 const lines=winning(b,best.pv[0]) || (best.mate===3?three(b,best.pv[0]):null)
 if(!lines||lines[0][0]===u)return
 // Equally fast solutions count, including alternatives outside the engine's top three.
 const depth=lines.some(p=>p.length===5)?3:2
 if(winning(b,u,true)||(depth===3&&three(b,u)))return
 const key=best.pv[1]
 lines.sort((a,c)=>c.length-a.length||Number(c[1]===key)-Number(a[1]===key))
 const paths=[lines[0]]
 const alt=lines.find(p=>p.at(-1)!==paths[0].at(-1))||lines.find(p=>p[1]!==paths[0][1])
 if(alt)paths.push(alt)
 for(const path of paths){
  const sequence=lineMoves(m.before,path)
  if(!sequence.at(-1).san.endsWith('#')||coords(sequence[0])===u)throw Error('Invalid finish')
 }
 return {depth,paths,replies:new Set(lines.map(p=>p[1])).size}
}
export function certify(fen,uci,remaining){
 const b=new Chess(fen)
 const legal=b.moves({verbose:true}).find(m=>coords(m)===uci)
 if(!legal)return
 if(legal.san.endsWith('#'))return [uci]
 if(remaining<2)return
 const lines=winning(b,uci,true)||(remaining===3&&three(b,uci))
 return !lines?undefined:lines.sort((a,b)=>b.length-a.length)[0]
}
