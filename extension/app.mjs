import {vaultStore,changeVault,refreshVault,sealMemo,openMemo} from './journal-db.mjs'
import {mountSyncConsent} from './sync-consent.mjs'
import {editResults} from './vault-model.mjs'
import {scopedKey,workspace,authorizeList,ambiguousPending} from './workspace.mjs'
import {importBook} from './library.mjs'
import {patternCopy} from './patterns-copy.mjs'
import {exchangeEvidence,exchangeText} from './exchange.mjs'
import {phaseLabel} from './phase.mjs'
import {accountMenu,localIntro,switchToAccount,noticeChanged,summaryText} from './book-ui.mjs'
import {buckets,boardAt} from './recap.mjs'
import {exampleRecords,showSampleBanner,welcome} from './try-games.mjs'
import {languageNames,detailed,tag} from './locale-settings.mjs'
import {mountBackup} from './transfer-ui.mjs'
import {lang, translate} from './language.mjs'
import {practiceMenu} from './recap.mjs'
import {quietUI,brief,sheet} from './quiet.mjs'
import {buildSet,live} from './build.mjs'
import {origin,planName,question,paintGoal,quizOptions,explain} from './build-view.mjs'
import {trainingSet,shortSet} from './training.mjs'
import {dueNow,dueQueue,dueBatch,noteReview,quickRound,freezeRound,saveRound,markRound,stepRound,scoreRound} from './round.mjs'
import {certify} from './finish.mjs'
import { en, tr, localizePage, statusMessage, pieceName, sideName, resultName } from './language.mjs'
import { setupSound, silence, playSound } from './sound.mjs'
import { archiveOrder, chronological, gameLabel, orderNote, ordinal } from './chronology.mjs'
import { mountPlans } from './plan-view.mjs'
import { questionTitle } from './english.mjs'
import {
  gameName,
  overview,
  journal,
  clearMate,
  attachPlayer,
  point,
  glide,
  shatter,
  lesson,
  referenceLesson,
  themeText,
  choice,
  tellMove,
} from './player.mjs'
import {localRecords,recordAttempt,Unreadable} from './records.mjs'
import {failureMessage,damagedText,settingsText} from './failures.mjs'

const notice = document.createElement('div')
notice.id = 'saveWarning'
notice.setAttribute('role','alert')
document.body.prepend(notice)
function warn(message, source='data') {
  notice.dataset.source=source
  notice.textContent=message
}
function recovered(source) {
  if (notice.dataset.source===source) notice.textContent=''
}
function preference(action) {
  try { action(); recovered('settings'); return true }
  catch { warn(settingsText(),'settings'); return false }
}
const sites = globalThis.qiSites
const trying=new URLSearchParams(location.search).get('examples')==='1'
const sample=trying ? (await import('./example-games.mjs')).default : null
const requestedSite=sites.select(location.search,vaultStore,navigator.language)
const site=trying?'pgn':requestedSite
const local=site==='pgn'
const slot=workspace(vaultStore,site)
const storageKey=name=>trying?'example.'+name:scopedKey(site,slot,name)
const accessKey='qh.'+site+'.accepted'
const autoKey='qh.'+site+'.auto09'
const international = site === 'global'
const siteName = international ? 'duolingo.com' : 'duolingo.cn'
if (!trying&&!localStorage.getItem('qh.site')) {
  preference(()=>localStorage.setItem('qh.site', sites.select('', vaultStore, navigator.language)))
}
if (!localStorage.getItem('qh.lang')) preference(()=>localStorage.setItem('qh.lang', lang))
localizePage()
setupSound(document.getElementById('sound'), tr, preference)
if (!trying&&!vaultStore.getItem(storageKey('archive'))) document.getElementById('guide').open = true
let viewing = false, openingReplay = null
function paintPlayback(fen, step, first, g) {
  if (first) black = g.side === 'b'
  game = new Chess(fen)
  marked = step ? [step.from, step.to] : []
  sel = null
  draw()
}
function usePlayback(yes) {
  plans?.close()
  cancelStudy()
  viewing = yes
  $('study').classList.toggle('playingView', yes)
  show('viewer', yes)
  show('tasks', !yes)
  show('transport', yes)
  show('again', !yes)
  if (!yes) {
    plan=null
    openingReplay=null
    player.leave()
    $('board').dataset.tone = 'actual'
  }
}
function sourceOf(q) {
  return batch?.games?.find((g) => q?.id?.startsWith(g.key + '/'))
}
function candidates(g) {
  return ['level-1','level-2','level-3'].includes(g.model) ? g.errors : []
}
import { Chess, samples, coords, notation, names, parsePgn, readResults } from './core.mjs'
import { piece } from './art.mjs'
const $ = (id) => document.getElementById(id)
const on = (id, fn) => ($(id).onclick = fn)
const show = (id, yes) => ($(id).hidden = !yes)
const txt = (id, t) => ($(id).textContent = translate(t))
const make = (tag, label) => {
  const a = document.createElement(tag)
  a.textContent = translate(label)
  return a
}
const records=localRecords(trying?exampleRecords(sample):vaultStore,storageKey,()=>warn(damagedText()))
const {read,get}=records
const editRecords=(fn,signal)=>trying?fn(records):changeVault(store=>fn(localRecords(store,storageKey)),signal)
const save=(key,value)=>editRecords(draft=>draft.save(key,value))
window.addEventListener('qh-error',()=>warn(damagedText()))
const changeOwn = (fn) => navigator.locks.request(storageKey('own'),fn)
let own = get('own', []),
  log = get('log', {}),
  list = [],
  cur,
  game,
  black,
  sel,
  marked = [],
  done,
  assisted,
  controller
