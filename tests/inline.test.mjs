import test from 'node:test'
import assert from 'node:assert/strict'
import {Chess,coords} from '../extension/core.mjs'
import {locationOnBoard,movers,paths} from '../extension/inline.mjs'
test('The viewer always sees their own side at the bottom',()=>{
 assert.deepEqual(locationOnBoard('a1','w'),[0,7])
 assert.deepEqual(locationOnBoard('h8','b'),[0,7])
 assert.deepEqual(locationOnBoard('c4','b'),[5,3])
})
test('Move both pieces when castling on either side',()=>{
 assert.deepEqual(movers({from:'e1',to:'c1',flags:'q'}),[['e1','c1'],['a1','d1']])
 assert.deepEqual(movers({from:'e8',to:'g8',flags:'k'}),[['e8','g8'],['h8','f8']])
})
test('Keep the game and advice separate, reject unrelated starting positions',()=>{
 const b=new Chess(),hist=['e4','e5','Nf3'].map(m=>b.move(m))
 const q={fen:hist[0].before,played:'e2e4',answer:'d2d4'}
 const game={raw12:[{i:0,options:[{pv:['d2d4','d7d5','c2c4','e7e6']}]}]}
 const [a,v]=paths(game,hist,{i:0,q})
 assert.deepEqual(a.ms.map(coords),['e2e4','e7e5'])
 assert.deepEqual(v.ms.map(coords),['d2d4','d7d5','c2c4'])
 assert.equal(v.ms[0].before,a.ms[0].before)
 assert.equal(paths(game,hist,{i:0,q:{...q,fen:hist[1].before}}).length,1)
 assert.equal(paths(game,hist,{i:2})[0].ms.length,1)
})
