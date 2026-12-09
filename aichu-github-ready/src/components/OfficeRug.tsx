import { useId, useLayoutEffect, useRef, useState, type PointerEvent, type Ref } from "react"
import rug from "@/assets/atelier/office-rug.webp"
import paper from "@/assets/atelier/litter-paper.webp"

type Point = { x:number; y:number }
const corners = [
  { x:70,y:8 }, { x:530,y:8 }, { x:565,y:194 }, { x:35,y:194 },
]
const dust = [
  [.17,.14,1.4],[.44,.15,1.7],[.25,.25,1.2],[.4,.28,2.4],[.14,.47,1.1],
  [.62,.19,1.7],[.23,.38,2.1],[.51,.1,1.1],[.12,.33,1.2],[.29,.57,1.3],
]
const clamp = (value:number,min:number,max:number)=>Math.max(min,Math.min(max,value))
const mix = (a:Point,b:Point,t:number)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t})
const points = (list:Point[])=>list.map(({x,y})=>`${x},${y}`).join(" ")
const positionAt = ({x,y}:Point)=>({left:`${x/6}%`,top:`${y/2}%`})

function cornerFold(index:number,amount:number) {
  const corner=corners[index]
  const before=mix(corner,corners[(index+3)%4],amount*(index%2===0?.48:.31))
  const after=mix(corner,corners[(index+1)%4],amount*(index%2===0?.31:.48))
  const middle=mix(before,after,.5)
  return {corner,before,after,tip:mix(corner,middle,2.04)}
}

function contains(polygon:Point[], point:Point) {
  return polygon.every((a,index)=>{
    const b=polygon[(index+1)%polygon.length]
    return (b.x-a.x)*(point.y-a.y)-(b.y-a.y)*(point.x-a.x)>=0
  })
}

type Props = {
  text:(ru:string,en:string,ky:string)=>string
  hasPaper:boolean
  dropZone:Ref<HTMLButtonElement>
  onRetrieve:(x:number,y:number)=>void
}

type Gesture = {
  pointer:number
  kind:"slide" | "roll" | number
  start:Point
  offset:Point
  amount:number
  moved:boolean
}