let round=null
const visitedReviews=new Set()
const due = q=>dueNow(q,log)
function reviewPool(){
  // Plans have their own ids. Only derive this larger set for a user who has
  // practiced a plan. Example puzzles never enter the personal review queue.
  return Object.keys(log).some(id=>id.includes('/build/'))
    ? [...own,...buildSet(batch?.games||[])] : own
}
const files = 'abcdefgh'
const at = (i, b) => files[b ? 7 - (i % 8) : i % 8] + (b ? 1 + (i >> 3) : 8 - (i >> 3))
function draw() {
  const board = $('board')
  board.replaceChildren()
  const dest = sel ? game.moves({ square: sel, verbose: true }).map((m) => m.to) : []
  for (let i = 0; i < 64; i++) {
    const sq = at(i, black),
      p = game.get(sq),
      b = make('button', '')
    b.className = 'square ' + ((i + (i >> 3)) % 2 ? 'dark' : 'light')
    if (sq === sel || marked.includes(sq)) b.classList.add('lit')
    if (dest.includes(sq)) b.classList.add(p ? 'capture' : 'target')
    b.setAttribute(
      'aria-label',
      sq +
        (p
          ? en
            ? ' ' + translate(sideName(p.color) + ' ' + pieceName[p.type])
            : (p.color === 'w' ? ' 白' : ' 黑') + names[p.type]
          : ''),
    )
    if (p) b.innerHTML = piece(p.type, p.color === 'w')
    b.dataset.cell = sq
    b.onclick = () => pick(sq)
    b.disabled = viewing
    board.append(b)
  }
  if(!viewing&&plan&&!busy)paintGoal(plan,phase,solvedSquare,cue)
}
// Keep failed writes in this document until the next successful attempt.
const pendingAttempts=[]
async function record(success) {
  if(!round || markRound(round,cur,success))pendingAttempts.push({id:cur.id,success,now:Date.now()})
  return flushAttempts()
}
async function flushAttempts(){
  if(!pendingAttempts.length)return
  try {
    await navigator.locks.request(storageKey('log'),async()=>{
      if(!pendingAttempts.length)return
      const attempts=pendingAttempts.slice()
      const next=await editRecords(draft=>{
        const before=draft.read('log',{})
        const updated=attempts.reduce((result,a)=>recordAttempt(result,a.id,a.success,a.now),before)
        if(updated!==before)draft.save('log',updated)
        return updated
      })
      pendingAttempts.splice(0,attempts.length)
      log=next
      recovered('practice')
    })
    renderList()
    refreshProgress()
  } catch(e) {
    warn(e instanceof Unreadable ? damagedText() :
      tr('这次练习进度未保存，仍可继续。请检查浏览器空间和存储权限。',
        'This attempt was not saved. You can keep practicing. Check browser space and storage permissions.'),e instanceof Unreadable?'data':'practice')
  }
}
window.addEventListener('qh-data',({detail:e})=>{
  if(e.key!==storageKey('log') && e.key!==null)return
  log=get('log',{})
  renderList()
  refreshProgress()
})
let captureCue=null
function paintCapture(){
  if(!captureCue||viewing||done)return
  const mark=(sq,role)=>{
    const cell=$('board').querySelector('[data-cell="'+sq+'"]')
    if(!cell)return
    cell.dataset.exchange=role
    if(role!=='target')cell.classList.add('look')
  }
  mark(captureCue.move.to,'target')
  mark(captureCue.reply.from,'reply')
  if(captureCue.helper)mark(captureCue.helper.from,'helper')
}
function explainCapture(move){
  const cue=exchangeEvidence(move)
  if(!cue)return false
  feedback(tr('再试一次','Try again'),exchangeText(lang,cue),'bad')
  captureCue=cue
  paintCapture()
  return true
}
function feedback(title, note, type = '') {
  if(captureCue){
    captureCue=null
    for(const cell of $('board').querySelectorAll('[data-exchange]')){
      if(cell.dataset.exchange!=='target')cell.classList.remove('look')
      delete cell.dataset.exchange
    }
  }
  const e = $('feedback')
  e.className = 'training ' + type
  e.replaceChildren(make('b', title), make('div', note))
}
$('group').add(new Option(tr('练布局','Build a plan'),'build'))
$('group').add(new Option(tr('练将杀','Practice mate'),'team'))
$('group').add(new Option(tr('每局精选','Practice picks'),'picks'))
let plan=null,phase=0,solvedSquare='',cue=false,demonstrated=false
function buildPrompt(){
 const quiz=phase===plan.own.length
 const link=plan.links.at(-1)
 const ask=link.kind==='cover'?tr('谁在保护它？','Who protects it?'):link.kind==='attack'?tr('它们在一起瞄准谁？','What are they targeting?'):tr('它们共同看住了哪里？','Which square do they share?')
 const title=quiz?[ask,link.kind==='cover'?tr('点一下能接应金圈里那枚子的队友。','Tap a piece that guards the gold ring.'):link.kind==='attack'?tr('点一下两枚绿圈里的子共同攻击的目标。','Tap the enemy piece both attackers can reach.'):tr('点一下两枚绿圈里的子共同控制的空中心格。','Tap an empty central square both pieces control.')]:brief(plan,phase)
 feedback(...title)
 txt('answer',quiz?tr('揭晓','Reveal'):tr('示范一步','Show one move'))
 txt('turn',origin(cur)+tr(' · 推演',' · Example'))
 txt('summary',tr('从你实战里的局面出发，沿一条引擎路线练习。蓝色方框提示起点，蓝点提示落点。','Your position, one engine line. Hint marks the starting piece and destination in blue.'))
}
function markHelp(){
 if(!assisted)record(false)
 assisted=true
}
function buildQuiz(sq,reveal=false){
 if(done||busy)return
 const options=quizOptions(plan)
 if(!options.includes(sq)){
   markHelp()
   feedback(tr('再看看它的走法','Try another piece'),question(plan,phase))
   return
 }
 if(reveal)markHelp()
 done=true;solvedSquare=sq;cue=false
 if(!assisted)record(true)
 draw()
 feedback(tr('配合形成了','The pieces work together'),explain(plan,sq),'good')
 show('hint',false);show('answer',false);show('next',true)
 if(!reveal)playSound('correct')
}
function buildHint(){
 if(busy||done)return
 markHelp();sel=null;cue=true;draw()
 if(phase===plan.own.length){
   const a=quizOptions(plan)[0],p=game.get(a)
   feedback(tr('看看攻击路线','Trace the lines'),p?
     tr('留意'+names[p.type]+'能走到哪里。'+question(plan,phase),'Look at the '+pieceName[p.type]+'. '+question(plan,phase)):
     tr('先看棋盘正中的四格。'+question(plan,phase),'Look at the four central squares. '+question(plan,phase)))
 }else feedback(tr('从蓝框走到蓝点','Move from blue frame to dot'),question(plan,phase))
}
async function buildMove(uci,reveal){
 if(busy||done||!plan||viewing)return
 if(phase===plan.own.length)return buildQuiz(quizOptions(plan)[0],true)
 const fork=!phase&&cur.lines.find(x=>x.path[0]===uci)
 const switched=fork&&fork!==plan
 if(fork)plan=fork
 if(uci!==plan.path[phase*2]){
   const comparable=!phase&&cur.near.includes(uci)
   const idea=plan.links[Math.max(0,phase-1)],tried=choice(Chess,{fen:game.fen(),answer:uci})
   const sameGoal=tried.piece===plan.own[phase].piece&&
     ((idea.kind==='cover'&&plan.own[phase].to===idea.b)
       ? live(new Chess(tried.after),idea.a,tried.to,cur.side)
       : live(new Chess(tried.after),tried.to,idea.target,cur.side))
   if(sameGoal&&!tried.captured){
     sel=null;draw()
     feedback(tr('你也找到了接应点','You found the idea'),tr('这步也做到了局部目标，后续可能不同。用提示看看示例怎么接。','That meets the local goal. The continuation may differ. Hint shows the example route.'))
     return
   }
   const capture=game.get(uci.slice(2,4))?.color&&game.get(uci.slice(2,4)).color!==cur.side
   sel=null;draw()
   feedback(comparable?tr('这也是候选走法','Also an engine candidate'):tr('这是另一条路线','Another line'),
    (capture?tr('这一步能吃子。先试试不吃，让队友跟上来。','That takes a piece. For this plan, try building support first. '):tr('本题只演练一种思路。','Try this example plan. '))+question(plan,phase))
   if(!comparable)markHelp()
   return
 }
 if(reveal)markHelp()
 const token=++drillToken
 busy=true;cue=false;sel=null;marked=[];draw()
 $('study').classList.add('thinking')
 const pair=plan.steps.slice(phase*2,phase*2+2)
 for(const m of pair){
   studyMotion=glide(m,false)
   try{await Promise.all(studyMotion.map(a=>a.finished))}catch{return}
   if(token!==drillToken||viewing)return
   game=new Chess(m.after);marked=[m.from,m.to];draw()
   if(m.color===cur.side&&pair.length>1){
     const link=plan.links[Math.max(0,phase-1)]
     feedback(switched?tr('换条思路也可以','Another plan works'):tr('看看对方怎么应','Watch their reply'),
       !phase?tr('先站好位置，再找下一枚能跟上的子。','One piece is in place. Look for its partner.'):
       link.kind==='cover'?tr('队友有了保护。接下来谁能加入？','One teammate now has cover. Who can join in?'):tr('两枚子已经看住了同一个格子。','Both pieces now watch the same square.'))
     await new Promise(resolve=>setTimeout(resolve,750))
     if(token!==drillToken||viewing)return
   }
 }
 phase++;busy=false;marked=[]
 $('study').classList.remove('thinking','hinted')
 draw();buildPrompt()
}

let studyMotion = []
let turnLine=null, busy=false, drillToken=0
function resetLine(){
 drillToken++;busy=false
 turnLine=cur?.finish?.paths[0]?.slice()||null
}
async function practiceMove(uci,reveal){
 if(busy||done||!turnLine)return
 const path=turnLine[0]===uci?turnLine:certify(game.fen(),uci,(turnLine.length+1)/2)
 if(!path){
  if(!assisted)record(false)
  assisted=true;sel=null;draw();playSound('retry')
  feedback(tr('再看一眼','Look again'),uci===cur.played&&cur.capture?
    tr('实战里你也吃了它。先别急着拿子，找找谁能帮你封住王的去路。','You took this piece in the game. Who could help cut off the king instead?'):
    tr('这步不能保证在剩下的步数内将杀。替对手想一个办法，再试一次。','This does not force mate in the moves left. Look for their defense.'))
  return
 }
 busy=true
 $('study').classList.add('thinking')
 if(reveal&&!assisted){record(false);assisted=true}
 const token=++drillToken
 sel=null;marked=[];draw()
 for(const step of path.slice(0,2)){
  const m=choice(Chess,{fen:game.fen(),answer:step})
  studyMotion=glide(m,false)
  try{await Promise.all(studyMotion.map(a=>a.finished))}catch{return}
  if(token!==drillToken||viewing)return
  game=new Chess(m.after);marked=[m.from,m.to];draw()
  if(m.san.endsWith('#')){
   shatter(m,Chess);done=true;busy=false;$('study').classList.remove('thinking')
   if(!assisted)record(true)
   const guard=game.attackers(m.to,m.color)[0]
   if(guard)point(guard)
   feedback(tr('将杀！','Checkmate!'),guard?
    tr('留意圈出的'+names[game.get(guard).type]+'，它保护着最后落子的格子。','The highlighted '+pieceName[game.get(guard).type]+' guards the final square.'):
    tr('你封住了最后的退路。对手也无法挡住或吃掉将军的棋子。','No escape, block or capture can save the king.'),'good')
   show('hint',false);show('answer',false);show('next',true);return
  }
  if(m.color===cur.side){
    feedback(tr('看看对方怎么应','Watch their reply'),tellMove(m,cur.side))
    await new Promise(r=>setTimeout(r,480))
    if(token!==drillToken||viewing)return
  }
 }
 $('study').classList.remove('hinted','thinking')
 turnLine=path.slice(2);busy=false
 feedback(tr('轮到你了','Your turn'),tr('对方已经回应。还剩 '+((turnLine.length+1)/2)+' 步，哪枚子能跟上？','They replied. Moves left: '+((turnLine.length+1)/2)+'. Who can follow up?'))
}

