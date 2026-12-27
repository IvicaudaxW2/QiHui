import test from 'node:test'
import assert from 'node:assert/strict'
import { workspace, authorizeList, accountNames, scopedKey } from '../extension/workspace.mjs'
import {snapshot,encode,decode,stats,applyBackup,toPGN} from '../extension/transfer.mjs'
import {readBook} from '../extension/pgn-book.mjs'
import {saveBook} from '../extension/library.mjs'
const A='a'.repeat(64),B='b'.repeat(64),C='c'.repeat(64)
const site='cn'
function memory(init={}){
 const map=new Map(Object.entries(init))
 return {get length(){return map.size},key:i=>[...map.keys()][i],getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}
}
const list=(owner,key)=>({owner,count:1,available:1,entries:[{key}]})
const pg='1. f3 e5 2. g4 Qh4# 0-1'
test('no account fingerprint or incomplete list cannot bind an archive',()=>{
 const store=memory()
 for(const response of [list('',A),{...list(A,B),available:2}])assert.throws(()=>authorizeList(store,site,'',response))
 assert.equal(store.length,0)
})
test('unrelated account never inherits legacy records, pending work or progress',()=>{
 const store=memory({'qh.log':'{}','qh.archive':JSON.stringify({games:[{key:A}]})})
 assert.equal(authorizeList(store,site,'',list(B,C)),B)
 assert.equal(store.getItem('qh.binding.cn'),null)
 assert.equal(store.getItem(scopedKey(site,B,'log')),null)
 assert.equal(authorizeList(store,site,'',list(C,A)),'')
 assert.equal(store.getItem('qh.binding.cn'),C)
 assert.equal(authorizeList(store,site,'',list(B,A)),B)
 assert.equal(authorizeList(store,site,B,list(C,A)),'')
 assert.notEqual(scopedKey('global',A,'log'),scopedKey(site,A,'log'))
 assert.equal(workspace(store,site),'')
})
test('portable backup isolates all accounts, PGN games and authorization flags',async()=>{
 const data={['qh.book.cn.'+B+'.log']:'{}','qh.binding.cn':C,'qh.active.cn':B,'qh.site':'pgn','qh.pgn.own':'[]','qh.archive':JSON.stringify({games:[],skips:[]})}
 const store=memory({...data,'qh.cn.accepted':'true',['qh.book.cn.'+B+'.auto']:'true'})
 assert.deepEqual(snapshot(store),data)
 const raw=await encode(snapshot(store))
 assert.deepEqual((await decode(raw)).data,data)
 assert.equal(accountNames(store,site).includes(B),true)
 await assert.rejects(encode({...data,'qh.binding.cn':B}))
 const fresh=memory({['qh.book.cn.'+A+'.log']:'{}','qh.cn.accepted':'true'})
 await applyBackup(fresh,data,{put:async()=>{},clear:async()=>{}})
 assert.deepEqual(snapshot(fresh),data)
 assert.equal(fresh.getItem('qh.cn.accepted'),null)
})
test('unknown PGN result stays unknown and is exported as an asterisk',async()=>{
 const {games}=await readBook('1. e4 e5 2. Nf3 *','w',[])
 assert.equal(games[0].result,'?')
 assert.match(toPGN(games[0]),/\[Result "\*"\]/)
 assert.doesNotMatch(toPGN(games[0]),/Duolingo/)
 assert.throws(()=>toPGN({...games[0],source:null}))
})
test('PGN book publishes complete analysis only, deduplicates, preserves sync games and invalid reports',async()=>{
 const store=memory({'qh.archive':'untouched'})
 const signal=new AbortController().signal
 const analyze=async games=>{for(const g of games)Object.assign(g,{model:'level-3',stars:[],errors:[],raw12:[]})}
 const save=async(text,run=analyze)=>saveBook({store,raw:text,side:'w',signal,analyze:run,progress:()=>{}})
 const report=await save(pg+'\n\n1. e4 e5 *\n\n1. z9 *')
 assert.equal(report.added,2)
 assert.equal(report.skipped.length,1)
 assert.equal((await save(pg)).duplicates,1)
 assert.equal(stats(snapshot(store),'pgn').games,2)
 const before=store.getItem('qh.pgn.archive')
 await assert.rejects(save('1. d4 d5 *',async()=>{throw Error('abort')}))
 assert.equal(store.getItem('qh.pgn.archive'),before)
 assert.equal(store.getItem('qh.archive'),'untouched')
})
import {ambiguousPending} from '../extension/workspace.mjs'
test('pending work for another owner never supersedes existing progress',()=>{
 const pending={games:[{key:B}]}
 const base={'qh.levelProgress':JSON.stringify(pending),'qh.log':JSON.stringify({x:{errors:0,streak:1,due:3}})}
 for(const archive of [null,{games:[{key:A}]}]){
   const store=memory({...base,...(archive?{'qh.archive':JSON.stringify(archive)}:{})})
   assert.equal(ambiguousPending(store,'cn','',archive,pending),true)
   assert.equal(authorizeList(store,'cn','',list(C,B)),C)
   assert.equal(store.getItem('qh.binding.cn'),null)
 }
 assert.equal(ambiguousPending(memory(base),'cn','',{games:[{key:B}]},pending),false)
})
test('conflicts are reported, incomplete turns rejected and undetermined results can be completed',async()=>{
 const store=memory()
 const save=raw=>saveBook({store,raw,side:'w',signal:new AbortController().signal,progress:()=>{},analyze:async games=>{
  for(const g of games)Object.assign(g,{model:'level-3',stars:[],errors:[],raw12:[]})
 }})
 assert.equal((await save('1. e4 e5 2.')).skipped[0].reason,'invalid')
 assert.equal((await save('[Date "2025.01.01"]\n1.e4 e5 *')).added,1)
 assert.equal((await save('[Date "2021.01.01"]\n1.d4 d5 *')).added,1)
 assert.equal((await save('1.e4 e5 1-0')).updated,1)
 assert.equal((await save('1.e4 e5 0-1')).skipped[0].reason,'conflict')
 assert.equal((await save('1.c4 1-0\n1.c4 0-1')).skipped[0].reason,'conflict')
 const games=JSON.parse(store.getItem('qh.pgn.archive')).games
 assert.equal(games[1].moves[0],'e2e4')
 assert.equal(games[1].result,'赢')
})
