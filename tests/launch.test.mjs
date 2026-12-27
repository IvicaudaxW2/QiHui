import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {encode,decode} from '../extension/transfer.mjs'
import {buckets} from '../extension/recap.mjs'
import {languageNames} from '../extension/locale-settings.mjs'
const locales=['zh_CN','en','es','ja','ko','fr','de','pt_BR','zh_TW']
test('every advertised locale has a valid Chrome manifest and portable preference', async()=>{
 for(const id of Object.keys(languageNames).map(x=>x==='zh'?'zh_CN':x)){
   const meta=JSON.parse(readFileSync(new URL('../extension/_locales/'+id+'/messages.json',import.meta.url)))
   assert.ok(meta.extensionName.message.length<=75)
   assert.ok(meta.extensionSummary.message.length<=132,id+' over 132')
   const settings={'qh.lang':id==='zh_CN'?'zh':id}
   assert.deepEqual((await decode(await encode(settings))).data,settings)
 }
})
test('all UI catalogs are usable and every compact translation explains restoration and English fallback',async()=>{
 const {detailed,loadMessages,tag,isRTL}=await import('../extension/locale-settings.mjs')
 const {translator}=await import('../extension/locale-text.mjs')
 assert.equal(Object.keys(languageNames).length,55)
 for(const id of Object.keys(languageNames)){
   assert.equal(chooseTag(null,tag(id)),id)
   assert.doesNotThrow(()=>new Intl.DateTimeFormat(tag(id)).format(0))
   assert.equal(isRTL(id),['ar','fa','he'].includes(id))
   const t=await loadMessages(id)
   if(!t||id.startsWith('es'))continue
   const display=translator(t,id)
   const common=['Practice','Review','Backup & restore','Download backup','Choose backup','Replace and restore','I understand this replaces both sites’ records','Examples','Move','Game','Language','Mistakes','All games','Check for games','Download PGN']
   if(!detailed.includes(id))common.push('Detailed explanations and some messages are in English.','Here ·','File ·','Progress')
   for(const k of common)assert.ok(t[k]?.trim(),id+' missing '+k)
   for(const value of Object.values(t))assert.ok(typeof value==='string'&&value.trim()&&!value.includes('�'),id)
   assert.doesNotMatch(display('5 games · 2 puzzles · 1 progress records'),/progress records|undefined/)
   assert.ok(display('Game 3 · Move 2').includes('3'))
   if(!detailed.includes(id))assert.ok(display('The '+t.Black+' pawn just moved. Can '+t.White+' end the game now?').includes(t.pawn))
 }
 assert.equal(await loadMessages('constructor'),null)
})
import {choose as chooseTag} from '../extension/locale-settings.mjs'
test('archived English descriptions identify the correct player',async()=>{
 const {translate}=await import('../extension/language.mjs')
 assert.match(translate('They can move your queen with check.'),/their queen/)
 assert.match(translate('They can take the knight with your pawn.'),/their pawn/)
})

test('new browser locale, saved choice, legacy and corrupt preferences',async()=>{
 const {choose}=await import('../extension/locale-settings.mjs')
 for(const [inbound,out] of [['fr-FR','fr'],['ko-KR','ko'],['pt-BR','pt_BR'],['zh-Hant-HK','zh_TW'],['zh-TW','zh_TW'],['zh-CN','zh'],['de-AT','de'],['ja-JP','ja'],['es-MX','es'],['tr-TR','tr'],['eo','en'],['fa-IR','fa'],['nb','no']]){
   assert.equal(choose(null,inbound,false),out)
   assert.equal(choose('zh',inbound,false),'zh')
 }
 assert.equal(choose('constructor','fr',false),'fr')
 assert.equal(choose(null,'fr',true),'zh')
})
test('two instances in one game count as two decisions but one distinct game',()=>{
 const err={theme:'防止被将杀',band:'失误'}
 const first={key:'a',errors:[{...err,id:'x'},{...err,id:'y'}]}
 const second={key:'b',errors:[{...err,id:'z'}]}
 const row=buckets([first,second],g=>g.errors)[1].rows[0]
 assert.equal(row.cases.length,3)
 assert.equal(row.gameCount,2)
})
test('all additional locales cover the home page, key actions, backup and chess commentary', async()=>{
 const {translator}=await import('../extension/locale-text.mjs')
 for(const id of locales.slice(3)){
  const dict=(await import('../extension/i18n/'+id+'.mjs')).default
  const display=translator(dict,id)
  for(const key of ['Choose a puzzle','Review','Previous example','Backup & restore','Download PGN','All games','Mistakes','How are moves counted?','Mate in one','Check for games','Replace and restore']){
    assert.ok(dict[key]?.trim(),id+' missing '+key)
    assert.equal(display(key),dict[key])
  }
  for(const txt of ['The engine sees mate against you within 1 move(s). They can move your queen with check.','Game 3 · Move 2','You had mate in 2.','5 games · 2 wins · 0 draws · 3 losses','You took the pawn with the queen for checkmate.']){
    assert.doesNotMatch(display(txt),/The engine|They can|The king|Game 3|Move 2|You had|move\(s\)|wins|losses|You took the|for checkmate/,id+' '+txt)
  }
 }
})