function cancelStudy() {
  drillToken++;busy=false
  $('study').classList.remove('thinking')
  silence()
  clearMate()
  for (const a of studyMotion) a.cancel()
  studyMotion = []
}
async function finish(uci, reveal) {
  if (done || viewing || !cur) return
  demonstrated=reveal
  const q = cur,
    m = choice(Chess, q, uci)
  done = true
  sel = null
  marked = []
  draw()
  $('board').dataset.tone = 'reference'
  $('coach').dataset.tone = 'reference'
  const reference=uci===q.answer?referenceLesson(Chess,q):null
  feedback(
    reveal ? tr('看看这一步', 'Look at this move') : tr('走对了', 'Correct'),
    reference ? reference.answer : tr('对方的王无路可逃了！', 'Checkmate!'),
    'good',
  )
  if (!assisted) record(!reveal)
  show('hint', false)
  show('answer', false)
  show('next', true)
  studyMotion = glide(m, false)
  try {
    await Promise.all(studyMotion.map((a) => a.finished))
  } catch {
    return
  }
  if (viewing || cur !== q || !done) return
  studyMotion = []
  game = new Chess(m.after)
  marked = [m.from, m.to]
  draw()
  shatter(m, Chess)
  if (!reveal) playSound('correct', m.san.endsWith('#') ? .65 : .16)
  if(reference?.guard)point(reference.guard)
  $('board')
    .querySelector('[data-cell="' + m.to + '"]')
    .classList.add('arrived')
}
function pick(sq) {
  if (viewing || done || !cur || busy) return
  if(plan&&phase===plan.own.length)return buildQuiz(sq)
  if (game.get(sq)?.color === cur.side) {
    sel = sel === sq ? null : sq
    draw()
    paintCapture()
    return
  }
  if (!sel) return
  let valid = game.moves({ square: sel, verbose: true }).filter((m) => m.to === sq)
  if (!valid.length) {
    playSound('retry')
    feedback(
      tr('这一步不符合棋规', 'Illegal move'),
      tr('可走的位置已用圆点或圆圈标出。', 'Dots and rings mark legal destinations.'),
    )
    return
  }
  if (valid.length > 1) {
    const c = en
      ? { q: 'q', r: 'r', b: 'b', n: 'n' }[
          prompt(translate('Promote to queen (q), rook (r), bishop (b) or knight (n)?'), 'q')?.toLowerCase()
        ]
      : { 后: 'q', 车: 'r', 象: 'b', 马: 'n' }[prompt('兵走到底了，想换成后、车、象还是马？', '后')]
    valid = valid.filter((m) => m.promotion === c)
    if (!valid.length) return
  }
  const move = valid[0],
    uci = coords(move)
  if(plan)return buildMove(uci,false)
  if(turnLine)return practiceMove(uci,false)
  if (uci === cur.answer || move.san.endsWith('#')) return finish(uci, false)
  playSound('retry')
  if (!assisted) record(false)
  assisted = true
  sel = null
  draw()
  if(explainCapture(move))return
  feedback(
    tr('再试一次', 'Try again'),
    uci === cur.played
      ? tr('这和原对局的走法一样。试着换个思路。', 'That was your original move. Look for an alternative.')
      : tr('这步可以走。再找找看，还有别的办法吗？', 'That move is legal. Can you find another option?'),
    'bad',
  )
}
function reset() {
  if (!cur) return
  cancelStudy()
  $('board').dataset.tone = 'actual'
  $('coach').dataset.tone = 'actual'
  resetLine()
  $('study').classList.remove('hinted','thinking')
  plan=cur.route||null;phase=0;solvedSquare='';cue=false;demonstrated=false
  game = new Chess(cur.fen)
  done = false
  assisted = false
  sel = null
  marked = []
  txt('turn', cur.side === 'w' ? tr('你走白棋', 'White to move') : tr('你走黑棋', 'Black to move'))
  $('turn').className = cur.side
  txt('sequence', tr('第 ', 'Puzzle ') + (list.indexOf(cur) + 1) + ' / ' + list.length + tr(' 题', ''))
  $('study').dataset.round=round ? String(list.indexOf(cur)+1) : ''
  $('study').dataset.roundSize=round ? String(list.length) : ''
  txt('answer',turnLine?tr('示范一步','Show one move'):tr('看答案','Show answer'))
  if(!plan)feedback(
    cur.band ? questionTitle(cur) : themeText(cur.theme || cur.title),
    lesson(Chess, cur).tip,
  )
  show('hint', true)
  show('answer', true)
  show('next', false)
  draw()
  renderList()
  if(plan)buildPrompt()
}
function openQ(q) {
  cancelStudy()
  $('study').classList.remove('hinted','thinking')
  $('queue').open = false
  show('again', !!q)
  for (const id of ['solo', 'seeGame']) show(id, !!q)
  cur = q
  black = q?.side === 'b'
  for (const id of ['solo', 'seeGame']) show(id, !!sourceOf(cur))
  if(q?.route)show('solo',false)
  if (q) {
    reset()
    return
  }
  plan=null
  $('study').dataset.round=''
  $('study').dataset.roundSize=''
  if($('group').value==='due'){
    $('board').replaceChildren(make('strong',tr('暂无到期题','Nothing due')))
    feedback(tr('这会儿没有到期题','No puzzles are due right now.'),'')
    for (const id of ['turn','origin','sequence','progress']) txt(id,'')
    for (const id of ['hint','answer','next']) show(id,false)
    renderList()
    return
  }
  $('board').replaceChildren(make('strong', tr('暂无练习题', 'No puzzles here yet')))
  for (const id of ['turn', 'origin', 'sequence', 'progress']) txt(id, '')
  for (const id of ['hint', 'answer', 'next']) show(id, false)
  feedback(
    tr('可以先练示例题', 'Try the examples'),
    tr(
      '在「我的总结」同步棋局后，引擎会筛选练习题。',
      'Sync from Review or import a PGN to generate puzzles.',
    ),
  )
  renderList()
}
function group(kind,saved) {
  const shortReview=kind==='due3'
  if(shortReview)kind='due'
  const selector=$('group')
  round=null
  selector.querySelector('[data-topic]')?.remove()
  if(/^topic3?:/.test(kind)){
    const [mode,key,phase='all']=kind.split(':')
    const row=buckets(batch?.games||[],candidates,phase)[1].rows.find(r=>r.key===key)
    if(row){
      const option=new Option((phase==='all'?'':phaseLabel(phase)+' · ')+row.label,kind)
      option.dataset.topic=row.key
      selector.add(option)
      selector.value=kind
      const pool=row.cases.map(item=>item.q)
      round=freezeRound(mode==='topic3'?quickRound(row.cases,log):pool,saved,pool)
      list=round.list
      openQ(list[0])
      return
    }
    dashboard()
    return
  }
  $('group').value = kind
  if(kind==='due'){
    const pool=reviewPool()
    const queue=dueQueue(pool,log)
    const dueIds=new Set(queue.map(q=>q.id))
    for(const id of visitedReviews)if(!dueIds.has(id))visitedReviews.delete(id)
    const batchItems=shortReview?dueBatch(queue,visitedReviews,q=>sourceOf(q)?.key):queue
    round=freezeRound(batchItems,saved,pool)
    list=round.list
  }else list = kind==='build' ? buildSet(batch?.games||[]) : kind === 'picks' ? shortSet(batch?.games||[]) : kind === 'team' ? trainingSet(batch?.games||[]) : kind === 'demo' ? samples : own
  openQ(list[0])
}
function renderList() {
  const box = $('items')
  box.replaceChildren()
  txt(
    'progress',
    list.length
      ? list.filter((q) => log[q.id]?.streak).length + tr(' 题已独立答对', ' solved without help')
      : '',
  )
  for (const [i, q] of list.entries()) {
    const b = make('button', '')
    b.className = q === cur ? 'current' : ''
    const number = q.band && q.idx !== '导入' ? ordinal(sourceOf(q), batch?.games || []) : null
    const state = log[q.id],
      symbol = state?.streak ? '✓' : state ? '↺' : String(i + 1)
    b.append(
      make('span', symbol),
      make(
        'b',
        q.route ? origin(q)+' · '+planName(q.route.links[0]) : q.band
          ? (en
              ? (number ? 'Game ' + number : 'PGN') + ' · Move ' + q.num
              : (number ? '第 ' + number + ' 局' : 'PGN') + ' · ' + q.num + ' 回合') +
              ' · ' +
              questionTitle(q)
          : themeText(q.theme || q.title),
      ),
      make(
        'small',
        state?.streak
          ? tr('已答对', 'Solved')
          : state
            ? tr('待巩固', 'Review')
            : q.side === 'w'
              ? tr('白方', 'White')
              : tr('黑方', 'Black'),
      ),
    )
    b.onclick = () => openQ(q)
    box.append(b)
  }
  const themes = {}
  for (const q of own) themes[q.theme] = (themes[q.theme] || 0) + 1
  if (en) {
    txt(
      'summary',
      own.length
        ? 'Personal set · ' +
            Object.entries(themes)
              .map(([t, n]) => themeText(t) + ' × ' + n)
              .join(', ') +
            '. Solve without hints to review after 1, 3, 7 and 14 days.'
        : 'Sync a game or import a PGN to practice your own positions.',
    )
  } else {
    txt(
      'summary',
      own.length
        ? '个人题库 · ' +
            Object.entries(themes)
              .map(([t, n]) => themeText(t) + ' ' + n + ' 题')
              .join('，') +
            '。独立答对后间隔 1、3、7、14 天复习。'
        : '在「我的总结」里同步棋局后，这里会出现你的个人练习题。',
    )
  }
}
on('hint', () => {
  if (!cur || done || busy) return
  $('study').classList.add('hinted')
  if(plan)return buildHint()
  if (!assisted) record(false)
  assisted = true
  sel = null
  draw()
  if(turnLine){point(turnLine[0].slice(0,2));feedback(tr('给你一个提示','Hint'),tr('试着动一动圈起来的棋子。','Try the highlighted piece.'));return}
  point(cur.answer.slice(0, 2))
  feedback(tr('给你一个提示', 'Hint'), lesson(Chess, cur).hint)
})
on('answer', () => plan?buildMove(plan.path[phase*2],true):turnLine?practiceMove(turnLine[0],true):finish(cur.answer,true))
on('again', reset)
function previousPuzzle(){
  if(!round||busy||viewing)return
  const prior=stepRound(round,cur,-1)
  if(prior)openQ(prior)
}
function finishRound(){
  const dialog=sheet('roundEnd',tr('本轮结束','Round complete'))
  // A due queue may mix unrelated mistakes. Only a selected topic has a shared cue.
  const topic=$('group').selectedOptions[0]?.dataset.topic
  if(topic){
    const cue=make('p',patternCopy(lang).tip(topic))
    cue.id='roundCue'
    dialog.append(cue)
    dialog.setAttribute('aria-describedby',cue.id)
  }
  const {independent,help,skipped}=scoreRound(round)
  const report=make('dl','')
  const line=(label,count)=>{
    report.append(make('dt',label),make('dd',String(count)))
  }
  line(tr('独立答对','Solved without help'),independent+' / '+list.length)
  if(help)line(tr('待巩固','Needs practice'),help)
  if(skipped)line(tr('跳过','Skipped'),skipped)
  const back=make('button',tr('回到总结','Back to review'))
  back.id='roundReview'
  back.onclick=()=>{dialog.close();$('review').click()}
  const again=make('button',tr('重做本轮','Repeat round'))
  again.id='roundRepeat'
  again.onclick=()=>{
    dialog.close()
    round=freezeRound(list)
    list=round.list
    openQ(list[0])
  }
  dialog.append(report,back,again)
  dialog.onclose=()=>dialog.remove()
  dialog.showModal()
  back.focus()
}
on('next', () => {
  if(!cur||viewing||busy)return
  if(!round)return openQ(list[(list.indexOf(cur) + 1) % list.length])
  if($('group').value==='due')noteReview(visitedReviews,cur)
  const next=stepRound(round,cur,1)
  if(next)openQ(next)
  else finishRound()
})
$('group').onchange = () => group($('group').value)
function tab(history) {
  usePlayback(false)
  $('watch').classList.remove('on')
  show('cloud', false)
  $('review').classList.remove('on')
  show('study', !history)
  show('records', history)
  $('history').classList.toggle('on', history)
  $('practice').classList.toggle('on', !history)
  if(!history)window.scrollTo(0,0)
  if (!history) return
  const row = get('results', ''),
    box = $('overview')
  box.replaceChildren()
  if (!row) {
    box.append(make('p', '还没有战绩，先录入一组对战记录。'))
    return
  }
  const counts = ['赢', '输', '和'].map((c) => row.split(c).length - 1)
  box.append(make('h2', row.length + ' 局　' + counts[0] + ' 胜　' + counts[1] + ' 负　' + counts[2] + ' 和'))
  const strip = make('div', '')
  strip.className = 'strip'
  Array.from(row).forEach((v, i) => {
    const s = make('span', v)
    s.className = 'res' + v
    s.title = '列表第 ' + (i + 1) + ' 局'
    strip.append(s)
  })
  box.append(
    strip,
    make(
      'p',
      '胜率 ' + ((100 * counts[0]) / row.length).toFixed(1) + '%　·　按录入顺序排列，仅统计选中的记录。',
    ),
  )
}

