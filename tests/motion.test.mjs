import test from 'node:test'
import assert from 'node:assert/strict'
import {castlingReport} from '../extension/recap.mjs'
import {pose,track,movers,motionDuration,contactTime} from '../extension/motion.mjs'

test('Castling is counted once per eligible game. A later castle excludes the game from skipped recommendations',()=>{
 const make=(available,castled,castlePick)=>({profile:{available,castled,castlePick}})
 const later=make(true,true,true),missed=make(true,false,true),other=make(true,false,false)
 const r=castlingReport([{},later,missed,other,make(false,false,false)])
 assert.equal(r.available.length,3)
 assert.deepEqual(r.played,[later])
 assert.deepEqual(r.skipped,[missed,other])
 assert.deepEqual(r.advised,[missed])
 assert.equal(castlingReport([later]).note,'')
 assert.equal(castlingReport([]).available.length,0)
})
test('Coordinates and weight settle exactly at the requested destination at every board size',()=>{
 for(const kind of 'pnbrqk')for(const [dx,dy,top] of [[1,-2,3],[-1,2,0],[4,0,0],[0,-4,4]]){
  const cfg={dx,dy,top,kind}
  const a=pose(0,cfg),b=pose(1,cfg)
  assert.ok(a.x===0&&a.y===0&&a.lift===0&&a.tilt===0)
  assert.equal(b.x,dx);assert.equal(b.y,dy)
  assert.ok(b.lift===0&&b.scale===1&&Math.abs(b.tilt)<1e-10)
  for(const w of [30,58.5]){
   const {body,ground}=track(cfg,w)
   assert.ok(body.every((p,i)=>!p.transform.includes('NaN')&&p.offset===ground[i].offset))
   assert.equal(ground.at(-1).opacity,1)
   assert.ok(ground.some(p=>p.opacity<1))
   assert.ok(body.some(p=>p.offset===contactTime(false,false)))
  }
 }
})
test('Knights lift farther than pawns and rooks. The board shadow remains under the piece',()=>{
 const at=kind=>pose(.38,{dx:1,dy:0,top:4,kind})
 assert.ok(at('n').lift>at('p').lift&&at('p').lift>at('r').lift)
 const k=track({dx:1,dy:0,top:4,kind:'n'},60)
 assert.notEqual(k.ground[19].transform,k.body[19].transform)
})
test('Both rook routes follow the castling flag. Back-rank arcs point inward',()=>{
 assert.deepEqual(movers({from:'e1',to:'g1',flags:'k'}),[['e1','g1'],['h1','f1']])
 assert.deepEqual(movers({from:'e8',to:'c8',flags:'q'}),[['e8','c8'],['a8','d8']])
 assert.equal(movers({from:'e1',to:'g1',flags:'n'}).length,1)
 for(const top of [0,7]){
  const king=pose(.40,{dx:2,dy:0,top,kind:'k',castle:true})
  const rook=pose(.40,{dx:-2,dy:0,top,kind:'r',castle:true,rook:true})
  assert.ok(Math.abs(king.projected-rook.projected)>.6)
  assert.equal(Math.sign(king.projected),top?1:-1)
 }
})
test('Doubling playback speed halves the duration for both moving pieces',()=>{
 const m={from:'e1',to:'g1',flags:'k',piece:'k'}
 assert.equal(motionDuration(m),2*motionDuration(m,2))
 assert.ok(motionDuration(m,1,true)<motionDuration(m))
})
