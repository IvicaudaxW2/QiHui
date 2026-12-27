// Legal replies from chess.js 1.4.0, Jeff Hlywa & contributors, see ../SOURCES.md.
// A single example on the captured square, not an engine score or forced line.
import {Chess,names} from './core.mjs'
const value={p:1,n:3,b:3,r:5,q:9,k:10}
const cheapest=(a,b)=>value[a.piece]-value[b.piece]
function repliesTo(move){
  const board=new Chess(move.after)
  // A draw by insufficient material can still have geometrically legal moves.
  if(board.isGameOver())return null
  return board.moves({verbose:true})
    .filter(r=>r.to===move.to&&r.captured===move.piece)
    .sort(cheapest)
}

export function exchangeEvidence(move){
  if(!move?.captured||move.promotion||move.flags.includes('e')||move.san.endsWith('#'))return null
  const replies=repliesTo(move)
  if(!replies)return null
  const reply=replies.find(r=>r.san.endsWith('#'))||replies[0]
  if(!reply||reply.promotion)return null
  if(reply.san.endsWith('#'))return {move,reply,kind:'mate'}
  if(reply.piece==='k')return {move,reply,kind:'king'}
  // A geometric attack may be pinned. Recompute legal moves after each capture.
  const follow=repliesTo(reply)
  if(!follow)return null
  const helper=follow[0]
  return {move,reply,helper,kind:helper?'help':'alone'}
}

// In each row: no immediate recapture, friendly support, king, checkmate.
const copy={
  zh_TW:['圈裡的棋子能反吃，你沒辦法立刻吃回來。','對方能反吃，但你也有棋子接應。看看圈裡的兩枚棋子。','對方的王能吃掉你剛走的棋子。','圈裡的棋子可以反吃，同時將死你的王。'],
  es:['La pieza marcada puede capturar la tuya. No puedes recapturar de inmediato.','Pueden recapturar, pero tú también. Fíjate en las dos piezas marcadas.','Su rey puede capturar la pieza que acabas de mover.','La pieza marcada puede recapturar y dar mate.'],
  de:['Die markierte Figur kann zurückschlagen. Du kannst sie dann nicht sofort nehmen.','Beide Seiten können zurückschlagen. Schau dir die zwei markierten Figuren an.','Der gegnerische König kann deine Figur schlagen.','Die markierte Figur kann zurückschlagen und dabei mattsetzen.'],
  fr:['La pièce entourée peut reprendre. Tu ne peux pas la prendre aussitôt.','Tu peux reprendre après la reprise adverse. Regarde les deux pièces entourées.','Le roi adverse peut prendre la pièce que tu viens de jouer.','La pièce entourée peut reprendre et faire mat.'],
  pt_BR:['A peça marcada pode recapturar. Você não consegue tomá-la logo em seguida.','Os dois lados podem recapturar. Veja as duas peças marcadas.','O rei adversário pode capturar a peça que você acabou de mover.','A peça marcada pode recapturar e dar xeque-mate.'],
  pt_PT:['A peça assinalada pode recapturar. Não a podes tomar de imediato.','Ambos podem recapturar. Repara nas duas peças assinaladas.','O rei adversário pode capturar a peça que acabaste de mover.','A peça assinalada pode recapturar e dar xeque-mate.'],
  ja:['丸で囲んだ駒に取り返されると、すぐにはその駒を取れません。','相手に取り返されても、こちらも取り返せます。丸で囲んだ2つの駒に注目しましょう。','相手のキングに今動かした駒を取られます。','丸で囲んだ駒に取り返されるとチェックメイトです。'],
  ko:['표시된 기물이 되잡으면 그 기물을 곧바로 잡을 수 없어요.','상대가 되잡아도 다시 잡을 수 있어요. 표시된 두 기물을 보세요.','상대 킹이 방금 움직인 기물을 잡을 수 있어요.','표시된 기물이 되잡으면 체크메이트예요.']
}
const english={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'}
export function exchangeText(locale,{move,reply,helper,kind}){
  const id=locale==='es_419'?'es':locale
  if(Object.hasOwn(copy,id))return copy[id][['alone','help','king','mate'].indexOf(kind)]
  if(locale==='zh'){
    const start='用'+names[move.piece]+'吃'+names[move.captured]
    const foe=(reply.color==='w'?'白':'黑')+names[reply.piece]
    if(kind==='king')return '如果'+start+'，'+foe+'就能吃掉你的'+names[move.piece]+'。'
    if(kind==='mate')return '如果'+start+'，'+foe+'反吃就能将杀。'
    const line=move.san.endsWith('+')?start+'虽然能将军，但':'如果'+start+'，'
    if(helper)return line+foe+'可以反吃。再看你的'+names[helper.piece]+'，它能接着吃'+names[reply.piece]+'。'
    return line+foe+'能吃掉你的'+names[move.piece]+'。你没法马上吃回去。'
  }
  const action='If you take the '+english[move.captured]+', their '+english[reply.piece]+' can take your '+english[move.piece]
  if(kind==='mate')return action+' and deliver mate.'
  if(kind==='king')return action+'.'
  return action+'. '+(helper?'Your '+english[helper.piece]+' can then take their '+english[reply.piece]+'.':'You have no immediate recapture.')
}
