// The only learned parameters shipped with the app are the two CC0-derived priors.
// Leave out each whole game. A smoothed diagonal Newton step learns the player's
// deviations without persisting any of the player's weights.
import {prior} from './human-weights.mjs'
import {features,distribution} from './move-policy.mjs'
import {coords} from './core.mjs'
const clip=(x,r)=>Math.max(-r,Math.min(x,r))
export function policies(sets,personalize=true) {
 const base=prior[0].weights.map((x,k)=>(x+prior[1].weights[k])/2)
 const samples=sets.map(rows=>{
  const diff=base.map(()=>0),varsum=diff.slice()
  let n=0,ll=0
  for(const s of rows){
   if(s.forced)continue
   const xs=features(s.pos,s.legal,s.previous), y=s.legal.findIndex(m=>coords(m)===s.u)
   const p=distribution(xs,base)
   s.baseCapture=p.reduce((a,v,i)=>a+(s.legal[i].captured?v:0),0)
   ll+=Math.log(distribution(xs,prior[1].weights)[y]/distribution(xs,prior[0].weights)[y])
   for(let k=0;k<base.length;k++){
    let avg=0,second=0
    for(let i=0;i<xs.length;i++){const f=xs[i][k];avg+=p[i]*f;second+=p[i]*f*f}
    diff[k]+=xs[y][k]-avg
    varsum[k]+=Math.max(0,second-avg*avg)
   }
   s.design={xs,y};n++
  }
  return {diff,varsum,ll,n}
 })
 return sets.map((rows,index)=>{
  const others=samples.filter((_,k)=>k!==index)
  const sum=f=>others.reduce((a,b)=>a+f(b),0)
  const mix=1/(1+Math.exp(-clip(sum(t=>t.ll)/12,3)))
  const w=base.map((v,k)=>v+(mix-.5)*(prior[1].weights[k]-prior[0].weights[k])
    +(personalize ? .42*clip(sum(t=>t.diff[k])/(18+sum(t=>t.varsum[k])),1.4):0))
  const stats={n:0,correct:0,log:0,uniform:0,priorLog:0,training:sum(t=>t.n)}
  for(const s of rows){
   if(!s.design)continue
   const {xs,y}=s.design,p=distribution(xs,w),rank=Math.max(...p)
   s.prob=p[y];s.probs=new Map(s.legal.map((m,i)=>[coords(m),p[i]]))
   stats.n++;stats.log-=Math.log(p[y]); stats.uniform+=Math.log(p.length)
   stats.priorLog-=Math.log(distribution(xs,base)[y])
   if(p[y]===rank)stats.correct+=1/p.filter(v=>v===rank).length
   delete s.design
  }
  return stats
 })
}
