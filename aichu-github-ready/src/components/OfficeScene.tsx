import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react"
import { Aichu, visit } from "./Aichu"
import "./office-scene.css"
import { WallNotes } from "./WallNotes"
import copier from "@/assets/atelier/copier.webp"
import masaka from "@/assets/atelier/masaka-0.webp"
import nurba from "@/assets/atelier/nurba-home.webp"
import leftSlipper from "@/assets/atelier/office-slipper-left.webp"
import rightSlipper from "@/assets/atelier/office-slipper-right.webp"
import OfficeRug from "./OfficeRug"
import OfficeTrash, { type SlipperSide, type WastebasketHandle } from "./OfficeTrash"

type SlipperProps = {
  side:SlipperSide
  src:string
  alt:string
  initialLeft?:number
  onDeposit:(side:SlipperSide,x:number,y:number)=>boolean
}

function stepSlipper(p: {x:number; y:number; vx:number; vy:number}, dt:number, maxX:number, maxY:number, gravity:number) {
  // Pixels, seconds, positive Y upwards from the floor.
  p.y += p.vy*dt - gravity*dt*dt/2
  p.vy -= gravity*dt
  if (p.y > maxY) { p.y = maxY; p.vy = 0 }
  if (p.y <= 0) {
    p.y = 0
    p.vy = p.vy < -gravity*.055 ? -p.vy*.14 : 0
    p.vx = Math.sign(p.vx)*Math.max(0, Math.abs(p.vx)-gravity*.65*dt)
  }
  p.x += p.vx*dt
  if (p.x < 0 || p.x > maxX) {
    p.x = Math.min(maxX, Math.max(0,p.x))
    p.vx *= -.12
  }
}

