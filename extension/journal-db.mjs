// Chrome localStorage has no multi-key transaction. Keep a recoverable before-image
// in a separate IndexedDB transaction until every managed key has been checked.
import { recover, applyBackup, snapshot } from './transfer.mjs'

const gate='qh.transfer.gate'
const reader='qh.transfer.reader'
function database() {
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('QiHuiRecovery',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('journal')
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error)
  })
}
async function withJournal(fn) {
  const db=await database()
  function run(action) {
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('journal','readwrite',{durability:'strict'})
      tx.onabort=()=>reject(tx.error || Error('journal'))
      const op=action(tx.objectStore('journal'))
      tx.oncomplete=()=>resolve(op.result)
    })
  }
  try {
    return await fn({
      original:()=>run(s=>s.get('upgrade09')),
      capture:values=>run(s=>s.add(values,'upgrade09')),
      put:values=>run(s=>s.put(values,'before')),
      get:()=>run(s=>s.get('before')),
      clear:()=>run(s=>s.delete('before'))
    })
  } finally { db.close() }
}

// Every active review page holds a shared lock. Serialize registration with
// restores so a newly opened page can never initialize from a half-written batch.
export function startPage() {
  return navigator.locks.request(gate,async()=>{
    await withJournal(async journal=>{
      await recover(localStorage,journal)
      // Use IndexedDB for both the copy and the first-run marker. An upgrade
      // must not require free localStorage space just to open the export UI.
      if(await journal.original()===undefined){
        const original=snapshot(localStorage)
        const hasRecords=Object.keys(original).some(k=>/\.(archive|own|results|levelProgress|log)$/.test(k))
        await journal.capture(hasRecords?original:null)
      }
    })
    await new Promise((resolve,reject)=>{
      navigator.locks.request(reader,{mode:'shared'},()=>{
        resolve()
        return new Promise(()=>{}) // Automatically released on document teardown.
      }).catch(reject)
    })
  })
}
export const originalRecords=()=>withJournal(journal=>journal.original())
export function restoreOnce(data,baseline) {
  return navigator.locks.request(gate,async()=>{
    const {held}=await navigator.locks.query()
    if(held.filter(x=>x.name===reader).length!==1 ||
      held.some(x=>/^qh\.(?:(?:global|pgn)\.|book\.(?:cn|global)\.[a-f0-9]{64}\.)?(refresh|log|own)$/.test(x.name))) throw Error('busy')
    if(baseline!==JSON.stringify(snapshot(localStorage))) throw Error('changed')
    await withJournal(journal=>applyBackup(localStorage,data,journal))
  })
}
