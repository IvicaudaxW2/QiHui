import {detailed} from './locale-settings.mjs'
// Applications store an invariant game and localize the text at display time.
// Substitutions run only once, without translating pieces of a fallback sentence.
const forms={
  zh_TW:['第 $1 局','第 $1 回合','$1 局 · $2 勝 · $3 和 · $4 負','你可以在 $1 步內將死。','對方可以在 $1 步內將死。','$1 吃掉$2','移動$1','對方可以走$1將軍。','左側','右側','進度'],
  ja:['第$1局','$1手目','$1局 · $2勝 · $3分 · $4敗','$1手以内にメイトできました。','相手に$1手以内のメイトがあります。','$1で$2を取る','$1を動かす','相手は$1を動かしてチェックできます。','左側','右側','進捗'],
  ko:['$1번째 대국','$1수','$1판 · $2승 · $3무 · $4패','$1수 안에 체크메이트할 수 있었어요.','상대가 $1수 안에 체크메이트할 수 있어요.','$1 → $2 잡기','$1 이동','상대가 $1 기물로 체크할 수 있어요.','왼쪽','오른쪽','진행 기록'],
  fr:['Partie $1','Coup $1','$1 parties · $2 G · $3 N · $4 P','Vous aviez un mat en $1.','Votre adversaire a un mat en $1.','$1 prend $2','Déplacement du $1','Votre adversaire peut donner échec avec le $1.','gauche','droite','Progression'],
  de:['Partie $1','Zug $1','$1 Partien · $2 gewonnen · $3 remis · $4 verloren','Du hattest ein Matt in $1.','Dein Gegner hat ein Matt in $1.','$1 schlägt $2','$1 ziehen','Dein Gegner kann mit dem $1 Schach geben.','links','rechts','Fortschritt'],
  pt_BR:['Partida $1','Lance $1','$1 partidas · $2 V · $3 E · $4 D','Você tinha mate em $1.','O adversário tem mate em $1.','$1 captura $2','Mover o $1','O adversário pode dar xeque com o $1.','esquerda','direita','Progresso']
}
const format=(s,...args)=>s.replace(/\$(\d)/g,(_,n)=>args[Number(n)-1])
function agree(text,lang){
 if(lang==='zh_TW')return text.replace(/(?<=[\p{Script=Han}]) +(?=[\p{Script=Han}])/gu,'').replace(/(?<=[\p{Script=Han}])\./gu,'。')
 if(lang==='pt_BR')text=text.replace(/\b1 partidas\b/g,'1 partida').replace(/\b(O mesmo|Seu outro|Seu|esse|no|ao) (dama|torre)\b/g,(_,a,b)=>({'O mesmo':'A mesma','Seu outro':'Sua outra',Seu:'Sua',esse:'essa',no:'na',ao:'à'})[a]+' '+b)
 if(lang==='fr')text=text.replace(/\b(son|Son|d’un) (dame|tour)\b/g,(_,a,b)=>({son:'sa',Son:'Sa','d’un':'d’une'})[a]+' '+b)
 if(lang==='de')text=text.replace(/\b(Der|einen|diesen|Dein|einem|vom|Dieser|Derselbe|Der markierte|der gegnerische|den markierten) Dame\b/g,(_,a)=>({Der:'Die',einen:'eine',diesen:'diese',Dein:'Deine',einem:'einer',vom:'von der',Dieser:'Diese',Derselbe:'Dieselbe','Der markierte':'Die markierte','der gegnerische':'die gegnerische','den markierten':'die markierte'})[a]+' Dame')
 if(lang==='fr')return text.replace(/\b(le|Le|un|Un|du|au) (dame|tour)\b/g,(_,a,b)=>({le:'la',Le:'La',un:'une',Un:'Une',du:'de la',au:'à la'})[a]+' '+b)
 if(lang==='pt_BR')return text.replace(/\b(o|O|seu|um|este|do) (dama|torre)\b/g,(_,a,b)=>({o:'a',O:'A',seu:'sua',um:'uma',este:'esta',do:'da'})[a]+' '+b)
 if(lang==='de')return text.replace(/\b(der|den|dem|dein|deinen|deinem) Dame\b/g,(_,a)=>({der:'die',den:'die',dem:'der',dein:'deine',deinen:'deine',deinem:'deiner'})[a]+' Dame').replace(/\b(den|dem|deinen|deinem|einem|einen|diesen) Bauer\b/g,'$1 Bauern')
 return text
}
const pieces='(king|queen|rook|bishop|knight|pawn)'
const move=new RegExp('^(You|Your opponent) (?:took the '+pieces+' with the '+pieces+'|moved the '+pieces+'|castled)(?: and promoted to a '+pieces+')?( for checkmate|, giving check)?\\.$')
const suggestion=new RegExp('^(?:Take the '+pieces+' with your '+pieces+'|Move your '+pieces+')(?: and promote to a '+pieces+')?( for mate| with check)?\\.$')
function play(t,f,s){
 const actual=s.match(move),recommended=s.match(suggestion)
 if(!actual&&!recommended)return
 const [,actor,victim,attacker,moving,promote,end]=actual||[null,null,...recommended.slice(1)]
 const desc=victim?format(f[5],t[attacker],t[victim]):moving?format(f[6],t[moving]):t.Castling
 return [actor?t[actor]:null,desc,promote?'→ '+t[promote]:null,end?(/mate/.test(end)?t.Checkmate:t.Check):null].filter(Boolean).join(' · ')
}
export function translator(t,lang){
 if(lang==='pt_PT')lang='pt_BR'
 const f=forms[lang],rich=detailed.includes(lang)&&!!f
 if(rich)t={...t,left:f[8],right:f[9],none:t.None||'—','review points':t['review points ·'].replace('·','').trim()}
 const translated=new Set(Object.values(t))
 const known=s=>Object.hasOwn(t,s)
 const phrases=rich?new RegExp('(?:'+Object.keys(t).filter(k=>k.trim()&&k===k.trim()).sort((a,b)=>b.length-a.length).map(s=>(/^[a-z]/i.test(s)?'(?<![\\p{L}])':'')+s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')(?![\\p{L}])','gu'):null
 function one(s){
  if(known(s))return t[s]
  if(translated.has(s)||!s)return s
  let m
  if((m=s.match(/^(Game|Move) (\d+)$/)))return rich?format(f[m[1]==='Game'?0:1],m[2]):t[m[1]]+' '+m[2]
  if((m=s.match(/^(\d+) games? · (\d+) wins? · (\d+) draws? · (\d+) loss(?:es)?$/)))
    return rich?format(f[2],...m.slice(1)):[t.Game,t.Win,t.Draw,t.Loss].map((x,i)=>x+' × '+m[i+1]).join(' · ')
  if((m=s.match(/^(\d+) games · (\d+) puzzles · (\d+) progress records$/)))
    return [t.Game,t.Puzzles,rich?f[10]:t.Progress].map((x,i)=>x+' × '+m[i+1]).join(' · ')
  if(rich&&(m=s.match(/^You had mate in (\d+)\.$/)))return format(f[3],m[1])
  if(rich&&(m=s.match(/^The engine sees mate against you within (\d+) move\(s\)\.(.*)$/)))
    return format(f[4],m[1])+(m[2]?' '+one(m[2].trim()):'')
  if(rich&&(m=s.match(/^They can move (?:your|their|the) (king|queen|rook|bishop|knight|pawn) with check\.$/)))return format(f[7],t[m[1]])
  if(rich&&(m=s.match(/^The (\S+) (\S+) just moved\. Can (\S+) end the game now\?$/))){
    const prompt={zh_TW:'$1方剛走了$2。$3方現在能將死嗎？',ja:'$1の$2が動きました。$3はここでメイトできますか？',ko:'$1의 $2 이동 직후입니다. $3의 체크메이트가 가능할까요?',fr:'Dernier coup · $1 ($2). Mat possible pour les $3 ?',de:'Letzter Zug · $1 ($2). Kann $3 jetzt mattsetzen?',pt_BR:'Último lance · $1 ($2). As $3 podem dar mate agora?'}
    return format(prompt[lang],...m.slice(1).map(x=>known(x)?t[x]:x))
  }
  if(s.includes(' · '))return s.split(' · ').map(one).join(' · ')
  if(!rich){
    // Avoid mixing localized player names with the English fallback.
    const piece=name=>Object.hasOwn(t,name)?t[name]:name
    const action=s.match(move),advice=s.match(suggestion)
    if(action||advice){
      const [,actor,captured,attacker,moving,promotion,ending]=action||[null,null,...advice.slice(1)]
      const who=actor?t[actor]:t['The engine recommends']
      const line=attacker?piece(attacker)+' × '+piece(captured):moving?piece(moving):'O-O / O-O-O'
      return [who,line,promotion&&'→ '+piece(promotion),ending&&(/mate/.test(ending)?t.Checkmate:t.Check)].filter(Boolean).join(' · ')
    }
    const danger=s.match(/^The engine sees mate against you (?:in|within) (\d+) move(?:s|\(s\))?\. They can move (?:their|your) (\w+) with check\.$/)
    if(danger&&Number(danger[1])<=3)return t['Your opponent']+' · '+t[['','Mate in one','Mate in two','Mate in three'][danger[1]]]+' · '+piece(danger[2])+' · '+t.Check
    const msg=s.match(/^The (\S+) (\S+) just moved\. Can (\S+) end the game now\?$/)
    if(msg){
      return [piece(msg[1]),piece(msg[2]),'→',piece(msg[3]),t.Checkmate+'?'].join(' ')
    }
    if((m=s.match(/^(\d+) puzzles?$/)))return t.Puzzles+' × '+m[1]
    if((m=s.match(/^(\d+ \/ \d+) (moves|games)$/)))return m[1]+' · '+(m[2]==='moves'?t.Move:t.Game)
    if(s==='▶ Play all clips')return '▶ '+t['Play all clips']
    if(s==='‹ Newer')return '‹ '+t.Previous
    if(s==='Older ›')return t.Next+' ›'
    if((m=s.match(/^(\d+) (moves?|review points|faster finishes)$/)))return (m[2].startsWith('move')?t.Move:m[2]==='review points'?t.Mistakes:t['Faster mates'])+' × '+m[1]
    if((m=s.match(/^Start with move (\d+)$/)))return t.Play+' · '+t.Move+' '+m[1]
    const labels={'See mate':t.Checkmate,Defend:t.Defense,'Try attacking':t.Attack,'Watch game':t.Replay,Mate:t.Checkmate,'Building a mate':t['Mating net'],'One move to go':t['Mate in one'],'Key clips':t.Clips,'Due now':t['Due for review'],'My positions':t['All positions'],'Set':t['Choose a practice set'],'Show one move':t['Show solution'],'Previous clip':t.Previous,'Next clip':t.Next,Captures:t['Captures and trades'],'Game · Reply':t.Replay,'Play all clips':t.Play,'Faster finish':t['Faster mates'],'Getting started':t['Getting started']}
    return Object.hasOwn(labels,s)?labels[s]:s
  }
  const description=play(t,f,s)
  if(description)return description
  if(s==='left'||s==='right')return f[s==='left'?8:9]
  if(!/[A-Za-z]/.test(s))return s
  if(!/[A-Za-z]{2,}/.test(s.replace(phrases,'')))return s.replace(phrases,k=>t[k])
  // Leave unsupported sentences intact, rather than splicing two grammars together.
  return s.split(/(?<=[.!?])\s+(?=[A-Z])/).map(sentence=>{
    if(known(sentence))return t[sentence]
    const step=play(t,f,sentence)
    if(step)return step
    const rest=sentence.replace(phrases,'')
    return /[A-Za-z]{2,}/.test(rest)?sentence:sentence.replace(phrases,k=>t[k])
  }).join(' ')
 }
 return text=>{
   if(typeof text!=='string'||!text.trim())return text
   if(known(text))return t[text]
   return text.replace(text.trim(),()=>agree(one(text.trim()),lang))
 }
}
