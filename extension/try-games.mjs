import {tr} from './language.mjs'

// A separate page owns a private Map. No import, synchronization or restoration
// is needed to explore the sample and no personal book is used as a fallback.
export function exampleRecords(batch){
 const values=new Map([
   ['example.archive',JSON.stringify(batch)],
   ['example.own',JSON.stringify(batch.games.flatMap(g=>g.errors))]
 ])
 return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)}
}
function element(tag,id,text){
 const n=document.createElement(tag)
 n.id=id
 if(text)n.textContent=text
 return n
}
export function demoRoute(pathname,site,enter){
 const params=new URLSearchParams()
 if(enter)params.set('examples','1')
 if(['cn','global','pgn'].includes(site))params.set('site',site)
 return pathname+(params.size?'?'+params:'')
}
export function showSampleBanner(site){
 const cloud=document.getElementById('cloud')
 cloud.classList.add('sampleBook')
 cloud.querySelector('h1').textContent=tr('示例对局','Sample games')
 const banner=element('span','sampleNote',tr('示例练习不计入个人记录。','This practice stays separate from your games.'))
 const exit=document.getElementById('add')
 exit.textContent=tr('退出示例','Leave examples')
 exit.onclick=()=>location.replace(demoRoute(location.pathname,site,false))
 cloud.querySelector('.line').append(banner)
 for(const id of ['pull','syncOptions','message','resume','cancel'])document.getElementById(id).hidden=true
}
export function welcome(preview,site){
 const cloud=document.getElementById('cloud')
 const wrap=element('section','tryBook')
 const info=element('div','welcomeCopy')
 const title=element('h2','tryTitle',tr('找出反复犯的错','Find mistakes that keep coming up'))
 const text=element('p','tryIntro',tr('把几盘棋放在一起看，回到出错的地方再走一次。','Review several games together, then try those positions again.'))
 const start=element('button','tryExamples',tr('用 5 局示例试试','Try 5 sample games'))
 start.type='button'
 start.onclick=()=>location.assign(demoRoute(location.pathname,site,true))
 const note=element('small','examplePrivacy',tr('示例练习不计入个人记录。','This practice stays separate from your games.'))
 info.append(title,text,start,note)
 const board=element('div','sampleBoard')
 board.setAttribute('aria-hidden','true')
 board.append(preview)
 wrap.append(info,board)
 cloud.querySelector('.line').before(wrap)
 document.getElementById('syncOptions').open=false
 document.getElementById('guide').open=false
}
