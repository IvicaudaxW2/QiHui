import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {languageNames} from '../extension/locale-settings.mjs'
const html=readFileSync(new URL('../extension/index.html',import.meta.url),'utf8')
function form(){
 const nodes=Object.fromEntries(Array.from(html.matchAll(/\bid="([^"]+)"/g),m=>[m[1],{}]))
 return {nodes, getElementById:id=>nodes[id]}
}
test('A visible disclosure precedes a separate unchecked consent and optional auto-check',()=>{
 const box=html.match(/<div id="globalOpt"[^>]*>[\s\S]+?<\/div>/)?.[0]
 assert.ok(box.includes('id="syncUse"'))
 assert.ok(box.indexOf('id="syncUse"')<box.indexOf('id="allowGlobal"'))
 assert.ok(box.indexOf('id="syncPrivacy"')<box.indexOf('id="allowGlobal"'))
 assert.match(box,/href="https:\/\/github.com\/IvicaudaxW2\/QiHui\/blob\/main\/docs\/privacy.md" target="_blank" rel="noopener noreferrer"/)
 for(const id of ['allowGlobal','autoRefresh']){
  const input=html.match(new RegExp('<input[^>]*id="'+id+'"[^>]*>'))?.[0]
  assert.match(input,/type="checkbox"/)
  assert.doesNotMatch(input,/ checked\b/)
  assert.match(input,/ disabled\b/)
 }
 assert.match(box,/aria-describedby="globalWarning syncUse syncScope"/)
})
test('Consent covers only the selected site and displays before any opt-in',async()=>{
 const {mountSyncConsent}=await import('../extension/sync-consent.mjs')
 for(const site of ['cn','global']){
  const doc=form(),n=doc.nodes
  mountSyncConsent(site,'en',doc)
  const host=site==='cn'?'duolingo.cn':'duolingo.com'
  assert.equal(n.globalOpt.hidden,false)
  assert.ok(n.globalWarning.textContent.includes(host))
  assert.equal(new URL(n.terms.href).hostname,'www.'+host)
  assert.match(n.globalWarning.textContent,/100/)
  assert.match(n.globalWarning.textContent,/signed.in/i)
  assert.match(n.syncUse.textContent,/account and game ID/i)
  assert.match(n.syncUse.textContent,/moves.*results/)
  assert.match(n.syncUse.textContent,/review.*practice/)
  assert.match(n.syncUse.textContent,/encrypt/i)
  assert.match(n.syncScope.textContent,/permission/i)
  assert.match(n.globalConsent.textContent,/I agree/i)
  assert.match(n.syncControl.textContent,/optional/i)
  assert.match(n.syncControl.textContent,/uncheck/i)
  assert.equal(Boolean(n.allowGlobal.checked||n.autoRefresh.checked),false)
  assert.equal(n.syncScope.textContent.includes('simulated'),site==='global')
 }
 for(const site of ['pgn','arbitrary',null]){
  const doc=form()
  mountSyncConsent(site,'en',doc)
  assert.equal(doc.nodes.globalOpt.hidden,true)
  assert.equal(doc.nodes.syncControl.hidden,true)
 }
})
test('Consent text remains readable across language options including RTL',async()=>{
 const {mountSyncConsent}=await import('../extension/sync-consent.mjs')
 for(const lang of Object.keys(languageNames)){
  const doc=form(),n=doc.nodes
  mountSyncConsent('cn',lang,doc)
  const label={zh:'我同意',zh_TW:'我同意',es:'Acepto',es_419:'Acepto'}[lang]??'I agree'
  assert.ok(n.globalConsent.textContent.startsWith(label),lang)
  assert.equal(n.globalOpt.lang,({zh:'zh-CN',zh_TW:'zh-TW',es:'es',es_419:'es'})[lang]??'en')
  assert.equal(n.syncControl.lang,n.globalOpt.lang)
  for(const id of ['globalWarning','syncUse','syncScope','syncPrivacy','terms','syncControl']){
   assert.ok(n[id].textContent.length>0,lang+' '+id)
  }
 }
})
