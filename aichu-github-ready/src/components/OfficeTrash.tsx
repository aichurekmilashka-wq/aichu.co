import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from "react"

type Body = { x:number; y:number; vx:number; vy:number; angle:number; spin:number; size:number; inside:boolean }
type World = { height:number; floor:number; scale:number; home:number; bin:Body; papers:Body[] }
type Grab = { index:number; pointer:number; dx:number; dy:number; x:number; y:number; time:number }
const clamp = (n:number, lo:number, hi:number) => Math.max(lo, Math.min(hi,n))
function makeWorld(mobile:boolean):World {
  const scale=mobile?1.42:1, floor=mobile?1085:490, home=mobile?915:850
  return {height:mobile?1238.16:562.8, floor,scale,home,bin:{x:home,y:floor-37*scale,vx:0,vy:0,angle:0,spin:0,size:37*scale,inside:false},papers:Array.from({length:5},(_,i)=>({x:home,y:floor,vx:0,vy:0,angle:i*47,spin:0,size:(8+i%3)*scale,inside:true}))}
}
function binExtent(b:Body,s:number) {
  const a=b.angle*Math.PI/180
  return Math.abs(Math.cos(a))*37*s+Math.abs(Math.sin(a))*26*s
}
function spill(w:World) {
  w.papers.forEach((p,i)=>{
    if(!p.inside)return
    p.inside=false
    p.x=clamp(w.bin.x+(i-2)*9*w.scale,p.size,1000-p.size)
    p.y=Math.max(p.size,w.bin.y-20*w.scale)
    p.vx=(i-2)*95*w.scale+w.bin.vx*.35
    p.vy=-(120+i%3*45)*w.scale
    p.spin=(i%2?1:-1)*(150+i*35)
  })
}
export default function OfficeTrash({text}:{text:(ru:string,en:string,ky:string)=>string}) {
  const svg=useRef<SVGSVGElement>(null)
  const id=useId().replace(/[^a-zA-Z0-9]/g,"")
  const world=useRef<World>(makeWorld(window.matchMedia("(max-width: 640px)").matches))
  const grab=useRef<Grab|null>(null)
  const [frame,setFrame]=useState(0)
  const [dragging,setDragging]=useState(false)
  const render=()=>setFrame(n=>n+1)
  useEffect(()=>{
    const mq=window.matchMedia("(max-width: 640px)")
    const resize=()=>{world.current=makeWorld(mq.matches);grab.current=null;setDragging(false);setFrame(n=>n+1)}
    mq.addEventListener("change",resize)
    let raf=0,last=0
    const step=(now:number)=>{
      const dt=last?Math.min((now-last)/1000,.025):0
      last=now
      const w=world.current,b=w.bin,s=w.scale,g=grab.current
      let changed=false
      if(g?.index!==-1){
        const bottom=binExtent(b,s)
        if(b.y+bottom<w.floor-.2 || Math.abs(b.vy)>2 || Math.abs(b.vx)>1 || Math.abs(b.spin)>2){
          changed=true;b.vy+=980*s*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.angle+=b.spin*dt
          const extent=binExtent(b,s)
          if(b.y+extent>=w.floor){
            const impact=b.vy
            b.y=w.floor-extent;b.vy=impact>55*s?-impact*.24:0
            b.vx*=.78;b.spin*=.72
            if(impact>180*s){b.spin+=(b.angle>=0?1:-1)*145;spill(w)}
            if(Math.abs(b.spin)<10&&Math.abs(b.vy)<15){b.angle=Math.round(b.angle/90)*90;b.spin=0;b.y=w.floor-binExtent(b,s)}
            if(Math.abs(b.vx)<2)b.vx=0
          }
          if(b.x<30*s||b.x>1000-30*s){b.x=clamp(b.x,30*s,1000-30*s);b.vx*=-.25}
          if(b.y<38*s){b.y=38*s;b.vy=Math.abs(b.vy)*.25}
        }
      }
      w.papers.forEach((p,i)=>{
        if(p.inside||g?.index===i)return
        if(p.y+p.size<w.floor-.2||Math.abs(p.vy)>2||Math.abs(p.vx)>1||Math.abs(p.spin)>2){
          changed=true;p.vy+=760*s*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.angle+=p.spin*dt
          if(p.y+p.size>=w.floor){p.y=w.floor-p.size;p.vy=p.vy>40*s?-p.vy*.24:0;p.vx*=.88;p.spin*=.84;if(Math.abs(p.vx)<2)p.vx=0;if(Math.abs(p.spin)<3)p.spin=0}
          if(p.x<p.size||p.x>1000-p.size){p.x=clamp(p.x,p.size,1000-p.size);p.vx*=-.3}
        }
      })
      if(changed)setFrame(n=>n+1)
      raf=requestAnimationFrame(step)
    }
    raf=requestAnimationFrame(step)
    return()=>{cancelAnimationFrame(raf);mq.removeEventListener("change",resize)}
  },[])
  const point=(e:ReactPointerEvent)=>{const r=svg.current!.getBoundingClientRect();return {x:(e.clientX-r.left)*1000/r.width,y:(e.clientY-r.top)*world.current.height/r.height}}
  const down=(e:ReactPointerEvent<SVGGElement>,index:number)=>{
    if(e.button!==0||grab.current)return
    e.preventDefault();e.stopPropagation()
    const w=world.current,p=index===-1?w.bin:w.papers[index],q=point(e)
    p.vx=0;p.vy=0;p.spin=0
    grab.current={index,pointer:e.pointerId,dx:q.x-p.x,dy:q.y-p.y,x:p.x,y:p.y,time:performance.now()}
    svg.current?.setPointerCapture(e.pointerId);setDragging(true)
  }
  const move=(e:ReactPointerEvent<SVGSVGElement>)=>{
    const g=grab.current;if(!g||g.pointer!==e.pointerId)return
    const w=world.current,p=g.index===-1?w.bin:w.papers[g.index],q=point(e),now=performance.now(),dt=Math.max((now-g.time)/1000,.016)
    const s=w.scale,edge=g.index===-1?28*s:p.size
    const x=clamp(q.x-g.dx,edge,1000-edge),y=clamp(q.y-g.dy,g.index===-1?39*s:edge,w.floor-(g.index===-1?binExtent(p,s):edge))
    p.vx=clamp((x-g.x)/dt,-900*s,900*s);p.vy=clamp((y-g.y)/dt,-900*s,900*s);p.x=x;p.y=y
    if(g.index===-1){p.angle=clamp(p.vx*.045,-22,22);p.spin=0}
    g.x=x;g.y=y;g.time=now;render()
  }
  const release=(e:ReactPointerEvent<SVGSVGElement>)=>{
    const g=grab.current;if(!g||g.pointer!==e.pointerId)return
    const w=world.current,p=g.index===-1?w.bin:w.papers[g.index]
    if(performance.now()-g.time>90||e.type==="pointercancel"){p.vx=0;p.vy=0}
    if(g.index===-1&&p.y+binExtent(p,w.scale)<w.floor-8*w.scale)p.spin=p.vx*.2||110
    if(g.index!==-1&&Math.abs(w.bin.angle%360)<35&&Math.hypot(p.x-w.bin.x,p.y-(w.bin.y-30*w.scale))<33*w.scale){p.inside=true;p.vx=0;p.vy=0}
    grab.current=null;setDragging(false)
    if(svg.current?.hasPointerCapture(e.pointerId))svg.current.releasePointerCapture(e.pointerId)
    render()
  }
  const reset=()=>{world.current=makeWorld(window.matchMedia("(max-width: 640px)").matches);grab.current=null;setDragging(false);render()}
  const w=world.current,b=w.bin,s=w.scale
  void frame
  return <div className="office-trash-overlay" style={{position:"absolute",inset:0,zIndex:2,pointerEvents:"none"}}><svg width="100%" height="100%" preserveAspectRatio="none" ref={svg} className={"office-trash-layer"+(dragging?" is-dragging":"")} viewBox={`0 0 1000 ${w.height}`} onPointerMove={move} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release} aria-label={text("Интерактивная корзина","Interactive wastebasket","Интерактивдүү таштанды челек")}>
    <defs>
      <linearGradient id={id+"metal"} x1="0" x2="1"><stop stopColor="#17191a"/><stop offset=".26" stopColor="#6d7071"/><stop offset=".48" stopColor="#252728"/><stop offset=".78" stopColor="#111314"/><stop offset="1" stopColor="#5a5d5e"/></linearGradient>
      <linearGradient id={id+"shade"}><stop stopColor="#141414" stopOpacity=".45"/><stop offset=".46" stopColor="#141414" stopOpacity=".02"/><stop offset="1" stopColor="#000" stopOpacity=".56"/></linearGradient>
      <pattern id={id+"mesh"} width="3.1" height="3.1" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0H3.1V3.1" fill="none" stroke="#151718" strokeWidth=".78"/><path d="M.6 0H3.1 M3.1 .6V3.1" fill="none" stroke="#747779" strokeWidth=".2"/></pattern>
      <radialGradient id={id+"shadow"}><stop stopColor="#292929" stopOpacity=".28"/><stop offset="1" stopColor="#555" stopOpacity="0"/></radialGradient>
      <clipPath id={id+"body"}><path d="M-26 -29L-20 30Q0 41 20 30L26 -29Z"/></clipPath>
    </defs>
    <ellipse cx={b.x} cy={w.floor+1} rx={30*s} ry={5*s} fill={`url(#${id}shadow)`} opacity={clamp(1-(w.floor-b.y-binExtent(b,s))/250,.1,1)} pointerEvents="none"/>
    <g className="office-trash-object" role="button" tabIndex={0} aria-label={text("Урна. Перетащите, чтобы бросить. Двойной щелчок — вернуть на место.","Wastebasket. Drag and drop. Double-click to reset.","Таштанды челек. Сүйрөп таштаңыз. Эки жолу басып кайтарыңыз.")} onPointerDown={e=>down(e,-1)} onDoubleClick={reset} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();reset()}}} transform={`translate(${b.x} ${b.y}) rotate(${b.angle}) scale(${s})`}>
      <path d="M-26 -29A26 8 0 0 1 26 -29L20 30Q0 41 -20 30Z" fill="#fff" fillOpacity=".001" className="office-trash-hit"/>
      <ellipse cx="0" cy="-29" rx="26" ry="8" fill="#242627" stroke="#333637" strokeWidth="1.5"/>
      <path d="M-26 -29L-20 30Q0 41 20 30L26 -29Z" fill="#343738" fillOpacity=".35"/>
      <g clipPath={`url(#${id}body)`}>
        <rect x="-27" y="-30" width="54" height="68" fill={`url(#${id}mesh)`}/>
        {w.papers.filter(p=>p.inside).map((_,i)=><path key={i} d="M-8 -4L-3 -8 3 -6 8 -1 4 5 -4 7 -9 2Z" transform={`translate(${(i-2)*7} ${17-(i%2)*6}) rotate(${i*35})`} fill="#dedbd6" stroke="#aaa9a5" strokeWidth=".55"/>)}
        <rect x="-27" y="-30" width="54" height="68" fill={`url(#${id}mesh)`}/>
        <rect x="-27" y="-30" width="54" height="68" fill={`url(#${id}shade)`}/>
      </g>
      <path d="M-26 -29L-20 30M26 -29L20 30M-20 30Q0 41 20 30" fill="none" stroke={`url(#${id}metal)`} strokeWidth="2.4" strokeLinecap="round"/>
      <ellipse cx="0" cy="-29" rx="26" ry="8" fill="none" stroke={`url(#${id}metal)`} strokeWidth="2.8"/>
      <path className="office-trash-outline" d="M-26 -29A26 8 0 0 1 26 -29L20 30Q0 41 -20 30Z" fill="none" stroke="white" strokeWidth="2" strokeLinejoin="round" pointerEvents="none"/>
    </g>
    {w.papers.map((p,i)=>p.inside?null:<g key={i} className="office-trash-object office-paper" role="button" tabIndex={0} aria-label={text("Смятая бумага. Перетащите в урну.","Crumpled paper. Drag into the basket.","Бырышкан кагаз. Челекке сүйрөңүз.")} onPointerDown={e=>down(e,i)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();p.inside=true;render()}}} transform={`translate(${p.x} ${p.y}) rotate(${p.angle}) scale(${p.size/9})`}>
      <path d="M-9 -3L-6 -8 -1 -7 4 -9 9 -3 8 3 3 8 -3 7 -8 4Z" fill="#efeeeb" stroke="#aaa9a5" strokeWidth=".75"/>
      <path d="M-6 -8L-2 -2 4 -9M-2 -2L-3 7M-2 -2L8 3M-8 4L-2 -2 3 8" stroke="#bab9b4" strokeWidth=".65" fill="none"/>
      <path className="office-trash-outline" d="M-9 -3L-6 -8 -1 -7 4 -9 9 -3 8 3 3 8 -3 7 -8 4Z" stroke="#fff" strokeWidth="2" fill="none"/>
    </g>)}
  </svg></div>
}