function OfficeSlipper({ side, src, alt, initialLeft, onDeposit }:SlipperProps) {
  const [left,setLeft] = useState(initialLeft)
  const [height,setHeight] = useState(0)
  const [held,setHeld] = useState(false)
  const [depth,setDepth] = useState<number>()
  const frame = useRef(0)
  const motion = useRef({pointer:-1,x:0,y:0,vx:0,vy:0,px:0,py:0,time:0,maxX:0,maxY:0,w:1,h:1,base:0,foot:0,size:0})
  useEffect(()=>()=>cancelAnimationFrame(frame.current),[])

  function paint() {
    const p = motion.current
    setLeft(100*p.x/p.w)
    setHeight(100*p.y/p.h)
  }

  function grabSlipper(event:PointerEvent<HTMLImageElement>) {
    const p = motion.current
    if (event.button !== 0 || p.pointer !== -1) return
    event.preventDefault()
    cancelAnimationFrame(frame.current)
    const image = event.currentTarget
    const scene = image.parentElement!
    const base = (depth ?? parseFloat(getComputedStyle(image).getPropertyValue("--floor")))*scene.clientHeight/100
    const floor = scene.clientHeight-base
    Object.assign(p,{pointer:event.pointerId,x:image.offsetLeft,y:height*scene.clientHeight/100,
      base,foot:base+height*scene.clientHeight/100,size:image.offsetHeight,
      px:event.clientX,py:event.clientY,vx:0,vy:0,time:event.timeStamp,w:scene.clientWidth,h:scene.clientHeight,
      maxX:scene.clientWidth-image.offsetWidth,maxY:floor-image.offsetHeight})
    setHeld(true)
    image.setPointerCapture(event.pointerId)
  }

  function moveSlipper(event:PointerEvent<HTMLImageElement>) {
    const p = motion.current
    if (p.pointer !== event.pointerId) return
    const x = Math.max(0,Math.min(p.maxX,p.x+event.clientX-p.px))
    const foot = Math.max(.02*p.h,Math.min(p.h-p.size,p.foot+p.py-event.clientY))
    const y = Math.max(0,foot-p.h*.29)
    const dt = Math.max(.004,(event.timeStamp-p.time)/1000)
    const blend = Math.min(1,dt/.035)
    p.vx += ((x-p.x)/dt-p.vx)*blend
    p.vy += ((foot-p.foot)/dt-p.vy)*blend
    Object.assign(p,{x,y,foot,px:event.clientX,py:event.clientY,time:event.timeStamp})
    setDepth(Math.min(29,foot/p.h*100))
    paint()
  }

  function releaseSlipper(event:PointerEvent<HTMLImageElement>) {
    const p = motion.current
    if (p.pointer !== event.pointerId) return
    p.pointer = -1
    setHeld(false)
    if (event.type==="pointerup" && onDeposit(side,event.clientX,event.clientY)) return
    const scene=event.currentTarget.parentElement!
    // Dragging over the floor places the slipper. Above the floor, drop it from
    // the release height onto its previous depth, retaining the throw velocity.
    const placed = p.foot <= p.h*.29
    let base = placed ? p.foot : p.base
    const bounds=scene.getBoundingClientRect()
    const center=bounds.left+p.x+event.currentTarget.offsetWidth/2
    for (const piece of Array.from(scene.querySelectorAll<HTMLElement>(".office-chair,.office-chest"))) {
      const box=piece.getBoundingClientRect()
      if(center>box.left && center<box.right) {
        const clearance=piece.classList.contains("office-chair") ? box.height*.02 : box.height*.11
        base=Math.min(base,Math.max(.02*p.h,bounds.bottom-box.bottom+clearance))
      }
    }
    p.y=Math.max(0,p.foot-base)
    p.maxY=p.h-base-p.size
    setDepth(100*base/p.h)
    paint()
    if (placed || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setHeight(0)
      return
    }
    const speed = Math.hypot(p.vx,p.vy)
    const scale = event.type==="pointerup" ? Math.min(1,2*p.h/Math.max(1,speed))*Math.max(0,1-(event.timeStamp-p.time)/90) : 0
    p.vx *= scale
    p.vy *= scale
    // Approximate scale from the 75 cm desk and its rendered height.
    const desk = scene.querySelector<HTMLElement>(".office-desk")
    const gravity = 9.81*(desk?.offsetHeight || p.h*.3)/.75
    let last = performance.now()
    function tick(now:number) {
      let dt = Math.min(.08,(now-last)/1000)
      last = now
      while (dt>0) {
        const step = Math.min(dt,1/120)
        stepSlipper(p,step,p.maxX,p.maxY,gravity)
        dt -= step
      }
      paint()
      if (p.y || p.vy || p.vx) frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
  }

  const x = left===undefined ? undefined : left+"%"
  const behind = !held && !height && (depth ?? 0)>18 ? " behind-desk" : ""
  const placement:CSSProperties & {"--depth-scale":number; "--floor"?:string} = {
    left:x, "--depth-scale":depth===undefined ? 1 : Math.min(1.08,(55.5-depth)/47.5),
    "--floor":depth===undefined ? undefined : depth+"%"
  }
  return <>
    <span aria-hidden="true" className={`slipper-shadow office-slippers--${side}${behind}`}
      style={{...placement,opacity:1/(1+height*.18)}} />
    <img className={`office-slippers office-slippers--${side}${held || height>0 ? " is-airborne" : behind}`}
      src={src} alt={alt} draggable={false}
      style={{...placement,bottom:`calc(var(--floor) + ${height}%)`}}
      onPointerDown={grabSlipper} onPointerMove={moveSlipper}
      onPointerUp={releaseSlipper} onLostPointerCapture={releaseSlipper}
      onDoubleClick={e=>visit(e.currentTarget,()=>{
        cancelAnimationFrame(frame.current)
        setLeft(undefined);setDepth(undefined);setHeight(0)
      })} />
  </>
}

function StudioClock() {
  const [time,setTime]=useState(()=>new Date())
  useEffect(()=>{
    const timer=window.setInterval(()=>setTime(new Date()),1000)
    return ()=>window.clearInterval(timer)
  },[])
  const minutes=time.getMinutes()+time.getSeconds()/60
  return <div className="studio-clock" role="img" aria-label={time.toLocaleTimeString()}>
    <svg viewBox="-50 -50 100 100" aria-hidden="true">
      {Array.from({length:60},(_,i)=><path key={i} d={i%5 ? "M0 -47v2" : "M0 -47v5"}
        transform={`rotate(${i*6})`} stroke="#383838" strokeWidth={i%5 ? .55 : 1.6} />)}
      {Array.from({length:12},(_,i)=><text key={i} x={35*Math.sin(i*Math.PI/6)} y={35*-Math.cos(i*Math.PI/6)+4}
        fontFamily="Arial,sans-serif" fontSize="12" textAnchor="middle" fill="#242425">{i||12}</text>)}
      <g stroke="#19191a" strokeLinecap="round">
        <path d="M0 4V-24" strokeWidth="3.6" transform={`rotate(${time.getHours()*30+minutes/2})`} />
        <path d="M0 5V-39" strokeWidth="2.4" transform={`rotate(${minutes*6})`} />
        <path d="M0 9V-42" strokeWidth=".85" transform={`rotate(${time.getSeconds()*6})`} />
      </g>
      <circle r="2.7" fill="#343435" />
    </svg>
  </div>
}

function OfficeChair({label}:{label:string}) {
  const [position,setPosition] = useState(27)
  const [view,setView] = useState(0)
  const drag = useRef<{id:number; x:number; start:number; distance:number} | null>(null)
  const moved = useRef(false)
  const move = (value:number)=>setPosition(Math.max(0,Math.min(100,value)))
  const chair = useRef<HTMLButtonElement>(null)
  useEffect(()=>{
    const button = chair.current
    if (!button) return
    let total = 0
    let last = 0
    const swivel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey || !event.deltaY || Math.abs(event.deltaX)>Math.abs(event.deltaY)) return
      event.preventDefault()
      const delta = event.deltaY * (event.deltaMode===1 ? 16 : event.deltaMode===2 ? 80 : 1)
      if (event.timeStamp-last>180 || total*delta<0) total=0
      last=event.timeStamp
      total+=delta
      if (Math.abs(total)<40) return
      const step=Math.sign(total)
      total=0
      setView(v=>(v+step+8)%8)
    }
    button.addEventListener("wheel",swivel,{passive:false})
    return ()=>button.removeEventListener("wheel",swivel)
  },[])
  const shown = position
  return <div className="chair-track">
    <button ref={chair} type="button" className="office-chair" title={label} aria-label={label}
      style={{left:shown+"%",transform:`translateX(-${shown}%)`}}
      onPointerDown={event=>{
        if(event.button!==0 || drag.current) return
        const button=event.currentTarget
        moved.current=false
        drag.current={id:event.pointerId,x:event.clientX,start:shown,distance:button.parentElement!.clientWidth-button.offsetWidth}
        button.setPointerCapture(event.pointerId)
      }}
      onPointerMove={event=>{
        const d=drag.current
        if(!d || d.id!==event.pointerId) return
        const dx=event.clientX-d.x
        if(!moved.current && Math.abs(dx)<4) return
        moved.current=true
        move(d.start+100*dx/d.distance)
      }}
      onLostPointerCapture={event=>{if(drag.current?.id===event.pointerId) drag.current=null}}
      onClick={event=>{
        if(moved.current && event.detail!==0) return
        const turn=()=>setView(v=>(v+1)%8)
        const button=event.currentTarget
        if(button.closest(".office-scene")?.querySelector(".office-aichu[data-seated]")) turn()
        else visit(button,turn)
      }}
      onKeyDown={event=>{
        if(event.key==="ArrowLeft" || event.key==="ArrowRight"){
          event.preventDefault()
          move(shown+(event.key==="ArrowLeft" ? -5 : 5))
        }
      }}>
      <span data-view={Math.min(view,8-view)} className={view>4 ? "reverse" : undefined} />
    </button>
  </div>
}

