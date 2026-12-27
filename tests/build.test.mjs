import test from 'node:test'
import assert from 'node:assert/strict'
import {Chess} from '../extension/core.mjs'
import {buildSet,lineFor,pinned,live} from '../extension/build.mjs'
import {quizOptions} from '../extension/build-view.mjs'

// Hand-constructed examples. No account data or saved player positions.
const start=new Chess().fen()
const route=['e2e4','e7e6','b1c3','g8f6','g1e2']
test('practice is quiet, linked and stops before a capture',()=>{
 const p=lineFor(start,['e2e4','e7e6','b1c3','d7d5','e4d5'])
 assert.equal(p.own.length,2)
 assert.equal(p.links[0].target,'d5')
 assert.ok(quizOptions(p).includes('d5'))
 assert.equal(lineFor(start,['e2e4','d7d5','e4d5']),undefined)
 assert.equal(lineFor(start,['e2e4','e7e5','e1e2']),undefined)
})
test('absolute pin excludes a false defender',()=>{
 const b=new Chess('4r1k1/8/8/8/8/8/4N3/4K3 w - - 0 1')
 assert.ok(pinned(b.fen(),'e2','w'))
 assert.ok(b.attackers('c3','w').includes('e2'))
 assert.equal(live(b,'e2','c3','w'),false)
})
test('the initial instruction must already apply before the opponent moves',()=>{
 const board=new Chess('4k3/8/8/8/6P1/8/8/4K2R w - - 0 12')
 assert.equal(lineFor(board.fen(),['h1g1','e8d7','g4g5']),undefined)
})
test('duplicate positions and far weaker candidate lines do not add exercises',()=>{
 const g={key:'a',side:'w',moves:['a2a3','a7a6','e2e4'],raw12:[{i:2,options:[
   {cp:35,pv:route},{cp:-125,pv:['d2d4','e7e6','b1c3']},{cp:31,pv:['z9z9','e7e6','b1c3']}
 ]}]}
 const a=buildSet([g,{...g,key:'b'}])
 assert.equal(a.length,1)
 assert.equal(a[0].lines.length,1)
 assert.equal(a[0].number,2)
 assert.equal(a[0].num,2)
 assert.equal(a[0].route.own.length,3)
 assert.deepEqual(buildSet([]),[])
})
