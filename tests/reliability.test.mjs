import test from 'node:test'
import assert from 'node:assert/strict'
import {localRecords,Unreadable,NotSaved,recordAttempt} from '../extension/records.mjs'
import {parsePgn} from '../extension/core.mjs'
import {collect,incompleteList} from '../extension/sync.mjs'
import {failureMessage} from '../extension/failures.mjs'

const game = {key:'a'.repeat(64),moves:['f2f3','e7e5','g2g4','d8h4'],side:'w',result:'输'}
function setup(fail) {
  const values = new Map([['archive',JSON.stringify({games:[game],skips:[]})],['own','[]'],['levelProgress','partial']])
  const store = localRecords({
    getItem:k=>values.get(k)??null,
    setItem(k,v){if(fail===k) throw Error('full'); values.set(k,v)},
    removeItem:k=>values.delete(k)
  },k=>k,()=>{})
  return {values,...store}
}
test('An interrupted save preserves both old values and the unfinished job',()=>{
  for (const fail of ['own','archive']){
    const {values,commit}=setup(fail)
    const old = new Map(values)
    assert.throws(()=>commit({games:[]},[{id:'new'}]),NotSaved)
    assert.deepEqual(values,old)
  }
})
test('Legacy format reads work and damaged records never get implicitly reset',()=>{
  const {values,read,get}=setup()
  assert.equal(read('archive').games[0].result,'输')
  for(const [k,v] of [['archive','{}'],['log','{'],['own','[null]'],['log','[]'],['levelProgress','null']]){
    values.set(k,v)
    assert.throws(()=>read(k),Unreadable)
    assert.equal(get(k,null),null)
    assert.equal(values.get(k),v)
  }
})
test('Practice does not mutate prior progress; due dates still follow the original schedule',()=>{
  const old = {z:{errors:1,streak:1,due:123}}
  let log=old, now=1
  for(const days of [1,3,7,14,14]){
    log=recordAttempt(log,'a',true,now)
    assert.equal(log.a.due,now+days*86400000)
    assert.deepEqual(recordAttempt(log,'a',true,now + 100),log)
    now=log.a.due
  }
  assert.equal(log.z.due,123)
  assert.equal(old.a,undefined)
  const secondTry=recordAttempt(log,'a',false,now-1)
  assert.deepEqual(secondTry.a,{errors:1,streak:0,due:now-1})
  assert.equal(recordAttempt(secondTry,'a',true,now).a.streak,1)
})
test('A full recheck cannot silently discard a known, unverifiable game',async()=>{
  for(const bad of [{skip:'走法数量不符'},{game:{...game,result:'赢'}}]){
    let saved=false
    const send=async m=>m.type==='list'
      ? {count:2,entries:[{key:'b'.repeat(64)},{key:game.key}]}
      : m.i===0?{game:{...game,key:'b'.repeat(64)}}:bad
    await assert.rejects(collect(send,()=>{},new AbortController().signal,()=>{saved=true},[],[game]),/重新核对/)
    assert.equal(saved,false)
  }
})
test('Single PGN may include annotated side-lines but not another move-one main line',()=>{
  assert.equal(parsePgn('[Event "Round 1. a"]\n\n1. e4 {1. d4} (1. d4 d5) 1... e5').length,2)
  assert.throws(()=>parsePgn('1. e4 e5\n\n1. d4 d5'))
  assert.throws(()=>parsePgn('1. e4 e5 2.'))
  assert.throws(()=>parsePgn('f3 e5\n\n1. g4 Qh4# 0-1'))
  assert.throws(()=>parsePgn('x'.repeat(100001)))
})
test('Failures are actionable and hide implementation detail',()=>{
  const input=['Failed to fetch','timeout','多邻国返回 429','多邻国返回 403','多邻国返回 503','多邻国返回 401','引擎加载失败','所选站点返回的列表格式有变化','Error at foo.mjs:65']
  const result=input.map(s=>failureMessage(Error(s)))
  assert.equal(new Set(result).size,input.length)
  assert.ok(result.every(x=>x.length>8&&!/\.mjs|Failed|timeout|Error/.test(x)))
})
test('Reject filtered IDs while allowing normal rolling windows and legacy data',async()=>{
  assert.equal(incompleteList({available:2,count:1}),true)
  assert.equal(incompleteList({available:101,count:100}),false)
  assert.equal(incompleteList({count:1}),false)
  for(const entries of [[{key:game.key}],[{key:game.key},{key:game.key}]]){
    const send=async()=>({count:entries.length,available:2,entries})
    await assert.rejects(collect(send,()=>{},new AbortController().signal,()=>assert.fail()),/完整列表/)
  }
})
test('Puzzle whose answer cannot be played is read-only and cannot break startup',async()=>{
  const {samples}=await import('../extension/core.mjs')
  const {values,get,read}=setup()
  const bad=JSON.stringify([{...samples[0],answer:'a1a1'}])
  values.set('own',bad)
  assert.deepEqual(get('own',[]),[])
  assert.throws(()=>read('own'),Unreadable)
  assert.equal(values.get('own'),bad)
})
test('Actual move and opponent reply are validated on different boards',async()=>{
  const {Chess}=await import('../extension/core.mjs')
  const board=new Chess()
  board.move('f3'); board.move('e5')
  const q={id:'local',side:'w',source:'PGN',fen:board.fen(),answer:'e2e3',played:'g2g4',risk:'d8h4'}
  const {values,read}=setup()
  values.set('own',JSON.stringify([q]))
  assert.deepEqual(read('own'),[q])
  for(const key of ['played','risk','answer']){
    values.set('own',JSON.stringify([{...q,[key]:'a1a1'}]))
    assert.throws(()=>read('own'),Unreadable)
  }
})
