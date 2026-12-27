import test from 'node:test'
import assert from 'node:assert/strict'
import {Chess,coords} from '../extension/core.mjs'
import {policies} from '../extension/profile.mjs'
import {distribution,features} from '../extension/move-policy.mjs'
import {prior} from '../extension/human-weights.mjs'
import {certify,lineMoves} from '../extension/finish.mjs'
import {focusOrder} from '../extension/focus.mjs'
import {shortSet} from '../extension/training.mjs'
import {relay} from '../extension/strategy.mjs'
// Hand-constructed boards and synthetic games, no account records.
function position(u){
 const pos=new Chess(),legal=pos.moves({verbose:true})
 return {pos,legal,u}
}
test('Policy normalizes over legal choices, never labels future input',()=>{
 const s=position('e2e4')
 const x=features(s.pos,s.legal)
 for(const p of prior){
  const ps=distribution(x,p.weights)
  assert.ok(ps.every(v=>v>0&&v<1))
  assert.ok(Math.abs(ps.reduce((a,b)=>a+b,0)-1)<1e-10)
 }
 const infer=played=>{
  const target=position(played)
  const stats=policies([[target,position(played)],[position('b1c3')]])
  assert.equal(stats[0].training,1)
  return Array.from(target.probs)
 }
 assert.deepEqual(infer('e2e4'),infer('g1f3'))
})
test('Complete a two-move mate, reject a tempting stalemate',()=>{
 const b=new Chess('7k/8/5K2/8/8/8/8/4Q3 w - - 0 1')
 let mate,stale
 for(const m of b.moves({verbose:true})){
  const a=new Chess(m.after)
  if(a.isStalemate()){stale=coords(m);continue}
  if(!a.isCheckmate()&&a.moves({verbose:true}).every(r=>new Chess(r.after).moves().some(x=>x.endsWith('#'))))mate=coords(m)
 }
 assert.ok(mate)
 const path=certify(b.fen(),mate,2)
 assert.equal(path.length,3)
 assert.ok(lineMoves(b.fen(),path).at(-1).san.endsWith('#'))
 assert.ok(!certify(b.fen(),mate,1))
 assert.ok(!certify(b.fen(),'a1b1',3))
 const z='7k/8/5K2/8/8/8/6Q1/8 w - - 0 1'
 const after=lineMoves(z,['g2g6'])[0].after
 assert.ok(new Chess(after).isStalemate())
 assert.ok(!certify(z,'g2g6',3))
})
test('Opening a line requires the follow-up capture',()=>{
 const pos=new Chess('4k2r/8/8/8/3N4/8/1B6/4K3 w - - 0 1')
 const [m,reply,afterReply]=lineMoves(pos.fen(),['d4f5','e8d7','b2h8'])
 assert.ok(!relay({pos,m,reply}))
 assert.deepEqual(relay({pos,m,reply,afterReply}).link,['b2','d4','h8'])
})
test('Short sessions rotate games and separate repeated patterns',()=>{
 const q={mate:true,band:'收尾机会',i:2},again={...q,i:4},plan={finish:{},band:'收尾机会',i:6}
 assert.deepEqual(focusOrder([q,again,plan]),[q,plan,again])
 assert.deepEqual(shortSet([{profile:{},errors:[q,again]},{profile:{},errors:[plan]}]),[q,plan,again])
})
