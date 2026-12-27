import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from '../extension/core.mjs'
import { gameLabel, ordinal } from '../extension/chronology.mjs'
import { guardLeft, uncovered, captureCredit } from '../extension/turning.mjs'
import { planLesson } from '../extension/plans.mjs'

// Hand-built examples. No user games or remote data.
function play(fen, moves) {
  const b = new Chess(fen)
  for(const u of moves) b.move({from:u.slice(0,2),to:u.slice(2,4)})
  return b.history({verbose:true})
}
test('Display numbers ignore skipped downloads and survive a new head',()=>{
  const games=[{key:'a',idx:1},{key:'b',idx:3}]
  assert.equal(ordinal({...games[0]}, games),2)
  assert.equal(ordinal(games[1], games),1)
  assert.match(gameLabel(games[0], games),/2/)
  games.unshift({key:'c',idx:1})
  assert.equal(ordinal(games[1], games),2)
  assert.equal(ordinal({key:'gone'},games),null)
})
test('Vacating a diagonal exposes the queen only if the capture is legal',()=>{
  const hist=play('7k/8/8/8/4b3/3N4/2Q5/K7 w - - 0 1',['d3f4','h8h7','c2e4'])
  const game={side:'w',raw12:[{i:0,options:[{pv:['d3f4','e4c2']}]}]}
  const line=uncovered(game,hist,0)
  assert.equal(line.reversed,true)
  assert.equal(line.missed,true)
  game.raw12[0].options[0].pv[1]='e4c3'
  assert.equal(uncovered(game,hist,0),undefined)
  const pinned=play('4k3/8/8/8/4b3/3N4/2Q5/K3R3 w - - 0 1',['d3f4','e8d8'])
  game.raw12[0].options[0].pv[1]='e4c2'
  assert.equal(uncovered(game,pinned,0),undefined)
})
test('A mating square can be retaken in a verified alternative',()=>{
  const h=play('4r2k/7p/8/8/8/8/2Q5/K7 w - - 0 1',['c2c5','e8e5','c5f8'])
  const raw=[{i:0,options:[],extra:{pv:['c2c5','h7h6']}}]
  const line=guardLeft(h,raw)
  assert.equal(line.take.san,'Rxf8')
  assert.equal(guardLeft(h,[]),undefined)
  assert.equal(guardLeft(h.slice(0,-1),raw),undefined)
  h.at(-1).san='Qf8'
  assert.equal(planLesson(h,'w',raw).loss,false)
  assert.equal(planLesson(h,'b',raw).loss,true)
})
test('Credit an undefended pawn only if there is no immediate recapture',()=>{
  for(const [rank,credit] of [['8',true],['2p5',false]]){
    const h=play('7k/8/'+rank+'/3p4/2P5/8/8/K7 w - - 0 1',['c4d5'])
    assert.equal(Boolean(captureCredit(h[0])),credit)
  }
})
