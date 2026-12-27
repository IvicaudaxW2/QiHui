import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {exampleRecords,demoRoute} from '../extension/try-games.mjs'
import batch from '../extension/example-games.mjs'
import {localRecords} from '../extension/records.mjs'
import {Chess} from '../extension/core.mjs'
import {buckets,mateCaption} from '../extension/recap.mjs'
test('the five local examples point to the same legal games as the original test book',()=>{
 const fixture=JSON.parse(readFileSync(new URL('../示例/五盘棋.json',import.meta.url)))
 assert.deepEqual(batch,JSON.parse(fixture.data['qh.archive']))
 const store=exampleRecords(batch)
 const a=localRecords(store,k=>'example.'+k,()=>assert.fail('invalid example'))
 const games=a.read('archive').games
 assert.equal(games.length,5)
 assert.equal(buckets(games,g=>g.errors)[1].rows[0].gameCount,3)
 assert.equal(a.read('own').length,5)
 assert.equal(store.getItem('qh.archive'),null)
 a.save('log',{one:{streak:1,errors:0,due:123}})
 assert.ok(a.read('log').one)
 assert.equal(exampleRecords(batch).getItem('example.log'),null)
})
test('examples only retain a validated source, never a request to sync',()=>{
 for(const id of ['cn','global','pgn']){
  assert.equal(demoRoute('/index.html',id,true),'/index.html?examples=1&site='+id)
  assert.equal(demoRoute('/index.html',id,false),'/index.html?site='+id)
 }
 assert.equal(demoRoute('/index.html','global#auto',false),'/index.html')
})
test('a prediction never gets turned into a description of a played mate',()=>{
 const mate=batch.games[2]
 assert.match(mateCaption(mate,2,Chess),/斜线|diagonal/)
 assert.equal(mateCaption(mate,0,Chess),'')
 assert.equal(mateCaption({...mate,moves:mate.moves.slice(0,3).concat('a7a5')},2,Chess),'')
})
