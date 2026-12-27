// Original QiHui movement. Measurements are in board squares, projected into
// the active board's CSS pixels. See ../docs/motion.md for the model and sources.
import {landingKind,playSound} from './sound.mjs'
// Only the primary piece owns the sound, even when both king and rook move.
export const pausedLandings = new WeakMap()
function soundOnLanding(animation, move, contact) {
  let scheduled = false, done = false
  function tick() {
    if (done || animation.playState === 'idle') return
    if (animation.playState === 'paused') {
      // stop() cancels queued sounds. Re-arm only if contact is still ahead.
      if (animation.currentTime >= contact) return
      scheduled = false
      pausedLandings.set(animation, tick)
      return
    }
    const remaining = contact - animation.currentTime
    if (!scheduled && remaining <= 270) {
      const frameAge = Math.max(0, performance.now() - document.timeline.currentTime)
      const delay = Math.max(0, remaining - frameAge) / 1000
      scheduled = playSound(landingKind(move), delay)
      if (scheduled && move.san.endsWith('+')) playSound('check', delay)
    }
    if (remaining > 0) requestAnimationFrame(tick)
    else done = true
  }
  animation.finished.then(tick, () => {})
  requestAnimationFrame(tick)
}

export function movers(m){
  const rank=m.from[1],out=[[m.from,m.to]]
  if(m.flags.includes('k'))out.push(['h'+rank,'f'+rank])
  if(m.flags.includes('q'))out.push(['a'+rank,'d'+rank])
  return out
}
const clamp=v=>Math.min(1,Math.max(0,v))
const smooth=t=>t*t*t*(10+t*(-15+6*t))
const rounded=n=>Math.round(n*1000)/1000
const shift=(x,y)=>'translate3d('+rounded(x)+'px,'+rounded(y)+'px,0)'
const spin=n=>' rotate('+rounded(n)+'deg)'
const zoom=n=>' scale('+rounded(n)+')'
const mass={p:0.72,n:1,b:0.95,r:1.28,q:1.22,k:1.38}
export const contactTime=(castle,rook)=>castle?(rook ? .74:.81):.77
// The base and shadow have the same horizontal trajectory. The extra height
// moves only the piece. Rotation is about the bottom rim, not the center.
export function pose(t,{dx,dy,top,kind,castle=false,rook=false,capture=false,reverse=false}){
  const weight=mass[kind]||1
  const contact=contactTime(castle,rook)
  const start=rook ? .115:.055
  const u=clamp((t-start)/(contact-start))
  const p=rook?smooth(clamp(u/.68)):smooth(clamp((u-.09)/.85))
  const length=Math.hypot(dx,dy)
  const lean=dx/(length||1)
  const direction=Math.sign(dx||dy||1)
  const clearance=kind==='n' ? .68:rook ? .025:castle ? .735:kind==='p' ? .31:kind==='r' ? .27:.36
  const peak=(clearance+Math.min(.075,length*.016)+(capture ? .052:0))*(reverse ? .74:1)
  // Smooth pick-up followed by a gravity-like descent with finite impact speed.
  const apex=castle&&!rook ? .48:.45
  const fall=clamp((u-apex)/(1-apex))
  const air=u<apex?smooth(u/apex):castle&&!rook ? (1-fall)**1.5:1-fall**2
  const lift=peak*Math.max(0,air)
  // Project toward the board interior if the back rank leaves no space above.
  const projected=castle&&top<.5?-lift:Math.min(lift,Math.max(0,top+p*dy+.025))
  const landing=clamp((t-contact)/(1-contact))
  const rock=Math.sin(landing*2.7*Math.PI)*Math.exp(-4.3*landing)*(1-landing)
  const grip=Math.sin(Math.PI*clamp((t-(start-.05))/.175))
  const inertia=(kind==='n'?12:8.5)*Math.sin(2*Math.PI*u)*(.4*direction+.6*lean)
  const tilt=(inertia-3*grip*direction+8*direction*rock)/weight
  const scale=1+lift*(castle ? .17:.28)
  const pivot=Math.abs(Math.sin(tilt*Math.PI/180))*.31
  return {x:p*dx,y:p*dy,tilt,scale,lift,projected,pivot}
}
export function track(settings,w){
  const body=[],ground=[]
  const contact=contactTime(settings.castle,settings.rook)
  const times=Array.from({length:51},(_,i)=>i/50)
  if(!times.includes(contact))times.push(contact)
  for(const t of times.sort((a,b)=>a-b)){
    const {x,y,tilt,scale,lift,projected,pivot}=pose(t,settings)
    const z=clamp(lift/.62)
    body.push({offset:t,transform:shift(w*x,w*(y-projected-pivot))+spin(tilt)+zoom(scale)})
    ground.push({offset:t,transform:shift(w*(x+lift*.17),w*(y+lift*.042))+zoom(1+.36*z),opacity:1-.71*z})
  }
  return {body,ground}
}
export function motionDuration(m,rate=1,compact=false){
  const dist=Math.hypot(m.to.charCodeAt(0)-m.from.charCodeAt(0),m.to[1]-m.from[1])
  const base=movers(m).length===2?1140:Math.min(1160,726+dist*60+(mass[m.piece]-1)*95)
  return Math.round(base*(compact ? .88:1)/rate)
}
export function fly(m,{board,cell,reverse=false,rate=1,compact=false,still=false}){
  const duration=motionDuration(m,rate,compact)
  const pairs=movers(m),castle=pairs.length>1,animations=[]
  const animate=(node,frames)=>{
    if(node)animations.push(node.animate(frames,{duration,fill:'forwards',easing:'linear'}))
  }
  const rect=board.getBoundingClientRect()
  for(const [idx,pair] of pairs.entries()){
    const [from,to]=reverse?[pair[1],pair[0]]:pair
    const a=cell(from),b=cell(to),icon=a?.querySelector('svg')
    if(!icon||(!b&&!compact))continue
    const rook=idx===1
    const src=a.getBoundingClientRect()
    const dest=compact?null:b.getBoundingClientRect()
    const w=src.width
    if(!w)continue
    const dx=compact?compact(from,to)[0]:(dest.left-src.left)/w
    const dy=compact?compact(from,to)[1]:(dest.top-src.top)/w
    const top=(src.top-rect.top)/w
    a.style.zIndex=rook?'4':'6'
    if(!compact){a.classList.add('lift');b.classList.add('landing')}
    if(still){
      animate(icon,[{opacity:1},{opacity:.75},{opacity:1}])
      continue
    }
    const kind=rook?'r':m.piece
    const {body,ground}=track({dx,dy,top,kind,castle,rook,capture:!!m.captured,reverse},w)
    icon.style.transformOrigin='50% 89%'
    icon.style.willChange='transform'
    animate(icon,body)
    animate(a.querySelector('.pieceGround'),ground)
    if(!reverse&&m.captured&&!rook){
      const target=cell(m.flags.includes('e')?m.to[0]+m.from[1]:m.to)
      const victim=target?.querySelector('svg')
      if(victim){
        const sign=Math.sign(dx||dy)
        victim.style.transformOrigin='50% 89%'
        const tilt=sign*17
        animate(victim,[
          {offset:0,opacity:1,transform:'none'},
          {offset:.56,opacity:1,transform:'none'},
          {offset:.64,opacity:.94,transform:shift(w*sign*.045,0)+spin(tilt*.3)},
          {offset:.755,opacity:0,transform:shift(w*sign*.155,w*.085)+spin(tilt)+zoom(.79)},
          {offset:1,opacity:0}
        ])
        animate(target.querySelector('.pieceGround'),[{opacity:1},{offset:.56,opacity:1},{offset:.755,opacity:0},{opacity:0}])
      }
    }
  }
  if(!reverse&&animations.length)
    soundOnLanding(animations[0],m,duration*(still?1:contactTime(castle,false)))
  return animations
}
