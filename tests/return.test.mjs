import test from 'node:test'
import assert from 'node:assert/strict'
import {patterns} from '../extension/player.mjs'
import {Chess,coords,parsePgn} from '../extension/core.mjs'
import {replay} from '../extension/sync.mjs'
import {buckets} from '../extension/recap.mjs'
import {spreadCases,qualifyingGames,windowsFor,rememberedCase} from '../extension/recurring.mjs'
const make=(key,n,model='level-3')=>({key,model,side:'w',moves:Array(24).fill('a3a4'),
 errors:Array.from({length:n},(_,i)=>({id:key+'/'+i,i:2*i,theme:'忽略将军'}))})
test('three different games outweigh five slips in just one game',()=>{
 const games=[make('a',5),...['b','c','d'].map(key=>({...make(key,0),errors:[{i:2,theme:'防止被将杀'}]}))]
 const rows=buckets(games,g=>g.errors)[1].rows
 assert.deepEqual(rows.map(x=>[x.key,x.gameCount,x.cases.length]),[['danger',3,3],['check',1,5]])
})
test('review arrows alternate games while preserving move order inside each game',()=>{
 const row=buckets([make('a',4),make('b',2),make('c',1)],g=>g.errors)[1].rows[0]
 const order=spreadCases(row.cases)
 assert.deepEqual(order.map(x=>x.q.id),['a/0','b/0','c/0','a/1','b/1','a/2','a/3'])
 assert.equal(row.cases[1].q.id,'a/1')
 assert.equal(rememberedCase(order,{caseKey:'b',casePly:'2'}),4)
 assert.equal(rememberedCase(order,{caseKey:'x',casePly:'2'}),0)
})
test('phase denominator only includes games with a reviewed move by our color in that phase',()=>{
 const one=make('a',0),short={...make('b',0),side:'b',moves:one.moves.slice(0,21)}
 const games=[one,short,make('c',0,'pending'),{...one,key:'d',moves:[]}]
 assert.deepEqual(qualifyingGames(games,'all'),[one,short])
 assert.deepEqual(qualifyingGames(games,'middlegame'),[one])
 assert.deepEqual(qualifyingGames(games,'endgame'),[])
})
test('trend has equal windows, distinct games, no partial or ambiguous comparisons',()=>{
 const games=Array.from({length:20},(_,i)=>({...make('g'+i,[0,3,7,9,13].includes(i)?4:0),day:200-i}))
 const cases=buckets(games,g=>g.errors)[1].rows[0].cases
 assert.deepEqual(windowsFor(games,cases,true),{size:10,recent:4,previous:1})
 assert.deepEqual(windowsFor(games.slice(0,10),cases,true),{size:5,recent:2,previous:2})
 assert.deepEqual(windowsFor(games.slice(0,19),cases,true),{size:5,recent:2,previous:2})
 assert.equal(windowsFor(games.slice(0,9),cases),null)
 const missing=games.map(g=>({...g,day:undefined}))
 assert.equal(windowsFor(missing,cases,true),null)
 assert.deepEqual(windowsFor(missing,cases,false),{size:10,recent:4,previous:1})
 games[10].day=games[9].day
 assert.equal(windowsFor(games,cases,true),null)
 games[10].day=190
 games[0].model='level-2'
 assert.equal(windowsFor(games,cases,false),null)
})

test('after eight own moves exclude returned pieces and pieces captured on their starting square',()=>{
 const games=['1. Nf3 a6 2. Ng1 b6 3. a3 c6 4. b3 d6 5. c3 e6 6. d3 f6 7. e3 g6 8. f3 *',
   '1. e4 d5 2. exd5 Qxd5 3. a3 Qxg2 4. b3 Qxh1 5. a4 Qxg1 6. b4 a6 7. c3 b6 8. d3 *']
   .map(pgn=>({side:'w',moves:parsePgn(pgn).map(coords),source:'pgn',result:'?'}))
 const {openings,dormant}=patterns([...games,{...games[0],side:'b'}],()=>[],replay,Chess,coords)
 assert.equal(openings.length,2)
 assert.equal(dormant.length,2)
 for(const o of dormant){
   assert.equal(o.index,14)
   assert.deepEqual(o.idle,['b1','c1','f1'])
 }
})
