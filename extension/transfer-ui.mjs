import {tag} from './locale-settings.mjs'
import {lang,translate} from './language.mjs'
import {sheet} from './quiet.mjs'
import {snapshot,stats,download,toPGN} from './transfer.mjs'
import {fileLimit,isLegacy,encode,decode} from './backup-crypto.mjs'
import {originalRecords,restoreOnce,vaultStore,refreshVault} from './journal-db.mjs'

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
  const plain=el('small',t('PGN 是未加密的棋谱。','PGN is plain text.','El PGN es texto sin cifrar.'))
  box.append(copy,save,plain,note)
  return box
}

export function mountBackup(busy) {
  const title=t('备份与恢复','Backup & restore','Copia y restauración')
  const dialog=sheet('backups',title)
  const info=el('p',t('用密码加密本机 PGN、两站所有账号的棋局、错题、进度和偏好。',
    'Password-protect your local PGNs, games from all accounts on both sites, puzzles, progress and settings.',
    'Protege con contraseña tus PGN, las partidas de todas las cuentas de ambos sitios, los ejercicios, el progreso y los ajustes.'))
  const status=el('p','','backupStatus')
  status.setAttribute('role','status')
  const preview=el('section','','restorePreview')
  const input=el('input','','backupFile')
  input.type='file'
  input.accept='.json,application/json'
  input.hidden=true
  let pending=null, saving=false, revision=0, selected=null, mode=null
  const active=id=>id===revision&&dialog.open
  const enter=button('backupOpen',title,()=>{
    reset()
    dialog.showModal()
  })
  document.getElementById('cloud').append(enter)
  const save=button('saveBackup',t('下载备份','Download backup','Descargar copia'),()=>ask('save'))
  save.className='primary'
  const choose=button('chooseBackup',t('选择备份文件','Choose backup','Elegir copia'),()=>{
    if(busy()||saving)return wait()
    reset()
    input.click()
  })
  const cancel=button('cancelBackup',t('取消','Cancel','Cancelar'),()=>{reset();choose.focus()})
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
    const exportOriginal=button('saveOriginal',t('下载升级前备份','Download pre-upgrade backup','Descargar copia anterior a la actualización'),()=>ask('original'))
    actions.append(exportOriginal)
  }).catch(()=>{})
  const keyPanel=el('section','','backupKeyPanel')
  keyPanel.hidden=true
  const keyTitle=el('strong'), hint=el('p','','backupHint')
  function passwordField(id,caption){
    const field=el('input','',id)
    field.type='password'
    field.autocomplete='new-password'
    field.spellcheck=false
    field.setAttribute('aria-describedby',hint.id)
    const label=el('label',caption)
    label.append(field)
    return {field,label}
  }
  const first=passwordField('backupPassword',t('备份密码','Backup password','Contraseña de la copia'))
  const repeat=passwordField('backupRepeat',t('再输一次','Confirm password','Confirmar contraseña'))
  const submit=button('applyBackupKey','',applyKey)
  const back=button('cancelBackupKey',cancel.textContent,()=>{
    const target=mode==='open'?choose:save
    reset()
    target.focus()
  })
  const keyActions=el('div')
  keyActions.append(submit,back)
  keyPanel.append(keyTitle,hint,first.label,repeat.label,keyActions)
  keyPanel.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&!e.isComposing&&e.target.type==='password'){
      e.preventDefault()
      if(e.target===first.field&&mode!=='open')repeat.field.focus()
      else submit.click()
    }
  })
  dialog.append(info,actions,input,keyPanel,preview,status)
  const wait=()=>{status.textContent=t('请等当前分析或同步完成。','Wait for the current task to finish.','Espera a que termine la tarea.')}
  function reset(){
    revision++
    input.value=''
    selected=null
    mode=null
    first.field.value=repeat.field.value=''
    first.field.disabled=repeat.field.disabled=false
    keyPanel.hidden=true
    actions.hidden=false
    submit.disabled=false
    pending=null
    consent.checked=false
    confirm.disabled=true
    preview.replaceChildren()
    preview.hidden=true
    status.textContent=''
  }
  function ask(kind,text=null){
    if(saving||busy())return wait()
    reset()
    mode=kind
    selected=text
    const opening=kind==='open'
    keyTitle.textContent=opening?t('打开加密备份','Open encrypted backup','Abrir copia cifrada'):
      kind==='original'?t('加密升级前的副本','Protect the pre-upgrade copy','Cifrar la copia anterior a la actualización'):
      t('加密当前棋库','Protect your current libraries','Cifrar las bibliotecas actuales')
    hint.textContent=opening?
      t('输入下载这份备份时设置的密码。','Enter the password you set when saving this file.','Escribe la contraseña que elegiste al guardar este archivo.'):
      t('请设置至少 12 个字符的独立密码。棋回不保存密码，忘记后无法恢复此文件。',
        'Use a separate password of at least 12 characters. QiHui cannot recover a forgotten password.',
        'Elige una contraseña distinta de al menos 12 caracteres. Si la olvidas, no podrás recuperar la copia.')
    first.field.autocomplete=opening?'off':'new-password'
    repeat.label.hidden=opening
    submit.textContent=opening?t('解锁并预览','Unlock and preview','Desbloquear y revisar'):
      t('加密并下载','Encrypt and download','Cifrar y descargar')
    actions.hidden=true
    keyPanel.hidden=false
    first.field.focus()
  }
  async function applyKey(){
    if(!mode||submit.disabled)return
    if(saving||busy()){reset();return wait()}
    const id=revision,kind=mode
    const password=first.field.value,confirmation=repeat.field.value
    first.field.value=repeat.field.value=''
    first.field.disabled=repeat.field.disabled=true
    submit.disabled=true
    status.textContent=kind==='open'?t('正在解锁…','Unlocking…','Desbloqueando…'):
      t('正在加密…','Encrypting…','Cifrando…')
    try {
      if(kind==='open'){
        const parsed=await decode(selected,password)
        if(active(id))await showPreview(parsed,id)
        return
      }
      await refreshVault()
      if(!active(id))return
      const data=kind==='original'?await originalRecords():snapshot(vaultStore)
      if(!active(id))return
      const file=await encode(data,password,confirmation)
      if(!active(id))return
      const now=new Date().toISOString().replaceAll(':','-').slice(0,19)
      download(file,'QiHui-'+(kind==='original'?'before-upgrade-':'')+now+'.json','application/json')
      reset()
      status.textContent=t('请在下载记录里确认加密备份已保存。','Check your downloads for the encrypted backup.','Comprueba que se guardó la copia cifrada en Descargas.')
      save.focus()
    } catch(e){
      if(!active(id))return
      status.textContent=e.message==='password'?
        t('密码至少 12 个字符，请勿超过 256 个字符。','Use a password of 12 to 256 characters.','Usa de 12 a 256 caracteres.'):
        e.message==='mismatch'?t('两次输入不同，请重试。','Passwords did not match. Try again.','Las contraseñas no coinciden. Inténtalo de nuevo.'):
        kind==='open'?t('密码不对或文件损坏。本机数据未改动。','Incorrect password or damaged file. Nothing changed.','Contraseña incorrecta o archivo dañado. No se modificaron los datos.'):
        t('未能生成加密备份。请检查存储和棋谱。本机数据未改动。','Encrypted backup failed. Check storage and games. Nothing changed.','No se pudo cifrar la copia. Revisa las partidas y el espacio. No se modificaron los datos.')
      first.field.disabled=repeat.field.disabled=false
      first.field.focus()
    } finally {if(active(id))submit.disabled=false}
  }
  dialog.addEventListener('close',()=>{if(!dialog.open)reset()})
  // The back/forward cache may keep the dialog and all inputs alive.
  window.addEventListener('pagehide',reset)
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
      if(file.size>fileLimit)throw Error('limit')
      const text=await file.text()
      if(!active(id))return
      if(!isLegacy(text)){ask('open',text);return}
      const parsed=await decode(text)
      if(active(id))await showPreview(parsed,id)
    } catch(e) {
      if(active(id))status.textContent=e.message==='limit'?
        t('文件太大。加密备份上限 43 MiB，旧版为 32 MiB。','Maximum file size is 43 MiB encrypted or 32 MiB for legacy files.','El límite es de 43 MiB para copias cifradas y 32 MiB para copias antiguas.'):
        t('无法读取备份。请检查文件和版本。本机数据未改动。','Check the backup file and version. Nothing changed.','Revisa la copia y la versión. No se modificaron los datos.')
    }
  }
  async function showPreview({data,created,legacy},id){
      await refreshVault()
      if(!active(id))return
      const local=snapshot(vaultStore)
      const rows=document.createDocumentFragment()
      if(legacy)rows.append(el('p',t('这是未加密的旧备份。恢复后请重新下载加密备份。',
        'This older file is unencrypted. Save a new encrypted backup after restoring.',
        'Esta copia antigua no está cifrada. Guarda otra cifrada después de restaurarla.')))
      const date=el('strong',new Date(created).toLocaleString(tag(lang)))
      rows.append(date)
      const labels=new Set(['cn','global','pgn'])
      for(const k of [...Object.keys(local),...Object.keys(data)]){
        const group=k.match(/^qh\.book\.(cn|global)\.[a-f0-9]{64}/)?.[0]
        if(group)labels.add(group)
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
        rows.append(line)
      }
      reset()
      preview.append(rows,el('p',t('先备份本机记录。恢复会替换所有棋库，并关闭两站同步。','Back up first. Restoring replaces all libraries and turns off sync on both sites.','Guarda una copia antes. Se reemplazarán todas las bibliotecas y se desactivará la sincronización de ambos sitios.')),label,cancel,confirm)
      pending={data,baseline:JSON.stringify(local)}
      preview.hidden=false
      preview.tabIndex=-1
      preview.focus()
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
