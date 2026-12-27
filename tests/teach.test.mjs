import test from 'node:test'
import assert from 'node:assert/strict'
import {Chess,coords} from '../extension/core.mjs'
import {lineMoves} from '../extension/finish.mjs'
import {example,contrast,choose} from '../extension/teach.mjs'

// Handwritten test positions. No games from the user's archive.
function situation(pawn='6p1',piece='P'){
 const fen='4k3/8/'+pawn+'/7n/6'+piece+'1/8/8/4K3 w - - 0 1'
 const pos=new Chess(fen)
 const pv=['g4h5','e8d7','e1d2']
 const [alt]=lineMoves(fen,pv)
 const [m]=lineMoves(fen,['e1d2'])
 return {pos,alt,m,i:20,u:coords(m),best:{cp:580,mate:0,pv},played:{cp:300,mate:0,pv:['e1d2']}}
}
test('An immediate recapture can still be a profitable exchange',()=>{
 const s=situation(),q=example(s)
 assert.equal(q.teaching,'trade')
 assert.equal(q.retake,'g6h5')
 assert.equal(lineMoves(s.m.before,[q.answer||s.best.pv[0],q.retake])[1].captured,'p')
 assert.equal(example(situation('8')).teaching,'capture')
})
test('Decline an equal recapture and a small score change',()=>{
 assert.equal(example(situation('6p1','B')),undefined)
 const s=situation()
 s.played.cp=555
 assert.equal(example(s),undefined)
})
test('Close alternatives reduce the temptation bonus, without making a new error',()=>{
 const s=situation()
 s.options=[s.best];s.prob=.4;s.probs=new Map([['g4h5',.1],['e1d1',.3]])
 const old=contrast(s)
 s.options.push({cp:560,mate:0,pv:['e1d1']})
 assert.ok(contrast(s)<old)
 const errors=[],stars=[]
 choose([s],errors,[{i:20,teaching:'trade',priority:0,loss:.04}],[],stars,true)
 assert.equal(errors.length,0)
})
test('Preserve an existing warning even if a different lesson scores highly',()=>{
 const s=situation(),q={i:20,priority:1,band:'失误'},errors=[q]
 const other={...s,i:22}
 choose([s,other],errors,[{i:22,priority:3,band:'值得留意',teaching:'trade',loss:.05}],[],[],false)
 assert.deepEqual(errors,[q])
})
