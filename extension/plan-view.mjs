import {translate} from './language.mjs'
import { Chess, coords, names } from './core.mjs'
import { piece } from './art.mjs'
import { tr, pieceName, en } from './language.mjs'
import { replay } from './sync.mjs'
import { planLesson, tryPlan, inspectPoint, opening, nearMiss } from './plans.mjs'
import { archiveOrder, gameLabel } from './chronology.mjs'
import { glide } from './player.mjs'
import { silence } from './sound.mjs'

const $ = id=>document.getElementById(id)
const shape = {
  play:'M8 5v14l11-7z', stop:'M8 5v14M16 5v14', prev:'m15 5-7 7 7 7', next:'m9 5 7 7-7 7',
  repeat:'M3 11a9 9 0 1 1 3 8M3 4v7h7', board:'M3 3h18v18H3zM3 12h18M12 3v18',
  focus:'M3 9V4h5M16 4h5v5M3 15v5h5M16 20h5v-5M8 12h8M12 8v8',
  path:'M4 20h4v-4H4zM16 8h4V4h-4zM10 18h6a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h5',
  arrow:'M4 12h16m-6-6 6 6-6 6', bulb:'M9 21h6M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9Z'
}
const icon = k=> '<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+(k==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+shape[k]+'"/></svg>'
const tag = (id, label, pic) => {
  $(id).innerHTML = icon(pic)
  $(id).title = label
  $(id).setAttribute('aria-label',label)
}
const sqName = t=>en ? pieceName[t] : names[t]
const sample = {idx:0,side:'w',result:'输',moves:['f2f3','e7e5','g2g4','d8h4']}

function layout(host) {
  host.innerHTML = `
  <div class="folio">
    <div class="cover"><img alt="" src="knight.svg"><h1>${tr('布局与将杀','Building a mate')}</h1></div>
    <div class="chapters">
    <select id="pGame" aria-label="${tr('选择对局与练习','Game and exercise')}"></select>
    <div id="pIdentity"></div>
    <div id="pTabs">
      <button id="pNet">${icon('path')}<span>${tr('看懂杀局','Mating net')}</span></button>
      <button id="pStart">${icon('board')}<span>${tr('开局布子','Opening')}</span></button>
      <button id="pTry">${icon('focus')}<span></span></button>
    </div>
    <div id="pNote"></div>
    <button id="pFilm">${tr('回看这局','Watch game')}${icon('arrow')}</button>
    </div>
  </div>
  <div id="pDesk">
    <div id="pCoach" aria-live="polite" aria-atomic="true">
      <div><h2 id="pTitle"></h2><button id="pTrace"></button><span id="pCount"></span></div>
      <p id="pText"></p>
    </div>
    <div id="pFrame"><div id="planBoard"></div><svg aria-hidden="true" id="pMarks" viewBox="0 0 800 800"></svg></div>
    <div id="pMovie">
      <div id="pSteps"></div>
      <div id="pControls">
        <button id="pReset"></button><button id="pPrev"></button><button id="pPlay"></button><button id="pNext"></button>
        <select id="pTempo" aria-label="${tr('播放速度','Playback speed')}"><option value=".7">0.7×</option><option value="1" selected>1×</option><option value="1.6">1.6×</option></select>
      </div>
    </div>
    <div id="pPuzzle" hidden>
      <button id="pSwitch" hidden></button>
      <button id="pAgain">${icon('repeat')}${tr('重来','Reset')}</button>
      <button id="pHint">${icon('bulb')}${tr('提示','Hint')}</button>
      <button id="pShow">${tr('看示范','Show one')}</button>
    </div>
    <div id="pPromote" hidden></div>
  </div>`
  tag('pReset',tr('从头看','Restart'),'repeat')
  tag('pPrev',tr('上一步','Previous'),'prev')
  tag('pNext',tr('下一步','Next'),'next')
}

function marks(order, arrows) {
  const pos=s=>[order.indexOf(s)%8*100+50, Math.floor(order.indexOf(s)/8)*100+50]
  $('pMarks').innerHTML=arrows.map(([a,b])=>{
    const [x,y]=pos(a), [u,v]=pos(b), len=Math.hypot(u-x,v-y)
    if(len<90) return ''
    const d=len-30
    return '<g transform="translate('+x+' '+y+') rotate('+Math.atan2(v-y,u-x)*180/Math.PI+')"><path d="M37 -6H'+(d-22)+'V-18L'+d+' 0l-22 18V6H37Z" stroke="#fff9dc" stroke-width="2.5" stroke-linejoin="round" fill="#b46527"/></g>'
  }).join('')
}