on('history', () => tab(true))
on('goStudy', () => tab(false))
let stats = false
function count() {
  const s = readResults($('results').value)
  txt('count', '识别到 ' + s.length + ' 局')
  $('save').disabled = !s.length || s.length > 500
}
let fileVersion = 0, demoInput = false, resultsBase=null
function allowInput(yes) {
  for(const id of ['pgn','pgnFile','testPgn','side','save']) $(id).disabled = !yes
}
function abandonImport() {
  demoInput = false
  fileVersion++
  controller?.abort()
  controller = null
}
function modal(isStats, rows = '') {
  abandonImport()
  allowInput(true)
  player.stop()
  stats = isStats
  if(stats)resultsBase=vaultStore.getItem(storageKey('results'))
  $('results').disabled=false
  txt('modalTitle', stats ? '录入战绩' : tr('导入棋谱', 'Import PGN'))
  txt('status', '')
  for (const id of ['sideLine', 'pgnPanel', 'testPgn']) show(id, !stats)
  show('resultsPanel', stats)
  $('results').value = rows
  $('pgn').value = ''
  $('pgnFile').value = ''
  txt('save', stats ? '保存战绩' : tr('分析棋谱', 'Analyze'))
  $('save').disabled = false
  if (stats) count()
  $('modal').showModal()
}
on('edit', () => modal(true, get('results', '')))
on('add', () => modal(false))
on('close', () => { abandonImport(); $('modal').close() })
$('modal').oncancel = abandonImport
$('modal').onclose = () => { if (!$('modal').open) abandonImport() }
$('pgn').oninput = () => {
  demoInput = false
  fileVersion++
  $('pgnFile').value = ''
  $('save').disabled = false
  txt('status','')
}
$('results').oninput = count
const testLine = '1. f3 e5 2. g4 Qh4# 0-1'
on('testPgn', () => {
  $('pgn').oninput()
  demoInput = true
  $('pgn').value = testLine
  $('side').value = 'w'
  txt('status', tr('自编测试局。生成的题只放在示例题中。', 'Example game. Puzzles go into Examples.'))
})
$('pgnFile').onchange = async (e) => {
  const f = e.target.files[0]
  demoInput = false
  const version = ++fileVersion
  const current = () => version===fileVersion && $('modal').open
  $('pgn').value = ''
  $('save').disabled = true
  if (!f) return txt('status',tr('请选择或粘贴一局棋谱。','Choose or paste one game.'))
  if (f.size > 1024*1024) {
    txt('status',tr('文件超过 1 MB，未导入。','Choose a file up to 1 MB.'))
    $('pgnFile').value = ''
    return
  }
  txt('status',tr('正在读取文件…','Reading file…'))
  try {
    const text = await f.text()
    if (!current()) return
    $('pgn').value = text
    $('save').disabled = false
    txt('status','')
  } catch {
    if (!current()) return
    $('pgnFile').value = ''
    txt('status',tr('未能读取文件。请重新选择，或粘贴棋谱。','File could not be read. Choose it again or paste the PGN.'))
  }
}
on('save', async () => {
  if (trying || controller || $('save').disabled) return
  const ctl = new AbortController()
  controller = ctl
  try {
    allowInput(false)
    if(stats){
      $('results').disabled=true
      const next=readResults($('results').value),baseline=resultsBase
      await changeVault(store=>editResults(store,storageKey('results'),baseline,next),ctl.signal)
      if(controller!==ctl||ctl.signal.aborted)return
      tab(true)
      $('modal').close()
      return
    }
    const pgn = $('pgn').value.trim(),
      test = demoInput && pgn === testLine
    if (!pgn) return txt('status',tr('请先选择文件，或粘贴一局 PGN。','Choose a file or paste one PGN game first.'))
    if(!test){
      const report=await importBook({store:vaultStore,publish:changeVault,refresh:refreshVault,raw:pgn,side:$('side').value,signal:ctl.signal,
        progress:s=>{if(controller===ctl)txt('status',statusMessage(s))}})
      if(controller!==ctl||ctl.signal.aborted)return
      const result=summaryText(report)
      if(!report.added&&!report.updated){txt('status',result);return}
      // A failure saving a preference must not suggest the committed games were lost.
      const receipt=await sealMemo(result).catch(()=>null)
      if(controller!==ctl||ctl.signal.aborted)return
      preference(()=>localStorage.setItem('qh.site','pgn'))
      if(receipt)preference(()=>sessionStorage.setItem('qh.imported09',receipt))
      history.replaceState(null,'','index.html?site=pgn#imported')
      location.reload()
      return
    }
    const moves = parsePgn(pgn),
      side = $('side').value,
      end = new Chess(moves.at(-1).after)
    if (moves[0].before !== new Chess().fen()) throw Error('本版支持从标准初始局面开始的完整棋谱。')
    const g = {
      key: 'pgn',
      idx: 1,
      side,
      moves: moves.map(coords),
      result: end.isCheckmate() ? (end.turn() === side ? '输' : '赢') : '和',
    }
    const past = (batch?.games || [])
      .filter((x) => x.raw12 && x.moves.join() !== g.moves.join())
      .map((x) => ({ ...x }))
    await analyze(
      [...past, g],
      (s) => {if (controller===ctl) txt('status', statusMessage(s))},
      ctl.signal,
      () => {},
    )
    const result = g.errors.map((q) => ({
      ...q,
      source: '导入棋谱',
      idx: '导入',
      id: q.id.slice(4),
    }))

    if (ctl.signal.aborted || !$('modal').open || controller!==ctl) return
    if (!result.length) {
      txt(
        'status',
        tr(
          '本次未找到满足筛选条件的明显失误，不代表没有问题。',
          'No moves met the practice threshold. Other improvements may still be possible.',
        ),
      )
      return
    }
    for (const q of result) {
      q.id = 'test.' + q.id
      q.source = '测试棋谱'
    }
    const unique = result.filter((q) => !samples.some((v) => v.id === q.id))
    samples.unshift(...unique)
    group('demo')
    openQ(samples.find((q) => q.id === result[0].id))
    tab(false)
    $('modal').close()
  } catch (e) {
    if (controller===ctl && !ctl.signal.aborted) txt('status', stats&&e.message==='changed'
      ?tr('其他窗口已更新战绩。请保留当前输入，重新打开战绩后再修改。','Results changed in another window. Copy your edits and reopen the editor.')
      :failureMessage(e,true))
  } finally {
    if (controller === ctl) {
      $('results').disabled=false
      allowInput(true)
      if(stats)count()
      controller = null
    }
  }
})
function selectedResults() {
  if (!trying && location.hash.startsWith('#results=')) {
    const row = new URLSearchParams(location.hash.slice(1)).get('results')
    history.replaceState(null, '', location.pathname + '?site=' + site)
    tab(true)
    modal(true, readResults(row))
  }
}
window.addEventListener('qh-data', ({detail:e}) => {
  if (e.key === storageKey('results') && !$('records').hidden) tab(true)
})

