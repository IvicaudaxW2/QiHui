import {choose,loadMessages} from './locale-settings.mjs'
import { startPage } from './journal-db.mjs'
let ready=false
try {
  await startPage()
  ready=true
} catch {
  // Do not initialize a writer after a failed recovery.
  const text={
    zh:'无法检查恢复记录。请保留棋回和浏览器数据，检查磁盘空间与存储权限，关闭其他棋回页面后刷新。',
    en:'Cannot check recovery data. Keep QiHui and your data. Check storage access and disk space, close other QiHui tabs, then reload.',
    es:'No se pudo verificar la recuperación. Conserva QiHui y tus datos. Revisa el espacio y los permisos, cierra las demás pestañas de QiHui y recarga.'
  }
  let saved
  try { saved=localStorage.getItem('qh.lang') } catch {}
  const lang=choose(saved,navigator.language)
  const note=document.createElement('main')
  const fallback=await loadMessages(lang).catch(()=>null)
  note.textContent=text[lang==='es_419'?'es':lang]??fallback?.[text.en]??text.en
  note.setAttribute('role','alert')
  document.body.replaceChildren(note)
}
if(ready) await import('./app.mjs')
