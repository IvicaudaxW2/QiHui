export const limit=32*1024*1024
import {fingerprint,scopedKey} from './workspace.mjs'
import {languageNames} from './locale-settings.mjs'
// v1 transfers only persisted chess records and display preferences.
// Never include browser permissions, tab IDs, credentials or automatic sync.
import { validate } from './records.mjs'
import { replay } from './sync.mjs'
import { coords } from './core.mjs'
const sites = ['cn','global']
const fields = ['archive','own','log','results','levelProgress']
const prefs = {'qh.lang':Object.keys(languageNames), 'qh.sound':['on','off'], 'qh.site':[...sites,'pgn']}
const key = (site,name)=>scopedKey(site,'',name)
const ownerKey=k=>/^qh\.(?:active|binding)\.(?:cn|global)$/.test(k)
const bookKey=k=>/^qh\.book\.(cn|global)\.[a-f0-9]{64}\.(archive|own|log|results|levelProgress)$/.test(k)
export const keys = [...Object.keys(prefs), ...[...sites,'pgn'].flatMap(s=>fields.map(k=>key(s,k))),
 ...sites.flatMap(s=>['qh.binding.'+s,'qh.active.'+s])]
const switches=sites.flatMap(s=>[key(s,'auto'),key(s,'permitted'),'qh.'+s+'.accepted','qh.'+s+'.auto09'])
const indexed=(store,all=false)=>{
 const out=[]
 for(let i=0;i<store.length;i++){
   const k=store.key(i)
   if(bookKey(k)||all&&/^qh\.book\.(cn|global)\.[a-f0-9]{64}\.(auto|permitted)$/.test(k))out.push(k)
 }
 return out.sort()
}
const managed=store=>[...keys,...switches,...indexed(store,true)]
export const snapshot = (store,select=[...keys,...indexed(store)]) => Object.fromEntries(
  select.map(k=>[k,store.getItem(k)]).filter(([,v])=>v!==null))
const plain = x=>x!=null && typeof x==='object' && !Array.isArray(x)
function requireValid(ok) { if(!ok) throw Error('invalid') }

function verifiedGame(game) {
  requireValid(Array.isArray(game.moves) && game.moves.length<=1000 &&
    game.moves.every(u=>typeof u==='string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u)))
  const b=replay(game)
  const moves=b.history({verbose:true})
  requireValid(moves.every((m,i)=>coords(m)===game.moves[i]))
  return {b,moves}
}

export function toPGN(game) {
  const {b}=verifiedGame(game)
  return b.pgn({maxWidth:80})+'\n'
}

function verifyBatch(batch) {
  const unique=new Set(), indexes=new Set()
  requireValid(batch.games.length<=100 && batch.skips.every(s=>Array.isArray(s)&&s.length===2))
  for(const g of batch.games) {
    requireValid(typeof g.key==='string' && g.key.length>0 && !unique.has(g.key))
    unique.add(g.key)
    requireValid(Number.isInteger(g.idx) && g.idx>0 && !indexes.has(g.idx))
    indexes.add(g.idx)
    for(const k of ['stars','errors','raw12'])if(g[k]!=null) requireValid(Array.isArray(g[k]))
    for(const row of [...(g.stars||[]),...(g.errors||[])]) {
      requireValid(plain(row) && Number.isInteger(row.i) && row.i>=0 && row.i<g.moves.length)
      if(row.played)requireValid(row.played===g.moves[row.i])
    }
    const {moves}=verifiedGame(g)
    if(g.errors && g.model!=='level-3') requireValid(validate('own',g.errors))
    for(const q of g.errors||[]) {
      const actual=moves[q.i]
      requireValid(q.played===g.moves[q.i] && q.fen===actual.before &&
        q.side===g.side && q.side===actual.color && typeof q.answer==='string')
      if(q.finish) requireValid([1,2,3].includes(q.finish.depth) && Array.isArray(q.finish.paths))
    }
    for(const star of g.stars||[]) requireValid(typeof star.title==='string' && star.title.trim() &&
      moves[star.i].color===g.side)
  }
}
function verify(data) {
  requireValid(plain(data) && Object.keys(data).length>0)
  for(const [k,v] of Object.entries(data)) {
    requireValid((keys.includes(k)||bookKey(k)) && typeof v==='string')
    if(ownerKey(k)){
      requireValid(fingerprint(v))
      const site=k.split('.').at(-1)
      if(k.includes('.binding.'))requireValid(!Object.keys(data).some(x=>x.startsWith('qh.book.'+site+'.'+v+'.')))
      continue
    }
    if(Object.hasOwn(prefs,k)) { requireValid(prefs[k].includes(v));continue }
    const field=k.split('.').at(-1)
    const value=JSON.parse(v)
    requireValid(validate(field,value))
    if(field==='archive'||field==='levelProgress'){
      verifyBatch(value)
      if(k.startsWith('qh.pgn.'))requireValid(value.games.every(g=>g.source==='pgn'))
      else requireValid(value.games.every(g=>g.source!=='pgn'))
    }
    if(field==='results')requireValid(/^[赢输和]*$/.test(value))
  }
}
export function stats(data,site) {
  const read=(k,fallback)=>JSON.parse(data[site.startsWith('qh.book.')?site+'.'+k:key(site,k)]??fallback)
  return {games:read('archive','{}').games?.length??0,
    puzzles:read('own','[]').length, progress:Object.keys(read('log','{}')).length,
    pending:read('levelProgress','{}').games?.length??0}
}
async function digest(payload) {
  const bytes=new TextEncoder().encode(JSON.stringify(payload))
  const hash=await crypto.subtle.digest('SHA-256',bytes)
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
}
export async function encode(data) {
  verify(data)
  const payload={format:'QiHui',version:1,created:new Date().toISOString(),data}
  const out=JSON.stringify({...payload,checksum:await digest(payload)})
  requireValid(new Blob([out]).size<=limit)
  return out
}
export async function decode(text) {
  requireValid(typeof text==='string' && new Blob([text]).size<=limit)
  const {checksum,...payload}=JSON.parse(text)
  requireValid(payload.format==='QiHui' && payload.version===1 &&
    typeof payload.created==='string' && Number.isFinite(Date.parse(payload.created)) &&
    checksum===await digest(payload))
  verify(payload.data)
  return payload
}

// Release space for large archives before inserting any replacements.
// The persistent journal is committed before the first destructive change.
function write(store,values) {
  const managedKeys=new Set([...managed(store),...Object.keys(values).filter(k=>bookKey(k)||/^qh\.book\.(cn|global)\.[a-f0-9]{64}\.(auto|permitted)$/.test(k))])
  for(const k of managedKeys) if(store.getItem(k)!==(values[k]??null)) store.removeItem(k)
  for(const k of managedKeys) if(Object.hasOwn(values,k)&&store.getItem(k)!==values[k]) store.setItem(k,values[k])
  for(const k of managedKeys) if(store.getItem(k)!==(values[k]??null)) throw Error('write')
}
export async function applyBackup(store,data,journal) {
  verify(data)
  const old=snapshot(store,managed(store))
  await journal.put(old)
  try {
    write(store,data)
    await journal.clear()
  } catch(e) {
    try { write(store,old); await journal.clear() }
    catch { throw Error('recover') }
    throw e
  }
}
export async function recover(store,journal) {
  const previous=await journal.get()
  if(previous!==undefined) {
    write(store,previous)
    await journal.clear()
  }
}
export function download(text,filename,mime) {
  const url=URL.createObjectURL(new Blob([text],{type:mime}))
  const link=document.createElement('a')
  link.download=filename
  link.href=url
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
}
