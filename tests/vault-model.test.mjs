import test from 'node:test'
import assert from 'node:assert/strict'
import {migrate,table,mutate,replaceData,privateData} from '../extension/vault-model.mjs'
const owner='b'.repeat(64), account='qh.book.cn.'+owner+'.archive'
const old={'qh.lang':'zh','qh.site':'pgn','qh.sound':'off','qh.global.auto09':'true','qh.global.accepted':'true',
 'qh.pgn.results':'"赢"', [account]:'private','qh.active.cn':owner,'qh.cn.accepted':'true','unrelated':'ok'}
function database(legacy={}){
 let state=null,orig
 return {legacy:async()=>legacy,read:async()=>structuredClone(state),original:async()=>orig,
  initialize:async(values,original)=>{assert.equal(state,null);state=structuredClone({revision:1,values});orig=structuredClone(original);return 1},
  write:async(expected,values)=>{assert.equal(expected,state.revision);state=structuredClone({revision:expected+1,values});return state.revision}}
}
test('first open protects games and account keys, keeps display preferences and clears old permission',async()=>{
 const store=table(old),db=database()
 await migrate(db,store)
 assert.deepEqual(store.dump(),{'qh.vault.ready':'1','qh.lang':'zh','qh.site':'pgn','qh.sound':'off',unrelated:'ok'})
 const {values}=await db.read()
 assert.equal(values[account],'private')
 assert.equal(values['qh.active.cn'],owner)
 assert.equal((await db.original())[account],'private')
 assert.equal(values['qh.global.accepted'],undefined)
 store.setItem('qh.cn.accepted','true')
 await migrate(db,store)
 assert.equal(store.getItem('qh.cn.accepted'),'true')
})
test('an empty upgrade marker from an earlier version does not hide later games',async()=>{
 const store=table(old),db=database({upgrade09:null})
 await migrate(db,store)
 assert.equal((await db.original())?.[account],'private')
})
test('absent vault after a completed migration never initializes an empty replacement',async()=>{
 const db=database(),store=table({'qh.vault.ready':'1'})
 await assert.rejects(migrate(db,store),/missing vault/)
 assert.equal(await db.read(),null)
})
test('a stale editor cannot silently overwrite a different set of results',async()=>{
 const {editResults}=await import('../extension/vault-model.mjs')
 const store=table({'qh.results':'"赢"'})
 const base=store.getItem('qh.results')
 editResults(store,'qh.results',base,'赢和')
 assert.throws(()=>editResults(store,'qh.results',base,'赢输'),/changed/)
 assert.equal(store.getItem('qh.results'),'"赢和"')
})
test('restore resumes after an interruption following the encrypted commit',async()=>{
 const store=table(old),db=database()
 await migrate(db,store)
 const baseline=JSON.stringify(privateData((await db.read()).values,store))
 const write=db.write
 let count=0
 db.write=async(...args)=>{if(++count===2)throw Error('disk');return write(...args)}
 await assert.rejects(replaceData(db,store,{'qh.results':'"赢"'},baseline),/recover/)
 const resumed=await migrate(db,store)
 assert.ok(resumed.restored)
 assert.deepEqual(resumed.values,{'qh.results':'"赢"'})
 assert.ok(!(await migrate(db,store)).restored)
})
test('recover a v1 interrupted restore in memory, retain the original upgrade copy separately',async()=>{
 const store=table(old),orig={'qh.log':'{}'}
 const db=database({before:{'qh.lang':'en','qh.results':'"和"'},upgrade09:orig})
 await migrate(db,store)
 assert.deepEqual(await db.original(),orig)
 assert.equal(store.getItem('qh.lang'),'en')
 assert.deepEqual((await db.read()).values,{'qh.results':'"和"'})
})
test('failed initialize or failed readback keeps every plaintext record unchanged',async()=>{
 for(const mode of ['fail','bad']){
  const store=table(old),db=database()
  if(mode==='fail')db.initialize=async()=>{throw Error('quota')}
  else{const read=db.read;db.read=async()=>{const v=await read();if(v)delete v.values[account];return v}}
  await assert.rejects(migrate(db,store))
  assert.deepEqual(store.dump(),old)
 }
})
test('cleanup resumes after interruption without overwriting conflicting records',async()=>{
 const store=table(old),db=database()
 const rm=store.removeItem
 store.removeItem=()=>{throw Error('interrupted')}
 await assert.rejects(migrate(db,store))
 store.removeItem=rm
 store.setItem(account,'edited')
 await assert.rejects(migrate(db,store))
 assert.equal(store.getItem(account),'edited')
 store.setItem(account,'private')
 await migrate(db,store)
 assert.equal(store.getItem(account),null)
 assert.equal((await db.read()).values[account],'private')
})
test('read latest before mutation, persist changes together and reject partial writes',async()=>{
 const db=database(),store=table(old)
 await migrate(db,store)
 await mutate(db,s=>s.setItem('qh.log','{}'))
 await mutate(db,s=>{assert.equal(s.getItem('qh.log'),'{}');s.setItem('qh.own','[]')})
 const prior=await db.read()
 db.write=async()=>{throw Error('quota')}
 await assert.rejects(mutate(db,s=>s.removeItem('qh.own')))
 assert.deepEqual(await db.read(),prior)
})
test('restore rejects stale or invalid input, disables sync on success and replaces all libraries',async()=>{
 const db=database(),store=table(old)
 await migrate(db,store)
 store.setItem('qh.cn.accepted','true')
 const prev=await db.read()
 const next={'qh.lang':'en','qh.results':'"输"'}
 await assert.rejects(replaceData(db,store,next,'stale'),/changed/)
 const baseline=JSON.stringify(privateData(prev.values,store))
 await assert.rejects(replaceData(db,store,{'qh.lang':'not-valid'},baseline))
 assert.deepEqual(await db.read(),prev)
 assert.equal(store.getItem('qh.cn.accepted'),'true')
 await replaceData(db,store,next,baseline)
 assert.equal(store.getItem('qh.cn.accepted'),null)
 assert.equal(store.getItem('qh.lang'),'en')
 assert.deepEqual((await db.read()).values,{'qh.results':'"输"'})
 assert.equal((await db.original())[account],'private')
})
