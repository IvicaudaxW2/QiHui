// Vault records never go back to Web Storage. The only public values are display
// settings, two per-site opt-ins and a marker preventing silent reinitialization.
import {snapshot,recover,encode} from './transfer.mjs'

const prefs=['qh.lang','qh.site','qh.sound']
const marker='qh.vault.ready'
const intent='qh.vault.finalize'
const permission=k=>/^qh\.(cn|global)\.(accepted|auto09)$/.test(k)
const retired=k=>/\.(permitted|auto)$/.test(k)
const internal=k=>k.startsWith('qh.') && !prefs.includes(k) && !permission(k) && k!==marker
const pick=(data,test)=>Object.fromEntries(Object.entries(data).filter(([k])=>test(k)))
const same=(a,b)=>a===b||!!a&&!!b&&Object.keys(a).length===Object.keys(b).length&&
  Object.keys(a).every(k=>Object.hasOwn(b,k)&&a[k]===b[k])

export function table(values={}) {
  const map=new Map(Object.entries(values))
  return {
    get length(){return map.size},
    key:i=>Array.from(map.keys())[i]??null,
    getItem:k=>map.get(k)??null,
    setItem:(k,v)=>{map.set(k,String(v))},
    removeItem:k=>{map.delete(k)},
    dump:()=>Object.fromEntries(map)
  }
}
function localValues(store) {
  const data={}
  for(let i=0;i<store.length;i++){
    const k=store.key(i)
    if(k?.startsWith('qh.')&&k!==marker)data[k]=store.getItem(k)
  }
  return data
}
export function privateData(values,store) {
  return snapshot(table({...values,...snapshot(store,prefs)}))
}
const viewData=values=>pick(values,k=>prefs.includes(k))
const secureData=values=>pick(values,k=>internal(k)&&!retired(k)&&k!==intent)
function readable(state) {
  if(!state||Object.hasOwn(state.values,intent))throw Error('recover')
  return state
}

// One encrypted intent spans the IDB commit and cleanup of v1 Web Storage.
// It is discarded only after a read-back and an idempotent cleanup. A partially
// removed set is safe to retry; an unexpected legacy writer is never erased.
async function finalize(db,store,state) {
  const {revision,values}=state
  if(!Object.hasOwn(values,intent)){
    if(Object.keys(localValues(store)).some(internal))throw Error('conflicting legacy records')
    return state
  }
  const {legacy,settings,restored=false}=JSON.parse(values[intent])
  const existing=localValues(store)
  const sensitive=Object.keys(existing).filter(internal)
  if(sensitive.some(k=>existing[k]!==legacy[k]))throw Error('changed')
  for(const k of Object.keys(existing).filter(permission))store.removeItem(k)
  for(const k of sensitive)store.removeItem(k)
  for(const k of prefs) {
    if(Object.hasOwn(settings,k)){
      if(store.getItem(k)!==settings[k])store.setItem(k,settings[k])
    } else store.removeItem(k)
  }
  store.setItem(marker,'1')
  const clean=secureData(values)
  return {revision:await db.write(revision,clean),values:clean,restored}
}

export async function migrate(db,store) {
  const state=await db.read()
  if(state)return finalize(db,store,state)
  if(store.getItem(marker)!==null)throw Error('missing vault')
  const local=localValues(store)
  const staged=table(local)
  const {before,upgrade09}=await db.legacy()
  // Resolve a pre-upgrade interrupted restore in memory, without ever
  // persisting a second cleartext copy.
  if(before!==undefined){
    if(!before||typeof before!=='object'||Array.isArray(before)||
       Object.entries(before).some(([k,v])=>!k.startsWith('qh.')||typeof v!=='string'))throw Error('recover')
    await recover(staged,{get:async()=>before,clear:async()=>{}})
  }
  const previous=snapshot(staged)
  const hadRecords=Object.keys(previous).some(k=>/\.(archive|own|results|levelProgress|log)$/.test(k))
  const original=upgrade09??(hadRecords?previous:null)
  const values=secureData(staged.dump())
  const settings=viewData(staged.dump())
  if(hadRecords&&!settings['qh.site']&&Object.keys(values).some(k=>/^qh\.(archive|own|log|results|levelProgress)$/.test(k)))settings['qh.site']='cn'
  values[intent]=JSON.stringify({legacy:pick(local,internal),settings})
  const revision=await db.initialize(values,original)
  const check=await db.read()
  if(!check||check.revision!==revision||!same(check.values,values)||!same(await db.original(),original))
    throw Error('verification')
  return finalize(db,store,check)
}

export function editResults(store,key,baseline,next) {
  if(store.getItem(key)!==baseline)throw Error('changed')
  store.setItem(key,JSON.stringify(next))
}

export async function mutate(db,fn,signal) {
  const initial=readable(await db.read())
  signal?.throwIfAborted()
  const draft=table(initial.values)
  const result=fn(draft)
  if(result?.then)throw Error('unsafe async edit')
  const values=draft.dump()
  if(!same(secureData(values),values))throw Error('unexpected setting')
  const revision=same(initial.values,values)?initial.revision:await db.write(initial.revision,values,signal)
  return {initial,revision,values,result}
}

export async function replaceData(db,store,data,baseline) {
  // Validate again at the actual write boundary; no ciphertext is touched on
  // wrong password, damaged input, user cancellation or a stale preview.
  await encode(data)
  const state=readable(await db.read())
  if(baseline!==JSON.stringify(privateData(state.values,store)))throw Error('changed')
  const values=secureData(data)
  values[intent]=JSON.stringify({legacy:{},settings:viewData(data),restored:true})
  const revision=await db.write(state.revision,values)
  try {return await finalize(db,store,{revision,values})}
  catch {throw Error('recover')}
}
