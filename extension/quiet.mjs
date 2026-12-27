import {tr,en,pieceName} from './language.mjs'
import {names} from './core.mjs'
import {pinned} from './build.mjs'
const $=id=>document.getElementById(id)
const paths={
 back:'M20 12H4m7-7-7 7 7 7',close:'M6 6l12 12M6 18 18 6',
 more:'M5 12h.2M12 12h.2M19 12h.2',down:'m6 9 6 6 6-6',
 undo:'M3 11a9 9 0 1 1 3 8M3 4v7h7',skip:'M5 12h14m-6-6 6 6-6 6',
 light:'M9 18h6M10 21h4M9 15c0-2-4-3-4-7a7 7 0 0 1 14 0c0 4-4 5-4 7',
 play:'m6 4 13 8-13 8Z',line:'M4 6h16M4 12h16M4 18h16'
}
const icon=k=>'<svg width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(k==='more'?4:1.9)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
function node(tag,id,label){
 const el=document.createElement(tag);el.id=id
 if(label)el.textContent=label
 return el
}
function button(id,k,label,action,words=false){
 const el=node('button',id);el.type='button';el.innerHTML=icon(k)
 if(words)el.append(label)
 el.title=label;el.setAttribute('aria-label',label);el.onclick=action
 return el
}
export function sheet(id,title){
 const d=node('dialog',id);d.className='qSheet'
 const top=node('div',id+'Top'),name=node('h2',id+'Name',title)
 top.append(name,button(id+'Close','close',tr('关闭','Close'),()=>d.close()))
 d.setAttribute('aria-labelledby',name.id);d.append(top)
 d.addEventListener('click',e=>{if(e.target===d){
  const r=d.getBoundingClientRect()
  if(e.clientX<r.x||e.clientX>r.right||e.clientY<r.y||e.clientY>r.bottom)d.close()
 }})
 document.body.append(d);return d
}
export function quietUI(previousPuzzle){
 const sync=document.createElement('details')
 sync.id='syncOptions'
 sync.append(node('summary','syncTitle',tr('同步设置与帮助','Sync settings & help')))
 const site=document.querySelector('.siteRow')
 site.before(sync)
 sync.append(site,$('globalOpt'),document.querySelector('.syncNotice'),document.querySelector('.autoOpt'),$('refreshAll'),$('guide'))
 const cloud=$('cloud')
 const recent=node('details','recentReview')
 const featured=$('verifiedLatest')
 recent.append(node('summary','recentTitle',featured.dataset.caption),featured)
 cloud.append(recent,sync)
 sync.open=!cloud.classList.contains('hasGames')
 $('practice').textContent=tr('练习','Practice')
 $('practice').insertAdjacentHTML('beforeend',icon('down'))
 $('plans').textContent=tr('棋局拆解','Strategy')
 $('globalTab').textContent=tr('全部对局','All games')
 $('gameTab').textContent=tr('逐局复盘','By game')
 $('scope').setAttribute('aria-label',tr('对局统计','Results'))
 $('message').classList.add('resting')

 const study=$('study'),tasks=$('tasks'),toolbar=node('div','focusBar')
 const sound=$('sound'),tools=sheet('practiceTools',tr('练习选项','Practice options'))
 const pick=sheet('selectStudy',tr('选择练习','Choose a puzzle'))
 const selector=node('button','chooseStudy')
 selector.innerHTML='<span></span>'+icon('down')
 selector.onclick=()=>{pick.showModal();$('items').querySelector('.current')?.scrollIntoView({block:'nearest'})}
 const group=$('group')
 const update=()=>{
   selector.firstChild.textContent=group.selectedOptions[0]?.textContent||tr('选题','Puzzles')
   $('sequence').setAttribute('title',tr('题目进度','Puzzle number'))
 }
 const queue=$('queue')
 pick.append(group,$('sequence'),$('progress'),$('items'),$('summary'))
 queue.hidden=true
 $('items').addEventListener('click',e=>{if(e.target.closest('button'))pick.close()})
 group.addEventListener('change',()=>{pick.close();update()})
 const back=button('backReview','back',tr('我的总结','Review'),()=>$('review').click(),true)
 const opts=button('showTools','more',tr('更多选项','More options'),()=>tools.showModal())
 const more=node('div','focusOptions')
 more.append(opts)
 toolbar.append(back,selector,more)
 study.prepend(toolbar)
 const nav=node('div','roundNav')
 const previous=button('previousPuzzle','back',tr('上一题','Previous puzzle'),previousPuzzle,true)
 const meter=node('progress','roundMeter')
 meter.setAttribute('aria-label',tr('题目进度','Puzzle number'))
 const position=node('bdi','roundPosition')
 position.setAttribute('aria-live','polite')
 position.dir='ltr'
 nav.append(previous,meter,position)
 toolbar.after(nav)
 const gameActions=tasks.querySelector('.more')
 const lang=button('changeLocale','line',tr('切换语言','Language'),()=>{tools.close();$('language').click()},true)
 const solution=button('quickSolution','play',tr('看示范','Show solution'),()=>{tools.close();$('answer').click()},true)
 tools.append($('turn'),gameActions,solution,lang)
 gameActions.addEventListener('click',()=>tools.close(),true)
 const strip=tasks.querySelector('.buttons')
 const skip=button('passPuzzle','skip',tr('跳过','Skip'),()=>{if(!$('study').classList.contains('thinking'))$('next').click()},true)
 strip.append(skip)
 $('again').innerHTML=icon('undo')+tr('重来','Reset')
 $('hint').innerHTML=icon('light')+tr('提示','Hint')
 $('next').innerHTML=tr('下一题','Next')+icon('skip')
 const prefs=document.querySelector('.preferences')
 const view=()=>{
   const active=!study.hidden&&!study.classList.contains('playingView')
   const index=Number(study.dataset.round),size=Number(study.dataset.roundSize)
   nav.hidden=!active||!index
   if(!nav.hidden){
     previous.disabled=index===1||study.classList.contains('thinking')
     meter.max=size
     meter.value=index
     const progress=index+' / '+size
     if(position.textContent!==progress)position.textContent=progress
   }
   const label=index && index===size?tr('结束本轮','Finish round'):tr('下一题','Next')
   if($('next').firstChild.textContent!==label)$('next').firstChild.textContent=label
   if(active&&sound.parentElement!==more)more.prepend(sound)
   else if(!active&&sound.parentElement!==prefs)prefs.prepend(sound)
   if(!active){tools.close();pick.close()}
   solution.hidden=$('answer').hidden
   solution.disabled=study.classList.contains('thinking')
   solution.lastChild.textContent=$('answer').textContent
   for(const id of ['hint','answer','passPuzzle'])$(id).disabled=solution.disabled
   const noPuzzle=!$('turn').textContent
   skip.hidden=noPuzzle||!$('next').hidden
   study.classList.toggle('finished',!$('next').hidden)
   study.classList.toggle('emptyStudy',noPuzzle)
   update()
 }
 const mo=new MutationObserver(view)
 for(const target of [study,$('next'),$('answer')])mo.observe(target,{attributes:true,attributeFilter:['hidden','class','data-round','data-round-size']})
 mo.observe($('turn'),{childList:true})
 view()
}
export function brief(plan,k){
 const r=plan.links[Math.max(0,k-1)],m=plan.own[k],n=tr(names[m.piece],pieceName[m.piece])
 if(!k){
   if(r.kind==='cover')return m.to===r.a ?
    [tr('用'+n+'守住金圈','Cover the ring with your '+n),tr('给下一枚要出动的棋子留一个安全的落点。','Prepare a landing square for a teammate.')]:
    [tr('把'+n+'走进金圈','Bring your '+n+' to the ring'),tr('走之前想一想，哪枚子能跟上来保护它？','Who could protect it on the next turn?')]
   if(r.kind==='center'&&m.piece==='p'){
    const left=(m.from[0]<'e')===(m.color==='w')
    return [tr('用兵看住金圈','Cover the ring with a pawn'),tr('推'+(left?'左':'右')+'边的兵，让它斜着控制中心。','Advance a pawn on the '+(left?'left':'right')+' to control the center diagonally.')]
   }
   return [tr('让'+n+'瞄准金圈','Aim your '+n+' at the ring'),tr('先不吃子，给下一步进攻做准备。','Hold off on taking. Set up your next move.')]
 }
 if(r.kind==='cover'){
  if(m.to===r.a&&pinned(m.before,r.b,m.color)&&!pinned(m.after,r.b,m.color))
   return [tr('用'+n+'挡在王前','Shield the king with your '+n),tr('金圈里的子一动，王就会被将军。帮它解围。','The circled piece is pinned. Free it to move again.')]
  return m.to===r.a?
    [tr('用'+n+'保护队友','Bring your '+n+' to defend'),tr('如果金圈里的子被吃，你要能回吃。','Be ready to recapture on the gold ring.')]:
    [tr('给'+n+'找个落点','Find a square for your '+n),tr('走到绿圈里那枚子保护的地方。','Land on a square guarded by the piece in green.')]
 }
 return [tr('让'+n+'也盯住金圈','Aim your '+n+' at the ring too'),tr('和绿圈里的队友一起，'+(r.kind==='attack'?'给对方施压。':'守住中心。'),r.kind==='attack'?'Join the piece in green to put pressure on their piece.':'Join the piece in green to control the center.')]
}

