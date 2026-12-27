// An account is identified locally, never by its display name or place in the list.
// The old site namespace remains readable; only matching history may claim it.
export const fingerprint=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s)
export function scopedKey(site,slot,field){
 if(site==='pgn'&&!slot)return 'qh.pgn.'+field
 if(!['cn','global'].includes(site)||slot&&!fingerprint(slot))throw Error('invalid workspace')
 if(slot)return 'qh.book.'+site+'.'+slot+'.'+field
 return (site==='cn'?'qh.':'qh.global.')+field
}
export function workspace(store,site){
 if(site==='pgn')return ''
 const name=store.getItem('qh.active.'+site)
 return fingerprint(name)?name:''
}
export function accountNames(store,site){
 const found=new Set()
 const base='qh.book.'+site+'.'
 for(let i=0;i<store.length;i++){
   const k=store.key(i)
   if(k?.startsWith(base)){
     const token=k.slice(base.length).split('.')[0]
     if(fingerprint(token))found.add(token)
   }
 }
 const current=workspace(store,site)
 if(current)found.add(current)
 return ['',...Array.from(found).sort()]
}
export function activate(store,site,slot){
 if(!['cn','global'].includes(site)||slot&&!fingerprint(slot))throw Error('invalid workspace')
 if(slot)store.setItem('qh.active.'+site,slot)
 else store.removeItem('qh.active.'+site)
}
function orphaned(store,site){
 return ['own','log','results'].some(k=>{
   const value=store.getItem(scopedKey(site,'',k))
   return value!=null&&!['[]','{}','""','null'].includes(value.trim())
 })
}
export function ambiguousPending(store,site,slot,archive,pending){
 if(slot||site==='pgn'||store.getItem('qh.binding.'+site)||!pending?.games?.length)return false
 if(!archive?.games?.length)return orphaned(store,site)
 const recorded=new Set(archive.games.map(g=>g.key))
 return !pending.games.some(g=>recorded.has(g.key))
}
export function authorizeList(store,site,slot,{owner,count,available,entries}){
 if(!['cn','global'].includes(site)||!fingerprint(owner)||!Array.isArray(entries)||
    !Number.isInteger(available)||available<1||count!==Math.min(100,available)||entries.length!==count||
    !entries.every(e=>fingerprint(e?.key))||new Set(entries.map(e=>e.key)).size!==count)
   throw Error('unverified account')
 const defaultOwner=store.getItem('qh.binding.'+site)
 if(defaultOwner)return defaultOwner===owner?'':owner
 if(slot===owner||accountNames(store,site).includes(owner))return owner
 const old=k=>store.getItem(scopedKey(site,'',k))
 const rows=['archive','levelProgress'].map(k=>JSON.parse(old(k)||'null')?.games||[])
 const keys=new Set(entries.map(e=>e.key))
 const populated=rows.filter(g=>g.length)
 // Never attach orphaned progress or an unrelated pending checkpoint.
 if(!rows[0].length&&orphaned(store,site))return owner
 if(ambiguousPending(store,site,'',{games:rows[0]},{games:rows[1]}))return owner
 if(!populated.every(g=>g.some(x=>keys.has(x.key))))
   return owner
 store.setItem('qh.binding.'+site,owner)
 return ''
}
