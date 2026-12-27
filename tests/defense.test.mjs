import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Chess} from '../extension/core.mjs'
import {defenseEvidence,defenseText} from '../extension/defense.mjs'
import {detailed} from '../extension/locale-settings.mjs'
const data=JSON.parse(readFileSync(new URL('../示例/五盘棋.json',import.meta.url),'utf8')).data
const examples=JSON.parse(data['qh.own']).filter(q=>q.theme==='防止被将杀')
const black={side:'b',theme:'防止被将杀',fen:'6k1/r4ppp/8/8/8/8/8/4R1K1 b - - 0 1',played:'a7a6',risk:'e1e8',answer:'h7h6'}
function prove(q){
  const evidence=defenseEvidence(Chess,q)
  return evidence&&{kind:evidence.kind,square:evidence.square}
}
test('a newly vacant escape square and an unmoved blocker explain three sample defenses',()=>{
  const snapshot=JSON.stringify(examples)
  assert.deepEqual(examples.map(prove),[
    {kind:'escape',square:'e2'},{kind:'shield',square:'f2'},{kind:'escape',square:'e2'}
  ])
  assert.equal(JSON.stringify(examples),snapshot)
})
test('Black can flee or capture the checking rook, depending on the proposed move',()=>{
  assert.deepEqual(prove(black),{kind:'escape',square:'h7'})
  assert.deepEqual(prove({...black,answer:'a7a8'}),{kind:'take',square:'a8'})
})
test('no fabricated reply for a pinned rook, continued mate, incomplete data or an unrelated theme',()=>{
  for(const change of [{answer:'a7a1'},{answer:'a7a5'},{risk:'e1e6'},{risk:'h2h4'},
    {risk:null},{theme:'忽略将军'},{played:undefined},{fen:'invalid'},{side:'w'}]){
    assert.equal(prove({...black,...change}),null,JSON.stringify(change))
  }
})
test('each detailed language has concise explanations with no square notation',()=>{
  for(const id of detailed){
    for(const q of [examples[0],examples[1],{...black,answer:'a7a8'}]){
      const proof=defenseEvidence(Chess,q)
      const text=defenseText(id,proof)
      assert.ok(text&&text.length<155,id)
      assert.doesNotMatch(text,/\b[a-h][1-8]\b/)
      if(!id.startsWith('en'))assert.notEqual(text,defenseText('en',proof),id)
    }
  }
})
test('a possible threat is never presented as the move the opponent actually played',()=>{
  const text=q=>defenseText('zh',defenseEvidence(Chess,q))
  assert.match(text(examples[0]),/假如对方的后沿斜线将军/)
  assert.match(text(examples[1]),/圈里的兵/)
  assert.match(text({...black,answer:'a7a8'}),/圈里的车/)
  for(const q of examples)assert.doesNotMatch(text(q),/照样|同一步|实战里/)
})
test('a queen mate and a rook defense share the same two squares, but not the same board',()=>{
  const q={side:'w',theme:'防止被将杀',fen:'8/P1pp4/1pkp4/1ppp4/1p6/1K6/2P4P/2q5 w - - 0 1',
    played:'h2h3',risk:'c1a3',answer:'a7a8r'}
  assert.deepEqual(prove(q),{kind:'take',square:'a8'})
  const queen=new Chess(q.fen)
  queen.move('a7a8q')
  assert.ok(queen.isCheckmate())
  assert.notEqual(queen.fen(),new Chess(q.fen).move(q.answer).after)
  assert.equal(prove({...q,answer:'a7a8q'}),null)
})