import { replay, tally, collect, analyze, incompleteList } from './sync.mjs'
let batch = get('archive', null),
  running = null
const dashboard = () => {
  usePlayback(false)
  $('watch').classList.remove('on')
  show('study', false)
  show('records', false)
  show('cloud', true)
  $('review').classList.add('on')
  $('practice').classList.remove('on')
  renderReport()
  window.scrollTo(0,0)
}
function latestGame(games) {
  const host = $('verifiedLatest'),
    g = games[0]
  host.replaceChildren()
  host.hidden = !g
  if (!g) return
  const b = replay(g),
    moves = b.history({ verbose: true }),
    last = moves.at(-1),
    facts = make('div', '')
  const order = archiveOrder(games, local)
  const byDate = chronological(order)
  const intro = gameName(g, games, order)
  // The initial dashboard is rendered before quietUI creates the disclosure.
  host.dataset.caption = byDate ? tr('最近一局', 'Latest game')
    : (en ? tr('回看', 'Replay') + ' · ' : '回看') + gameLabel(g, games, order)
  if ($('recentTitle')) $('recentTitle').textContent = host.dataset.caption
  $('study').querySelector('.source').textContent = byDate
    ? tr('棋回精选和建议来自本机分析。对局从新到旧排列，最上面是最新一局。', 'Highlights and suggestions are generated locally. Newest games appear first.')
    : tr('亮点和建议在本机生成。', 'Highlights and suggestions are generated locally.')
  const numbering = byDate
    ? tr('本机存档从最早一局开始编号，最新一局排在最前。', 'Numbered oldest to newest, shown newest first.')
    : orderNote(order)
  const end = b.isCheckmate()
    ? tellMove(last, g.side)
    : g.result==='?'?tr('棋谱没有注明结果。','Unknown'):b.isStalemate()
      ? tr('终局为逼和。', 'Stalemate.')
      : tr(
          '胜负来自对局详情，棋盘上未出现将杀或逼和。',
          'Result from the match record. No mate or stalemate on the board.',
        )
  facts.append(
    make('strong', intro),
    make('small', [end, numbering].filter(Boolean).join(en ? ' ' : '　')),
  )
  const buttons = make('div', '')
  buttons.id = 'verifiedActions'
  for (const [label, action] of [
    [byDate ? tr('看最新一局', 'Watch latest game') : tr('看整局', 'Full game'), 'whole'],
    [
      b.isCheckmate() ? tr('看最后的将杀', 'Watch checkmate') : tr('看结尾', 'Watch ending'),
      { range: true, start: Math.max(0, moves.length - 3), stop: moves.length },
    ],
  ]) {
    const button = make('button', label)
    button.onclick = () => player.visit(g, null, action)
    buttons.append(button)
  }
  host.append(facts, buttons)
}

