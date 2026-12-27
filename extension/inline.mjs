import {translate} from './language.mjs'
// QiHui original inline replay. Uses the same chess.js 1.4.0 positions,
// pieces and audio as the main player. See ../SOURCES.md and ../docs/inline.md.
import {Chess, coords, names} from './core.mjs'
import {piece} from './art.mjs'
import {tr,band,pieceName} from './language.mjs'
import {fly} from './motion.mjs'
export {movers} from './motion.mjs'
import {playSound,landingKind,silence} from './sound.mjs'
import {lineMoves} from './finish.mjs'

const node=(tag,cls,label='')=>{
 const n=document.createElement(tag); n.className=cls;n.textContent=translate(label);return n
}
const icon={
 play:'M7 4L20 12 7 20Z',pause:'M6 4H10V20H6ZM14 4H18V20H14Z',
 prev:'M15 5L8 12 15 19',next:'M9 5L16 12 9 19',again:'M3 11a9 9 0 1 1 2 7M3 4v7h7',
 zoom:'M4 10V4H10M14 4H20V10M20 14V20H14M10 20H4V14'
}
function label(b,k,name){
 b.title=name;b.setAttribute('aria-label',name)
 const solid=k==='play'||k==='pause'
 b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path fill="'+(solid?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(solid?1:2.4)+'" stroke-linecap="round" stroke-linejoin="round" d="'+icon[k]+'"/></svg>'
}
const button=(cls,text,action)=>{
 const b=node('button',cls,text);b.type='button';b.onclick=action;return b
}
export function locationOnBoard(square,side){
 const x=square.charCodeAt(0)-97,y=8-Number(square[1])
 return side==='w'?[x,y]:[7-x,7-y]
}
// A hypothetical continuation is only offered if it starts at the same FEN.
export function paths(g,hist,s){
 const {i,q}=s,first=hist[i],lines=[]
 const add=(id,name,ms)=>{
   if(!ms.length||ms[0].before!==first.before||ms.some((m,k)=>k&&m.before!==ms[k-1].after))return
   if(lines.some(l=>l.ms.map(coords).join()===ms.map(coords).join()))return
   lines.push({id,name,ms})
 }
 // Include a delayed capture when the lesson says the target moved and
 // was caught on the following turn. Do not mix that reply into the PV.
 const back=hist[i+1],follow=hist[i+2]
 const caught=['trade','capture'].includes(q?.teaching)&&back&&follow?.captured&&
   back.from===q.answer.slice(2,4)&&follow.to===back.to
 add('actual',tr('实战','Game'),hist.slice(i,i+(s.span||(s.link||s.line?.reversed||caught?3:2))))
 if(s.guard)add('defense',tr('如果守住','Defense'),[first,s.guard.defense,s.guard.attempt,s.guard.take])
 if(q&&q.fen===first.before&&q.played===coords(first)){
   const raw=g.raw12?.find(x=>x.i===i)
   const better=q.finish?.paths?.[0]||raw?.options?.find(o=>o.pv[0]===q.answer)?.pv?.slice(0,3)||[q.answer]
   const variation=(id,name,pv)=>{
    if(!pv?.length||pv[0]!==q.answer)return
    let ms
    try{ms=lineMoves(q.fen,pv)}catch{return}
    add(id,name,ms)
   }
   variation('better',tr('建议走法','Suggestion'),better)
   if(q.retake)variation('trade',tr('如果吃回','Recapture'),[q.answer,q.retake])
   if(q.supportLine)variation('support',tr('如果吃子','If they take'),q.supportLine)
 }
 return lines
}
function vector(from,to,side){
 const [x,y]=locationOnBoard(from,side),[u,v]=locationOnBoard(to,side)
 return [u-x,v-y]
}
function arrow(m,side){
 const [x,y]=locationOnBoard(m.from,side),[dx,dy]=vector(m.from,m.to,side)
 const len=Math.hypot(dx,dy)*100,angle=Math.atan2(dy,dx)*180/Math.PI
 return '<svg class="routeArrow" aria-hidden="true" viewBox="0 0 800 800"><g transform="translate('+(x*100+50)+' '+(y*100+50)+') rotate('+angle+')"><path d="M22 -8 H'+(len-44)+' v-14 L'+(len-10)+' 0 l-34 22 v-14 H22Z" stroke="#fff" stroke-width="4" stroke-linejoin="round" fill="currentColor"/></g></svg>'
}
let stopActive=null
export function stopInline(){stopActive?.()}
function entry(g,hist,s,visit,describe){
 const lines=paths(g,hist,s),turn=1+Math.floor(s.i/2),q=s.q
 const item=node('article','moveScene')
 item.dataset.ply=s.i
 item.dataset.tone=s.guard?'guard':!q?'good':q.band==='收尾机会'?'finish':'review'
 const header=node('div','sceneHeader')
 const num=s.guard?tr('第 '+turn+'–'+(turn+1)+' 回合','Moves '+turn+'–'+(turn+1)):tr('第 '+turn+' 回合','Move '+turn)
 const tag=s.guard?tr('将杀','Mate'):q?band(q.band):tr('亮点','Highlight')
 header.append(node('span','sceneTime',num),node('span','sceneTag',tag))
 const title=node('h3','sceneTitle',s.guard?.title||s.main||s.title)
 const visual=node('div','sceneVisual'),body=node('div','sceneWords')
 const board=button('sceneBoard','',()=>toggle())
 const tools=node('div','sceneTools'),status=node('span','sceneCount')
 const prev=button('sceneSkip','',()=>step(-1)),next=button('sceneSkip','',()=>step(1))
 const play=button('scenePlay','',()=>toggle())
 const big=button('sceneZoom','',()=>{
   stopInline()
   if(s.guard)return visit(g,null,'net')
   if(q)return visit(g,q,line.id==='actual'?'pair':'solution')
   visit(g,null,{range:true,start:s.i,stop:s.i+line.ms.length})
 })
 label(prev,'prev',tr('退一步','Back one move'));label(next,'next',tr('进一步','Next move'))
 label(big,'zoom',tr('打开大棋盘','Larger board'))
 tools.append(play,prev,status,next,big);visual.append(board,tools)
 const choices=node('div','sceneChoices'),comment=node('p','sceneComment')
 const live=node('div','sceneLive');live.setAttribute('aria-live','polite')
 const tabs=lines.map(l=>{
   const b=button('sceneChoice',l.name,()=>{stopInline();line=l;k=0;paint();toggle()})
   b.dataset.line=l.id;choices.append(b);return b
 })
 body.append(header,title)
 if(lines.length>1)body.append(choices)
 body.append(comment,live)
 if(s.line)body.append(button('sceneMore',tr('对照另一种回应 ↗','Compare replies ↗'),()=>{stopInline();visit(g,q,'explain')}))
 if(s.guard)body.append(button('sceneMore',tr('拆解将杀 ↗','Explore mate ↗'),()=>{stopInline();visit(g,null,'net')}))
 item.append(visual,body)
 let line=lines[0],k=0,playing=false,timer,token=0,drawn=false,flight=[]
 const where=square=>locationOnBoard(square,g.side).map(v=>v*12.5+'%')
 function controls(){
   const end=k===line.ms.length
   label(play,playing?'pause':end?'again':'play',playing?tr('暂停','Pause'):end?tr('重播','Replay'):tr('播放','Play'))
   board.setAttribute('aria-label',num+' · '+line.name+' · '+play.title)
   status.textContent=k+' / '+line.ms.length
   prev.disabled=k===0;next.disabled=end
   item.classList.toggle('isMoving',playing)
 }
 function paint(){
   const m=line.ms[k-1],first=line.ms[0]
   const pos=new Chess(m?m.after:first.before)
   board.replaceChildren()
   for(const sq of [m||first].flatMap(a=>[a.from,a.to])){
    const mark=node('span','sceneMark')
    const [left,top]=where(sq);Object.assign(mark.style,{left,top});board.append(mark)
   }
   for(const p of pos.board().flat()){
    if(!p)continue
    const man=node('span','sceneMan')
    man.dataset.sq=p.square
    const [left,top]=where(p.square);Object.assign(man.style,{left,top})
    man.innerHTML=piece(p.type,p.color==='w'); board.append(man)
   }
   if(!k)board.insertAdjacentHTML('beforeend',arrow(first,g.side))
   tabs.forEach((b,j)=>b.setAttribute('aria-pressed',String(lines[j]===line)))
   const alt=line.id!=='actual'
   item.dataset.branch=line.id
   const words=line.id==='trade'
      ? tr('如果对方马上吃回来，看看你用什么换到了什么。','After their recapture, compare what each side gave up.')
      :s.guard?(alt?s.guard.reason:s.guard.summary+tr('',' ')+s.guard.finish):
      !q?s.reason:alt?s.intent:s.mistake
   comment.textContent=translate(words||s.suggestion||'')
   live.textContent=m?translate(describe(m,g.side)):''
   if(m&&line.id==='trade'&&k===line.ms.length)live.textContent=tr(
     '你用'+names[first.piece]+'换到了更值钱的'+names[first.captured]+'。',
     'Your '+pieceName[first.piece]+' traded for a more valuable '+pieceName[first.captured]+'.')
   controls();drawn=true
 }
 function stop(){
   token++;clearTimeout(timer);playing=false
   for(const a of flight)a.cancel()
   if(flight.length)silence()
   flight=[]
   if(stopActive===stop)stopActive=null
   if(drawn)paint()
 }
 function step(delta){
   stopInline();k=Math.max(0,Math.min(line.ms.length,k+delta));paint()
 }
 function toggle(){
   if(playing){stop();return}
   stopInline();if(k===line.ms.length)k=0
   stopActive=stop;playing=true;paint()
   const run=++token
   const advance=async()=>{
    if(token!==run)return
    if(!item.isConnected||!item.getClientRects().length||document.hidden){stop();return}
    const m=line.ms[k],still=matchMedia('(prefers-reduced-motion: reduce)').matches
    board.querySelector('.routeArrow')?.remove()
    const marks=board.querySelectorAll('.sceneMark')
    ;[m.from,m.to].forEach((sq,i)=>{const [left,top]=where(sq);Object.assign(marks[i].style,{left,top})})
    if(!still){
     flight=fly(m,{board,cell:sq=>board.querySelector('[data-sq="'+sq+'"]'),
       compact:(from,to)=>vector(from,to,g.side)})
     try{await Promise.all(flight.map(a=>a.finished))}
     catch(e){if(e.name!=='AbortError')console.error(e);return}
    }
    if(token!==run)return
    flight=[]
    if(!item.isConnected||!item.getClientRects().length||document.hidden){stop();return}
    k++
    if(still)playSound(landingKind(m))
    if(k===line.ms.length){playing=false;stopActive=null}
    paint()
    if(playing)timer=setTimeout(advance,990)
   }
   timer=setTimeout(advance,k?150:540)
 }
 // Lazy construction keeps long endgames inexpensive. Controls also work
 // before the observer fires (keyboard focus, instant jumps).
 controls()
 comment.textContent=translate(s.guard?s.guard.summary+tr('',' ')+s.guard.finish:q?s.mistake:s.reason)
 live.textContent=''
 tabs.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===0)))
 return {item,paint:()=>{if(!drawn)paint()},stop:()=>{if(playing)stop()}}
}
let observer
if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{if(document.hidden)stopInline()})
export function renderScenes(page,g,hist,rows,stars,guard,visit,describe){
 stopInline()
 observer?.disconnect()
 const scenes=[...rows,...stars.map(s=>({...s}))]
 if(guard){
  const i=hist.length-3
  const last=scenes.find(x=>x.i===hist.length-1&&!x.q)
  if(last&&!scenes.some(x=>x.i===i)){
    scenes.splice(scenes.indexOf(last),1)
    scenes.push({...last,i,guard,span:3})
  }else if(!scenes.some(x=>x.i===i))scenes.push({i,guard,span:3})
  else if(last){last.guard=guard;last.i=i;last.span=3}
 }
 const active=new Map()
 observer=new IntersectionObserver(entries=>{
   for(const e of entries){
    const row=active.get(e.target)
    if(e.isIntersecting)row?.paint();else row?.stop()
   }
 },{rootMargin:'120px 0px'})

 for(const s of scenes.sort((a,b)=>a.i-b.i)){
   const row=entry(g,hist,s,visit,describe)
   active.set(row.item,row);page.append(row.item);observer.observe(row.item)
 }
}
