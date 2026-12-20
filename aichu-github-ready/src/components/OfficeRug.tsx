import { visit } from "./Aichu"
import { useId, useLayoutEffect, useRef, useState, type PointerEvent, type Ref } from "react"
import rug from "@/assets/atelier/office-rug.webp"
import backing from "@/assets/atelier/office-rug-backing.webp"
import dust from "@/assets/atelier/office-rug-dust.webp"
import paper from "@/assets/atelier/litter-paper.webp"

type Point = { x:number; y:number }
const corners = [
  { x:121,y:8 }, { x:479,y:8 }, { x:565,y:194 }, { x:35,y:194 },
]
const dustPatches = [
  {x:161,y:24,angle:12,scale:.82},
  {x:439,y:26,angle:-19,scale:.9},
  {x:516,y:166,angle:9,scale:1.04},
  {x:84,y:169,angle:-15,scale:.88},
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
  collectedDust:ReadonlySet<number>
  onDepositDust:(patch:number,x?:number,y?:number)=>void
  onRetrieve:(x:number,y:number)=>void
}

type Gesture = {
  pointer:number
  kind:"roll" | number
  start:Point
  amount:number
  moved:boolean
}

export default function OfficeRug({text,hasPaper,dropZone,onRetrieve,collectedDust,onDepositDust}:Props) {
  const id=useId().replace(/[^a-zA-Z0-9]/g,"")
  const surface=useRef<HTMLDivElement>(null)
  const dustPointer=useRef<number | undefined>(undefined)
  const [dustDrag,setDustDrag]=useState<{ patch:number; point:Point }>()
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
  const radius=2+15*Math.sqrt(roll)
  const rollCenter=rollEdge-radius+1
  const capWidth=radius*.48
  const rollTop=rollCenter-radius
  const rollBottom=rollCenter+radius
  const rollBody=`M${rollLeft.x} ${rollTop}H${rollRight.x}
    A${capWidth} ${radius} 0 0 1 ${rollRight.x} ${rollBottom}H${rollLeft.x}
    A${capWidth} ${radius} 0 0 1 ${rollLeft.x} ${rollTop}Z`
  const rollLayers=points(Array.from({length:85},(_,index)=>{
    const progress=index/84
    const angle=Math.PI*2*(1+roll*2.7)*progress
    const spiralRadius=.12+.85*progress
    return {
      x:rollRight.x+capWidth*spiralRadius*Math.cos(angle),
      y:rollCenter+radius*spiralRadius*Math.sin(angle),
    }
  }))
  const flat=roll>0
    ? [corners[0],corners[1],rollRight,rollLeft]
    : corners.flatMap((point,index)=>index===corner&&lift>0?[fold.before,fold.after]:[point])
  const open=lift>.62
  const dropPoint=mix(fold.corner,mix(fold.before,fold.after,.5),.58)

  const paperVisible=hasPaper&&paperSpot&&!contains(flat,paperSpot)

  useLayoutEffect(()=>{
    if(!hasPaper) setPaperSpot(undefined)
    else if(!paperSpot) setPaperSpot({x:dropPoint.x,y:dropPoint.y})
  },[hasPaper,paperSpot,dropPoint.x,dropPoint.y])

  function dustPoint(event:PointerEvent<SVGGElement>) {
    const rect=surface.current!.getBoundingClientRect()
    // Undo the perspective of the floor before testing the fold and dust positions.
    const fromFront=(rect.bottom-event.clientY)/rect.height
    const v=fromFront/(1.25-.25*fromFront)
    return {x:300+(event.clientX-rect.left-rect.width/2)*600*(1+.25*v)/rect.width,y:200*(1-v)}
  }

  function endDust(event:PointerEvent<SVGGElement>,patch:number) {
    if(dustPointer.current!==event.pointerId) return
    dustPointer.current=undefined
    setDustDrag(undefined)
    if(event.type==="pointerup") onDepositDust(patch,event.clientX,event.clientY)
  }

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
    event.preventDefault()
    animation.current?.cancel()
    const amount=kind==="roll"?roll:kind===corner?lift:0
    if(typeof kind==="number"){
      setRoll(0)
      setCorner(kind)
      setLift(amount)
    }else if(kind==="roll") setLift(0)
    gesture.current={pointer:event.pointerId,kind,start:{x:event.clientX,y:event.clientY},amount,moved:false}
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function move(event:PointerEvent<HTMLButtonElement>) {
    const current=gesture.current
    const rugBox=surface.current
    if(current?.pointer!==event.pointerId||!rugBox) return
    const dx=event.clientX-current.start.x,dy=event.clientY-current.start.y
    if(Math.hypot(dx,dy)>4) current.moved=true
    if(!current.moved) return
    if(current.kind==="roll"){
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
    const rolling=current.kind==="roll"
    const amount=rolling?roll:lift
    const next=event.type!=="pointerup"?current.amount:current.moved?Number(amount>.36):Number(current.amount<.65)
    const finish=()=>settle(rolling?setRoll:setLift,amount,next)
    if(event.type==="pointerup" && !current.moved) visit(event.currentTarget,finish)
    else finish()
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

  return <div className="rug-plane"><div ref={surface} className="office-rug">
    <svg viewBox="0 0 600 200" preserveAspectRatio="none" aria-label={text("Ковёр","Rug","Килем")}>
      <defs>
        <clipPath id={id}><polygon points={points(flat)}/></clipPath>
        <clipPath id={id+"uncovered"}>
          <path clipRule="evenodd" d={`M-900 -900H1500V1100H-900Z M${points(flat)}Z`}/>
        </clipPath>
        <clipPath id={id+"dust-floor"}><polygon points={points(corners)}/></clipPath>
        <clipPath id={id+"fold"}>
          <path d={`M${fold.before.x} ${fold.before.y}L${fold.after.x} ${fold.after.y}Q${fold.tip.x+10} ${fold.tip.y+15} ${fold.tip.x} ${fold.tip.y}Q${fold.tip.x-10} ${fold.tip.y+15} ${fold.before.x} ${fold.before.y}Z`}/>
        </clipPath>
        <linearGradient id={id+"backing"} x2="0" y2="1">
          <stop stopColor="#4a2d24" stopOpacity=".32"/>
          <stop offset=".47" stopColor="#f1d9b8" stopOpacity=".08"/>
          <stop offset="1" stopColor="#38231f" stopOpacity=".4"/>
        </linearGradient>
        <linearGradient id={id+"floor-shadow"} x2="0" y2="1">
          <stop stopColor="#462e26" stopOpacity=".2"/>
          <stop offset="1" stopColor="#462e26" stopOpacity="0"/>
        </linearGradient>
        <clipPath id={id+"roll-body"}><path d={rollBody}/></clipPath>
        <linearGradient id={id+"roll"} x2="0" y2="1">
          <stop stopColor="#30201b" stopOpacity=".33"/>
          <stop offset=".32" stopColor="#ffe1ba" stopOpacity=".16"/>
          <stop offset=".61" stopColor="#38201a" stopOpacity=".05"/>
          <stop offset="1" stopColor="#281318" stopOpacity=".61"/>
        </linearGradient>
        <radialGradient id={id+"roll-contact"}>
          <stop stopColor="#35221b" stopOpacity=".37"/>
          <stop offset="1" stopColor="#35221b" stopOpacity="0"/>
        </radialGradient>
      </defs>
      <polygon points={points(flat)} transform="translate(0 3)" fill="#584038" opacity=".19"/>
      <g clipPath={`url(#${id}uncovered)`}>
        <g clipPath={`url(#${id}dust-floor)`}>
          {dustPatches.map(({x,y,angle,scale},index)=>{
            if(collectedDust.has(index)) return null
            const exposed=!contains(flat,{x,y})
            return <g key={index} data-rug-dust={index} className="office-rug-dust"
              role="button" tabIndex={exposed?0:-1}
              aria-label={text("Комочек пыли. Перетащить в урну","Dust clump. Move to the wastebasket","Чаң. Челекке жылдыруу")}
              transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}
              onPointerDown={event=>{
                if(event.button!==0||dustPointer.current!==undefined) return
                event.preventDefault()
                dustPointer.current=event.pointerId
                event.currentTarget.setPointerCapture(event.pointerId)
                setDustDrag({patch:index,point:dustPoint(event)})
              }}
              onPointerMove={event=>{
                if(dustPointer.current===event.pointerId) setDustDrag({patch:index,point:dustPoint(event)})
              }}
              onPointerUp={event=>endDust(event,index)} onPointerCancel={event=>endDust(event,index)}
              onLostPointerCapture={event=>endDust(event,index)}
              onKeyDown={event=>{
                if(!exposed||(event.key!=="Enter"&&event.key!==" ")) return
                event.preventDefault()
                onDepositDust(index)
              }}>
              <image href={dust} x="-48" y="-25" width="96" height="50" preserveAspectRatio="none"
                opacity={dustDrag?.patch===index?0:1}/>
              <rect x="-45" y="-23" width="90" height="46" fill="transparent"/>
            </g>
          })}
        </g>
      </g>
      {lift>0 && <polygon points={points([fold.before,fold.corner,fold.after])}
        fill={`url(#${id}floor-shadow)`} opacity={lift}/>}
      <image href={rug} width="600" height="200" preserveAspectRatio="none" clipPath={`url(#${id})`}/>
      {lift>0 && <g clipPath={`url(#${id}fold)`}>
        <image href={backing} x={fold.tip.x-148} y={fold.tip.y-100}
          width="296" height="200" preserveAspectRatio="none"/>
        <rect width="600" height="200" fill={`url(#${id}backing)`}/>
        <line x1={fold.before.x} y1={fold.before.y} x2={fold.after.x} y2={fold.after.y}
          stroke="#543328" strokeOpacity=".64" strokeWidth="2"/>
      </g>}
      {roll>0 && <g className="office-rug-rolled">
        <ellipse cx="300" cy={rollBottom+2} rx={(rollRight.x-rollLeft.x)/2+capWidth}
          ry={radius*.52} fill={`url(#${id}roll-contact)`} opacity={Math.min(1,roll*6)}/>
        <g clipPath={`url(#${id}roll-body)`}>
          <image href={backing} x={rollLeft.x-capWidth} y={rollTop-radius}
            width={rollRight.x-rollLeft.x+capWidth*2} height={radius*4.1} preserveAspectRatio="none"/>
          <path d={rollBody} fill={`url(#${id}roll)`}/>
        </g>
        <ellipse cx={rollRight.x} cy={rollCenter} rx={capWidth} ry={radius}
          fill="#805341" stroke="#432a20" strokeWidth="1.1"/>
        <polyline points={rollLayers} fill="none" stroke="#4d3025"
          strokeWidth="2" strokeLinecap="round"/>
        <polyline points={rollLayers} transform="translate(-.6 -.7)" fill="none"
          stroke="#c09a79" strokeWidth=".75" strokeLinecap="round"/>
      </g>}
    </svg>
    {dustDrag && <img className="office-rug-dust-dragged" src={dust} alt="" draggable={false}
      style={positionAt(dustDrag.point)} />}
    {corners.map((point,index)=><button key={index} type="button" className="office-rug-corner"
      style={positionAt(index===corner&&open?mix(fold.tip,mix(fold.before,fold.after,.5),.25):mix(point,{x:300,y:100},.1))}
      aria-expanded={index===corner&&open}
      aria-label={cornerLabels[index]}
      onPointerDown={event=>start(event,index)} {...bindings}
      onClick={event=>{if(event.detail===0) visit(event.currentTarget,()=>toggleCorner(index))}}/>)}
    <button type="button" className="office-rug-roll" style={positionAt({x:300,y:roll>0?rollCenter:rollEdge-9})}
      aria-pressed={roll>.65}
      aria-label={roll>.65?text("Развернуть ковёр","Unroll the rug","Килемди жаюу"):text("Свернуть ковёр","Roll up the rug","Килемди түрүү")}
      onPointerDown={event=>start(event,"roll")} {...bindings}
      onClick={event=>{if(event.detail===0) visit(event.currentTarget,()=>{setLift(0);settle(setRoll,roll,Number(roll<.65))})}}/>
    {open&&!hasPaper && <button className="office-rug-underneath" type="button" ref={dropZone} disabled
      style={positionAt(dropPoint)} aria-hidden="true"/>}
    {paperVisible && <button className="office-rug-underneath" type="button" style={positionAt(paperSpot)}
      aria-label={text("Достать бумагу из-под ковра","Retrieve the paper from under the rug","Килемдин астындагы кагазды алуу")}
      onClick={event=>{
        const rect=event.currentTarget.getBoundingClientRect()
        visit(event.currentTarget,()=>onRetrieve(rect.left+rect.width/2,rect.top+rect.height/2))
      }}><img src={paper} alt="" draggable={false}/></button>}
  </div></div>
}
