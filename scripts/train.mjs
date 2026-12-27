// Lichess open database Jan 2013, rated standard PGN, CC0. See docs/policy.md.
import {Chess} from '../extension/core.mjs'
import {features,gradient,distribution} from '../extension/move-policy.mjs'
import fs from 'node:fs'
let seed=823177
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const rows=fs.readFileSync(process.argv[2],'utf8').trim().split(/\r?\n/)
function shuffle(a){for(let j=a.length-1;j>0;j--){const i=Math.floor(rand()*(j+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const buckets=[[[],[]],[[],[]]]
const limit=test=>test?1500:14000
const complete=()=>buckets.every(pair=>pair.every((a,t)=>a.length>=limit(t)))
const seen=new Set()
let skipped=0
for(const line of shuffle(rows)){
 if(complete())break
 const [w,b,moves]=JSON.parse(line)
 const key=moves.join(' ')
 if(seen.has(key))continue
 seen.add(key)
 const test=Number(rand()<.13)
 const tier=x=>x<1400?0:x>=1650?1:-1
 const game=new Chess(), examples=[]
 let prev
 try{
 for(const [i,san] of moves.entries()){
  const level=tier(i%2?b:w)
  if(level>=0&&buckets[level][test].length<limit(test)&&rand()<.49){
   const legal=game.moves({verbose:true}), y=legal.findIndex(m=>m.san===san)
   if(legal.length>1&&y>=0)examples.push({level,xs:features(game,legal,prev),y})
  }
  prev=game.move(san)
 }
 }catch{skipped++;continue}
 for(const ex of examples){const dst=buckets[ex.level][test];if(dst.length<limit(test))dst.push(ex)}
 if(seen.size%200===0)console.log(seen.size,buckets.map(b=>b.map(x=>x.length)))
}
const result=buckets.map(([train,test])=>{
 const weights=new Float64Array(train[0].xs[0].length)
 for(let epoch=0;epoch<12;epoch++){
  const delta=new Float64Array(weights.length)
  for(const [i,r] of shuffle(train).entries()){
   gradient(r,weights,delta)
   if(i%32===31||i===train.length-1){
    for(let k=0;k<weights.length;k++) weights[k]+=.11/(1+epoch*.45)*(delta[k]/32-.00045*weights[k])
    delta.fill(0)
   }
  }
 }
 let top=0,nll=0,uniform=0
 for(const {xs,y} of test){
  const p=distribution(xs,weights)
  if(p[y]===Math.max(...p))top+=1/p.filter(v=>v===p[y]).length
  nll-=Math.log(p[y]);uniform+=Math.log(p.length)
 }
 return {n:train.length,test:test.length,top:top/test.length,nll:nll/test.length,uniform:uniform/test.length,weights:Array.from(weights,x=>+x.toFixed(7))}
})
console.log(JSON.stringify({skipped,result}))
if(complete())fs.writeFileSync(new URL('../extension/human-weights.mjs',import.meta.url),'// QiHui. Lichess CC0, 2013-01. See docs/policy.md.\nexport const prior='+JSON.stringify(result,null,2)+'\n')