function OfficeChest({labels,handle}:{labels:string[];handle:string}) {
  const [out,setOut] = useState(false)
  const [open,setOpen] = useState<number | null>(null)
  return <div className="office-chest" data-out={out}>
    <button type="button" className="chest-top" aria-label={handle} aria-pressed={out}
      onClick={e=>visit(e.currentTarget,()=>{setOpen(null);setOut(value=>!value)})} />
    {labels.map((label,index)=>
      <div key={index} className="office-drawer">
        <button type="button" aria-label={label} aria-expanded={open===index}
          onClick={e=>visit(e.currentTarget,()=>setOpen(current=>current===index ? null : index))} />
      </div>
    )}
  </div>
}

function OfficeItem({ name, label, lit=false, powered=true }: { powered?:boolean; lit?:boolean; name: "lamp" | "laptop"; label:string }) {
  const [active, setActive] = useState(name === 'laptop' || lit)
  return <button type="button" className={`office-item office-${name}`}
    aria-label={label} disabled={!powered} aria-pressed={powered && active} onClick={event=>{
      const button = event.currentTarget
      visit(button,()=>{ if (!button.disabled) setActive(value=>!value) })
    }}>
    {name==="lamp" && <span aria-hidden="true" />}
  </button>
}

export function OfficeScene({ text, night, onPhone }: { onPhone: () => void; night:boolean; text: (ru: string, en: string, ky: string) => string }) {
  const [power,setPower]=useState(true)
  const [printerPlug,setPrinterPlug]=useState(true)
  const [phonePlug,setPhonePlug]=useState(true)
  const [lampPlug,setLampPlug]=useState(true)
  const [lid,setLid]=useState(false)
  const [tray,setTray]=useState(false)
  const basket = useRef<WastebasketHandle>(null)
  const rugDropZone = useRef<HTMLButtonElement>(null)
  const [collectedDust,setCollectedDust] = useState<ReadonlySet<number>>(new Set())
  const [paperHidden,setPaperHidden] = useState(false)

  function isUnderRug(x:number,y:number) {
    const bounds=rugDropZone.current?.getBoundingClientRect()
    return !!bounds && x>=bounds.left && x<=bounds.right && y>=bounds.top && y<=bounds.bottom
  }
  const [slippers,setSlippers] = useState<Partial<Record<SlipperSide,number | "inside">>>({})

  function depositDust(patch:number,x?:number,y?:number) {
    if(basket.current?.depositDust(patch,x,y)) setCollectedDust(current=>new Set([...current,patch]))
  }

  function depositSlipper(side:SlipperSide,x:number,y:number) {
    if(!basket.current?.depositSlipper(side,x,y)) return false
    setSlippers(current=>({...current,[side]:"inside"}))
    return true
  }

  const ejectSlipper = useCallback((side:SlipperSide,left?:number)=>{
    setSlippers(current=>({...current,[side]:left}))
  },[])

  return (
    <section id="about" className="office-scene" aria-labelledby="office-title"
      onPointerDown={event=>{
        if(event.pointerType==="mouse"&&event.target===event.currentTarget) event.preventDefault()
      }}
      onDragStart={event=>event.preventDefault()}>
      <Aichu label={text("Айчу, оглянись", "Aichu, look around", "Айчу, айланаңды кара")} />
      <h1 id="office-title" className="sr-only">
        {text("Кабинет Айчурек", "Aichurek’s office", "Айчүрөктүн кабинети")}
      </h1>
      <div className="office-wall-gallery">
        <a className="office-gallery-link office-gallery-masaka"
          href="https://aichurekmilashka-wq.github.io/masaka/" target="_blank" rel="noopener noreferrer"
          aria-label={text("Открыть проект Masaka", "Open the Masaka project", "Masaka долбоорун ачуу")}>
          <div className="office-gallery-print">
            <span>Masaka</span>
            <img src={masaka} width={800} height={800} draggable={false}
              alt={text("Нигири с лососем", "Salmon nigiri", "Лосось нигириси")} />
          </div>
        </a>
        <a className="office-gallery-link office-gallery-nurba"
          href="https://aichurekmilashka-wq.github.io/Nurba-brat/" target="_blank" rel="noopener noreferrer"
          aria-label={text("Открыть проект Nurba", "Open the Nurba project", "Nurba долбоорун ачуу")}>
          <div className="office-gallery-print">
            <img src={nurba} width={621} height={810} draggable={false}
              alt={text("Главная страница проекта Nurba", "Nurba project homepage", "Nurba долбоорунун башкы бети")} />
          </div>
        </a>
      </div>
      <OfficeRug text={text} dropZone={rugDropZone} hasPaper={paperHidden}
        collectedDust={collectedDust} onDepositDust={depositDust}
        onRetrieve={(x,y)=>basket.current?.retrievePaper(x,y)} />
      <StudioClock />
      <WallNotes text={text} />
      <div className="printer-cord" aria-hidden="true">
        <svg className="studio-wire" viewBox="0 0 1000 420" fill="none" stroke="#323335" strokeWidth="3.5">
          <path className="cord-wide" d={printerPlug ? "M1200 286 C1148 293 1194 339 1150 346 Q1122 349 1122 366"
            : "M1200 286 C1148 293 1198 343 1180 384 Q1175 405 1130 409"} />
          <path className="cord-small" d={printerPlug ? "M1000 268 C1045 354 1120 316 1122 366"
            : "M1000 268 C1060 338 1208 317 1180 384 Q1175 405 1130 409"} />
        </svg>
      </div>
      <div className="studio-printer" data-powered={power && printerPlug} data-open={tray} style={{"--copier":`url("${copier}")`} as CSSProperties}>
        <img src={copier} draggable={false} alt={text("Напольный принтер","Floor-standing printer","Жерге коюлуучу принтер")} />
        <button type="button" className="copier-lid" aria-expanded={lid} onClick={e=>visit(e.currentTarget,()=>setLid(value=>!value))}
          aria-label={text("Крышка сканера","Scanner lid","Сканердин капкагы")}><span /></button>
        <button type="button" className="copier-tray" aria-expanded={tray} onClick={e=>visit(e.currentTarget,()=>setTray(value=>!value))}
          aria-label={text("Лоток для бумаги","Paper tray","Кагаз салгыч")} />
      </div>
      <span className="studio-books" aria-hidden="true" />
      <div className="office-desk">
        <svg className="studio-wire" viewBox="0 0 1000 420" aria-hidden="true">
          <g fill="none" strokeLinecap="round">
            <path d={phonePlug ? "M469 0 C472 86 706 25 899 55 S957 337 1036 351 Q1052 352 1052 366"
              : "M469 0 C472 86 706 25 899 55 S948 317 1016 383 Q1020 403 1039 405"}
              stroke="#323335" strokeWidth="2.4" />
            <path d="M1175 385 C1220 389 1246 335 1338 355 S1500 388 1700 330"
              stroke="#777" strokeWidth="5" opacity=".22" transform="translate(0 3)" />
            <path d="M1175 385 C1220 389 1246 335 1338 355 S1500 388 1700 330"
              stroke="#48494b" strokeWidth="4" />
          </g>
          <g transform="translate(1032 359) rotate(6)">
            <ellipse cx="72" cy="21" rx="83" ry="11" fill="#26272a" opacity=".2" style={{filter:"blur(4px)"}} />
            <rect x="138" y="6" width="17" height="9" rx="3" fill="#858582" />
            <rect width="146" height="24" rx="6" fill="#949491" stroke="#797977" />
            <rect width="146" height="16" rx="6" fill="#fafaf8" stroke="#babab7" />
            {[19,55,91].map(x=><g key={x} transform={`translate(${x} 8)`}>
              <ellipse rx="13" ry="5.6" fill="#b9b9b7" />
              <ellipse cy="1" rx="12" ry="4.6" fill="#dededb" />
              <path d="M-5 0h.5 M5 0h.5" stroke="#424345" strokeWidth="3" strokeLinecap="round" />
            </g>)}
            <g transform={printerPlug?undefined:"translate(10 40) rotate(90 91 0)"}>
              {!printerPlug&&<path d="M86 8v10 M96 8v10" stroke="#797878" strokeWidth="3" />}
              <rect x="81" y="-4" width="20" height="16" rx="4" fill="#262729" />
              <ellipse cx="91" cy="-4" rx="10" ry="4" fill="#47484b" />
            </g>
            <rect x="113" y="1" width="27" height="14" rx="3" fill="#343437"/>
            <rect x="115" y="3" width="23" height="10" rx="2" fill={power?"#19bf58":"#e33929"}/>
            <path d={power?"M120 5v6":"M133 5a3 3 0 1 0 .1 0"} stroke="#fff" fill="none" strokeWidth="1.5"/>
            <g transform={phonePlug?undefined:"translate(1 45) rotate(-82 19 0)"}>
              {!phonePlug&&<path d="M13 8v11 M25 8v11" stroke="#797878" strokeWidth="3" />}
              <rect x="5" y="-10" width="28" height="21" rx="4" fill="#242527" />
              <rect x="5" y="-11" width="28" height="9" rx="4" fill="#494a4d" />
            </g>
            <g transform={lampPlug?undefined:"translate(7 42) rotate(91 55 0)"}>
              {!lampPlug&&<path d="M50 8v10 M60 8v10" stroke="#797878" strokeWidth="3" />}
              <rect x="45" y="-3" width="20" height="14" rx="5" fill="#242527" />
              <ellipse cx="55" cy="-3" rx="10" ry="4" fill="#48494c" />
            </g>
          </g>
        </svg>
        <div className="strip-controls">
          <button type="button" aria-pressed={phonePlug} onClick={e=>visit(e.currentTarget,()=>setPhonePlug(v=>!v))}
            aria-label={text("Вилка телефона","Phone plug","Телефондун сайгычы")} />
          <button type="button" aria-pressed={lampPlug} onClick={e=>visit(e.currentTarget,()=>setLampPlug(v=>!v))}
            aria-label={text("Вилка лампы","Lamp plug","Чырактын сайгычы")} />
          <button type="button" aria-pressed={printerPlug} onClick={e=>visit(e.currentTarget,()=>setPrinterPlug(v=>!v))}
            aria-label={text("Вилка принтера","Printer plug","Принтердин сайгычы")} />
          <button type="button" aria-pressed={power} onClick={e=>visit(e.currentTarget,()=>setPower(v=>!v))}
            aria-label={text("Питание тройника","Power strip switch","Узарткычтын өчүргүчү")} />
        </div>
        <OfficeChest handle={text("Выдвинуть тумбу","Pull pedestal forward","Комодду жылдыруу")} labels={[
          text("Верхний ящик комода","Top drawer","Үстүңкү суурма"),
          text("Средний ящик комода","Middle drawer","Ортоңку суурма"),
          text("Нижний ящик комода","Bottom drawer","Төмөнкү суурма")
        ]} />
        <OfficeChair label={text("Кресло. Крутите колёсико мыши или нажмите для поворота, перетащите вдоль стола","Chair. Scroll or click to swivel, drag along the desk","Кресло. Буруу үчүн чычкандын дөңгөлөгүн айлантыңыз же басыңыз, жылдыруу үчүн сүйрөңүз")} />
        <div className="studio-table" role="img" aria-label={text("Белый письменный стол","White desk","Ак жазуу үстөлү")}>
          <i /><i /><i /><i />
        </div>
        <svg className="studio-wire" viewBox="0 0 1000 420" aria-hidden="true" fill="none" strokeLinecap="round">
          <path d="M394 10 C412 6 418 16 437 14 S470 8 469 0" stroke="#323335" strokeWidth="2.4" />
          <path d={lampPlug ? "M934 16 C976 17 1007 20 1010 51 C1016 139 1030 165 1017 247 S1006 317 1065 333 Q1088 338 1087 362"
            : "M934 16 C976 17 1007 20 1010 51 C1016 139 1030 165 1017 247 S1054 314 1120 335 Q1184 386 1094 407"}
            stroke="#232427" strokeWidth="3.3" />
        </svg>
        <button type="button" className="studio-phone" disabled={!power || !phonePlug} onClick={e=>{ const phone = e.currentTarget; visit(phone,()=>{ if (!phone.disabled) onPhone() }) }}
          aria-label={text("Телефон — способы связи", "Phone — contact options", "Телефон — байланыш жолдору")} />
        <OfficeItem key={String(night)} lit={night} powered={power && lampPlug} name="lamp" label={text("Настольная лампа","Desk lamp","Үстөл чырагы")} />
        <OfficeItem name="laptop" label={text("Крышка ноутбука","Laptop lid","Ноутбуктун капкагы")} />
      </div>
      {slippers.left!=="inside" && <OfficeSlipper side="left" src={leftSlipper}
        initialLeft={slippers.left} onDeposit={depositSlipper}
        alt={text("Левый пушистый тапочек", "Left fluffy slipper", "Сол үлпүлдөк тапочка")} />}
      {slippers.right!=="inside" && <OfficeSlipper side="right" src={rightSlipper}
        initialLeft={slippers.right} onDeposit={depositSlipper}
        alt={text("Правый пушистый тапочек", "Right fluffy slipper", "Оң үлпүлдөк тапочка")} />}
      <OfficeTrash text={text} ref={basket} onSlipperEjected={ejectSlipper}
        isUnderRug={isUnderRug} onPaperHidden={setPaperHidden}
        onDustReset={()=>setCollectedDust(new Set())} />
    </section>
  )
}
