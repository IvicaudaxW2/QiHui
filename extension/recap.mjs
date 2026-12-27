import {translate,lang} from './language.mjs'
import {spreadCases,qualifyingGames,windowsFor,rememberedCase} from './recurring.mjs'
import {patternCopy} from './patterns-copy.mjs'
import {names} from './core.mjs'
import {tr,en,kindName} from './language.mjs'
import {starEN,coachEN} from './english.mjs'
import {ordinal} from './chronology.mjs'
import {trainingSet,shortSet} from './training.mjs'
import {buildSet} from './build.mjs'
import {phaseAt,phaseLabel,phases} from './phase.mjs'
const $=id=>document.getElementById(id)
const node=(tag,cls,label='')=>{
 const n=document.createElement(tag); n.className=cls; n.textContent=translate(label);return n
}
function button(cls,label,fn){
 const b=node('button',cls,label); b.type='button'; b.onclick=fn; return b
}
function svg(path,fill='none'){
 const n=document.createElementNS('http://www.w3.org/2000/svg','svg')
 n.setAttribute('viewBox','0 0 24 24');n.setAttribute('aria-hidden','true')
 const p=document.createElementNS(n.namespaceURI,'path')
 for(const [k,v] of Object.entries({d:path,stroke:'currentColor',fill,'stroke-width':1.9,'stroke-linecap':'round','stroke-linejoin':'round'}))p.setAttribute(k,v)
 n.append(p);return n
}
const icon=[
 ()=>svg('m12 2.5 2.96 6.1 6.64.97-4.8 4.68 1.14 6.62L12 17.76l-5.94 3.11 1.14-6.62-4.8-4.68 6.64-.97Z','currentColor'),
 ()=>svg('M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18ZM12 7.5V13M12 16.3v.15'),
 ()=>svg('M12 5a8.5 8.5 0 1 1-8 5M3 4v6h6M12 9v4l3 2')
]
const labels=[
 {capture:['吃子和换子','Captures and trades'],development:['控制中心','Controlling the center'],mate:['将杀','Checkmate'],check:['将军','Giving check'],escape:['护住王','Keeping the king safe'],other:['调动棋子','Maneuvering'],promotion:['兵升变','Promotions'],save:['救回受攻击的棋子','Saving a piece'],fork:['将军同时捉子','Checks with a fork'],link:['两枚棋子配合','Teamwork']},
 {loose:['对方能白吃一子','Undefended pieces'],danger:['让对方有机会将杀','Allowed mate'],check:['漏看对方的将军','Overlooked check'],trade:['吃子和换子','Missed or poor trades'],center:['没及时抢占中心或空间','Space and central control'],save:['没有及时护子','Missed defenses'],pressure:['没抓住进攻机会','Missed attacks'],king:['王的位置','King position'],other:['其他失误','Other mistakes']},
 {1:['一步就能赢','Mate in one'],2:['两步将杀','Mate in two'],3:['三步将杀','Mate in three']}
]
function cause(q){
 if(q.teaching==='support')return 'save'
 if(q.teaching==='tempo')return 'pressure'
 if(q.teaching==='develop')return 'center'
 if(q.theme==='漏防无保护棋子')return 'loose'
 if(q.theme==='防止被将杀')return 'danger'
 if(q.theme==='忽略将军')return 'check'
 if(q.theme==='错过更好的吃子'||(typeof q.title==='string'&&q.title.includes('交换')))return 'trade'
 if(/中路|中心|空间/.test(q.title))return 'center'
 if(/先照应/.test(q.title))return 'save'
 if(/施压|用将军争取时间|错过一步将杀/.test(q.title))return 'pressure'
 if(/安全的位置|易位|王也参与/.test(q.title))return 'king'
 return 'other'
}
function highlight(s){
 if(s.link)return 'link'
 if(/升变/.test(s.title))return 'promotion'
 if(/将军同时/.test(s.title))return 'fork'
 if(/救回/.test(s.title))return 'save'
 if(/将杀/.test(s.title))return 'mate'
 if(/中心/.test(s.title))return 'development'
 if(/换到|吃掉/.test(s.title))return 'capture'
 return goodKind[s.kind]||'other'
}
const goodKind={'吃子选择':'capture','开局调动':'development','一步将杀':'mate','主动将军':'check','应对将军':'escape'}
export function buckets(games,entries,phase='all'){
 const groups=[new Map(),new Map(),new Map()]
 const put=(n,key,g,q)=>{
   const map=groups[n]
   if(!map.has(key))map.set(key,{key,label:tr(...labels[n][key]),cases:[]})
   map.get(key).cases.push({g,q})
 }
 for(const g of games){
  const at=phase==='all'?null:phaseAt(g)
  for(const s of g.stars||[])if(!at||at(s.i)===phase)put(0,highlight(s),g,s)
  for(const q of entries(g)){
   if(at&&at(q.i)!==phase)continue
   if(q.band==='收尾机会')put(2,q.finish?.depth||1,g,q)
   else put(1,cause(q),g,q)
  }
 }
 return groups.map((map,i)=>{
   const rows=[...map.values()]
   for(const row of rows)row.gameCount=new Set(row.cases.map(({g})=>g.key||g)).size
   rows.sort((a,b)=>i===2?a.key-b.key:(i===1?b.gameCount-a.gameCount:0)||b.cases.length-a.cases.length)
   return {rows,count:rows.reduce((n,r)=>n+r.cases.length,0)}
 })
}
function gameRef(item,games){
 const n=ordinal(item.g,games),turn=1+Math.floor(item.q.i/2)
 return tr('第 '+n+' 局 · 第 '+turn+' 回合','Game '+n+' · Move '+turn)
}
function caseArrows(count,index,copy,load){
 const arrows=node('div','caseArrows')
 if(count>1){
   const marker=node('bdi','exampleNumber',(index+1)+' / '+count)
   marker.setAttribute('aria-label',copy.example+' '+marker.textContent)
   arrows.append(marker)
 }
 for(const d of [-1,1]){
   const b=button('caseArrow','',()=>load((index+d+count)%count,d))
   b.append(svg(d<0?'m15 6-6 6 6 6':'m9 6 6 6-6 6'))
   b.title=d<0?tr('上一个例子','Previous example'):tr('下一个例子','Next example')
   b.setAttribute('aria-label',b.title)
   b.disabled=count<2
   arrows.append(b)
 }
 return arrows
}
function showWindowCounts(record,trend,copy){
 if(!trend)return
 const ratio=(label,n)=>{
   const entry=node('span','')
   entry.append(label+' ',node('bdi','',n+' / '+trend.size))
   return entry
 }
 record.append(ratio(en?copy.recent:'最近 '+trend.size+' 局',trend.recent),
   ratio(en?copy.previous:'此前 '+trend.size+' 局',trend.previous))
}
export function boardAt(g,i,Chess,piece,marked,reply){
 const b=new Chess()
 for(const u of g.moves.slice(0,i))b.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})
 const cells=b.board().flat()
 if(g.side==='b')cells.reverse()
 const pic=node('span','positionPic')
 for(const [index,p] of cells.entries()){
  const cell=node('span',(index+(index>>3))%2?'gr':'')
  if(p){
   cell.innerHTML=piece(p.type,p.color==='w')
  }
  const absolute=g.side==='b'?63-index:index
  const square='abcdefgh'[absolute%8]+(8-(absolute>>3))
  if(marked.includes(square))cell.classList.add('marked')
  pic.append(cell)
 }
 if(reply&&/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(reply)){
   const from=reply.slice(0,2),to=reply.slice(2,4)
   if(b.moves({square:from,verbose:true}).some(m=>m.to===to&&m.promotion===reply[4])){
     const point=s=>{
       const x=s.charCodeAt(0)-97+.5,y=8.5-Number(s[1])
       return g.side==='b'?[8-x,8-y]:[x,y]
     }
     const [x,y]=point(from),[u,v]=point(to)
     const angle=Math.atan2(v-y,u-x)*180/Math.PI
     const end=Math.hypot(v-y,u-x)-(b.get(to) ? .31 : .06)
     const arrow=svg('M.32 0 H'+(end-.16)+' M'+(end-.29)+' -.18 L'+end+' 0 l-.29 .18')
     arrow.setAttribute('viewBox','0 0 8 8')
     arrow.setAttribute('class','replyArrow')
     arrow.firstChild.setAttribute('stroke-width','.115')
     arrow.firstChild.setAttribute('transform','translate('+x+' '+y+') rotate('+angle+')')
     pic.append(arrow)
   }
 }
 return pic
}
// Only describe a mating reply as played if it actually ends the recorded game.
export function mateCaption(game,ply,Chess){
 if(ply+2!==game.moves.length)return ''
 const board=new Chess()
 let reply
 for(const u of game.moves)reply=board.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})
 if(!board.isCheckmate())return ''
 if(reply.piece==='q'&&!reply.promotion&&!reply.captured&&reply.from[0]!==reply.to[0]&&reply.from[1]!==reply.to[1]&&
    board.attackers(board.board().flat().find(p=>p?.type==='k'&&p.color===board.turn()).square,reply.color).includes(reply.to))
   return tr('对手的后沿斜线将杀。王躲不开，也没有棋子能挡住或吃掉后。','Their queen gave mate on the diagonal. Your king had no escape, and you could neither block nor take the queen.')
 return tr('对手下一步就将杀了。回到你走之前，看看怎样能守住王。','Their next move was checkmate. Go back one move and look for a defense.')
}
export function renderRecap({games,entries,visit,Chess,piece,patterns,centerLesson,replay,train,begin,log={},dueItems=[],local=false}){
 const copy=patternCopy(lang)
 const host=$('overviewPanel'),stats=node('div','mainCounts')
 const byPhase=Object.fromEntries(phases.map(id=>[id,buckets(games,entries,id)]))
 const sets=byPhase.all
 const name=[tr('亮点','Highlights'),tr('失误','Mistakes'),tr('可以更快将杀','Faster mates')]
 const title=[tr('好棋下在哪儿？','What went well?'),tr('失误出在哪儿？','What went wrong?'),tr('离将杀还差几步？','How close was mate?')]
 const main=node('section','recapBody'),chart=node('div','recapChart'),example=node('div','caseView')
 const selections=new Map()
 const old=host.querySelector('.mainCounts [aria-pressed=true]')?.dataset.mode??host.dataset.mode
 const options=sets.map(({count},i)=>{
   const b=button('statPick','',()=>choose(i))
   b.dataset.mode=i
   b.append(icon[i](),node('span','',name[i]),node('strong','',String(count)))
   b.setAttribute('aria-label',name[i]+' '+count)
   return b
 })
 stats.append(...options)
 const filters=node('div','phaseBar')
 filters.setAttribute('role','group')
 const picks=phases.map(id=>{
   const b=button('phasePick','',()=>choose(Number(host.dataset.mode),id))
   const total=node('b','')
   b.dataset.phase=id
   b.append(node('span','',phaseLabel(id)),total)
   filters.append(b)
   return {b,total,id}
 })
 if(dueItems.length&&begin){
   const short=dueItems.length>3
   const label=short?copy.dueBatch(dueItems.length):tr('到期复习','Due for review')+' · '+dueItems.length
   const b=button('dueLink trainTopic',label,()=>begin('due3'))
   filters.append(b)
 }
 main.append(chart,example)
 const keepOpening=host.querySelector('.openingFact[open]')&&{
   lesson:!!host.querySelector('.openingFact .demoToggle[open]')
 }
 host.replaceChildren(stats,filters,main)
 const scopeFacts=renderFacts({host,keepOpening,games,patterns,centerLesson,visit,entries,Chess,piece,replay,local,copy})
 function choose(i,phase=host.dataset.phase){
   if(!phases.includes(phase))phase='all'
   // Check, save and other are valid in both lists but mean different things.
   const before=host.dataset.mode
   if(before!=null&&before!==String(i)){
     const {topic,caseKey,casePly}=host.dataset
     selections.set(before,{topic,caseKey,casePly})
     const restored=selections.get(String(i))
     for(const key of ['topic','caseKey','casePly']){
       if(restored?.[key]!=null)host.dataset[key]=restored[key]
       else delete host.dataset[key]
     }
   }
   host.dataset.mode=i
   host.dataset.phase=phase
   options.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
   filters.setAttribute('aria-label',name[i]+' · '+tr('对局阶段','Game phase'))
   for(const {b,total,id} of picks){
     const n=byPhase[id][i].count
     total.textContent=String(n)
     b.setAttribute('aria-pressed',String(id===phase))
     b.setAttribute('aria-label',phaseLabel(id)+' · '+name[i]+' × '+n)
   }
   const {rows,count}=byPhase[phase][i]
   const minor=scopeFacts(phase,byPhase[phase][1])
   const cohort=i===1 ? qualifyingGames(games,phase) : []
   const lead=node('section','patternLead')
   const record=node('div','patternRecord')
   const listing=node('div','patternList')
   const heading=node('h2','',title[i])
   chart.replaceChildren(heading)
   main.dataset.mode=i
   example.replaceChildren()
   if(!count){chart.append(node('p','',tr('还没有这类记录。','No moves in this group yet.')));return}
   const common=i===1&&cohort.length>0&&rows.every(r=>r.gameCount<=cohort.length)
   if(common){
     heading.textContent=title[i]
     const barTitle=node('div','patternLegend')
     barTitle.append(heading,node('span','',copy.spread))
     chart.replaceChildren(lead,barTitle,listing)
   }
   const buttons=rows.map(({label,cases,key,gameCount},index)=>{
    const b=button('barPick','',()=>focus(index))
    const lane=node('span','barLane'),bar=node('span','barFill')
    b.dataset.topic=key
    const n=common?gameCount:cases.length
    bar.style.width=100*n/(common?cohort.length:count)+'%'
    lane.setAttribute('aria-hidden','true')
    if(common)b.setAttribute('aria-label',label+' · '+copy.spread+' '+n+' / '+cohort.length)
    lane.append(bar)
    b.append(node('span','barLabel',label),lane,node('b','',String(n)))
    return b
   })
   ;(common?listing:chart).append(...buttons)
   const notes=[
    tr('点选一类好棋，回看你当时怎么走的。','Select a category to see a move you played.'),
    minor?tr('按回合统计，含 '+minor+' 处轻微问题。','Includes '+minor+(minor===1?' minor issue.':' minor issues.')):tr('点选一类失误，看看当时还有什么选择。','Choose a mistake to compare your options.'),
    tr('同一局里，连续几步都可能有机会。','A chance can recur on consecutive turns.')]
   chart.append(node('small','chartNote',notes[i]))
   function focus(j){
    buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(j===k)))
    const row=rows[j]
    const ordered=spreadCases(row.cases)
    const restore=host.dataset.topic===String(row.key)
    const start=restore?rememberedCase(ordered,host.dataset):0
    host.dataset.topic=row.key
    const note=chart.querySelector('.chartNote')
    const frequency=(phase==='all'?'':phaseLabel(phase)+' · ')+tr(row.cases.length+' 次，涉及 '+row.gameCount+' 局',name[i]+' × '+row.cases.length+' · '+translate('Game')+' × '+row.gameCount)
    note.replaceChildren(node('strong','topicFrequency',frequency))
    note.firstChild.hidden=common&&row.cases.length===row.gameCount
    note.hidden=note.firstChild.hidden&&!minor
    if(common){
      const h=node('h2','patternTitle',copy.headline(row.key,row.gameCount,cohort.length,row.label))
      const cue=node('p','patternTip',copy.tip(row.key))
      const actions=node('div','patternButtons')
      if(begin){
        const n=Math.min(3,row.gameCount)
        const quick=button('trainTopic quickDrill',copy.quick(n),()=>begin('topic3:'+row.key+':'+phase))
        quick.append(svg('M4 12h16m-6-6 6 6-6 6'))
        actions.append(quick)
        if(row.cases.length>n&&train){
          actions.append(button('trainTopic practiceAll',copy.all(row.cases.length),()=>train(row.key,phase)))
        }
      }
      record.replaceChildren()
      showWindowCounts(record,windowsFor(cohort,row.cases,local),copy)
      const wins=row.cases.filter(({q})=>log[q.id]?.streak>0).length
      if(wins){
        const score=node('span','practiceScore',copy.solved+' ')
        score.append(node('bdi','',wins+' / '+row.cases.length))
        record.append(score)
      }
      lead.replaceChildren(h,cue,actions,record)
      if(minor)note.append(node('span','',notes[i]))
    }else note.append(node('span','',notes[i]))
    function load(index,direction=0){
     const x=ordered[index],{g,q}=x,iMove=q.i
     host.dataset.caseKey=g.key||''
     host.dataset.casePly=iMove
     const play=()=>visit(g,i===0?null:q,i===0?{range:true,start:iMove,stop:Math.min(g.moves.length,iMove+(q.span||(q.link?3:2)))}:'pair')
     const head=node('div','caseHead'),arrows=caseArrows(ordered.length,index,copy,load)
     const ref=node('strong','',gameRef(x,games))
     ref.setAttribute('aria-live','polite')
     head.append(ref,arrows)
     const pic=button('caseBoard','',play)
     pic.setAttribute('aria-label',tr('回看','Replay ')+gameRef(x,games))
     const marks=i===0?q.marks||q.link||[g.moves[iMove].slice(2,4)]:i===2?[q.played.slice(0,2)]:q.risk?[q.risk.slice(0,2),q.risk.slice(2,4)]:[q.played.slice(2,4)]
     pic.append(boardAt(g,iMove+(i===2?0:1),Chess,piece,marks,i===1&&q.risk===g.moves[iMove+1]?q.risk:null))
     const text=i===0?(en?starEN(q,replay(g).history({verbose:true})[iMove]):q):(en?coachEN(q):q.story||{})
     let caption=i===0?text.reason:i===2?tr('你当时有'+['','一步','两步','三步'][row.key]+'将杀。','You had mate in '+row.key+'.'):text.mistake
     if(i===1&&row.key==='danger'&&(!en||lang==='en'||lang.startsWith('en_'))){
       caption=mateCaption(g,iMove,Chess)||caption
     }
     if(!en&&row.key==='loose'){
       const x=patterns.loose.find(x=>x.g===g&&x.q===q)
       if(x){
        const board=new Chess(x.fen)
        const threat=names[board.get(q.risk.slice(0,2))?.type],target=names[board.get(x.target)?.type]
        if(threat&&target)caption=x.taken
         ? '对方用'+names[x.reply.piece]+'吃了你的'+target+'，你没法马上吃回来。'
         : '对方的'+threat+'可以吃你的'+target+'，你没法马上吃回来。'+(x.reply?'这次对方没吃。':'')
       }
     }
     const actions=node('div','caseActions')
     const watch=button('miniAction',tr('看实战','Replay'),play)
     watch.prepend(svg('m7 4 12 8-12 8Z','currentColor'));actions.append(watch)
     if(i!==0){
       const alt=button('miniAction',tr('看建议走法','See alternative'),()=>visit(g,q,(q.teaching||q.finish)?'solution':'better'))
       alt.prepend(svg('m7 4 12 8-12 8Z','currentColor'))
       actions.append(alt)
     }
     if(i===1&&train&&!common){
       const repeat=button('miniAction trainTopic',tr('练这类错题','Practice')+' ('+row.cases.length+')',()=>train(row.key,phase))
       actions.append(repeat)
     }
     example.replaceChildren(head,pic,node('p','caseText',caption||text.title||row.label),actions)
     if(direction)arrows.querySelectorAll('button')[direction>0?1:0]?.focus({preventScroll:true})
    }
    load(start)
   }
   const selected=rows.findIndex(r=>String(r.key)===host.dataset.topic)
   focus(Math.max(0,selected))
 }
 choose(sets[old]?Number(old):sets[1].count?1:sets[0].count?0:sets[2].count?2:1)
}
export function castlingReport(games){
 const available=games.filter(g=>g.profile?.available)
 const played=available.filter(g=>g.profile.castled)
 const skipped=available.filter(g=>!g.profile.castled)
 // A player can decline an engine suggestion and castle later in the same game.
 const advised=skipped.filter(g=>g.profile.castlePick)
 const n=available.length,k=played.length,l=skipped.length,a=advised.length
 const summary=tr('有 '+n+' 局可以易位|你在其中 '+k+' 局易位了',
   'Castling was legal in '+n+(n===1?' game':' games')+'|You castled in '+k)
 const how=tr('易位时，王朝车横走两格，车越过王，停在王的另一边。这样能让车靠近中路，王也常能躲到兵后面。',
  'The king moves two squares toward a rook. The rook crosses to the other side of the king. This can shelter your king behind pawns and bring the rook toward the center.')
 const note=l?tr('剩下的 '+l+' 局你没有易位。'+(a?'其中有 '+a+' 局，引擎曾优先推荐这步。':'没有一局出现过引擎首选易位的回合。')+'能易位不代表当时就该走这步。',
   'You skipped castling in '+l+(l===1?' game.':' games.')+' The engine preferred it at some point in '+a+' of them. A legal move is not always the best move.'):''
 return {available,played,skipped,advised,summary,how,note}
}
function renderFacts({host,keepOpening,games,patterns:a,centerLesson,visit,entries,Chess,piece,replay,local,copy}){
 const all=games.filter(g=>g.profile)
 const section=node('section','recapFacts')
 const sum=(k,list=all)=>list.reduce((v,g)=>v+(+g.profile[k]||0),0)
 function fact(label,number,memo,more,expand=false){
   const d=node('details','factLine'),s=node('summary','')
   const [what,value]=number.split('|')
   s.append(node('b','',label),node('span','',what),node('strong','fraction',value),svg('m6 9 6 6 6-6'))
   d.append(s)
   const area=node('div','factDetail')
   if(memo)area.append(node('p','',memo))
   d.append(area)
   const fill=()=>{
     if(!area.dataset.ready){more?.(area);area.dataset.ready='1'}
   }
   d.ontoggle=()=>{
     if(!d.open)return
     for(const sibling of section.children)if(sibling!==d)sibling.open=false
     fill()
   }
   section.append(d)
   // A due timer can redraw the summary while a board arrow has focus.
   // Rebuild it before focus restoration, without waiting for the toggle event.
   if(expand){d.open=true;fill()}
   return d
 }
 const show=(a,label,action)=>a.append(button('textAction',label,action))
 const example=(a,g,fn)=>show(a,tr('回看第 '+ordinal(g,games)+' 局','Replay game '+ordinal(g,games)),fn)
 let openingFact
 if(a.openings.length){
  const n=a.openings.length,k=a.dormant.length
  openingFact=fact(tr('开局出子','Development'),tr('走完第 8 步，还有至少两枚马或象没动|'+k+' / '+n+' 局','At least two knights or bishops still at home after eight turns|'+k+' / '+n+' games'),
   null,area=>{
    // Compare the same eight-turn event as the heading, never a ten-turn average.
    const trend=windowsFor(a.openings.map(o=>o.g),a.dormant,local)
    const detail=node('div','openingReview')
    const notes=node('div','openingNotes')
    if(trend){
      const record=node('div','patternRecord openingTrend')
      showWindowCounts(record,trend,copy)
      notes.append(record)
    }
    const advice=node('p','',tr('马和象留在底线，前面的兵就少了支援。','Knights and bishops on the back rank may leave the central pawns short of support.'))
    advice.dir='auto'
    notes.append(advice)
    detail.append(notes)
    area.append(detail)
    if(k){
      const box=node('div','openingExample')
      detail.prepend(box)
      const load=(index,direction=0)=>{
        const item=a.dormant[index],g=item.g
        const title=tr('回看第 '+ordinal(g,games)+' 局','Replay game '+ordinal(g,games))
        const watch=()=>visit(g,null,'opening')
        const head=node('div','caseHead')
        const arrows=caseArrows(k,index,copy,load)
        const link=button('textAction',title,watch)
        link.setAttribute('aria-live','polite')
        head.append(link,arrows)
        const pic=button('caseBoard','',watch)
        pic.setAttribute('aria-label',title)
        pic.append(boardAt(g,item.index+1,Chess,piece,item.idle))
        box.replaceChildren(head,pic)
        host.dataset.openingKey=g.key||''
        if(direction)arrows.querySelectorAll('button')[direction>0?1:0]?.focus({preventScroll:true})
      }
      load(Math.max(0,a.dormant.findIndex(o=>o.g.key===host.dataset.openingKey)))
    }
    const see=node('details','demoToggle')
    see.append(node('summary','',tr('马往中间跳，能多管几个格子？','How many squares can a central knight reach?')))
    see.dir='auto'
    see.append(centerLesson(Chess,piece,node,host.dataset))
    if(keepOpening?.lesson)see.open=true
    notes.append(see)
   },!!keepOpening)
  openingFact.classList.add('openingFact')
 }
 if(all.length){
  const castles=castlingReport(all)
  if(castles.available.length)fact(tr('王车易位','Castling'),castles.summary,castles.how,area=>{
    if(castles.note)area.append(node('p','',castles.note))
    const castle=q=>q.fen&&['e1c1','e1g1','e8c8','e8g8'].includes(q.answer)&&new Chess(q.fen).get(q.answer.slice(0,2))?.type==='k'
    const actual=castles.played[0]
    if(actual){
     const i=replay(actual).history({verbose:true}).findIndex(m=>m.color===actual.side&&(m.isKingsideCastle()||m.isQueensideCastle()))
     if(i>=0)show(area,tr('看你第 '+ordinal(actual,games)+' 局的易位','Watch your castle in game '+ordinal(actual,games)),
      ()=>visit(actual,null,{range:true,start:i,stop:i+1}))
    }
    const suggested=castles.advised.find(g=>entries(g).some(castle))
    if(suggested){
     const q=entries(suggested).find(castle)
     show(area,tr('看第 '+ordinal(suggested,games)+' 局的建议走法','See the suggestion in game '+ordinal(suggested,games)),
       ()=>visit(suggested,q,'solution'))
    }
  })
  const free=sum('choices'),take=sum('captures'),quiet=sum('quiet')
  if(free)fact(tr('吃子','Captures'),tr('可以吃也可以不吃时，选择了吃子|'+take+' / '+free+' 次','Chose to take when a non-capture was also possible|'+take+' / '+free+' moves'),
   tr('只看你没被将军的回合。其中有 '+quiet+' 次，先不吃子能更快将杀。','Outside check only. In '+quiet+' of those captures, a non-capturing move would force mate sooner.'),area=>{
      const g=all.find(g=>entries(g).some(q=>q.quiet)),q=g&&entries(g).find(q=>q.quiet)
      if(q)show(area,tr('看第 '+ordinal(g,games)+' 局的另一种走法','See an alternative in game '+ordinal(g,games)),()=>visit(g,q,q.finish?'solution':'better'))
   })
 }
 if(a.loose.length)fact(tr('丢子','Hanging pieces'),tr('对手能白吃一子时，下一步就吃了|'+a.loose.filter(x=>x.taken).length+' / '+a.loose.length+' 次','Opponent took the undefended piece immediately|'+a.loose.filter(x=>x.taken).length+' / '+a.loose.length+' moves'),
    tr('其中 '+a.other.length+' 次，受攻击的是你这步没动的棋子。','In '+a.other.length+' cases the piece under attack was not the one you had just moved.'),area=>{
     const x=a.other.find(x=>x.taken)||a.loose[0]
     example(area,x.g,()=>visit(x.g,x.q,'pair'))
     for(const {first,end} of a.episodes.slice(0,1))
       show(area,tr('看后是怎么丢的','Watch the queen get caught'),()=>visit(first.g,null,{range:true,start:first.i,stop:end.i+2}))
     if(a.lines[0])show(area,tr('看哪一步暴露了后或车','See the line open'),()=>visit(a.lines[0].g,a.lines[0].q,'explain'))
    })
 if(section.childElementCount)host.append(section)
 const info=node('details','recapMethod')
 info.append(node('summary','',tr('统计怎么算？','How are moves counted?')))
 const memo=(a,b)=>{const p=node('p','',tr(a,b));info.append(p);return p}
 memo('失误按涉及的对局数排序，同一局同类失误只算一局。筛选阶段时，分母只含你在这个阶段走过棋、已经分析的对局。最近与此前两组各取 5 局或 10 局，同一对局只算一次。独立答对统计的是练习题。','Mistakes are ranked by games affected. Only reviewed games where you played in that phase count. Recent and previous groups use 5 or 10 games each. Solved counts refer to exercises.')
 memo('前 10 回合算开局，之后进入中局。双方的后、车、象、马合计只剩 4 枚或更少时，从下一步起算残局，直到本局结束。','Moves 1–10 are the opening. The middlegame follows until at most four queens, rooks, bishops and knights remain in total. The endgame then lasts to the finish.')
 memo('棋回在本机选出亮点，结合引擎分析和你其他对局的表现给出评价。','QiHui picks highlights locally using engine analysis and your other games.')
 const mistakes=node('p','')
 info.append(mistakes)
 // Development is measured at turn eight. Other facts describe the whole game.
 const fullGameOnly=[]
 if(sum('choices'))fullGameOnly.push(memo('按你的局面，通用模型预计会吃子约 '+Math.round(sum('priorCaptures'))+' 次，用你的其他对局调整后约 '+Math.round(sum('expected'))+' 次。这个数字只描述走法偏好。','The Lichess-based model expects about '+Math.round(sum('priorCaptures'))+' captures, or '+Math.round(sum('expected'))+' after personalization. These estimates describe preferences.'))
 const scores={}
 for(const g of games)for(const [kind,x] of Object.entries(g.skillCounts?.by||{})){
  const s=scores[kind]??={ok:0,n:0};s.ok+=x.ok;s.n+=x.n
 }
 if(Object.values(scores).some(x=>x.n>=8)){
   fullGameOnly.push(memo('和引擎建议接近的步数 / 可比较的步数','Moves close to engine advice / comparable moves'))
   for(const [k,s] of Object.entries(scores))if(s.n>=8){
     const line=node('div','ratio',kindName(k)+'　'+s.ok+' / '+s.n)
     info.append(line);fullGameOnly.push(line)
   }
 }
 host.append(info)
 return (phase,set)=>{
   for(const el of fullGameOnly)el.hidden=phase!=='all'
   section.hidden=phase!=='all'&&!(openingFact&&phase==='opening')
   for(const fact of section.children)fact.hidden=phase!=='all'&&fact!==openingFact
   const qs=set.rows.flatMap(row=>row.cases)
   const count=band=>qs.filter(({q})=>q.band===band).length
   const major=count('明显失误'),normal=count('失误'),minor=count('值得留意')
   mistakes.textContent=(phase==='all'?'':phaseLabel(phase)+' · ')+tr('失误包括明显失误 '+major+' 次、一般失误 '+normal+' 次和值得留意的走法 '+minor+' 次。能更快将杀的机会单独统计。','Mistakes include '+major+' major mistakes, '+normal+' mistakes and '+minor+' moves worth reviewing. Faster mates are counted separately.')
   return minor
 }
}
export function practiceMenu(sheet,source,begin,visit){
 const d=sheet('practiceMenu',tr('选个练习','Choose a practice set'))
 const nav=$('practice')
 nav.setAttribute('aria-haspopup','dialog')
 nav.onclick=()=>{
  const {games,own,due,dueItems=own.filter(due)}=source()
  while(d.children.length>1)d.lastElementChild.remove()
  const plan=buildSet(games),mates=trainingSet(games),picks=shortSet(games)
  const add=(id,label,total,fn)=>{
   if(!total)return
   const b=button('drillLink',label,()=>{d.close();fn()})
   b.dataset.action=id
   b.append(node('small','',typeof total==='number'?tr(total+' 题',total===1?'1 puzzle':total+' puzzles'):''),svg('m9 6 6 6-6 6'))
   d.append(b)
  }
  add('due',tr('到期复习','Due for review'),dueItems.length,()=>begin('due'))
  add('build',tr('练布局','Build a plan'),plan.length,()=>begin('build'))
  add('train',tr('练将杀','Practice mate'),mates.length,()=>begin('team'))
  add('short',tr('每局精选','Practice picks'),picks.length,()=>begin('picks'))
  add('own',tr('全部实战题','All positions'),own.length,()=>begin('own'))
  add('demo',tr('示例题','Examples'),true,()=>begin('demo'))
  const q=mates[0]
  if(q)add('solution',tr('看将杀示范','Watch a mate'),true,()=>visit(games.find(g=>g.errors.includes(q)),q,'solution'))
  d.showModal()
 }
}

