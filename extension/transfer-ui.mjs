import {tag} from './locale-settings.mjs'
import {lang,translate} from './language.mjs'
import {sheet} from './quiet.mjs'
import {limit, encode, decode, snapshot, stats, download, toPGN} from './transfer.mjs'
import {originalRecords,restoreOnce} from './journal-db.mjs'

const t=(zh,en,es)=>({zh,en,es,es_419:es})[lang]??translate(en)
const el=(tag,text,id)=>{
  const node=document.createElement(tag)
  if(id)node.id=id
  if(text)node.textContent=text
  return node
}
const button=(id,text,fn)=>{
  const b=el('button',text,id)
  b.type='button'
  b.onclick=fn
  return b
}
export function exportActions(game,number) {
  const box=el('div','','pgnActions')
  const note=el('span')
  note.setAttribute('role','status')
  const copy=button('copyPGN',t('复制 PGN','Copy PGN','Copiar PGN'),async()=>{
    try {
      await navigator.clipboard.writeText(toPGN(game))
      note.textContent=t('已复制','Copied','Copiado')
    } catch { note.textContent=t('未能复制，请试试下载','Copy failed. Try downloading.','No se pudo copiar. Prueba la descarga.') }
  })
  const save=button('savePGN',t('下载 PGN','Download PGN','Descargar PGN'),()=>{
    try {
      download(toPGN(game),'QiHui-'+number+'.pgn','application/x-chess-pgn')
      note.textContent=t('请查看浏览器下载记录','Check your downloads','Revisa tus descargas')
    } catch { note.textContent=t('棋谱未通过校验','Invalid game','Partida no válida') }
  })
  box.append(copy,save,note)
  return box
}

