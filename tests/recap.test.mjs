import test from 'node:test'
import assert from 'node:assert/strict'
import {buckets} from '../extension/recap.mjs'
const split=games=>buckets(games,g=>g.errors)
test('promotions and combinations keep their own highlight, even with a capture',()=>{
 const g={stars:[{kind:'吃子选择',title:'兵升变为后'},{kind:'吃子选择',title:'兵吃掉象，象接力',link:['g2','f3','e4']}],errors:[]}
 const stats=split([g])
 assert.deepEqual(stats.map(x=>x.count),[2,0,0])
 assert.deepEqual(stats[0].rows.map(x=>x.key),['promotion','link'])
})
test('faster mates are counted once and kept out of the mistake totals',()=>{
 const q={band:'收尾机会',theme:'一步将杀',title:'错过一步将杀'}
 const g={errors:[q,{...q,finish:{depth:3}},{...q,band:'明显失误'},{theme:'漏防无保护棋子',band:'失误'}]}
 const sets=split([g])
 assert.deepEqual(sets.map(x=>x.count),[0,2,2])
 assert.deepEqual(sets[2].rows.map(x=>x.key),[1,3])
 const cases=sets.flatMap(s=>s.rows.flatMap(r=>r.cases))
 assert.equal(new Set(cases.map(item=>item.q)).size,4)
 assert(cases.every(x=>x.g===g))
})
test('empty archives have no invented moves',()=>assert.deepEqual(split([]).map(x=>x.count),[0,0,0]))
