import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Chess,coords} from '../extension/core.mjs'
import {detailed} from '../extension/locale-settings.mjs'
import {exchangeEvidence,exchangeText} from '../extension/exchange.mjs'

const original=JSON.parse(JSON.parse(readFileSync(new URL('../示例/五盘棋.json',import.meta.url),'utf8')).data['qh.own'])[0]
const helper='1k6/8/5n2/3p4/8/3Q4/8/3R2K1 w - - 0 1'
const proofFor=(fen,uci)=>exchangeEvidence(new Chess(fen).move(uci))
test('an attempted queen capture with check permits a knight recapture, without a friendly answer',()=>{
  const board=new Chess(original.fen)
  const move=board.moves({verbose:true}).find(m=>coords(m)==='h5e5')
  const cue=exchangeEvidence(move)
  assert.equal(cue.reply.from,'c6')
  assert.equal(cue.reply.piece,'n')
  assert.equal(cue.kind,'alone')
  assert.match(exchangeText('zh',cue),/将军.*黑马.*吃掉你的后/)
  assert.match(exchangeText('en',cue),/^If you take the pawn/)
  assert.equal(board.fen(),original.fen)
  assert.equal(proofFor(original.fen,'c4f7'),null)
  assert.equal(proofFor(original.fen,'h5f7'),null)
  assert.equal(proofFor(original.fen,'a2a3'),null)
})
test('uncovering the rook behind the queen lets it join the exchange',()=>{
  const cue=proofFor(helper,'d3d5')
  assert.equal(cue.kind,'help')
  assert.equal(coords(cue.reply),'f6d5')
  assert.equal(coords(cue.helper),'d1d5')
  assert.match(exchangeText('zh',cue),/车/)
})
test('a pinned defender or helper cannot be counted on either side',()=>{
  assert.equal(proofFor('5k2/8/5n2/3p4/8/3Q4/8/3R1RK1 w - - 0 1','d3d5'),null)
  const cue=proofFor('1k3r2/2n5/8/3p4/5N2/8/3Q4/5K2 w - - 0 1','d2d5')
  assert.equal(cue.kind,'alone')
  assert.equal(cue.reply.from,'c7')
  assert.equal(cue.helper,undefined)
})
test('never instruct the learner to take the king or assign a net material loss',()=>{
  const cue=proofFor('4k3/3p4/8/8/8/3Q4/8/5K2 w - - 0 1','d3d7')
  assert.equal(cue.kind,'king')
  assert.doesNotMatch(exchangeText('zh',cue),/吃回|亏|吃王/)
})
test('en passant and promotion captures fall back to the existing feedback',()=>{
  assert.equal(proofFor('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2','e5d6'),null)
  assert.equal(proofFor('2r1k3/1P6/8/8/8/8/8/4K3 w - - 0 1','b7c8q'),null)
})
test('direct helper and no-helper texts exist in each detailed language',()=>{
  for(const id of detailed){
    for(const cue of [proofFor(helper,'d3d5'),proofFor(original.fen,'h5e5')]){
      const label=exchangeText(id,cue)
      assert.ok(label&&label.length<150,id)
      assert.doesNotMatch(label,/undefined|NaN|\b[a-h][1-8]\b/)
      if(!id.startsWith('en'))assert.notEqual(label,exchangeText('en',cue),id)
    }
  }
})
test('legal-looking captures after a dead position are not replies',()=>{
  const move=new Chess('4k3/3r4/2B5/8/8/8/8/5K2 w - - 0 1').move('c6d7')
  assert.equal(new Chess(move.after).isInsufficientMaterial(),true)
  assert.equal(exchangeEvidence(move),null)
})
test('do not propose a third move when the recapture already ends the game',()=>{
  const take=new Chess('4k3/2b5/3r4/8/8/8/3Q4/4K3 w - - 0 1').move('d2d6')
  const board=new Chess(take.after)
  board.move('c7d6')
  assert.equal(board.isInsufficientMaterial(),true)
  assert.equal(exchangeEvidence(take),null)
})
