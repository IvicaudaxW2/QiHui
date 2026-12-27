// Preserve existing per-site keys. Read the latest value inside the writer lock.
// Storage events refresh the view but cannot serialize two concurrent writes.
import { Chess } from './core.mjs'
import { replay } from './sync.mjs'
export class Unreadable extends Error {}
export class NotSaved extends Error {}
const object = value => value && typeof value === 'object' && !Array.isArray(value)
function validStep(board, u) {
  if(typeof u!=='string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u)) return false
  const m=board.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})
  return m.promotion===u[4]
}
function puzzle(q) {
  if (!object(q) || typeof q.id!=='string' || typeof q.source!=='string' ||
      typeof q.fen!=='string') return false
  if (['title','personal','theme','band'].some(k=>q[k]!=null && typeof q[k]!=='string')) return false
  const b = new Chess(q.fen)
  if (b.turn()!==q.side || !validStep(b,q.answer)) return false
  // The suggested move and the game start from the same position.
  // An opponent's reply must be legal *after* the actual move.
  if (!q.played) return !q.risk
  b.undo()
  return validStep(b,q.played) && (!q.risk || validStep(b,q.risk))
}
export function validate(key, data) {
  switch(key) {
    case 'log':
      return object(data) && Object.values(data).every(v=>object(v) &&
        [v.errors,v.streak,v.due].every(x=>Number.isFinite(x) && x>=0))
    case 'own':
      return Array.isArray(data) && data.every(puzzle)
    case 'archive':
    case 'levelProgress':
      if (!object(data) || !Array.isArray(data.games) || !Array.isArray(data.skips)) return false
      for (const game of data.games) {
        if (!Array.isArray(game.moves) || !game.moves.length ||
          (game.model==='level-3' && (!Array.isArray(game.errors) || !game.errors.every(puzzle)))) return false
        replay(game)
      }
      return true
    case 'permitted': case 'auto': return typeof data === 'boolean'
    case 'results': return typeof data === 'string'
    default: return true
  }
}
export function localRecords(storage, keyOf, damaged) {
  const validated=new Map()
  function read(key, fallback) {
    const raw=storage.getItem(keyOf(key))
    if (raw===null) return fallback
    try {
      const data=JSON.parse(raw)
      if (validated.get(key)!==raw && !validate(key,data)) throw new Unreadable()
      if (key==='archive'||key==='levelProgress'||key==='own') validated.set(key,raw)
      return data
    } catch {
      throw new Unreadable(key)
    }
  }
  function get(key, fallback) {
    try { return read(key,fallback) }
    catch { damaged(key); return fallback }
  }
  function save(key, value) {
    try { storage.setItem(keyOf(key),JSON.stringify(value)) }
    catch { throw new NotSaved(key) }
  }
  function commit(batch, own) {
    // Publish the archive last. On failure restore the exact previous practice set.
    // Keep the checkpoint available for retry until both writes have succeeded.
    const previous=storage.getItem(keyOf('own'))
    save('own',own)
    try { save('archive',batch) }
    catch (error) {
      if (previous===null) storage.removeItem(keyOf('own'))
      else storage.setItem(keyOf('own'),previous)
      throw error
    }
    storage.removeItem(keyOf('levelProgress'))
  }
  return {get,read,save,commit}
}

export function recordAttempt(latest,id,success,now) {
  const prev = latest[id] || {streak:0,errors:0}
  // Extra successful practice is welcome, but cannot move the next review.
  // The writer reads the latest log inside a lock, including other open tabs.
  if (success && prev.due > now) return latest
  const streak = success ? prev.streak + 1 : 0
  const days = [0,1,3,7,14][Math.min(4,streak)]
  return {...latest,[id]:{streak,errors:prev.errors+Number(!success),due:now+days*86400000}}
}
