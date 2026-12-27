import {focusOrder} from './focus.mjs'

// One representative per game first. Mix capture and non-capture solutions.
export function trainingSet(games) {
 const selected=[],rest=[]
 for(const g of games){
  const pool=(g.errors||[]).filter(q=>q.finish).sort((a,b)=>
   (Number(b.quiet)+Number(!!b.finish.support.guard)+b.prob)-
   (Number(a.quiet)+Number(!!a.finish.support.guard)+a.prob))
  if(pool.length){selected.push(pool[0]);rest.push(...pool.slice(1))}
 }
 return [...selected.sort((a,b)=>b.prob-a.prob),...rest]
}
export function shortSet(games){
 const sets=games.filter(g=>g.profile).map(g=>focusOrder(g.errors))
 const out=[]
 for(let i=0;i<3;i++)for(const set of sets)if(set[i])out.push(set[i])
 return out
}