let chosenKey = null
function selectGame(g) {
  chosenKey = g?.key || null
}
function selectedGame() {
  return batch?.games?.find((g) => g.key === chosenKey) || batch?.games?.[0]
}
let progressTimer, progressDirty=false
function refreshProgress(){
  progressDirty=true
  if(document.hidden||running||$('cloud').hidden||$('archive').hidden)return
  const journalVisible=!$('perGamePanel').hidden
  // A pending write can finish after the player returns and moves to another control.
  // Restore the control focused NOW, never a saved reference to the launch button.
  const panel=$('overviewPanel'),current=document.activeElement
  const roles=['.quickDrill','.practiceAll','.miniAction.trainTopic','.dueLink',
    '.statPick','.phasePick','.barPick','.openingFact > summary','.openingFact .demoToggle > summary',
    '.openingFact .demoOptions button','.openingExample .textAction',
    '.openingExample .caseArrow','.openingExample .caseBoard','.caseArrow','.caseBoard','.miniAction']
  const role=!journalVisible&&panel.contains(current)&&roles.find(css=>current.matches(css))
  const position=role&&Array.from(panel.querySelectorAll(role)).indexOf(current)
  renderReport()
  if(journalVisible)$('gameTab').click()
  else if(role)focusSummaryControl(panel.querySelectorAll(role)[position])
}
function begin(kind){
  if(running||controller)return
  tab(false)
  group(kind)
}
function renderReport() {
  progressDirty=false
  clearTimeout(progressTimer)
  const box = $('report'),
    archive = $('archive')
  box.replaceChildren()
  archive.hidden = true
  const games = batch?.games || [],
    analyzed = games.filter((g) => g.model === 'level-3')
  latestGame(games)
  $('cloud').classList.toggle('hasGames',!!games.length)
  show('resume', !running && (!!get('levelProgress', null) || analyzed.length < games.length))
  show('cancel', !!running)
  show(
    'goBook',
    analyzed.some((g) => g.errors.length),
  )
  $('watch').disabled = !games.length
  if (!batch) return
  if (!games.length || analyzed.length < games.length)
    box.append(
      make(
        'p',
        en
          ? 'Analyzed ' + analyzed.length + ' / ' + games.length
          : '共 ' + games.length + ' 局，已分析 ' + analyzed.length + ' 局',
      ),
    )
  if (batch.skips.length)
    box.append(
      make(
        'p',
        en
          ? 'Skipped positions in download (newest first) · ' + batch.skips.map(([i, t]) => i + ' ' + statusMessage(t)).join(', ')
          : '未纳入的下载位置（从新到旧）　' + batch.skips.map(([i, t]) => '第 ' + i + ' 项 ' + t).join('，'),
      ),
    )
  if (!games.length) return
  archive.hidden = false
  const entries = candidates
  let ready = false
  const prepare = () => {
    if (ready && $('journal').dataset.game === String(selectedGame()?.idx)) return
    ready = true
    journal({
      host: $('journal'),
      local,
      games,
      entries,
      replay,
      Chess,
      coords,
      visit: (g, q, action) => action === 'net' ? plans.open({key:g.key}) : player.visit(g,q,action),
      selectGame,
      focus: selectedGame()?.idx,
    })
  }
  const pool=reviewPool(), now=Date.now()
  let next=Infinity
  for(const q of pool){
    const when=log[q.id]?.due
    if(when>now && when<next)next=when
  }
  if(Number.isFinite(next))progressTimer=setTimeout(refreshProgress,Math.min(next-now+1,2147483647))
  overview({ games, entries, replay, Chess, coords, piece, prepare,
    visit:(g,q,action)=>{
      openingReplay=action==='opening'?g.key:null
      player.visit(g,q,action)
    },
    local,log,dueItems:dueQueue(pool,log,now),begin,
    train:(key,phase='all')=>begin('topic:'+key+(phase==='all'?'':':'+phase)) })
}
let reportChanged = false
function checkpoint(complete) {
  const snapshot = batch
  const ctl = running
  ctl.signal.throwIfAborted()
  if (!complete) {
    return changeVault(store=>{
      ctl.signal.throwIfAborted()
      localRecords(store,storageKey).save('levelProgress',snapshot)
      store.removeItem(storageKey('pending'))
    },ctl.signal)
  }
  return changeOwn(async()=>{
    const next=await editRecords(draft=>{
      ctl.signal.throwIfAborted()
      const imported = draft.read('own', []).filter(q=>!q.source.startsWith('实战 · '))
      const combined = [...snapshot.games.flatMap(g=>candidates(g)), ...imported]
      draft.commit(snapshot, combined)
      return combined
    },ctl.signal)
    own = next
    reportChanged = true
  })
}
const tell = (t) => {
  $('message').classList.remove('resting')
  txt('message', t)
  document.title = tr('棋回 · 国际象棋复盘', 'QiHui · Chess review')
}
$('site').value = site
$('site').onchange = () => {
  const next = $('site').value
  if (running || (next!=='pgn'&&!Object.hasOwn(sites.urls, next)) || next === site) return
  if (!preference(()=>localStorage.setItem('qh.site',next))) { $('site').value=site; return }
  location.replace('index.html?site=' + next)
}
if(!local)$('historyLink').href = sites.urls[site]
mountSyncConsent(site,lang)
const canSync=()=>!local&&localStorage.getItem(accessKey)==='true'
function updateControls() {
  document.querySelectorAll('.trainTopic').forEach(button=>button.disabled=!!running)
  const allowed = canSync()
  $('allowGlobal').checked = allowed
  $('site').disabled = $('add').disabled = !!running
  if($('notebook'))$('notebook').disabled=!!running
  $('allowGlobal').disabled = !!running
  $('pull').disabled=!!running
  $('refreshAll').disabled=!!running||!allowed
  $('autoRefresh').disabled = !allowed
  $('autoRefresh').checked = allowed && localStorage.getItem(autoKey)==='true'
}
$('allowGlobal').onchange = () => {
  if (local || running) return
  if(!preference(()=>{
    if (!$('allowGlobal').checked) localStorage.removeItem(autoKey)
    localStorage.setItem(accessKey,String($('allowGlobal').checked))
  })) { updateControls(); return }
  updateControls()
  tell(
    canSync()
      ? tr('已开启手动检查。', 'Ready to check for games.')
      : tr(
          '同步已关闭，已有记录仍保存在本机。',
          'Sync is off. Your saved games remain on this device.',
        ),
  )
}
window.addEventListener('storage', (e) => {
  if (e.key === accessKey || e.key === autoKey || e.key === null) {
    if (!canSync() && running) running.abort()
    updateControls()
  }
})
updateControls()
if ($('autoRefresh').checked)
  txt(
    'message',
    tr(
      '打开棋回时自动检查新对局。讲解由棋回在本机生成。',
      'Checks for new games when opened. Coaching is generated locally.',
    ),
  )