export function mountBackup(busy) {
  const title=t('备份与恢复','Backup & restore','Copia y restauración')
  const dialog=sheet('backups',title)
  const info=el('p',t('本机 PGN 和两个站点所有账号的棋局、错题、进度和偏好都在同一个文件里。文件未加密，请妥善保管。',
    'Both sites, games, puzzles, progress and preferences in one unencrypted file. Keep it private.',
    'Un archivo sin cifrar con las partidas, los ejercicios, el progreso y las preferencias de ambos sitios. Guárdalo en privado.'))
  if(lang!=='zh')info.textContent=t('','Local PGN','PGN local')+' · '+info.textContent
  const status=el('p','','backupStatus')
  status.setAttribute('role','status')
  const preview=el('section','','restorePreview')
  const input=el('input','','backupFile')
  input.type='file'
  input.accept='.json,application/json'
  input.hidden=true
  let pending=null, saving=false, revision=0
  const enter=button('backupOpen',title,()=>{
    reset()
    dialog.showModal()
  })
  document.getElementById('cloud').append(enter)
  const save=button('saveBackup',t('下载备份','Download backup','Descargar copia'),async()=>{
    if(saving||busy())return wait()
    save.disabled=true
    const id=revision
    try {
      const now=new Date().toISOString().replaceAll(':','-').slice(0,19)
      const file=await encode(snapshot(localStorage))
      if(id!==revision||!dialog.open)return
      download(file,'QiHui-'+now+'.json','application/json')
      status.textContent=t('请在下载记录中确认文件已保存。','Check your downloads to confirm the file was saved.','Comprueba que se guardó el archivo en Descargas.')
    } catch {status.textContent=t('无法生成完整备份。请保留本机记录，检查存储和棋谱。','Cannot create a complete backup. Keep your data and check storage and games.','No se pudo crear una copia completa. Conserva los datos y revisa el almacenamiento y las partidas.')}
    finally {save.disabled=false}
  })
  save.className='primary'
  const choose=button('chooseBackup',t('选择备份文件','Choose backup','Elegir copia'),()=>{
    if(busy())return wait()
    reset()
    input.click()
  })
  const cancel=button('cancelBackup',t('取消','Cancel','Cancelar'),()=>reset())
  const confirm=button('restoreBackup',t('替换并恢复','Replace and restore','Reemplazar y restaurar'),restore)
  const consent=el('input','','confirmBackup')
  consent.type='checkbox'
  consent.onchange=()=>{confirm.disabled=!consent.checked}
  const label=el('label')
  label.append(consent,t('我知道本机 PGN 和两个站点的所有账号记录都会被替换','All local notebooks will be replaced.','Se reemplazarán los registros de todas las cuentas y los PGN locales.'))
  const actions=el('div','','backupButtons')
  actions.append(save,choose)
  originalRecords().then(before=>{
    if(!before)return
    const exportOriginal=button('saveOriginal',t('下载升级前备份','Download pre-upgrade backup','Descargar copia anterior a la actualización'),async()=>{
      try{download(await encode(before),'QiHui-before-0.9.json','application/json')}
      catch{status.textContent=t('旧记录未通过校验。原始副本仍在本机。','Original records could not be verified. Local copy kept.','Se conserva la copia original sin verificar.')}
    })
    actions.append(exportOriginal)
  }).catch(()=>{})
  dialog.append(info,actions,input,preview,status)
  const wait=()=>{status.textContent=t('请等当前分析或同步完成。','Wait for the current task to finish.','Espera a que termine la tarea.')}
  function reset(){
    revision++
    input.value=''
    pending=null
    consent.checked=false
    confirm.disabled=true
    preview.replaceChildren()
    preview.hidden=true
    status.textContent=''
  }
  dialog.addEventListener('close',reset)
  dialog.addEventListener('cancel',e=>{if(saving)e.preventDefault()})
  function totals(data,site){
    const {games:g,puzzles:p,progress:n,pending:a}=stats(data,site)
    return t(g+' 局 · '+p+' 题 · '+n+' 条进度',g+' games · '+p+' puzzles · '+n+' progress records',g+' partidas · '+p+' ejercicios · '+n+' registros')+
      (a?t(' · 待分析 '+a,' · pending '+a,' · pendientes '+a):'')
  }
  input.onchange=async()=>{
    const file=input.files[0]
    reset()
    const id=revision
    if(!file)return
    try {
      if(file.size>limit)throw Error('limit')
      const {data,created}=await decode(await file.text())
      if(id!==revision||!dialog.open)return
      const local=snapshot(localStorage)
      const date=el('strong',new Date(created).toLocaleString(tag(lang)))
      preview.append(date)
      const labels=['cn','global','pgn']
      for(const k of [...Object.keys(local),...Object.keys(data)]){
        const id=k.match(/^qh\.book\.(cn|global)\.[a-f0-9]{64}/)?.[0]
        if(id&&!labels.includes(id))labels.push(id)
      }
      for(const site of labels){
        const line=el('div')
        let before
        try { before=totals(local,site) } catch { before=t('无法读取','Unreadable','No disponible') }
        const parts=site.split('.')
        const domain=(parts[2]||site)==='cn'?'duolingo.cn':'duolingo.com'
        const caption=site==='pgn'?t('本机 PGN','Local PGN','PGN local'):domain+' · '+(parts[3]?parts[3].slice(0,5).toUpperCase():t('原有记录','Original records','Registros originales'))
        line.append(el('strong',caption),
          el('small',t('本机　','Here · ','Actual · ')+before),
          el('b',t('备份　','File · ','Copia · ')+totals(data,site)))
        preview.append(line)
      }
      preview.append(el('p',t('先下载本机备份。恢复会替换所有棋库，并关闭两站同步。','Save a local backup first. Automatic checks will be off. Allow international sync again if needed.','Guarda una copia antes. Se desactivará la sincronización automática y tendrás que autorizar el sitio internacional de nuevo.')),label,cancel,confirm)
      pending={data,baseline:JSON.stringify(local)}
      preview.hidden=false
    } catch {
      if(id===revision)status.textContent=t('文件损坏、版本不支持或超过 32 MB。本机数据未改动。','Invalid, unsupported or larger than 32 MB. Nothing changed.','Archivo dañado, incompatible o de más de 32 MB. No se modificaron los datos.')
    }
  }
  async function restore(){
    if(!pending||!consent.checked||saving)return
    if(busy())return wait()
    saving=true
    dialog.inert=true
    try {
      await restoreOnce(pending.data,pending.baseline)
    } catch(e) {
      saving=false
      dialog.inert=false
      reset()
      if(e.message==='recover') { location.reload();return }
      status.textContent=e.message==='busy'||e.message==='changed'
        ?t('请关闭其他棋回页面，等同步结束，再重新选择备份。','Close other QiHui tabs, wait for sync and reselect the file.','Cierra las otras pestañas de QiHui, espera a que termine la sincronización y vuelve a elegir el archivo.')
        :t('恢复失败，请检查可用空间。原记录已保留。','Restore failed. Check free space. Original data was kept.','No se pudo restaurar. Revisa el espacio. Se conservaron los datos originales.')
      return
    }
    // A navigation or sessionStorage failure cannot undo an already committed restore.
    try {
      for(let i=sessionStorage.length-1;i>=0;i--){
        const key=sessionStorage.key(i)
        if(key?.startsWith('qh.')&&key.endsWith('.session'))sessionStorage.removeItem(key)
      }
      sessionStorage.removeItem('qh.global.session')
    } catch {}
    try {
      history.replaceState(null,'','index.html#restored')
      location.reload()
    } catch {
      dialog.inert=false
      reset()
      save.disabled=choose.disabled=true
      status.textContent=t('已恢复，请重新打开棋回。','Restored. Reopen QiHui.','Datos restaurados. Vuelve a abrir QiHui.')
    }
  }
  if(location.hash==='#restored'){
    history.replaceState(null,'',location.pathname)
    const notice=el('p',t('恢复完成，自动同步已关闭。','Restore complete. Automatic checks are off.','Restauración completa. Sincronización automática desactivada.'),'restored')
    document.getElementById('cloud').prepend(notice)
  }
}
