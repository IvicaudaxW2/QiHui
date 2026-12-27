import test from 'node:test'
import assert from 'node:assert/strict'
import * as order from '../extension/chronology.mjs'
import {windowsFor} from '../extension/recurring.mjs'
import {gameName} from '../extension/player.mjs'

const pgn=(...days)=>days.map((day,i)=>({key:String(i),idx:i+1,source:'pgn',day,
  side:'w',moves:['e2e4','e7e5'],result:'和',model:'level-3'}))
const rank=/最新|最早|Latest|Earliest/i
test('local books with missing, tied or inconsistent dates use display numbers without time claims',()=>{
  for(const games of [pgn(undefined,undefined),pgn(2,undefined),pgn(2,2),pgn(1,2),pgn(1),pgn(999999999,0)]){
    for(const g of games)assert.doesNotMatch(order.gameLabel(g,games),rank)
    assert.equal(order.ordinal(games[0],games),games.length)
  }
})
test('the local book setting also protects untagged old records and examples',()=>{
  const games=pgn(undefined,undefined).map(({source,...rest})=>rest)
  const local=order.archiveOrder(games,true)
  assert.doesNotMatch(order.gameLabel(games[0],games,local),rank)
  assert.match(order.gameLabel(games[0],games,order.archiveOrder(games,false)),rank)
})
test('distinct decreasing PGN dates keep chronology and are shown without timezone shifts',()=>{
  const games=pgn(1,0,-1)
  assert.match(order.gameLabel(games[0],games),/最新|Latest/)
  assert.match(order.gameLabel(games.at(-1),games),/最早|Earliest/)
  assert.match(gameName(games[1],games),/1970-01-01/)
  assert.match(gameName(games[2],games),/1969-12-31/)
  assert.doesNotMatch(gameName(pgn(999999999)[0],pgn(999999999)),/Invalid|NaN|999999/)
})
test('a same-day tie within a group is fine, an invalid date or a tie across groups is not',()=>{
  const games=pgn(10,10,8,7,6,5,4,3,2,1)
  assert.deepEqual(windowsFor(games,[],true),{size:5,recent:0,previous:0})
  games[5].day=6
  assert.equal(windowsFor(games,[],true),null)
  games[5].day=5
  games[0].day=999999999
  assert.equal(windowsFor(games,[],true),null)
})