$('autoRefresh').onchange = () => {
  const enabled = canSync() && $('autoRefresh').checked
  if(!preference(()=>{
    if(enabled) localStorage.setItem('qh.site',site)
    localStorage.setItem(autoKey,String(enabled))
  })) {updateControls(); return}
  tell(
    enabled
      ? tr('下次打开棋回时会检查新对局。', 'QiHui will check for games next time you open it.')
      : tr('已关闭自动检查。', 'Automatic checks are off.'),
  )
}
on('refreshAll', () => pull(null, false, true))
async function pull(tabId, onlyAnalysis = false, full = false) {
  if (trying || running || controller || (!onlyAnalysis && !canSync())) return
  return navigator.locks.request(storageKey('refresh'), { ifAvailable: true }, async (lock) => {
    if (!lock)
      return tell(
        tr(
          '另一个棋回窗口正在同步，仍可使用现有记录。',
          'Another QiHui window is syncing. Your saved games remain available.',
        ),
      )
    await refresh(tabId, onlyAnalysis, full)
  })
}
function syncSummary(games, reused, analyzed) {
  const done = games.filter((g) => Array.isArray(g.errors)).length
  const head = chronological(archiveOrder(games, local)) ? games[0] : null
  if (en)
    return (
      games.length +
      (games.length === 1 ? ' game · Reused ' : ' games · Reused ') +
      reused +
      ' · Analyzed ' +
      analyzed +
      ' · Skipped ' +
      batch.skips.length +
      (head ? ' · Latest · ' + sideName(head.side) + ' · ' + resultName(head.result) : '')
    )
  const detail = head
    ? ' · 最新一局执' + (head.side === 'b' ? '黑' : '白') + head.result + ' ' + head.moves.length + '个半回合'
    : ''
  const skipped = batch.skips.length ? ' · 跳过' + batch.skips.length : ''
  return (
    '共' +
    games.length +
    '局 · 复用' +
    reused +
    ' · 本次分析' +
    analyzed +
    ' · 已完成' +
    done +
    skipped +
    detail +
    ' · 合计' +
    games.reduce((n, g) => n + g.moves.length, 0) +
    '个半回合'
  )
}
// Chrome messages have no cancel method. Release this tab's lock now and
// ignore late replies. The history page can finish its pending read separately.
function waitForReader(request, signal) {
  return new Promise((resolve,reject)=>{
    const cancel = ()=>reject(signal.reason)
    if (signal.aborted) cancel()
    else signal.addEventListener('abort',cancel,{once:true})
    request.then(resolve,reject).finally(()=>signal.removeEventListener('abort',cancel))
  })
}
async function refresh(tabId, onlyAnalysis, full) {
  if (running) return
  let saved
  try {
    await refreshVault()
    if(!onlyAnalysis&&!canSync())return
    saved = read('archive',null)
    const pending = read('levelProgress',null)
    if(ambiguousPending(vaultStore,site,slot,saved,pending)){
      batch=saved
      if(onlyAnalysis)return tell(tr('上次分析和存档的账号无法核对，两份记录都已保留。请先备份并核对账号。','Unverified account. Both records were kept. Back up before checking the account.'))
    } else
    // Never let an older incomplete checkpoint bypass the list check.
    if (pending && incompleteList(pending)) {
      batch = saved
      if (onlyAnalysis) return tell(tr('上次的对局列表不完整，原记录仍在。请点「检查新对局」重新读取。',
        'The previous game list was incomplete. Saved games were kept. Select Check for games to start again.'))
    } else batch = pending ?? saved
    own = read('own',[])
  } catch(e) { batch = saved ?? null; tell(failureMessage(e)); return }
  if (onlyAnalysis && !batch?.games.length) return
  const ctl = new AbortController()
  running = ctl
  updateControls()
  $('language').disabled = true
  show('cancel', true)
  show('resume', false)
  reportChanged = false
  try {
    if (!onlyAnalysis) {
      if (!canSync()) return
      tell(tr('正在连接 ', 'Connecting to ') + siteName + '…')
      if (!tabId) {
        // Do not reuse a history tab left open under another account.
        const t = await chrome.tabs.create({ url: sites.urls[site], active: false })
        tabId = t.id
      }
      const send = async (msg) => {
        let res
        for (let i = 0; i < 150; i++) {
          ctl.signal.throwIfAborted()
          if (!canSync()) throw Error(tr('同步已关闭。', 'Sync is off.'))
          try {
            res = await waitForReader(chrome.tabs.sendMessage(tabId, { ...msg, site }, { frameId: 0 }),ctl.signal)
            break
          } catch {
            ctl.signal.throwIfAborted()
            if (msg.type !== 'list') break
            if (i % 10 === 9)
              tell(
                en
                  ? 'Waiting for match history…'
                  : '等待 ' + siteName + ' 对战记录页加载 · ' + Math.round((i + 1) / 2) + ' 秒',
              )
            await new Promise((r) => setTimeout(r, 500))
          }
        }
        if (!res) throw Error('无法连接对战记录，请在同一浏览器登录后重新同步。')
        if (res.error) throw Error(res.error)
        if(msg.type==='list'){
          ctl.signal.throwIfAborted()
          const target=await changeVault(store=>authorizeList(store,site,slot,res),ctl.signal)
          ctl.signal.throwIfAborted()
          if(target!==slot){
            await switchToAccount(site,target)
            throw Error('account changed')
          }
        }
        return res
      }
      ctl.signal.throwIfAborted()
      const past = new Map((batch?.games || []).map((g) => [g.key, g]))
      const update = (data) => {
        for (const g of data.games) {
          const old = past.get(g.key)
          if (
            !g.errors &&
            old?.raw12 &&
            old.result === g.result &&
            old.moves.join(' ') === g.moves.join(' ') &&
            g.side === old.side
          ) {
            g.raw12 = old.raw12
            g.skillCounts = old.skillCounts
            g.model = old.model
            g.stars = old.stars
            g.errors = old.errors?.map((q) => ({ ...q, idx: g.idx, source: '实战 · 第 ' + g.idx + ' 局' }))
          }
        }
        batch = data
      }
      const prior = batch?.games ?? []
      const result = await collect(send, raw=>tell(statusMessage(raw)), ctl.signal, update, full ? [] : prior, saved?.games ?? [])
      ctl.signal.throwIfAborted()
      if (
        !get('levelProgress', null) &&
        result.downloads === 0 &&
        prior.length === result.games.length &&
        prior.every(
          (g, i) =>
            g.key === result.games[i].key &&
            g.idx === result.games[i].idx &&
            g.model === 'level-3' &&
            g.raw12,
        ) &&
        !result.skips.length
      ) {
        batch.games = prior
        const ids = prior.flatMap(g=>candidates(g).map(q=>q.id))
        const practiced = own.filter(q=>q.source.startsWith('实战 · '))
        if (practiced.length!==ids.length || practiced.some((q,i)=>q.id!==ids[i])) await checkpoint(true)
        reportChanged = true
        tell(tr('已是最新 · ', 'Up to date · ') + syncSummary(prior, prior.length, 0))
        return
      }
      if (!batch.games.length)
        throw Error(
          '未校验通过 ' +
            batch.skips.length +
            ' 局，' +
            [...new Set(batch.skips.map((r) => r[1]))].join('、'),
        )
      await checkpoint(false)
    }
    const jobs = batch.games.filter((g) => !g.raw12).length
    const reused = onlyAnalysis ? batch.games.length - jobs : batch.reused
    await analyze(
      batch.games,
      (t) => tell(en ? statusMessage(t) : t + ' · 共' + batch.games.length + '局 · 复用棋谱' + reused + '局'),
      ctl.signal,
      checkpoint,
    )
    tell(
      tr('分析结束 · ', 'Analysis complete · ') +
        syncSummary(batch.games, reused, jobs) +
        tr('。参考走法来自 Stockfish 19 Lite，深度 12。', '. Stockfish 19 Lite, depth 12.'),
    )
  } catch (e) {
    batch = get('archive', null)
    own = get('own', [])
    reportChanged = true
    tell(
      ctl.signal.aborted
        ? tr('已停止，原记录仍在。有「继续上次分析」时可以接着分析。', 'Stopped. Saved records remain. Use Resume if available.')
        : failureMessage(e),
    )
  } finally {
    running = null
    $('language').disabled = false
    if (reportChanged) {
      reportChanged = false
      if (!$('cloud').hidden) renderReport()
    }
    updateControls()
    show('cancel', false)
    show('resume', !!get('levelProgress', null) || !!batch?.games.some((g) => g.model !== 'level-3'))
    if(progressDirty)refreshProgress()
  }
}
let newer = false
window.addEventListener('qh-data', ({detail:e}) => {
  if (e.key !== storageKey('archive') || running || !e.present) return
  const incoming = get('archive', null)
  if (!incoming?.games?.length) return
  if ($('cloud').hidden) {
    newer = true
    $('review').textContent = tr('我的总结 · 有更新', 'Review · Updated')
    return
  }
  const wasJournal = !$('perGamePanel').hidden
  batch = incoming
  own = get('own', own)
  renderReport()
  if (wasJournal) $('gameTab').onclick()
  tell(tr('对局记录已更新 · ', 'Games updated · ') + gameName(batch.games[0], batch.games, archiveOrder(batch.games, local)))
})
window.addEventListener('qh-data', ({detail:e}) => {
  if (e.key === storageKey('own') && !running) own = get('own',[])
})
function focusRoundOrigin(kind){
  const host=$('overviewPanel')
  const [mode,topic,phase='all']=kind.split(':')
  // Re-rendering replaces the button. An exhausted due queue has no link left.
  let target
  if(kind==='due')target=host.querySelector('.dueLink')
  else if(host.dataset.topic===topic&&host.dataset.phase===phase){
    target=host.querySelector(mode==='topic3'?'.quickDrill':'.practiceAll, .miniAction.trainTopic')
    target??=host.querySelector('.quickDrill')
  }
  focusSummaryControl(target)
}
function focusSummaryControl(target){
  target??=$('overviewPanel').querySelector('.statPick[aria-pressed=true]')
  if(target?.disabled||!target?.getClientRects().length)target=$('review')
  target.focus({preventScroll:true})
  const bounds=target.getBoundingClientRect()
  if(bounds.top<6||bounds.bottom>innerHeight-6)target.scrollIntoView({block:'center'})
}
on('review', () => {
  const origin=round&&!$('study').hidden&&!$('study').classList.contains('playingView')?$('group').value:null
  if (newer) {
    batch = get('archive', batch)
    own = get('own', own)
    newer = false
    $('review').textContent = tr('我的总结', 'Review')
  }
  const fromOpening=viewing&&openingReplay&&openingReplay===chosenKey?openingReplay:null
  dashboard()
  if(origin)focusRoundOrigin(origin)
  else if(fromOpening&&fromOpening===$('overviewPanel').dataset.openingKey)
    focusSummaryControl($('overviewPanel').querySelector('.openingExample .caseBoard'))
})
on('pull',()=>{
 if(local)return modal(false)
 if(canSync())return pull()
 $('syncOptions').open=true
 $('allowGlobal').focus()
 $('globalWarning').scrollIntoView({block:'center'})
})
on('cancel', () => running?.abort())
on('resume', () => pull(null, true))
on('goBook', () => {
  tab(false)
  group('own')
})

