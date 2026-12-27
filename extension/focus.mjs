// Space repeated finishes and cover distinct skills in a short session.
// This ordering never uses external annotations or the player's future results.
export function focusOrder(errors){
 const seen=new Set()
 const scored=errors.map(q=>{
  const topic=q.mate?'now':q.finish?'plan':q.theme
  const first=!seen.has(topic)
  seen.add(topic)
  const finish=q.band==='收尾机会'
  // An immediate mate, a forced sequence and defense are different tasks.
  // A small loss of winning chances can still teach an important pattern.
  const score=finish?(first?3.5:0.1)+(q.prob||0)*.25:
   Math.min(4,q.priority||0)+(first ? .45:0)
  return {q,score}
 })
 return scored.sort((a,b)=>b.score-a.score||a.q.i-b.q.i).map(x=>x.q)
}
