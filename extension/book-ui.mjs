import {tr} from './language.mjs'
import {accountNames,activate} from './workspace.mjs'
const $=id=>document.getElementById(id)
const node=(tag,id,label)=>{
 const n=document.createElement(tag); n.id=id
 if(label)n.textContent=label
 return n
}
import {vaultStore,changeVault,openMemo} from './journal-db.mjs'
export function localIntro(){
 const panel=$('pgnPanel')
 panel.querySelector('p').textContent=tr(
  '粘贴一盘或多盘棋谱，或选择 PGN 文件。每批用同一执棋颜色，不同颜色请分批导入。只支持标准起始局面，棋库最多 100 局，单文件不超过 1 MB。',
  'Paste one or more games or choose a PGN. Import each color separately. Standard starting position only. Up to 100 games in the local book, 1 MB per file.')
 const guide=document.querySelectorAll('#guide li p')
 if(guide[1])guide[1].textContent=tr('点「导入 PGN」可以一次导入多局。本机棋库和站点记录分开。检查站点对局前，请在同一浏览器登录并确认平台允许同步。','Import multiple games with Import PGN. The local book is separate. Sign in here and verify site permission before syncing.')
 if(guide[2])guide[2].textContent=tr('在「我的总结」点失误，再选开局、中局或残局。点小棋盘回看，或点「练这类错题」。','Review → Mistakes → Game phase. Select a board to replay or practice that category.')
 $('pgn').placeholder='1. e4 e5 2. Nf3 Nc6 …'
}
export function summaryText(report){
 const names={invalid:tr('棋谱不合法','Invalid PGN'),conflict:tr('胜负冲突','Conflicting result'),start:tr('起始局面不支持','Unsupported start'),limit:tr('超过上限','Limit exceeded')}
 const lines=[tr('导入','Imported')+' '+report.added,tr('重复','Duplicates')+' '+report.duplicates,tr('跳过','Skipped')+' '+report.skipped.length]
 if(report.updated)lines.push(tr('补全结果','Updated results')+' '+report.updated)
 if(report.full)return tr('空间不足，本次未导入。剩余局数','No games imported. Free slots')+' '+report.remaining
 return lines.join(' · ')+(report.skipped.length?'　'+report.skipped.slice(0,5).map(x=>'#'+x.index+' '+names[x.reason]).join('，')+(report.skipped.length>5?'…':''):'')
}
export function accountMenu(site,slot,allowed,open){
 const local=site==='pgn'
 const shelf=node('div','libraryBar')
 const selector=$('site')
 const option=new Option(tr('本机 PGN','Local PGN'),'pgn')
 selector.add(option)
 selector.value=site
 shelf.append($('siteLabel'),selector)
 const store=vaultStore
 const ids=local?[]:accountNames(store,site)
 if(!local){
   const linked=store.getItem('qh.binding.'+site)
   const select=node('select','notebook')
   select.setAttribute('aria-label',tr('账号','Account'))
   ids.forEach((s,i)=>{
     let label=(!s&&!linked)?tr('原有记录','Original records'):tr('账号','Account')+' '+(s||linked).slice(0,5).toUpperCase()
     select.add(new Option(label,String(i)))
   })
   select.value=String(ids.indexOf(slot))
   select.onchange=async()=>{
     if($('site').disabled)return
     try{const choice=ids[Number(select.value)];await changeVault(draft=>activate(draft,site,choice));history.replaceState(null,'','index.html?site='+site+'#local');location.reload()}
     catch{select.value=String(ids.indexOf(slot));window.dispatchEvent(new Event('qh-error'))}
   }
   if(ids.length>1||linked)shelf.append(select)
 }
 const tip=node('span','shelfInfo',local?tr('离线','Offline'):tr('本机存档','Saved locally'))
 shelf.append(tip)
 if(!local&&$('cloud').classList.contains('hasGames'))shelf.append($('pull'))
 $('add').textContent=tr('导入 PGN','Import PGN')
 $('cloud').querySelector('.line').after(shelf)
 $('terms').href=site==='cn'?'https://www.duolingo.cn/terms':'https://www.duolingo.com/terms?wantsPlainInfo=1'
 if(local){
   for(const el of [$('historyLink'),$('globalOpt'),$('refreshAll'),document.querySelector('.syncNotice'),document.querySelector('.autoOpt'),document.querySelector('.siteRow')])el.hidden=true
   $('syncTitle').textContent=tr('使用帮助','Getting started')
   $('pull').hidden=true
   $('message').textContent=''
 }
 if(location.hash==='#imported'){
   const sealed=sessionStorage.getItem('qh.imported09')
   if(sealed){
     openMemo(sealed).then(note=>{
     const n=node('p','importedReport',note)
     n.setAttribute('role','status')
     shelf.after(n)
     }).catch(()=>{})
     sessionStorage.removeItem('qh.imported09')
   }
   history.replaceState(null,'',location.pathname+'?site=pgn')
 }
 // A different account must never receive the previously selected account's data.
 // The local view remains accessible to someone using this same Chrome profile.
 if(!local&&(slot||store.getItem('qh.binding.'+site))&&!open){
   const d=node('dialog','localGate')
   d.className='qSheet'
   const title=node('h2','localGateTitle',tr('打开哪份棋谱？','Which games should open?'))
   const message=node('p','gateHelp',tr('当前是此浏览器保存的记录，可能与网站登录的账号不同。共用电脑请分别使用 Chrome 配置。','Saved games may belong to another account. Use separate Chrome profiles on a shared device.'))
   const localButton=node('button','viewLocal',tr('查看本机存档','View saved games'))
   localButton.onclick=()=>d.close()
   const pgn=node('button','viewPGN',tr('本机 PGN','Local PGN'))
   pgn.onclick=()=>{d.close();selector.value='pgn';selector.onchange()}
   d.addEventListener('cancel',e=>e.preventDefault())
   d.append(title,message)
   if(allowed){
    const sync=node('button','verifyBook',tr('核对当前账号','Check current account'))
    sync.onclick=()=>{d.close();$('pull').click()}
    d.append(sync)
   }
   d.append(localButton,pgn)
   document.body.append(d)
   d.showModal()
   d.onclose=()=>d.remove()
 }
}
export async function switchToAccount(site,slot){
 await changeVault(draft=>activate(draft,site,slot))
 history.replaceState(null,'','index.html?site='+site+'#changed');location.reload()
}
export function noticeChanged(){
 const message=node('p','accountChanged',tr('已切换棋库。上一账号的记录单独保留，点「检查新对局」继续。','Notebook switched. The previous account is saved separately. Check for games to continue.'))
 $('libraryBar').after(message)
 history.replaceState(null,'',location.pathname+location.search)
}
