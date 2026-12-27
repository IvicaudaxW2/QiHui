import {orderedDays} from './chronology.mjs'
import {phaseAt} from './phase.mjs'

const keyOf=g=>g.key||g
// Every game gets one example before the same game appears again.
// Keep the original data order for replay, export and the full practice list.
export function spreadCases(cases){
  const rounds=[],seen=new Map()
  for(const item of cases){
    const id=keyOf(item.g), round=seen.get(id)||0
    ;(rounds[round]??=[]).push(item)
    seen.set(id,round+1)
  }
  return rounds.flat()
}

export function rememberedCase(cases,{caseKey,casePly}){
  if(!caseKey||casePly==null)return 0
  return Math.max(0,cases.findIndex(({g,q})=>g.key===caseKey&&q.i===Number(casePly)))
}

// If Black never got to move in a phase, their game is not in the denominator.
export function qualifyingGames(games,phase){
  return games.filter(g=>{
    if(!['level-1','level-2','level-3'].includes(g.model)||!g.moves?.length)return false
    const at=phase==='all'?null:phaseAt(g)
    for(let i=g.side==='b'?1:0;i<g.moves.length;i+=2){
      if(!at||at(i)===phase)return true
    }
    return false
  })
}

// No skill inference from training scores. Compare only a reviewed, ordered sample.
// A PGN date is day precision: a tie across an interval boundary is ambiguous.
export function windowsFor(games,cases,local=false){
  if(games.length<10)return null
  const size=games.length>=20?10:5
  const sample=games.slice(0,2*size)
  if(new Set(sample.map(keyOf)).size!==2*size||sample.some(g=>g.model!=='level-3'))return null
  if(local||games.some(g=>g.source==='pgn')){
    if(!orderedDays(games))return null
    if([size,size*2].some(i=>games[i]&&games[i].day===games[i-1].day))return null
  }
  const touched=new Set(cases.map(item=>keyOf(item.g)))
  const count=group=>group.filter(g=>touched.has(keyOf(g))).length
  return {size,recent:count(sample.slice(0,size)),previous:count(sample.slice(size))}
}