const player = attachPlayer({
  local,
  selectGame,
  Chess,
  replay,
  coords,
  notation,
  library: () => batch?.games || [],
  entries: candidates,
  activate: () => {
    // A replay launched from the summary or plans starts outside any round.
    // A replay opened by the puzzle's tools keeps the current frozen list.
    if ($('study').hidden) round = null
    usePlayback(true)
    show('cloud', false)
    show('records', false)
    show('study', true)
    $('watch').classList.add('on')
    $('practice').classList.remove('on')
    $('review').classList.remove('on')
    window.scrollTo(0, 0)
  },
  paint: paintPlayback,
  practice: (q) => {
    tab(false)
    const sameRound = round?.list.find(item => item.id === q.id)
    if (sameRound) return openQ(sameRound)
    group('own')
    if (!list.some((o) => o.id === q.id)) list = [q, ...list]
    else list = list.map((o) => (o.id === q.id ? q : o))
    openQ(q)
  },
})
on('seeGame', () => player.open(sourceOf(cur), null, 'whole', true))
on('solo', () => player.open(sourceOf(cur), cur, 'clips', true))
on('watch', () => player.open(selectedGame(), null, 'whole'))
const plans = mountPlans({
  local,
  selectedGame,
  selectGame,
  games: () => batch?.games || [],
  activate: () => {
    usePlayback(false)
    for (const id of ['cloud','study','records']) show(id,false)
    for (const id of ['watch','practice','review','history']) $(id).classList.remove('on')
    window.scrollTo(0,0)
  },
  replayGame: (g, q) => player.open(g, q, q ? 'clips' : 'whole'),
})
group(own.length ? 'own' : 'demo')
dashboard()
selectedResults()
const uiStateKey = 'qh.view.session'
async function changeLanguage(target) {
  if (running || $('modal').open) return
  // Only checkpoint a stable position, after both halves of an animated turn.
  if(busy||studyMotion.some(a=>a.playState==='running')){
    setTimeout(()=>changeLanguage(target),120)
    return
  }
  // Do not reload over the only in-memory copy of an unsaved answer.
  if(pendingAttempts.length){
    await flushAttempts()
    if(pendingAttempts.length || running || busy || $('modal').open)return
  }
  const scene = {
    exampleLog:trying?log:undefined,
    visitedReviews:Array.from(visitedReviews),
    selected: chosenKey,
    phase:$('overviewPanel').dataset.phase,
    mode:$('overviewPanel').dataset.mode,
    topic:$('overviewPanel').dataset.topic||document.querySelector('.barPick[aria-pressed=true]')?.dataset.topic,
    caseKey:$('overviewPanel').dataset.caseKey,
    casePly:$('overviewPanel').dataset.casePly,
    openingKey:$('overviewPanel').dataset.openingKey,
    openingOpen:!!$('overviewPanel').querySelector('.openingFact[open]'),
    lessonOpen:!!$('overviewPanel').querySelector('.openingFact .demoToggle[open]'),
    knightChoice:$('overviewPanel').dataset.knightChoice,
    openingReplay,
    plan: plans.snapshot(),
    location: plans.snapshot() ? 'plans' : viewing
      ? 'watch'
      : !$('study').hidden
        ? 'practice'
        : !$('perGamePanel').hidden
          ? 'journal'
          : 'home',
    question: cur?.id,
    examples:samples.filter(q=>q.id?.startsWith('test.')),
    checkpoint:cur&&game&&!$('study').hidden&&!viewing?{
      fen:game.fen(),start:cur.fen,turnLine,phase,solvedSquare,marked,demonstrated,
      captureTry:captureCue?coords(captureCue.move):undefined,
      route:plan?.path?.[0]
    }:null,
    group: $('group').value,
    round:!$('study').hidden?saveRound(round):null,
    assisted,
    done,
    play: player.snapshot(),
    speed: $('rate').value,
    compare: $('compare').checked,
    chain: $('chain').checked,
  }
  let sealed
  try {sealed=await sealMemo(JSON.stringify({scope:storageKey('session'),scene}))}
  catch {warn(settingsText(),'settings');return}
  if(!preference(()=>{
    sessionStorage.setItem(uiStateKey, sealed)
    localStorage.setItem('qh.lang', target)
  })) { sessionStorage.removeItem(uiStateKey); return }
  location.reload()
}
const languages=sheet('localeSheet','语言 · Language')
const hint=make('p',tr('带 + EN 的语言，部分讲解和提示用英文显示。','Detailed explanations and some messages are in English.'))
if(lang.startsWith('es'))hint.textContent='En las opciones con + EN, las explicaciones y algunos mensajes están en inglés.'
if(lang!=='zh'&&!lang.startsWith('es'))hint.textContent='+ EN · '+hint.textContent
const grid=make('section','')
grid.className='localeGrid'
languages.append(hint,grid)
for(const [id,title] of Object.entries(languageNames)){
  const choice=document.createElement('button')
  choice.textContent=title
  choice.lang=tag(id)
  choice.dir='auto'
  if(!detailed.includes(id))choice.append(make('small',' + EN'))
  choice.dataset.locale=id
  choice.setAttribute('aria-pressed',String(id===lang))
  choice.onclick=()=>{ languages.close(); if(id!==lang) changeLanguage(id) }
  grid.append(choice)
}
on('language',()=>{
  languages.showModal()
  grid.querySelector('[aria-pressed=true]').focus()
})
async function savedView() {
  const sealed=sessionStorage.getItem(uiStateKey)
  if(!sealed)return
  sessionStorage.removeItem(uiStateKey)
  try {
    const {scope,scene}=JSON.parse(await openMemo(sealed))
    if(scope===storageKey('session'))return scene
  } catch {}
}
function restoreView(scene) {
  if(!scene?.location)return
  if(trying&&scene.exampleLog){
    save('log',scene.exampleLog)
    log=get('log',{})
    renderReport()
  }
  if(Array.isArray(scene.visitedReviews)&&scene.visitedReviews.length){
    const available=new Set(reviewPool().map(q=>q.id))
    for(const id of scene.visitedReviews)if(available.has(id))visitedReviews.add(id)
  }
  if(Array.isArray(scene.examples))samples.unshift(...scene.examples.filter(q=>q.id?.startsWith('test.')&&!samples.some(x=>x.id===q.id)))
  if (scene.location === 'plans') return plans.open(scene.plan)
  chosenKey = scene.selected
  $('rate').value = scene.speed
  $('compare').checked = scene.compare
  if(scene.phase){
   const state=$('overviewPanel').dataset
   state.phase=scene.phase
   if(scene.mode!=null)state.mode=scene.mode
   for(const name of ['topic','caseKey','casePly','openingKey','knightChoice']){
     if(scene[name]!=null)state[name]=scene[name]
   }
   document.querySelector('.statPick[data-mode="'+Number(scene.mode)+'"]')?.click()
   const topic=Array.from(document.querySelectorAll('.barPick')).find(b=>b.dataset.topic===scene.topic)
   if(topic?.getAttribute('aria-pressed')==='false')topic.click()
   const development=$('overviewPanel').querySelector('.openingFact')
   if(scene.openingOpen&&development){
     development.addEventListener('toggle',()=>{
       if(!development.open)return
       const lesson=development.querySelector('.demoToggle')
       if(lesson&&scene.lessonOpen)lesson.open=true
       if(scene.location!=='home'||!['all','opening'].includes(scene.phase))return
       const choice=lesson?.open?lesson.querySelector('button[aria-pressed=true]'):null
       focusSummaryControl(choice??development.querySelector('.caseBoard')??development.querySelector('summary'))
     },{once:true})
     development.open=true
   }
  }
  if (scene.location === 'journal') $('gameTab').click()
  if (scene.location === 'watch' && selectedGame()) {
    if (scene.round) {
      tab(false)
      group(scene.group,scene.round)
    }
    player.restore(selectedGame(), scene.play)
    openingReplay=scene.openingReplay||null
    $('chain').checked = scene.chain
  } else if (scene.location === 'practice') {
    tab(false)
    group(scene.group,scene.round)
    if($('group').value!==scene.group)return
    if(!scene.round&&scene.done&&scene.group==='due'&&!list.some(q=>q.id===scene.question)){
      const solved=own.find(q=>q.id===scene.question)
      if(solved)list.unshift(solved)
    }
    const q = list.find((x) => x.id === scene.question)
    if (q) {
      openQ(q)
      assisted=!!scene.assisted
      const state=scene.checkpoint
      if(!state||q.fen!==state.start)return
      try{
        const branch=plan&&q.lines.find(line=>line.path[0]===state.route)
        if(plan&&!branch)return
        if(branch)plan=branch
        phase=state.phase
        solvedSquare=state.solvedSquare
        marked=state.marked
        demonstrated=state.demonstrated
        turnLine=state.turnLine
        game=new Chess(state.fen)
        done=!!scene.done
        draw()
        if(done){
          if(plan)feedback(tr('配合形成了','The pieces work together'),explain(plan,solvedSquare),'good')
          else if(turnLine)feedback(tr('将杀！','Checkmate!'),tr('对方的王无路可逃了！','Checkmate!'),'good')
          else{
            $('board').dataset.tone=$('coach').dataset.tone='reference'
            // Promotions to different pieces share both squares. Compare the board too.
            const main=game.fen()===choice(Chess,q).after
            const reference=main?referenceLesson(Chess,q):null
            if(reference?.guard)point(reference.guard)
            feedback(demonstrated?tr('看看这一步','Look at this move'):tr('走对了','Correct'),
              reference?reference.answer:tr('对方的王无路可逃了！','Checkmate!'),'good')
          }
          show('hint',false);show('answer',false);show('next',true)
        }else if(state.captureTry&&assisted&&!plan&&!turnLine&&game.fen()===new Chess(q.fen).fen()){
          const tried=game.moves({verbose:true}).find(m=>coords(m)===state.captureTry)
          if(tried&&coords(tried)!==q.answer)explainCapture(tried)
        }else if(plan)buildPrompt()
        else if(turnLine&&game.fen()!==q.fen)feedback(tr('轮到你了','Your turn'),tr('对方已经回应。还剩 '+((turnLine.length+1)/2)+' 步，哪枚子能跟上？','They replied. Moves left: '+((turnLine.length+1)/2)+'. Who can follow up?'))
      }catch{openQ(q);assisted=!!scene.assisted}
    }
  }
}
const priorView=await savedView()
const switching=!!priorView
restoreView(priorView)
quietUI(previousPuzzle)
localIntro()
const incomingHash=location.hash
if(trying)showSampleBanner(requestedSite)
else {
  accountMenu(site,slot,canSync(),switching||['#local','#changed','#restored'].includes(incomingHash))
  if(incomingHash==='#changed')noticeChanged()
  mountBackup(()=>!!(running||controller))
  if(!batch?.games?.length&&!own.length&&!get('levelProgress',null)&&!$('localGate')&&!$('saveWarning').textContent){
    // Preview one of the invented positions. Never substitute it for an archive.
    const demo=(await import('./example-games.mjs')).default.games[2]
    welcome(boardAt(demo,3,Chess,piece,['d8','h4'],'d8h4'),site)
  }
}
practiceMenu(sheet,()=>({games:batch?.games||[],own,due,dueItems:dueQueue(reviewPool(),log)}),begin,player.visit)
document.addEventListener('visibilitychange',()=>{if(progressDirty)refreshProgress()})

const sourceTab = Number(new URLSearchParams(location.hash.slice(1)).get('sync'))
if (!trying && Number.isSafeInteger(sourceTab) && sourceTab > 0) {
  history.replaceState(null, '', location.pathname + '?site=' + site)
  if (canSync()) { $('localGate')?.close();pull(sourceTab) }
  else $('pull').click()
} else if (!trying && location.hash === '#auto') {
  history.replaceState(null, '', location.pathname + '?site=' + site)
  if ($('autoRefresh').checked){$('localGate')?.close();pull()}
}
