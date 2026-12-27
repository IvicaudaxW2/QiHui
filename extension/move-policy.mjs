// Original conditional logit. All features are available before the player chooses.
// See docs/policy.md for the CC0 corpus, split, and reproducible training procedure.
const material={k:12,q:9,r:5,b:3,n:3,p:1}
const center=s=>3.5-Math.max(Math.abs(s.charCodeAt(0)-100.5),Math.abs(+s[1]-4.5))
export function features(board,moves,previous) {
 const us=board.turn(), them=us==='w'?'b':'w', home=us==='w'?'1':'8'
 const enemy={}, ours={}, early=board.moveNumber()<=10
 const attacked=s=>enemy[s]??=board.attackers(s,them).map(x=>material[board.get(x).type])
 return moves.map(m=>{
  const v=material[m.piece], gain=material[m.captured]||0, risks=attacked(m.to)
  const defended=(ours[m.to]??=board.attackers(m.to,us)).some(x=>x!==m.from)
  const recap=!!m.captured&&previous?.to===m.to
  return Float64Array.from([!!m.captured,gain/3,!!recap,m.san.endsWith('+'),m.san.endsWith('#'),
   m.isKingsideCastle()||m.isQueensideCastle(),m.promotion==='q',!!m.promotion&&m.promotion!=='q',
   m.piece==='n',m.piece==='b',m.piece==='q',m.piece==='r',m.piece==='k',
   !!risks.length,defended,risks.length&&!defended?Math.max(0,v-gain)/3:0,
   risks.length?Math.max(0,v-Math.min(...risks)-gain)/3:0,attacked(m.from).some(x=>x<v),
   center(m.to)/3,(center(m.to)-center(m.from))/3,early&&m.from[1]===home&&'nb'.includes(m.piece),
   early&&m.piece==='p'&&'de'.includes(m.to[0]),early&&m.piece==='q',
   Math.abs(+m.to[1]- +m.from[1])/7,m.piece==='p'&&Math.abs(+m.to[1]- +home)>=5,
   previous?.from===m.to,!!m.captured&&risks.length===0,!!m.captured&&v<gain,
   (us==='w'?1:-1)*(m.to[1]-m.from[1])/5,early&&m.piece==='p'&&Math.abs(m.from[1]-m.to[1])===2
  ],Number)
 })
}
export function distribution(xs,w) {
 const a=xs.map(x=>{let v=0;for(let i=0;i<w.length;i++)v+=w[i]*x[i];return v})
 const max=Math.max(...a);let sum=0
 for(let j=0;j<a.length;j++)sum+=(a[j]=Math.exp(a[j]-max))
 return a.map(x=>x/sum)
}
export function gradient({xs,y},w,delta){
 const p=distribution(xs,w)
 for(let j=0;j<xs.length;j++){
  const diff=Number(j===y)-p[j], x=xs[j]
  for(let k=0;k<w.length;k++)delta[k]+=diff*x[k]
 }
 return p
}
