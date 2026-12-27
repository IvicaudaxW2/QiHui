import {readBook} from './pgn-book.mjs'
import {localRecords,NotSaved} from './records.mjs'
import {scopedKey} from './workspace.mjs'
import {analyze as analyzeDefault} from './sync.mjs'
import {encode,snapshot} from './transfer.mjs'

// A local book never replaces the latest list from a site, or vice versa.
// Use one writer per book. All analysis happens on detached parsed objects.
export async function saveBook({store,raw,side,progress,signal,analyze=analyzeDefault,publish}){
 const key=k=>scopedKey('pgn','',k)
 const {read}=localRecords(store,key)
 const baseline=store.getItem(key('archive'))
 const previous=read('archive',{games:[],skips:[]})
 const prior=previous.games
 const dates=new Map()
 const {games,duplicates,skipped,updates=[]}=await readBook(raw,side,prior,dates)
 signal.throwIfAborted()
 if(prior.length+games.length>100)return {added:0,duplicates,skipped,full:true,remaining:100-prior.length}
 if(!games.length&&!updates.length)return {added:0,duplicates,skipped}
 for(const {key,result} of updates)prior.find(g=>g.key===key).result=result
 for(const g of games)if(dates.has(g.key))g.day=dates.get(g.key)
 const merged=[...games,...prior]
 if(merged.every(g=>Number.isSafeInteger(g.day)))merged.sort((a,b)=>b.day-a.day)
 const combined=merged.map((g,i)=>({...g,idx:i+1}))
 await analyze(combined,progress,signal,()=>{})
 signal.throwIfAborted()
 const data={games:combined,skips:[]}
 const own=combined.flatMap(g=>g.errors)
 // Check a round trip before committing an archive that the user cannot restore.
 await encode({[key('archive')]:JSON.stringify(data),[key('own')]:JSON.stringify(own)})
 signal.throwIfAborted()
 const apply=target=>{
   signal.throwIfAborted()
   if(target.getItem(key('archive'))!==baseline)throw new NotSaved('archive changed')
   localRecords(target,key).commit(data,own)
 }
 if(publish)await publish(apply,signal)
 else apply(store)
 return {added:games.length,duplicates,skipped,updated:updates.length}
}
export function importBook(input){
 return navigator.locks.request('qh.pgn.refresh',{mode:'exclusive',signal:input.signal},async()=>{await input.refresh?.();return saveBook(input)})
}
