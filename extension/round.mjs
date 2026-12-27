// A due date belongs to a previous attempt. Fresh puzzles stay in their topics.
export function dueNow(q, log, now=Date.now()) {
  const due=log[q.id]?.due
  return Number.isFinite(due) && due<=now
}

export function dueQueue(questions, log, now=Date.now()) {
  const unique=new Map()
  for(const q of questions)if(dueNow(q,log,now))unique.set(q.id,q)
  return [...unique.values()].sort((a,b)=>log[a.id].due-log[b.id].due)
}

// The menu keeps the complete chronological queue. The summary starts a
// short round. A skip changes only this tab's ordering, never the due time.
export function noteReview(visited,q){
  visited.delete(q.id)
  visited.add(q.id)
}
export function dueBatch(queue,visited,gameKey){
  const first=[],extras=[],games=new Set(),pending=new Map()
  for(const q of queue){
    if(visited.has(q.id)){
      pending.set(q.id,q)
      continue
    }
    const key=gameKey(q)??q.id
    if(games.has(key))extras.push(q)
    else {games.add(key);first.push(q)}
    if(first.length===3)return first
  }
  // Serve all unseen items before repeating any skipped item, even if they
  // come from the same game. Previously viewed items cycle oldest first.
  const result=first.concat(extras).slice(0,3)
  for(const id of visited){
    if(result.length===3)break
    if(pending.has(id))result.push(pending.get(id))
  }
  return result
}

// Pick the most useful question within each game, then prioritize across the
// entire library. Stable ordering keeps the chart's game order on ties.
export function quickRound(cases, log, now=Date.now()) {
  const selected=new Map()
  const rank=q=>dueNow(q,log,now)?0:log[q.id]?2:1
  for(const {g,q} of cases) {
    const key=g.key||g
    const prior=selected.get(key)
    if(!prior || rank(q)<rank(prior))selected.set(key,q)
  }
  return [...selected.values()].sort((a,b)=>rank(a)-rank(b)).slice(0,3)
}

// An active round uses only current-book puzzle objects. Language reloads
// transport ids and first-attempt outcomes, never the positions themselves.
export function freezeRound(items, saved, pool=items) {
  const attempts=new Map()
  if(Array.isArray(saved?.ids) && saved.ids.length && saved.ids.length<=pool.length) {
    const available=new Map(pool.map(q=>[q.id,q]))
    const list=saved.ids.map(id=>available.get(id))
    if(list.every(Boolean) && new Set(list).size===list.length) {
      for(const [i,q] of list.entries()) {
        const answer=saved.outcomes?.[i]
        if(typeof answer==='boolean')attempts.set(q.id,answer)
      }
      return {list,attempts}
    }
  }
  return {list:items.slice(),attempts}
}

export function saveRound(round) {
  if(!round)return null
  return {ids:round.list.map(q=>q.id),outcomes:round.list.map(q=>round.attempts.get(q.id))}
}

export function markRound(round,q,success) {
  if(round.attempts.has(q.id))return false
  round.attempts.set(q.id,success)
  return true
}

export function stepRound(round,q,offset) {
  const i=round.list.indexOf(q)
  return i<0?null:round.list[i+offset]??null
}

export function scoreRound({list,attempts}) {
  const independent=[...attempts.values()].filter(Boolean).length
  return {independent,help:attempts.size-independent,skipped:list.length-attempts.size}
}
