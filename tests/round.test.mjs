import test from 'node:test'
import assert from 'node:assert/strict'
import { dueNow, dueQueue, dueBatch, noteReview, quickRound, freezeRound, saveRound, markRound, scoreRound, stepRound } from '../extension/round.mjs'
import {buildSet} from '../extension/build.mjs'
import {recordAttempt} from '../extension/records.mjs'

const a={id:'a/1'}, b={id:'b/1'}, c={id:'c/1'}, d={id:'d/1'}
const saved={ [a.id]:{due:100}, [b.id]:{due:99}, [d.id]:{due:101} }
test('only previously attempted puzzles are due, including plans, ordered by overdue time',()=>{
  assert.equal(dueNow(c,saved,100),false)
  assert.deepEqual(dueQueue([a,b,c,d,a],saved,100),[b,a])
  const plan={id:'game/build/1/path',route:{}}
  const log={...saved,[plan.id]:{due:0}}
  assert.deepEqual(dueQueue([a,b,c,d,plan],log,100),[plan,b,a])
})
test('short practice takes one question per game, preserving game order at equal priority',()=>{
  const item=(key,q)=>({g:{key},q})
  const early={id:'a/2'},review={id:'a/3'},unseen={id:'b/2'}
  const cases=[item('a',early),item('b',b),item('a',review),item('b',unseen),item('c',c),item('d',d)]
  assert.deepEqual(quickRound(cases,{[review.id]:{due:100},[b.id]:{due:101}},100),[review,unseen,c])
  assert.deepEqual(quickRound([item('d',d)],saved,100),[d])
})
test('a later unattempted or overdue game displaces already scheduled games across rounds',()=>{
  const cases=[a,b,c,d].map(q=>({q,g:{key:q.id.split('/')[0]}}))
  const log=[a,b,c].reduce((old,q)=>recordAttempt(old,q.id,true,10),{})
  assert.deepEqual(quickRound(cases,log,20),[d,a,b])
  const pending=recordAttempt(log,c.id,false,12)
  assert.deepEqual(quickRound(cases,pending,20),[c,d,a])
  const more=[...cases,{g:{key:'b'},q:{id:'b/2'}}]
  assert.deepEqual(quickRound(more,pending,20).map(q=>q.id),[c.id,'b/2',d.id])
})
test('a frozen round never jumps back when skipping, revealing or finishing the last problem',()=>{
  const first=dueQueue([a,b,c,d],saved,100)
  const round=freezeRound(first)
  assert.deepEqual(round.list,[b,a])
  assert.equal(stepRound(round,b,1),a)
  assert.equal(markRound(round,b,false),true)
  assert.equal(markRound(round,b,true),false)
  assert.equal(stepRound(round,b,1),a)
  assert.equal(stepRound(round,a,-1),b)
  assert.equal(stepRound(round,a,1),null)
  assert.equal(stepRound(round,b,-1),null)
  assert.deepEqual(scoreRound(round),{independent:0,help:1,skipped:1})
})
test('language reload restores the initial order and outcomes even after a puzzle is no longer due',()=>{
  const round=freezeRound([b,a])
  markRound(round,b,true)
  const snapshot=JSON.parse(JSON.stringify(saveRound(round)))
  const restored=freezeRound([a],snapshot,[a,b,c])
  assert.deepEqual(restored.list,[b,a])
  assert.deepEqual(scoreRound(restored),{independent:1,help:0,skipped:1})
  assert.equal(markRound(restored,b,true),false)
  // Never recover stale questions from another account or drop a new topic.
  assert.deepEqual(freezeRound([a],snapshot,[a]).list,[a])
  assert.deepEqual(freezeRound([c],{ids:['a/1','a/1']},[a,c]).list,[c])
})
test('a saved plan is due in its own library without copying plans into the puzzle archive',()=>{
  const pv=['e2e4','e7e6','b1c3','g8f6','g1e2']
  const games=[{key:'a',side:'w',moves:['a2a3','a7a6','e2e4'],raw12:[{i:2,options:[{cp:35,pv}]}]}]
  const own=[a,b]
  const route=buildSet(games)[0]
  assert.ok(route?.route)
  const log=recordAttempt({},route.id,true,100)
  assert.deepEqual(dueQueue(own,log,100+86400000),[])
  const current=[...own,...buildSet(games)]
  assert.deepEqual(dueQueue(current,log,100+86400000).map(q=>q.id),[route.id])
  assert.deepEqual(dueQueue(current,{},100+86400000),[])
})

test('a short review favors different games, cycles skipped positions and never rewrites the full queue',()=>{
  const questions=['a/1','a/2','a/3','a/4','b/1','c/1','d/1'].map(id=>({id}))
  const log=Object.fromEntries(questions.map((q,i)=>[q.id,{due:i,streak:1,errors:0}]))
  const snapshot=JSON.stringify(log)
  const visited=new Set()
  const keyOf=q=>q.id.split('/')[0]
  const next=()=>dueBatch(dueQueue(questions,log,100),visited,keyOf)
  const first=next()
  assert.deepEqual(first.map(q=>q.id),['a/1','b/1','c/1'])
  assert.deepEqual(next(),first)
  for(let turn=0;turn<3;turn++){
    const batch=next()
    assert.equal(new Set(batch).size,3)
    batch.forEach(q=>noteReview(visited,q))
  }
  assert.equal(visited.size,7)
  assert.deepEqual(dueQueue(questions,log,100),questions)
  assert.equal(JSON.stringify(log),snapshot)
  const oldest=next()[0]
  noteReview(visited,oldest)
  assert.ok(!next().includes(oldest))
  assert.deepEqual(dueBatch([],visited,keyOf),[])
  assert.deepEqual(dueBatch([a,b],visited,keyOf),[a,b])
})
test('newly due puzzles precede already skipped ones and removed items cannot reenter the batch',()=>{
  const seen=new Set(['unknown','b/1','c/1','a/1'])
  const all=[a,b,c,d]
  assert.deepEqual(dueBatch(all,seen,q=>q.id),[d,b,c])
  assert.deepEqual(dueBatch([a,c,d],seen,q=>q.id),[d,c,a])
  assert.deepEqual(dueBatch([a,b,c,d],new Set(),()=>null),[a,b,c])
})
