import {tr} from './language.mjs'

const labels = {
  all:['全部','All'],
  opening:['开局','Opening'],
  middlegame:['中局','Middlegame'],
  endgame:['残局','Endgame']
}
export const phases = Object.keys(labels)
export const phaseLabel = phase => tr(...(labels[phases.includes(phase) ? phase : 'all']))

const castleRook = {e1g1:'h1f1', e1c1:'a1d1', e8g8:'h8f8', e8c8:'a8d8'}

// Archive games start in the standard position and have already been validated.
// Highlights lack FENs. Track only Q/R/B/N squares in the same UCI line for
// every kind of entry, without asking the rules engine to replay every game.
function firstEndgamePly(moves) {
  const active = new Set([...'abcdfgh'].flatMap(file => [file+'1',file+'8']))
  for (const [i,u] of moves.entries()) {
    const moving = active.delete(u.slice(0,2))
    const to = u.slice(2,4)
    active.delete(to)
    if (moving || u[4]) active.add(to)
    else if (castleRook[u]) {
      const rook = castleRook[u]
      active.delete(rook.slice(0,2))
      active.add(rook.slice(2))
    }
    // The capture itself still belongs to the previous phase. Once reached,
    // the endgame persists even if a pawn promotes later.
    if (i+1 >= 20 && active.size <= 4) return i+1
  }
  return Infinity
}

export function phaseAt(game) {
  const end = firstEndgamePly(game.moves || [])
  return i => i < 20 ? 'opening' : i < end ? 'middlegame' : 'endgame'
}