export function mountPlans({games,local,activate,replayGame,selectedGame,selectGame}) {
  const host=$('academy'), nav=document.createElement('button')
  nav.id='plans'
  nav.textContent=tr('布局','Strategy')
  $('watch').after(nav)
  layout(host)
  const board=$('planBoard')
  let entries=[], entry, lesson, chapter, index=0, selected=null, order=[], finished=false, inspected=null, tracing=false
  let playing=false, timer, motions=[], pending=false, version=0, openings=0, total=0
  const frames=()=>chapter==='opening'?lesson.opening:tracing?lesson.full:lesson.out
  const puzzle=()=>chapter==='try'
  let counter=null
  const task=()=>counter || lesson.drill
  const end=()=>index===frames().length-1
  const motionRate=()=>Number($('pTempo').value)
  function stop(){
    version++
    clearTimeout(timer)
    silence()
    motions.forEach(a=>a.cancel())
    playing=pending=false
    motions=[]
  }
  function close(){
    if(host.hidden) return
    stop()
    host.hidden=true
    nav.classList.remove('on')
  }
  function caption(title,text,num=''){
    $('pTitle').textContent=translate(title)
    $('pText').textContent=translate(text)
    $('pCount').textContent=num
  }
  function draw(fen,spots=[],arrows=[],move){
    const b=new Chess(fen)
    const destinations=selected ? b.moves({square:selected,verbose:true}).map(m=>m.to):[]
    board.replaceChildren()
    const active=puzzle() && !finished
    for(const [i,s] of order.entries()){
      const cell=document.createElement('button'), p=b.get(s)
      cell.dataset.cell=s
      cell.className='square '+((i+Math.floor(i/8))%2?'dark':'light')
      cell.disabled=puzzle() && !active
      if(p)cell.innerHTML=piece(p.type,p.color==='w')
      cell.setAttribute('aria-label',s+(p?' '+(p.color==='w'?tr('白','White '):tr('黑','Black '))+sqName(p.type):''))
      if(move && [move.from,move.to].includes(s))cell.classList.add('trail')
      if(spots.includes(s))cell.classList.add('focusPoint')
      if(s===selected)cell.classList.add('chosen')
      if(destinations.includes(s))cell.classList.add(p?'capture':'target')
      if(active)cell.onclick=()=>pick(s)
      else if(!puzzle()){
        cell.title=tr('点格子看谁在保护或攻击这里','Inspect this square')
        cell.onclick=()=>inspect(s)
      }
      board.append(cell)
    }
    marks(order,arrows)
  }
  function inspect(s){
    stop()
    if(inspected===s) return render()
    inspected=s
    const f=frames()[index], info=inspectPoint(f.fen,s,entry.g.side)
    draw(f.fen,info.spots,info.arrows)
    caption(info.title,info.text)
    $('pTrace').hidden=false
    $('pTrace').textContent=tr('返回讲解','Back')
    controls()
  }
  function controls(){
    tag('pPlay',playing?tr('暂停','Pause'):end()?tr('重新播放','Replay'):tr('播放','Play'),playing?'stop':end()?'repeat':'play')
    $('pPrev').disabled=!index
    $('pNext').disabled=end()
    for(const [n,b] of [...$('pSteps').children].entries()){
      b.setAttribute('aria-current',String(n===index))
      b.classList.toggle('passed',n<index)
    }
  }
  function render(){
    inspected=null
    $('pTrace').hidden=chapter!=='net'||!lesson.trace.length
    $('pTrace').textContent=tr(tracing?'看关键步':'往前追溯',tracing?'Key steps':'See setup')
    const f=frames()[index]
    draw(f.fen,f.spots,f.arrows,f.m)
    const sim=(entry.missed || entry.risk) && chapter==='net' ? tr('推演 · ','Line · '):''
    caption(f.title,f.text,sim+(index+1)+' / '+frames().length)
    controls()
  }
  function schedule(){
    clearTimeout(timer)
    if(!playing || pending) return
    if(end()){playing=false;controls();return}
    const wait=Math.max(2700,frames()[index].text.length*(en?49:113))
    timer=setTimeout(()=>moveTo(index+1,true),wait/motionRate())
  }
  async function animate(m,reverse=false){
    const token=version
    pending=true
    $('pMarks').replaceChildren()
    board.querySelectorAll('.focusPoint,.trail').forEach(b=>b.classList.remove('focusPoint','trail'))
    motions=glide(m,reverse,motionRate(),board)
    try {await Promise.all(motions.map(a=>a.finished))} catch {return false}
    if(version!==token)return false
    pending=false
    motions=[]
    return true
  }
  async function moveTo(i,auto=false){
    if(puzzle() || !frames()[i]) return
    stop()
    playing=auto
    render()
    const reverse=i<index, m=frames()[reverse?index:i].m
    if(Math.abs(i-index)===1 && m && m.before===frames()[Math.min(index,i)].fen && m.after===frames()[Math.max(index,i)].fen){
      if(!await animate(m,reverse))return
    }
    index=i
    render()
    schedule()
  }
  function toggle(){
    if(inspected)return moveTo(index,true)
    if(playing || pending) return moveTo(index)
    if(end())return moveTo(0,true)
    playing=true
    controls()
    schedule()
  }
  function reset(){
    stop()
    selected=null
    finished=false
    $('pPromote').hidden=true
    $('pTrace').hidden=true
    $('pHint').disabled=$('pShow').disabled=false
    const d=task()
    $('pSwitch').hidden=!lesson.drill.defend
    $('pSwitch').textContent=counter?tr('回去防守','Defend'):tr('换位找杀','Attack')
    $('pSwitch').classList.remove('ready')
    if(counter){
      const opp=entry.g.side==='b'?tr('白','White'):tr('黑','Black')
      caption(tr('换位想想，对方怎么赢？','Can you find their win?'),
        tr('这是你走完实战那一步的局面。棋盘方向不变，现在请你替'+opp+'方走一步，将杀自己的王。',
          'After your actual move, play as '+opp+' and mate your own king. The board stays in place.'))
    }else caption(d.defend?tr('这次，你能救下王吗？','Can you save your king?'):tr('你能一步将杀吗？','Find mate in one'),
      d.defend?tr('回到实战失误前。点棋子，再点落点。只要对方下步不能将杀，就算守住这一关。',
        'Choose a piece and a destination. Any move that prevents immediate mate counts.'):
        tr('轮到你走。先看对方的王还有哪些退路，再找能将军的棋。','Your turn. Check the escape squares before choosing a check.'))
    draw(d.fen)
  }
  async function attempt(u,reveal=false){
    const d=task(), r=tryPlan(d.fen,u,d.defend)
    if(!r)return
    finished=true
    $('pPromote').hidden=true
    $('pHint').disabled=$('pShow').disabled=true
    selected=null
    draw(d.fen)
    if(!await animate(r.m))return
    draw(r.m.after,[],r.reply?[[r.reply.from,r.reply.to]]:[],r.m)
    if(!r.ok){
      caption(d.defend?tr('这条进攻线还在','Mate is still possible'):tr('还差一点','Try another move'),
        d.defend && r.reply ? tr('沿箭头看，对方的'+sqName(r.reply.piece)+'下一步就能将杀。点「重来」换个办法。','The opposing '+sqName(r.reply.piece)+' can mate along this arrow. Reset and try again.') :
          r.m.san.endsWith('+')?tr('这步确实将军了，但对方还有合法应手。再试一次。','That is check, but there is a legal reply.') :
          tr('这步没有将军。回到上一步，找一找能直接攻击王的棋子。','That move does not check the king. Try another piece.'))
      return
    }
    if(counter){
      $('pSwitch').classList.add('ready')
      caption(reveal?tr('这就是杀招','The threat'):tr('你发现了杀招！','You found the threat!'),
        tr('现在知道对方要用'+sqName(r.m.piece)+'将杀了。点「回去防守」，退回你走棋之前，换一步试试。',
          'Now you know how the '+sqName(r.m.piece)+' mates. Choose Defend to go back one move and prevent it.'))
      return
    }
    const blocked=d.moved && d.defend && new Chess(r.m.after).get(d.real.from)?.color===entry.g.side
    caption(reveal?tr('一种可行走法','One solution'):tr('找到了！','You found it!'),
      r.mate?tr('将杀！王无处可逃，对方也没法挡住将军或吃掉进攻的棋子。','Checkmate. There is no legal capture, block or escape.'):
      (blocked?tr('你留下了挡路的棋子。','The blocking piece stays in place. '):'')+
      tr('检查了对方所有合法回应，没有一步将杀。下一回合仍要注意王的安全。','No legal reply mates immediately. Keep checking king safety.'))
  }
  function pick(s){
    if(finished || pending)return
    const d=task(), b=new Chess(d.fen)
    $('pPromote').hidden=true
    const moves=selected?b.moves({square:selected,verbose:true}).filter(x=>x.to===s):[]
    if(moves.length===1)return attempt(coords(moves[0]))
    if(moves.length>1){
      const box=$('pPromote')
      box.replaceChildren()
      for(const m of moves){
        const button=document.createElement('button')
        button.textContent=sqName(m.promotion)
        button.onclick=()=>attempt(coords(m))
        box.append(button)
      }
      box.hidden=false
      return
    }
    selected=b.get(s)?.color===b.turn() && selected!==s?s:null
    draw(d.fen)
    if(selected)board.querySelector('[data-cell="'+selected+'"]').focus({preventScroll:true})
  }
  function change(tab,n=0,trace=false){
    stop()
    selected=null
    inspected=null
    chapter=!lesson.out.length?'opening':tab==='try' && !lesson.drill?'net':tab
    tracing=trace && chapter==='net' && !!lesson.trace.length
    index=Math.max(0,Math.min(n,frames().length-1))
    for(const [id,t] of [['pNet','net'],['pStart','opening'],['pTry','try']])
      $(id).setAttribute('aria-pressed',String(t===chapter))
    $('pPuzzle').hidden=!puzzle()
    $('pMovie').hidden=puzzle()
    $('pPromote').hidden=true
    $('pNote').textContent=entry.sample ? tr('示例棋局。同步有将杀的对局后，就可以练自己的棋。','Sample. Sync a checkmated game for personal lessons.'):
      !lesson.out.length?tr('已保存的最后一步未形成将杀。这里展示这局的开局。','The game did not end in a recorded checkmate. Explore its opening.'):
      entry.risk && chapter!=='opening'?tr('第 '+(1+Math.floor(entry.risk.i/2))+' 回合，你给了对方一步将杀的机会。对方实战没有走出来，这里演示可能的后果。','On move '+(1+Math.floor(entry.risk.i/2))+' your opponent missed mate in one. This is a variation.'):
      entry.missed && chapter!=='opening'?tr('这是本机推演的将杀。实战中你走了另一手，点「回看这局」可以对照。','This mate is a local variation. Watch the game to compare with your actual move.'):
      chapter==='opening' ? tr(total+' 局里有 '+openings+' 局，前四回合你没有动过马或象。先观察中心，再决定从哪边出子。',
      'In '+openings+' of '+total+' openings, you moved no knight or bishop in your first four turns.'):
      lesson.loss ? (puzzle()?tr('目标是避免下一步被将杀。可能有多种答案，守住这一手不代表整盘已经安全。','Prevent immediate mate. More than one defense may work.'):
        tr('动一枚棋子之前，先看它挡住了谁。点棋盘上任意一格，可以查看双方的控制。','Before moving a piece, see what it blocks. Tap any square to inspect its coverage.')):
      chapter==='net'?tr('这局第 '+lesson.turn+' 回合，你完成了将杀。点棋盘上的格子，看看双方有哪些棋子能碰到这里。',
        'You gave mate on move '+lesson.turn+'. Tap a square to see who attacks or protects it.'):
        tr('把自己换到对手的位置，想想你会往哪里逃。','Take the other side. Where would you escape?')
    counter=null
    if(puzzle())return lesson.drill.defend?switchRole():reset()
    $('pSteps').replaceChildren()
    for(const [i,f] of frames().entries()){
      const b=document.createElement('button')
      b.title=translate(f.title)
      b.setAttribute('aria-label',f.title)
      b.onclick=()=>moveTo(i)
      $('pSteps').append(b)
    }
    render()
  }
  function choose(i,tab,n){
    entry=entries[i]
    if(!entry.sample)selectGame?.(entry.g)
    lesson=entry.lesson
    lesson.full=[...lesson.trace,...lesson.out.slice(1)]
    $('pNet').disabled=!lesson.out.length
    $('pGame').value=i
    $('pIdentity').textContent=entry.sample?'':tr('实战记录','Game record')+' · '+
      tr('执'+(entry.g.side==='w'?'白':'黑'),entry.g.side==='w'?'White':'Black')+' · '+
      Math.ceil(entry.g.moves.length/2)+tr(' 回合',' moves')
    $('pTry').disabled=!lesson.drill
    $('pTry').querySelector('span').textContent=lesson.loss?tr('试着防守','Try defending'):tr('试着将杀','Try attacking')
    $('pFilm').hidden=!!entry.sample
    order=[...'87654321'].flatMap(r=>[...'abcdefgh'].map(f=>f+r))
    if(entry.g.side==='b')order.reverse()
    change(tab||'net',n,!!entry.restoreTrace)
    entry.restoreTrace=false
  }
  function open(saved){
    activate()
    nav.classList.add('on')
    host.hidden=false
    entries=[]
    openings=total=0
    const archive=games()
    const chronology=archiveOrder(archive,local)
    for(const g of archive){
      let hist
      try{hist=replay(g).history({verbose:true})}catch{continue}
      const first=hist.filter(m=>m.color===g.side).slice(0,4)
      if(first.length===4){
        total++
        if(!first.some(m=>'nb'.includes(m.piece)))openings++
      }
      const missed=g.errors?.find(q=>q.mate && hist[q.i]?.before===q.fen)
      const end=planLesson(hist,g.side,g.raw12)
      const risk=nearMiss(hist,g.side,g.raw12)

      if(end)entries.push({g,lesson:end})
      else if(first.length)entries.push({g,lesson:{out:[],trace:[],opening:opening(hist,g.side)}})
      if(risk)entries.push({g,risk,lesson:risk.lesson})
      if(missed){
        const m=new Chess(missed.fen).moves({verbose:true}).find(m=>coords(m)===missed.answer && m.san.endsWith('#'))
        if(m){

          entries.push({g,missed,lesson:planLesson([...hist.slice(0,missed.i),m],g.side)})
        }
      }
    }


    if(!entries.length){
      const g=sample
      entries.push({g,sample:true,lesson:planLesson(replay(g).history({verbose:true}),g.side)})
    }
    $('pGame').replaceChildren()
    for(const [i,e] of entries.entries()){
      const result=e.risk?tr('险些被将杀 · 推演','Near miss · line'):e.missed?tr('错过将杀 · 推演','Missed mate · line'):!e.lesson.out.length?tr('开局','Opening'):e.lesson.loss?tr('被将杀','Defend'):tr('将杀','Mate')
      const label=e.sample?tr('示例 · 两步将杀','Sample · Fool’s mate'):
        gameLabel(e.g,archive,chronology)+' · '+result
      $('pGame').add(new Option(translate(label),i))
    }
    const key=saved?.key ?? selectedGame?.()?.key
    const i=entries.findIndex(e=>e.g.key===key && !!e.missed===!!saved?.missed && !!e.risk===!!saved?.risk)
    if(i>=0)entries[i].restoreTrace=saved?.tracing
    choose(Math.max(0,i),saved?.tab,saved?.index)
  }
  $('pGame').onchange=()=>choose(+$('pGame').value)
  $('pFilm').onclick=()=>replayGame(entry.g,entry.risk?entry.g.errors?.find(q=>q.i===entry.risk.i):entry.missed)
  $('pNet').onclick=()=>change('net')
  $('pTrace').onclick=()=>inspected?render():change('net',0,!tracing)
  $('pStart').onclick=()=>change('opening')
  $('pTry').onclick=()=>change('try')
  function switchRole(){
    const {real}=lesson.drill
    const m=new Chess(real.after).moves({verbose:true}).find(x=>x.san.endsWith('#'))
    counter=counter || !m?null:{fen:real.after,answer:m,defend:false}
    reset()
  }
  $('pSwitch').onclick=switchRole
  $('pShow').onclick=()=>attempt(coords(task().answer),true)
  $('pAgain').onclick=reset
  $('pHint').onclick=()=>{
    selected=null
    const {answer,fen}=task()
    draw(fen,[answer.from])
    caption(tr('先看看这枚棋子','Look at this piece'),tr('试试圈里的'+sqName(answer.piece)+'，它有一种可行的走法。','One possible solution uses this '+sqName(answer.piece)+'.'))
  }
  $('pTempo').onchange=schedule
  $('pPrev').onclick=()=>moveTo(index-1)
  $('pNext').onclick=()=>moveTo(index+1)
  $('pReset').onclick=()=>moveTo(0)
  $('pPlay').onclick=toggle
  document.addEventListener('keydown',e=>{
    if(host.hidden || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]') || e.target.tagName==='SELECT')return
    if(puzzle()){if(e.key==='Escape')reset();return}
    if(e.key==='ArrowRight' || e.key==='ArrowLeft'){
      e.preventDefault()
      moveTo(index+(e.key==='ArrowRight'?1:-1))
    }
    if(e.code==='Space' && e.target.tagName!=='BUTTON'){e.preventDefault();toggle()}
  })
  document.addEventListener('visibilitychange',()=>{if(document.hidden && !host.hidden && !puzzle()) moveTo(index)})
  nav.onclick=()=>open()
  return {close,open,snapshot:()=>host.hidden?null:{key:entry.g.key,missed:!!entry.missed,risk:!!entry.risk,tab:chapter,index,tracing}}
}
