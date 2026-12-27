// Rules from chess.js 1.4.0, Jeff Hlywa & contributors, see ../SOURCES.md.
// Compare one particular reply in two independent positions. This never
// evaluates an alternative as best, changes a grade or mutates a live board.
const play=(board,uci)=>board.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]})
export function defenseEvidence(Chess,q){
  if(q?.theme!=='防止被将杀'||!q.risk||!q.played||!q.answer)return null
  try{
    const original=new Chess(q.fen)
    if(original.turn()!==q.side)return null
    const played=play(original,q.played)
    const threat=play(original,q.risk)
    if(!original.isCheckmate())return null
    const suggested=new Chess(q.fen)
    const alt=play(suggested,q.answer)
    const reply=play(suggested,q.risk)
    if(reply.piece!==threat.piece||suggested.isCheckmate())return null
    const king=suggested.findPiece({color:q.side,type:'k'})[0]
    const details=(kind,square,helper)=>({
      kind,square,helper,attacker:reply.promotion||reply.piece,
      diagonal:Math.abs(reply.to.charCodeAt(0)-king.charCodeAt(0))===Math.abs(Number(reply.to[1])-Number(king[1]))
    })
    if(suggested.isCheck()){
      if(!suggested.attackers(king,reply.color).includes(reply.to))return null
      const evasions=suggested.moves({verbose:true})
      if(!suggested.get(alt.from)&&evasions.some(m=>m.piece==='k'&&m.to===alt.from))
        return details('escape',alt.from,'k')
      const take=evasions.find(m=>m.to===reply.to&&m.captured)
      if(take)return details('take',take.from,take.piece)
    }else{
      // Removing this one friendly blocker must expose the same attack.
      const unit=suggested.get(played.from)
      if(unit?.color===q.side&&unit.type!=='k'&&played.from!==alt.from){
        suggested.remove(played.from)
        if(suggested.attackers(king,reply.color).includes(reply.to))
          return details('shield',played.from,unit.type)
      }
    }
  }catch{
    // In particular, the reply may no longer be legal after the new move.
  }
  return null
}

const explanations={
  zh_TW:['這步給王留了退路。如果對方將軍，王就能躲到圈裡的空格。','圈裡的棋子留在原位，擋住了進攻路線。王就不會被這一招將軍。','如果對方將軍，圈裡的棋子就能吃掉將軍的那枚子。'],
  es:['Has dejado una vía de escape. Si te dan jaque, tu rey puede ir a la casilla marcada.','La pieza marcada se queda en su sitio y bloquea el ataque. Así evita el jaque.','Si te dan jaque, la pieza marcada puede capturar al atacante.'],
  de:['Du hast einen Fluchtweg geöffnet. Bei einem Schach kann dein König auf das markierte Feld ziehen.','Die markierte Figur bleibt stehen und blockiert die Angriffslinie. So steht dein König nicht im Schach.','Bei einem Schach kann die markierte Figur den Angreifer schlagen.'],
  fr:['Tu as libéré une case de fuite. En cas d’échec, ton roi peut aller sur la case entourée.','La pièce entourée reste en place et bloque l’attaque. Elle empêche ainsi l’échec.','En cas d’échec, la pièce entourée peut prendre la pièce qui attaque ton roi.'],
  pt_BR:['Você abriu uma saída. Se o adversário der xeque, seu rei pode ir para a casa marcada.','A peça marcada fica no lugar e bloqueia o ataque. Assim o rei evita o xeque.','Se o adversário der xeque, a peça marcada pode capturar o atacante.'],
  pt_PT:['Abriste uma saída. Se o adversário der xeque, o teu rei pode ir para a casa assinalada.','A peça assinalada fica no lugar e bloqueia o ataque. Assim o rei evita o xeque.','Se o adversário der xeque, a peça assinalada pode capturar o atacante.'],
  ja:['キングの逃げ道ができました。チェックを受けても、丸のマスに逃げられます。','丸で囲んだ駒がその場に残って攻撃を遮るので、このチェックを防げます。','チェックを受けても、丸で囲んだ駒で攻めてきた駒を取れます。'],
  ko:['킹의 탈출구가 생겼어요. 상대가 체크해도 동그라미 친 칸으로 피할 수 있어요.','동그라미 친 기물이 제자리에 남아 공격을 막아요. 체크를 막아 주는 거예요.','상대가 체크하면 동그라미 친 기물로 공격해 온 기물을 잡을 수 있어요.']
}
// A threat may be an engine line the player has never seen in the game.
// Describe a possibility, without implying the opponent actually chose it.
export function defenseText(locale,proof){
  const {kind,attacker,diagonal,helper}=proof
  const id=locale==='es_419'?'es':locale
  if(Object.hasOwn(explanations,id))return explanations[id][['escape','shield','take'].indexOf(kind)]
  if(locale==='zh'){
    const piece={p:'兵',r:'车',b:'象',n:'马',q:'后',k:'王'}
    const attack='对方的'+piece[attacker]+(diagonal?'沿斜线':'')
    if(kind==='escape')return '这步给王留了退路。假如'+attack+'将军，王就能躲到圈里的空格。'
    if(kind==='shield')return '对方的'+piece[attacker]+'想'+(diagonal?'沿斜线':'')+'将军，圈里的'+piece[helper]+'留在原位就能挡住它。'
    return '假如'+attack+'将军，圈里的'+piece[helper]+'就能吃掉它。'
  }
  const piece={p:'pawn',r:'rook',b:'bishop',n:'knight',q:'queen',k:'king'}
  const attack='their '+piece[attacker]
  if(kind==='escape')return 'You cleared an escape square. If '+attack+' gives check, your king can move to the circle.'
  if(kind==='shield')return 'The circled '+piece[helper]+' stays in place to block '+attack+'’s '+(diagonal?'diagonal ':'')+'attack.'
  return 'If '+attack+' gives check, the circled '+piece[helper]+' can take it.'
}
