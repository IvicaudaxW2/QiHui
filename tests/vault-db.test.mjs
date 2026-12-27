import test from 'node:test'
import assert from 'node:assert/strict'
import * as db from '../extension/vault-db.mjs'

// Node lacks IndexedDB. Substitute the transaction boundary only. Real Web Crypto
// keys and ciphertext cross the structured-clone boundary on every operation.
const games={'qh.archive':'[{"moves":["e2e4"],"name":"白后"}]'}
const previous={'qh.log':'{"example":12}'}
function fixture(initial={}) {
  let records=structuredClone(initial)
  let fail=false
  async function transaction(keys,change) {
    const snapshot=structuredClone(Object.fromEntries(keys.map(k=>[k,records[k]])))
    if(change) {
      const updates=change(snapshot)
      if(fail) throw Error('disk')
      for(const [k,v] of Object.entries(structuredClone(updates))) {
        if(v===undefined)delete records[k]
        else records[k]=v
      }
    }
    return snapshot
  }
  return {open:()=>db.vaultForJournal(transaction,()=>{}),records,full:()=>{fail=true}}
}

test('migrating to the vault preserves the upgrade copy and removes both plaintext journal entries',async()=>{
  const f=fixture({upgrade09:previous,before:games})
  const vault=f.open()
  assert.equal(await vault.read(),null)
  assert.equal(await vault.original(),null)
  assert.deepEqual(await vault.legacy(),{before:games,upgrade09:previous})
  assert.equal(await vault.initialize(games,previous),1)
  assert.deepEqual(await vault.legacy(),{before:undefined,upgrade09:undefined})
  assert.equal(f.records.vaultKey.extractable,false)
  assert.equal(f.records.vaultKey.algorithm.length,256)
  assert.equal(f.records.vaultKey.algorithm.name,'AES-GCM')
  assert.ok(!JSON.stringify(f.records).includes('qh.'))
  assert.deepEqual(await f.open().read(),{revision:1,values:games})
  assert.deepEqual(await f.open().original(),previous)
  const {iv}=f.records.vaultData
  assert.equal(iv.byteLength,12)
  assert.notDeepEqual(iv,f.records.vaultOriginal.iv)
  assert.equal(await vault.write(1,games),2)
  assert.notDeepEqual(iv,f.records.vaultData.iv)
  assert.deepEqual(await f.open().original(),previous)
})

test('failed initialization leaves a pending plaintext restore available for recovery',async()=>{
  const f=fixture({before:games,upgrade09:null})
  f.full()
  await assert.rejects(f.open().initialize(games,null),/disk/)
  assert.deepEqual(f.records,{before:games,upgrade09:null})
})

test('cancellation while encrypting cannot commit an abandoned draft',async()=>{
  const vault=fixture().open()
  await vault.initialize(games,null)
  const ctl=new AbortController()
  const write=vault.write(1,previous,ctl.signal)
  ctl.abort()
  await assert.rejects(write,{name:'AbortError'})
  assert.deepEqual(await vault.read(),{revision:1,values:games})
})
test('only one simultaneous initializer or writer can commit at a revision',async()=>{
  const f=fixture(), a=f.open(), b=f.open()
  for(const run of [v=>v.initialize(games,null),v=>v.write(1,previous)]){
    const results=await Promise.allSettled([run(a),run(b)])
    assert.equal(results.filter(x=>x.status==='fulfilled').length,1)
    assert.equal(results.find(x=>x.status==='rejected').reason.message,'changed')
  }
  assert.deepEqual(await a.read(),{revision:2,values:previous})
  assert.equal(await b.original(),null)
})

test('missing key, damaged ciphertext, purpose swaps and revision edits never trigger recreation',async()=>{
  const f=fixture()
  await f.open().initialize(games,previous)
  for(const change of [
    r=>delete r.vaultKey,
    r=>delete r.vaultData,
    r=>delete r.vaultOriginal,
    r=>{r.vaultData.revision++},
    r=>{r.vaultData=r.vaultOriginal},
    r=>{r.vaultOriginal=r.vaultData},
    r=>{r.vaultData.iv[0]^=1},
    r=>{new Uint8Array(r.vaultOriginal.ciphertext)[0]^=1}
  ]){
    const copy=fixture(f.records)
    change(copy.records)
    const vault=copy.open()
    await assert.rejects(vault.read())
    await assert.rejects(vault.initialize({},null))
    await assert.rejects(vault.write(1,{}))
  }
})

test('bad input and a failed commit preserve the last readable library',async()=>{
  const f=fixture(), vault=f.open()
  await assert.rejects(vault.initialize([],null))
  await vault.initialize(games,null)
  await assert.rejects(vault.write(1,{k:false}))
  f.full()
  await assert.rejects(vault.write(1,previous),/disk/)
  assert.deepEqual(await vault.read(),{revision:1,values:games})
})

test('temporary state is encrypted, bounded by UTF-8 bytes and scoped to this profile',async()=>{
  const vault=fixture().open(), other=fixture().open()
  await vault.initialize(games,null)
  await other.initialize(games,null)
  const text='♕ '+JSON.stringify(games)
  const memo=await vault.sealMemo(text)
  assert.equal(typeof memo,'string')
  assert.ok(!memo.includes('archive'))
  assert.notEqual(memo,await vault.sealMemo(text))
  assert.equal(await vault.openMemo(memo),text)
  await assert.rejects(other.openMemo(memo))
  await assert.rejects(vault.openMemo(memo.slice(0,-3)))
  await assert.rejects(vault.sealMemo('棋'.repeat(1_500_000)))
})

test('a blocked database opening cannot later upgrade the old schema after reporting failure',async()=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'indexedDB')
  let aborted=false
  const req={transaction:{abort(){aborted=true}},result:{objectStoreNames:['journal']}}
  req.result.objectStoreNames.contains=name=>name==='journal'
  Object.defineProperty(globalThis,'indexedDB',{configurable:true,value:{open:()=>req}})
  try {
    const opening=db.openVaultDB()
    req.onblocked()
    await assert.rejects(opening,/busy/)
    req.onupgradeneeded()
    assert.ok(aborted)
  } finally {
    if(old)Object.defineProperty(globalThis,'indexedDB',old)
    else delete globalThis.indexedDB
  }
})
