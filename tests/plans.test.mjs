import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess, coords } from '../extension/core.mjs'
import { exits, inspectPoint, opening, nearMiss, planLesson, tryPlan } from '../extension/plans.mjs'

// Hand-constructed examples, independent of the private game archive.
const hist = (moves,fen) => {
  const b = new Chess(fen)
  return moves.map(m => b.move(m))
}

test('Two different defenses may both prevent mate in one', () => {
  const line = hist(['f3','e5','g4','Qh4#'])
  const plan = planLesson(line,'w')
  const {fen,answer} = plan.drill
  assert.equal(tryPlan(fen,coords(answer),true).ok,true)
  assert.equal(tryPlan(fen,'e2e4',true).ok,true)
  assert.equal(tryPlan(fen,'g2g3',true).ok,true)
  const bad = tryPlan(fen,'g2g4',true)
  assert.equal(bad.ok,false)
  assert.equal(bad.reply.san,'Qh4#')
  assert.equal(tryPlan(fen,'e1e4',true),null)
  assert.equal(planLesson(line,'b').drill.defend,false)
  assert.equal(tryPlan(line.at(-1).before,'d8h4',false).ok,true)
  assert.equal(tryPlan(line.at(-1).before,'d8f6',false).ok,false)
})

test('Unfinished positions do not get a fabricated mate', () => {
  const line=hist(['Nf3','d5','g3','c5'])
  assert.equal(planLesson(line,'b'),null)
  const study=opening(line,'w')
  assert.ok(study[1].spots.includes('e5'))
  assert.ok(study[1].spots.includes('d4'))
})

test('A king cannot retreat through its own shadow on a rook file', () => {
  const fen='4r2k/8/8/8/8/8/4K3/8 w - - 0 1'
  const {covered,safe}=exits(fen,'w')
  assert.ok(covered.find(p=>p.s==='e1' && p.by.includes('e8')))
  assert.ok(!safe.includes('e1'))
})

test('Coverage and legal mobility are separate for a pinned knight', () => {
  const fen='4r2k/8/8/8/8/8/4N3/4K3 w - - 0 1'
  assert.equal(new Chess(fen).moves({square:'e2'}).length,0)
  assert.ok(inspectPoint(fen,'f4','w').spots.includes('e2'))
})

test('No-escape positions separate friendly blockers from attacked squares', () => {
  const line=hist(['Nf7#'],'6rk/6pp/8/6N1/8/8/8/K7 w - - 0 1')
  const {blocked,safe,covered}=exits(line[0].after,'b')
  assert.deepEqual(blocked.sort(),['g7','g8','h7'])
  assert.equal(covered.length + safe.length,0)
  assert.equal(planLesson(line,'b').drill,null)
})

test('Only legal promotions give a valid attempt',()=>{
  const fen='7k/P7/8/8/8/8/8/K7 w - - 0 1'
  assert.equal(tryPlan(fen,'a7a8',false),null)
  assert.equal(tryPlan(fen,'a7a8n',false).m.promotion,'n')
})

test('A missed reply is a variation only if it actually mates after the recorded move',()=>{
  const game=hist(['f3','e5','g4','Nc6'])
  const raw=[{i:2,options:[],extra:{pv:['g2g4','d8h4'],mate:-1}}]
  const risk=nearMiss(game,'w',raw)
  assert.equal(risk.i,2)
  assert.equal(risk.lesson.drill.defend,true)
  assert.equal(game[3].san,'Nc6')
  assert.equal(nearMiss(hist(['f3','e5','g4','Qh4#']),'w',raw),null)
  raw[0].extra.pv[1]='d8f6'
  assert.equal(nearMiss(game,'w',raw),null)
  raw[0].extra.pv=['g2g3','d8h4']
  assert.equal(nearMiss(game,'w',raw),null)
})
