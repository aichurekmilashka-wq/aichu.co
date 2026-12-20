import { visit } from "./Aichu"
import dust from "@/assets/atelier/office-rug-dust.webp"
import wrapper from "@/assets/atelier/litter-wrapper.webp"
import yogurt from "@/assets/atelier/litter-yogurt.webp"
import noodles from "@/assets/atelier/litter-noodles.webp"
import fries from "@/assets/atelier/litter-fries.webp"
import paper from "@/assets/atelier/litter-paper.webp"
import foil from "@/assets/atelier/litter-foil.webp"
import leftSlipper from "@/assets/atelier/office-slipper-left.webp"
import rightSlipper from "@/assets/atelier/office-slipper-right.webp"
import binPhoto from "@/assets/atelier/office-trash.webp"
import { useEffect, useImperativeHandle, useId, useRef, useState, type Ref, type PointerEvent as ReactPointerEvent } from "react"

// Opaque bounds in the 144px sprites, measured without transparent margins.
const litter = [
  { image:wrapper, bounds:[6,44,131,62] },
  { image:yogurt, bounds:[15,3,110,134] },
  { image:noodles, bounds:[4,9,129,126] },
  { image:fries, bounds:[18,3,126,133] },
  { image:paper, bounds:[0,1,140,139] },
  { image:foil, bounds:[7,12,135,119] },
]

// These poses are in basket coordinates, ordered from the back to the front.
const packagingInBasket = [
  { x:-10, y:23, size:22, angle:-19 },
  { x:9, y:19, size:20, angle:31 },
  { x:5, y:12, size:23, angle:-29 },
  { x:-10, y:15, size:21, angle:-23 },
  { x:-2, y:23, size:22, angle:22 },
  { x:13, y:22, size:17, angle:54 },
]

const dustSprite = { image:dust, bounds:[4,23,136,98] }
const paperIndex = litter.findIndex(item=>item.image===paper)
const binSizeMultiplier = 1.15
const slipperImages = { left:leftSlipper, right:rightSlipper }

export type SlipperSide = keyof typeof slipperImages
export type WastebasketHandle = {
  depositSlipper:(side:SlipperSide,x:number,y:number)=>boolean
  depositDust:(patch:number,x?:number,y?:number)=>boolean
  retrievePaper:(x:number,y:number)=>void
}

type Props = {
  text:(ru:string,en:string,ky:string)=>string
  ref:Ref<WastebasketHandle>
  isUnderRug:(x:number,y:number)=>boolean
  onDustReset:()=>void
  onPaperHidden:(hidden:boolean)=>void
  onSlipperEjected:(side:SlipperSide,left?:number)=>void
}

type Body = { x:number; y:number; vx:number; vy:number; angle:number; spin:number; size:number; inside:boolean; dust?:number }
type World = { height:number; floor:number; scale:number; home:number; paperHidden:boolean; bin:Body; papers:Body[] }
type Grab = { index:number; pointer:number; dx:number; dy:number; x:number; y:number; time:number }
const clamp = (n:number, lo:number, hi:number) => Math.max(lo, Math.min(hi,n))
function makeWorld(mobile:boolean):World {
  const scale=mobile?1.42:1, floor=mobile?1085:520, home=mobile?915:850
  const binSize=37*scale*binSizeMultiplier
  return {height:mobile?1238.16:562.8, floor,scale,home,paperHidden:false,bin:{x:home,y:floor-binSize,vx:0,vy:0,angle:0,spin:0,size:binSize,inside:false},papers:Array.from({length:litter.length},(_,i)=>({x:home,y:floor,vx:0,vy:0,angle:i*47,spin:0,size:(11+i%3)*scale,inside:true}))}
}
function binExtent(b:Body) {
  const a=b.angle*Math.PI/180
  return (Math.abs(Math.cos(a))+Math.abs(Math.sin(a))*26/37)*b.size
}
function litterExtent(body:Body, index:number) {
  const [x,y,width,height]=(litter[index]??dustSprite).bounds
  const angle=body.angle*Math.PI/180
  const sin=Math.sin(angle), cos=Math.cos(angle)
  const center=(x+width/2-72)*sin+(y+height/2-72)*cos
  return (center+Math.hypot(width/2*sin,height/2*cos))*body.size/64.8
}
function spill(w:World) {
  w.papers.forEach((p,i)=>{
    if(!p.inside)return
    p.inside=false
    p.x=clamp(w.bin.x+(i-2)*9*w.scale,p.size,1000-p.size)
    p.y=Math.max(p.size,w.bin.y-20*w.scale)
    p.vx=(i===paperIndex?-320:(i-2)*95)*w.scale+w.bin.vx*.35
    p.vy=-(120+i%3*45)*w.scale
    p.spin=(i%2?1:-1)*(150+i*35)
  })
}
function isAtRim(world:World, x:number, y:number) {
  const scale=world.scale*binSizeMultiplier
  const angle=world.bin.angle*Math.PI/180
  const rimX=world.bin.x+30*scale*Math.sin(angle)
  const rimY=world.bin.y-30*scale*Math.cos(angle)
  return Math.hypot(x-rimX,y-rimY)<33*scale
}

