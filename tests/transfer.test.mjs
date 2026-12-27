import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from '../extension/core.mjs'
import { snapshot, encode, decode, applyBackup, stats, keys, toPGN } from '../extension/transfer.mjs'

const game = {key:'a'.repeat(64),idx:1,side:'b',result:'赢',moves:['f2f3','e7e5','g2g4','d8h4'],errors:[],stars:[],model:'level-3'}
const example = {id:'import:1',source:'PGN',fen:new Chess().fen(),answer:'e2e4',side:'w'}
const before = {'qh.lang':'es','qh.site':'cn','qh.sound':'off','qh.global.own':JSON.stringify([example]),'qh.log':JSON.stringify({x:{due:12,errors:1,streak:3}}),
  'qh.archive':JSON.stringify({games:[game],skips:[]}), 'qh.own':'[]','qh.results':'"赢和输"'}
function memory(initial) {
 const db=new Map(Object.entries(initial))
 return {getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k),dump:()=>Object.fromEntries(db)}
}
const original = {...before,'qh.auto':'true','qh.global.permitted':'true','qh.historyTab':'18',unrelated:'local'}
test('backup preserves both sites, settings, due dates and PGN exercises without permissions',async()=>{
 const store=memory(original)
 const raw=await encode(snapshot(store))
 assert.doesNotMatch(raw,/historyTab|permitted|unrelated|\.auto/)
 const {data}=await decode(raw)
 assert.deepEqual(data,before)
 assert.equal(stats(data,'cn').games,1)
 assert.equal(stats(data,'global').puzzles,1)
 assert.equal(stats(data,'cn').progress,1)
 const fresh=memory({'qh.global.auto':'true','qh.auto':'true',other:'value'})
 await applyBackup(fresh,data,{put:async()=>{},clear:async()=>{}})
 assert.deepEqual(snapshot(fresh),before)
 assert.equal(fresh.getItem('qh.auto'),null)
 assert.equal(fresh.getItem('qh.global.auto'),null)
 assert.equal(fresh.getItem('other'),'value')
})
test('reject truncated, changed, foreign or damaged records before restore',async()=>{
 const raw=await encode(before)
 for(const x of [raw.slice(0,-1),raw.replace('off','on'),raw.replace('"version":1','"version":2'),'{}','null'])await assert.rejects(decode(x))
 for(const item of [{bad:'x'},{'qh.lang':'xx_INVALID'},{'qh.lang':'constructor'},{'qh.own':'[null]'},{'qh.log':'[]'},{'qh.archive':JSON.stringify({games:[{...game,result:'输'}],skips:[]})}])
   await assert.rejects(encode({...before,...item}))
})
test('quota after a partial write rolls back all keys including sync settings',async()=>{
 const store=memory(original)
 const setter=store.setItem
 let fail=true
 store.setItem=(k,v)=>{if(k==='qh.lang'&&fail){fail=false;throw Error('quota')}setter(k,v)}
 const calls=[]
 const journal={put:async x=>calls.push(x),clear:async()=>calls.push(null)}
 await assert.rejects(applyBackup(store,{...before,'qh.lang':'en'},journal))
 assert.deepEqual(store.dump(),original)
 assert.equal(calls.length,2)
 assert.equal(calls[0]['qh.auto'],'true')
 assert.equal(calls.at(-1),null)
 assert.ok(keys.length>5)
})
test('PGN round trips checkmate, resignation and draw with correct colors and no IDs',()=>{
 for(const g of [game,{...game,side:'w',result:'输'},{...game,side:'w',moves:['e2e4']},{...game,result:'和',moves:['d2d4']}]){
 const text=toPGN(g)
 const b=new Chess()
 b.loadPgn(text)
 assert.deepEqual(b.history({verbose:true}).map(m=>m.lan),g.moves)
 assert.equal(b.getHeaders().Result,g.result==='和'?'1/2-1/2':g.moves.length===1?'1-0':'0-1')
 assert.equal(b.getHeaders()[g.side==='w'?'White':'Black'],'Me')
 assert.ok(!text.includes(game.key))
 }
 assert.throws(()=>toPGN({...game,result:'和'}))
})
test('Spanish labels and explanations are selectable',async()=>{
 const { spanish }=await import('../extension/spanish.mjs')
 assert.equal(spanish('By game'),'Por partida')
 assert.equal(spanish('Mate in one'),'Mate en una')
})
test('reject broken clips, board mismatch, incomplete highlights and duplicate game indexes',async()=>{
 const q={...example,i:0,fen:new Chess().fen(),answer:'e2e4'}
 const white={...game,side:'w',result:'输'}
 const bad=[
   [{...white,errors:[q]}],
   [{...white,errors:[{...q,played:'f2f3',title:5}]}],
   [{...white,errors:[{...q,played:'e2e4'}]}],
   [{...white,stars:[{i:0}]}],
   [white,{...white,key:'second'}]
 ]
 for(const games of bad)await assert.rejects(encode({...before,'qh.archive':JSON.stringify({games,skips:[]})}))
})
test('restoring after an interrupted write recovers the original data before the next page starts',async()=>{
 const {recover}=await import('../extension/transfer.mjs')
 const store=memory({...before,'qh.log':'{}','other':'preserved'})
 let pending=original
 const journal={get:async()=>pending,clear:async()=>{pending=undefined}}
 await recover(store,journal)
 assert.equal(pending,undefined)
 assert.deepEqual(store.dump(),{...before,'qh.auto':'true','qh.global.permitted':'true',other:'preserved'})
})
test('Spanish specific play, threats and win/loss summary',async()=>{
 const {spanish}=await import('../extension/spanish.mjs')
 assert.equal(spanish('You had mate in 2.'),'Tenías mate en 2.')
 assert.equal(spanish('5 games · 2 wins · 0 draws · 3 losses'),'5 partidas · 2 victorias · 0 tablas · 3 derrotas')
 assert.equal(spanish('Your opponent took the knight with the bishop, giving check.'),'Tu rival capturó el caballo con el alfil y dio jaque.')
 assert.equal(spanish('The engine sees mate against you within 1 move(s). They can move your queen with check.'),'Tu rival tiene mate en una. Puede mover su dama con jaque.')
})

