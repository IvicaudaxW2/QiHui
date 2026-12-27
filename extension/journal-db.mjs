// https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API
// Serialize short storage transactions, not Stockfish analysis or network I/O.
// Readers use the last authenticated snapshot; a writer always reloads first.
import {openVaultDB} from './vault-db.mjs'
import {migrate,mutate,replaceData,table} from './vault-model.mjs'

const gate='qh.transfer.gate'
const reader='qh.transfer.reader'
const writer='qh.vault.writer'
let current=table(), channel
const display=new Set(['qh.lang','qh.site','qh.sound'])
export const vaultStore=Object.freeze({
  get length(){return current.length},
  key:i=>current.key(i),
  getItem:k=>display.has(k)?localStorage.getItem(k):current.getItem(k)
})
async function withDB(fn) {
  const db=await openVaultDB()
  try {return await fn(db)}
  finally {db.close()}
}
const lock=fn=>navigator.locks.request(writer,()=>withDB(fn))
function publish(state,notify=false) {
  if(!state||Object.hasOwn(state.values,'qh.vault.finalize'))throw Error('recover')
  const old=current
  current=table(state.values)
  if(!notify)return
  const keys=new Set([...Object.keys(old.dump()),...Object.keys(state.values)])
  for(const key of keys) {
    if(old.getItem(key)!==current.getItem(key))
      window.dispatchEvent(new CustomEvent('qh-data',{detail:{key,present:current.getItem(key)!==null}}))
  }
}
function broadcast(){
  try{channel?.postMessage('refresh')}catch{}
}

export function startPage() {
  return navigator.locks.request(gate,async()=>{
    await lock(async db=>{
      // A v1 page could still write plaintext. Refuse to migrate until it closes.
      if(!(await db.read())&&(await navigator.locks.query()).held.some(x=>x.name===reader))throw Error('busy')
      const state=await migrate(db,localStorage)
      publish(state)
      if(state.restored){
        sessionStorage.removeItem('qh.view.session')
        history.replaceState(null,'','index.html#restored')
      }
      channel=new BroadcastChannel('qh.vault.notice')
      channel.onmessage=()=>refreshVault().catch(()=>window.dispatchEvent(new Event('qh-error')))
    })
    for(let i=sessionStorage.length-1;i>=0;i--){
      const k=sessionStorage.key(i)
      if(k!=='qh.view.session'&&/^(qh|example)\..*session$/.test(k))sessionStorage.removeItem(k)
    }
    await new Promise((resolve,reject)=>{
      navigator.locks.request(reader,{mode:'shared'},()=>{
        resolve()
        return new Promise(()=>{}) // Automatically released on document teardown.
      }).catch(reject)
    })
  })
}
export function refreshVault(){
  return lock(async db=>publish(await db.read(),true))
}
export function changeVault(fn,signal) {
  return lock(async db=>{
    const change=await mutate(db,fn,signal)
    publish(change.initial,true)
    publish(change)
    if(change.initial.revision!==change.revision)broadcast()
    return change.result
  })
}
export const originalRecords=()=>lock(db=>db.original())
export const sealMemo=text=>lock(db=>db.sealMemo(text))
export const openMemo=sealed=>lock(db=>db.openMemo(sealed))

export function restoreOnce(data,baseline) {
  return navigator.locks.request(gate,async()=>{
    const {held}=await navigator.locks.query()
    if(held.filter(x=>x.name===reader).length!==1 ||
      held.some(x=>x.name===writer||/^qh\.(?:(?:global|pgn)\.|book\.(?:cn|global)\.[a-f0-9]{64}\.)?(refresh|log|own)$/.test(x.name))) throw Error('busy')
    await lock(async db=>publish(await replaceData(db,localStorage,data,baseline)))
    broadcast()
  })
}