export default function OfficeTrash({text,ref,onSlipperEjected,isUnderRug,onPaperHidden,onDustReset}:Props) {
  const svg=useRef<SVGSVGElement>(null)
  const id=useId().replace(/[^a-zA-Z0-9]/g,"")
  const world=useRef<World>(makeWorld(window.matchMedia("(max-width: 640px)").matches))
  const slippers=useRef(new Set<SlipperSide>())
  const grab=useRef<Grab|null>(null)
  const [frame,setFrame]=useState(0)
  const [dragging,setDragging]=useState(false)
  const render=()=>setFrame(n=>n+1)
  function isScreenPointAtRim(x:number,y:number) {
    const bounds=svg.current?.getBoundingClientRect()
    const w=world.current
    return !!bounds?.width&&!!bounds.height&&isAtRim(w,(x-bounds.left)*1000/bounds.width,(y-bounds.top)*w.height/bounds.height)
  }
  useImperativeHandle(ref,()=>({
    depositSlipper(side,x,y) {
      if(!isScreenPointAtRim(x,y)) return false
      slippers.current.add(side)
      render()
      return true
    },
    depositDust(patch,x,y) {
      const w=world.current
      if(w.papers.some(p=>p.dust===patch)) return false
      if(x!==undefined&&y!==undefined&&!isScreenPointAtRim(x,y)) return false
      w.papers.push({
        x:w.bin.x,y:w.bin.y,vx:0,vy:0,angle:patch*19,spin:0,
        size:10*w.scale,inside:true,dust:patch,
      })
      render()
      return true
    },
    retrievePaper(x,y) {
      const bounds=svg.current?.getBoundingClientRect()
      const w=world.current
      if(!bounds?.width||!bounds.height||!w.paperHidden) return
      const p=w.papers[paperIndex]
      p.x=clamp((x-bounds.left)*1000/bounds.width,p.size,1000-p.size)
      p.y=clamp((y-bounds.top)*w.height/bounds.height,p.size,w.floor-litterExtent(p,paperIndex))
      w.paperHidden=false
      onPaperHidden(false)
      render()
    },
  }))
  useEffect(()=>{
    const mq=window.matchMedia("(max-width: 640px)")
    const resize=()=>{
      const prior=world.current
      const next=makeWorld(mq.matches)
      next.paperHidden=prior.paperHidden
      if(next.paperHidden) next.papers[paperIndex].inside=false
      for(const item of prior.papers.slice(litter.length)) {
        const resized={...item,size:10*next.scale,vx:0,vy:0,spin:0}
        resized.y=next.floor-litterExtent(resized,litter.length)
        next.papers.push(resized)
      }
      world.current=next
      grab.current=null;setDragging(false);setFrame(n=>n+1)}
    mq.addEventListener("change",resize)
    let raf=0,last=0
    const step=(now:number)=>{
      const dt=last?Math.min((now-last)/1000,.025):0
      last=now
      const w=world.current,b=w.bin,s=w.scale,g=grab.current
      let changed=false
      if(g?.index!==-1){
        const binScale=s*binSizeMultiplier
        const bottom=binExtent(b)
        if(b.y+bottom<w.floor-.2 || Math.abs(b.vy)>2 || Math.abs(b.vx)>1 || Math.abs(b.spin)>2){
          changed=true;b.vy+=980*s*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.angle+=b.spin*dt
          const extent=binExtent(b)
          if(b.y+extent>=w.floor){
            const impact=b.vy
            b.y=w.floor-extent;b.vy=impact>55*s?-impact*.24:0
            b.vx*=.78;b.spin*=.72
            if(impact>180*s){
              b.spin+=(b.angle>=0?1:-1)*145
              spill(w)
              for(const side of slippers.current){
                const offset=side==="left"?-125:45
                onSlipperEjected(side,clamp((b.x+offset*s)/10,0,w.scale>1?93:95.3))
              }
              slippers.current.clear()
            }
            if(Math.abs(b.spin)<10&&Math.abs(b.vy)<15){b.angle=Math.round(b.angle/90)*90;b.spin=0;b.y=w.floor-binExtent(b)}
            if(Math.abs(b.vx)<2)b.vx=0
          }
          if(b.x<30*binScale||b.x>1000-30*binScale){b.x=clamp(b.x,30*binScale,1000-30*binScale);b.vx*=-.25}
          if(b.y<38*binScale){b.y=38*binScale;b.vy=Math.abs(b.vy)*.25}
        }
      }
      w.papers.forEach((p,i)=>{
        if(p.inside||g?.index===i||(i===paperIndex&&w.paperHidden))return
        if(p.y+litterExtent(p,i)<w.floor-.2||Math.abs(p.vy)>2||Math.abs(p.vx)>1||Math.abs(p.spin)>2){
          changed=true;p.vy+=760*s*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.angle+=p.spin*dt
          const extent=litterExtent(p,i)
          if(p.y+extent>=w.floor){p.y=w.floor-extent;p.vy=p.vy>40*s?-p.vy*.24:0;p.vx*=.88;p.spin*=.84;if(Math.abs(p.vx)<2)p.vx=0;if(Math.abs(p.spin)<3)p.spin=0}
          if(p.x<p.size||p.x>1000-p.size){p.x=clamp(p.x,p.size,1000-p.size);p.vx*=-.3}
        }
      })
      if(changed)setFrame(n=>n+1)
      raf=requestAnimationFrame(step)
    }
    raf=requestAnimationFrame(step)
    return()=>{cancelAnimationFrame(raf);mq.removeEventListener("change",resize)}
  },[onSlipperEjected])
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
    const s=w.scale,edge=g.index===-1?28*s*binSizeMultiplier:p.size
    const x=clamp(q.x-g.dx,edge,1000-edge),y=clamp(q.y-g.dy,g.index===-1?39*s*binSizeMultiplier:edge,w.floor-(g.index===-1?binExtent(p):litterExtent(p,g.index)))
    p.vx=clamp((x-g.x)/dt,-900*s,900*s);p.vy=clamp((y-g.y)/dt,-900*s,900*s);p.x=x;p.y=y
    if(g.index===-1){p.angle=clamp(p.vx*.045,-22,22);p.spin=0}
    g.x=x;g.y=y;g.time=now;render()
  }
  const release=(e:ReactPointerEvent<SVGSVGElement>)=>{
    const g=grab.current;if(!g||g.pointer!==e.pointerId)return
    const w=world.current,p=g.index===-1?w.bin:w.papers[g.index]
    if(performance.now()-g.time>90||e.type==="pointercancel"){p.vx=0;p.vy=0}
    if(g.index===-1&&p.y+binExtent(p)<w.floor-8*w.scale)p.spin=p.vx*.2||110
    if(g.index===paperIndex&&e.type==="pointerup"&&isUnderRug(e.clientX,e.clientY)){
      w.paperHidden=true
      p.vx=0;p.vy=0;p.spin=0
      onPaperHidden(true)
    }else if(g.index!==-1&&e.type==="pointerup"&&isAtRim(w,p.x,p.y)){
      p.inside=true;p.vx=0;p.vy=0
    }
    grab.current=null;setDragging(false)
    if(svg.current?.hasPointerCapture(e.pointerId))svg.current.releasePointerCapture(e.pointerId)
    render()
  }
  const reset=()=>{
    for(const side of slippers.current) onSlipperEjected(side)
    slippers.current.clear()
    onPaperHidden(false)
    onDustReset()
    world.current=makeWorld(window.matchMedia("(max-width: 640px)").matches);grab.current=null;setDragging(false);render()}
  const w=world.current,b=w.bin,s=w.scale
  const binScale=s*binSizeMultiplier
  const packagingCount=w.papers.slice(0,litter.length).filter(p=>p.inside).length
  void frame
  return <div className="office-trash-overlay" style={{position:"absolute",inset:0,zIndex:2,pointerEvents:"none"}}><svg width="100%" height="100%" preserveAspectRatio="none" ref={svg} className={"office-trash-layer"+(dragging?" is-dragging":"")} viewBox={`0 0 1000 ${w.height}`} onPointerMove={move} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release} aria-label={text("Интерактивная корзина","Interactive wastebasket","Интерактивдүү таштанды челек")}>
    <defs>
      <clipPath id={id+"contents"}>
        <path d="M-22 -15H22L18 28Q0 34 -18 28Z"/>
      </clipPath>
      <radialGradient id={id+"shadow"}><stop stopColor="#292929" stopOpacity=".18"/><stop offset="1" stopColor="#555" stopOpacity="0"/></radialGradient>
    </defs>
    <ellipse cx={b.x} cy={w.floor-.5*s} rx={20*binScale} ry={2.8*binScale} fill={`url(#${id}shadow)`} opacity={clamp(1-(w.floor-b.y-binExtent(b))/250,.1,1)} pointerEvents="none"/>
    {w.papers.map((p,i)=>!p.inside && !(i===paperIndex&&w.paperHidden) && <ellipse key={i} className="office-litter-shadow"
      cx={p.x} cy={w.floor} rx={p.size*.85} ry={p.size*.22} fill={`url(#${id}shadow)`}
      opacity={clamp(1-(w.floor-p.y-litterExtent(p,i))/(45*s),0,1)} pointerEvents="none"/>)}
    <g className="office-trash-object" role="button" tabIndex={0} aria-label={text("Урна. Перетащите, чтобы бросить. Двойной щелчок — вернуть на место.","Wastebasket. Drag and drop. Double-click to reset.","Таштанды челек. Сүйрөп таштаңыз. Эки жолу басып кайтарыңыз.")} onPointerDown={e=>down(e,-1)} onDoubleClick={e=>visit(e.currentTarget,reset)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();visit(e.currentTarget,reset)}}} transform={`translate(${b.x} ${b.y}) rotate(${b.angle}) scale(${binScale})`}>
      <path d="M-26 -29A26 8 0 0 1 26 -29L20 30Q0 41 -20 30Z" fill="#fff" fillOpacity=".001" className="office-trash-hit"/>
      <image href={binPhoto} x="-26.5" y="-37" width="53" height="74" preserveAspectRatio="xMidYMid meet" pointerEvents="none"/>
      <g clipPath={`url(#${id}contents)`} pointerEvents="none">
        {w.papers.map((p,i)=>{
          if(!p.inside) return null
          const pose=packagingInBasket[i]??{x:-13+(p.dust??0)*8,y:25,size:18,angle:p.angle}
          const {x,y,size,angle}=pose
          return <image key={i} data-bin-dust={p.dust} href={(litter[i]??dustSprite).image}
            x={-size/2} y={-size/2} width={size} height={size}
            transform={`translate(${x} ${y}) rotate(${angle})`} />
        })}
        {Array.from(slippers.current,(side,index)=>{
          const x=side==="left"?-6:5
          const y=23-packagingCount*1.65-index*7
          const angle=side==="left"?67:-56
          return <image key={side} data-slipper={side} href={slipperImages[side]}
            x="-11" y="-15" width="22" height="30"
            transform={`translate(${x} ${y}) rotate(${angle})`} />
        })}
        <image href={binPhoto} x="-26.5" y="-37" width="53" height="74" opacity=".42"/>
      </g>

      <ellipse cx="0" cy="-30.4" rx="25.2" ry="5.1" fill="none" stroke="#383838" strokeWidth="1.25" pointerEvents="none"/>
      <ellipse className="office-trash-outline" cx="0" cy="-30.4" rx="25.2" ry="5.1" fill="none" stroke="#a87b4e" strokeWidth=".8" pointerEvents="none"/>
    </g>
    {w.papers.map((p,i)=>p.inside||(i===paperIndex&&w.paperHidden)?null:<g key={i} className="office-trash-object office-paper" role="button" tabIndex={0} aria-label={p.dust===undefined
      ? text("Упаковка. Перетащите в урну.","Packaging. Drag into the basket.","Таңгак. Челекке сүйрөңүз.")
      : text("Пыль. Перетащите в урну.","Dust. Drag into the basket.","Чаң. Челекке сүйрөңүз.")} onPointerDown={e=>down(e,i)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();p.inside=true;render()}}} transform={`translate(${p.x} ${p.y}) rotate(${p.angle}) scale(${p.size/9})`}>
      <rect x="-12" y="-12" width="24" height="24" fill="transparent"/>
      <image data-litter={i===paperIndex?"paper":undefined} data-spilled-dust={p.dust} href={(litter[i]??dustSprite).image} x="-10" y="-10" width="20" height="20" pointerEvents="none"/>
    </g>)}
  </svg></div>
}