export default function OfficeRug({text,hasPaper,dropZone,onRetrieve}:Props) {
  const id=useId().replace(/[^a-zA-Z0-9]/g,"")
  const surface=useRef<HTMLDivElement>(null)
  const [offset,setOffset]=useState<Point>({x:0,y:0})
  const [corner,setCorner]=useState(2)
  const [lift,setLift]=useState(0)
  const [roll,setRoll]=useState(0)
  const [paperSpot,setPaperSpot]=useState<Point>()
  const gesture=useRef<Gesture|null>(null)
  const animation=useRef<Animation|null>(null)
  const fold=cornerFold(corner,lift)
  const rollEdge=194-170*roll
  const rollLeft=mix(corners[3],corners[0],(194-rollEdge)/186)
  const rollRight=mix(corners[2],corners[1],(194-rollEdge)/186)
  const flat=roll>0
    ? [corners[0],corners[1],rollRight,rollLeft]
    : corners.flatMap((point,index)=>index===corner&&lift>0?[fold.before,fold.after]:[point])
  const open=lift>.62
  const dropPoint=mix(fold.corner,mix(fold.before,fold.after,.5),.58)

  const box=surface.current
  const offsetInRug=box ? {x:offset.x/box.offsetWidth*600,y:offset.y/box.offsetHeight*200}:{x:0,y:0}
  const exposedPaper=paperSpot && {x:paperSpot.x-offsetInRug.x,y:paperSpot.y-offsetInRug.y}
  const paperVisible=hasPaper&&exposedPaper&&!contains(flat,exposedPaper)

  useLayoutEffect(()=>{
    if(!hasPaper) setPaperSpot(undefined)
    else if(!paperSpot) setPaperSpot({x:dropPoint.x+offsetInRug.x,y:dropPoint.y+offsetInRug.y})
  },[hasPaper,paperSpot,dropPoint.x,dropPoint.y,offsetInRug.x,offsetInRug.y])

  function settle(setAmount:(amount:number)=>void,from:number,to:number) {
    animation.current?.cancel()
    if(from===to||window.matchMedia("(prefers-reduced-motion: reduce)").matches){
      setAmount(to)
      return
    }
    const clock=new Animation(new KeyframeEffect(null,[],{duration:280,easing:"ease-out"}),document.timeline)
    animation.current=clock
    clock.play()
    function step() {
      if(animation.current!==clock||clock.playState==="idle") return
      const progress=clock.effect?.getComputedTiming().progress??1
      setAmount(from+(to-from)*progress)
      if(clock.playState!=="finished") requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }

  function start(event:PointerEvent<HTMLButtonElement>,kind:Gesture["kind"]) {
    if(event.button!==0||gesture.current) return
    animation.current?.cancel()
    const amount=kind==="roll"?roll:kind===corner?lift:0
    if(typeof kind==="number"){
      setRoll(0)
      setCorner(kind)
      setLift(amount)
    }else if(kind==="roll") setLift(0)
    gesture.current={pointer:event.pointerId,kind,start:{x:event.clientX,y:event.clientY},offset,amount,moved:false}
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function move(event:PointerEvent<HTMLButtonElement>) {
    const current=gesture.current
    const rugBox=surface.current
    if(current?.pointer!==event.pointerId||!rugBox) return
    const dx=event.clientX-current.start.x,dy=event.clientY-current.start.y
    if(Math.hypot(dx,dy)>4) current.moved=true
    if(!current.moved) return
    if(current.kind==="slide"){
      const scene=rugBox.parentElement!.getBoundingClientRect()
      const rect=rugBox.getBoundingClientRect()
      setOffset({
        x:clamp(current.offset.x+dx,offset.x+scene.left-rect.left,offset.x+scene.right-rect.right),
        y:clamp(current.offset.y+dy,offset.y+scene.top+scene.height*.35-rect.top,offset.y+scene.bottom-rect.bottom),
      })
    }else if(current.kind==="roll"){
      setRoll(clamp(current.amount-dy/(rugBox.clientHeight*.85),0,1))
    }else{
      const directionX=current.kind===0||current.kind===3?1:-1
      const directionY=current.kind<2?1:-1
      setLift(clamp(current.amount+(directionX*dx*.4+directionY*dy)/Math.max(28,rugBox.clientHeight*.27),0,1))
    }
  }

  function end(event:PointerEvent<HTMLButtonElement>) {
    const current=gesture.current
    if(current?.pointer!==event.pointerId) return
    gesture.current=null
    if(current.kind==="slide") return
    const rolling=current.kind==="roll"
    const amount=rolling?roll:lift
    const next=event.type!=="pointerup"?current.amount:current.moved?Number(amount>.36):Number(current.amount<.65)
    settle(rolling?setRoll:setLift,amount,next)
  }

  function toggleCorner(index:number) {
    setRoll(0)
    setCorner(index)
    settle(setLift,index===corner?lift:0,Number(index!==corner||!open))
  }

  const cornerLabels=[
    text("Дальний левый угол","Far left corner","Алыскы сол бурч"),
    text("Дальний правый угол","Far right corner","Алыскы оң бурч"),
    text("Ближний правый угол","Near right corner","Жакынкы оң бурч"),
    text("Ближний левый угол","Near left corner","Жакынкы сол бурч"),
  ]
  const bindings={onPointerMove:move,onPointerUp:end,onPointerCancel:end,onLostPointerCapture:end}

  return <div ref={surface} className="office-rug" style={{marginLeft:offset.x,marginBottom:-offset.y}}>
    <svg viewBox="0 0 600 200" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <clipPath id={id}><polygon points={points(flat)}/></clipPath>
        <clipPath id={id+"fold"}>
          <path d={`M${fold.before.x} ${fold.before.y}L${fold.after.x} ${fold.after.y}Q${fold.tip.x+10} ${fold.tip.y+15} ${fold.tip.x} ${fold.tip.y}Q${fold.tip.x-10} ${fold.tip.y+15} ${fold.before.x} ${fold.before.y}Z`}/>
        </clipPath>
        <linearGradient id={id+"backing"} x2="0" y2="1">
          <stop stopColor="#b58b72" stopOpacity=".73"/>
          <stop offset="1" stopColor="#3e221a" stopOpacity=".83"/>
        </linearGradient>
        <linearGradient id={id+"roll"} x2="0" y2="1">
          <stop stopColor="#543027" stopOpacity=".62"/>
          <stop offset=".44" stopColor="#eac29a" stopOpacity=".27"/>
          <stop offset="1" stopColor="#281318" stopOpacity=".66"/>
        </linearGradient>
        <pattern id={id+"fabric"} width="600" height="200" patternUnits="userSpaceOnUse">
          <image href={rug} width="600" height="200" preserveAspectRatio="none"/>
        </pattern>
      </defs>
      <polygon points={points(flat)} transform="translate(0 3)" fill="#584038" opacity=".19"/>
      {lift>0 && <g opacity={Math.min(1,lift*2)}>
        <polygon points={points([fold.before,fold.corner,fold.after])} fill="#ebe4dc"/>
        {dust.map(([u,v,r],index)=>{
          const a=mix(fold.corner,fold.before,u)
          const b=mix(fold.corner,fold.after,v)
          return <circle key={index} cx={a.x+b.x-fold.corner.x} cy={a.y+b.y-fold.corner.y} r={r} fill="#765a47" opacity=".6"/>
        })}
      </g>}
      <image href={rug} width="600" height="200" preserveAspectRatio="none" clipPath={`url(#${id})`}/>
      {lift>0 && <g clipPath={`url(#${id}fold)`}>
        <rect width="600" height="200" fill="#79513e"/>
        <image href={rug} width="600" height="200" preserveAspectRatio="none" opacity=".48"/>
        <rect width="600" height="200" fill={`url(#${id}backing)`}/>
      </g>}
      {roll>0 && <g>
        <rect x={rollLeft.x} y={rollEdge-11} width={rollRight.x-rollLeft.x} height={14+12*roll}
          rx="9" fill={`url(#${id}fabric)`}/>
        <rect x={rollLeft.x} y={rollEdge-11} width={rollRight.x-rollLeft.x} height={14+12*roll}
          rx="9" fill={`url(#${id}roll)`}/>
        <ellipse cx={rollRight.x-7} cy={rollEdge-4+6*roll} rx="7" ry={6+5*roll} fill="#58332a" stroke="#bc9173" strokeWidth="2"/>
      </g>}
    </svg>
    <button type="button" className="office-rug-slide"
      aria-label={text("Сдвинуть ковёр","Move the rug","Килемди жылдыруу")}
      onPointerDown={event=>start(event,"slide")} {...bindings}
      onKeyDown={event=>{
        const step:Record<string,Point>={ArrowLeft:{x:-12,y:0},ArrowRight:{x:12,y:0},ArrowUp:{x:0,y:-12},ArrowDown:{x:0,y:12}}
        const delta=step[event.key]
        const scene=surface.current?.parentElement
        if(!delta||!scene) return
        event.preventDefault()
        setOffset({x:clamp(offset.x+delta.x,-scene.clientWidth*.07,scene.clientWidth*.08),
          y:clamp(offset.y+delta.y,-scene.clientHeight*.25,scene.clientHeight*.06)})
      }}/>
    {corners.map((point,index)=><button key={index} type="button" className="office-rug-corner"
      style={positionAt(index===corner&&open?mix(fold.tip,mix(fold.before,fold.after,.5),.25):mix(point,{x:300,y:100},.1))}
      aria-expanded={index===corner&&open}
      aria-label={cornerLabels[index]}
      onPointerDown={event=>start(event,index)} {...bindings}
      onClick={event=>{if(event.detail===0) toggleCorner(index)}}/>)}
    <button type="button" className="office-rug-roll" style={positionAt({x:300,y:rollEdge-9})}
      aria-pressed={roll>.65}
      aria-label={roll>.65?text("Развернуть ковёр","Unroll the rug","Килемди жаюу"):text("Свернуть ковёр","Roll up the rug","Килемди түрүү")}
      onPointerDown={event=>start(event,"roll")} {...bindings}
      onClick={event=>{if(event.detail===0){setLift(0);settle(setRoll,roll,Number(roll<.65))}}}/>
    {open&&!hasPaper && <button className="office-rug-underneath" type="button" ref={dropZone} disabled
      style={positionAt(dropPoint)} aria-hidden="true"/>}
    {paperVisible && <button className="office-rug-underneath" type="button" style={positionAt(exposedPaper)}
      aria-label={text("Достать бумагу из-под ковра","Retrieve the paper from under the rug","Килемдин астындагы кагазды алуу")}
      onClick={event=>{
        const rect=event.currentTarget.getBoundingClientRect()
        onRetrieve(rect.left+rect.width/2,rect.top+rect.height/2)
      }}><img src={paper} alt="" draggable={false}/></button>}
  </div>
}
