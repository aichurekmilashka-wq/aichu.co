import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react"
import "./office-scene.css"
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
      onDoubleClick={()=>{cancelAnimationFrame(frame.current);setLeft(undefined);setDepth(undefined);setHeight(0)}} />
  </>
}

function OfficeChair({label}:{label:string}) {
  const [position,setPosition] = useState(27)
  const [view,setView] = useState(0)
  const drag = useRef<{id:number; x:number; start:number; distance:number} | null>(null)
  const moved = useRef(false)
  const move = (value:number)=>setPosition(Math.max(0,Math.min(100,value)))
  const shown = position
  return <div className="chair-track">
    <button type="button" className="office-chair" title={label} aria-label={label}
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
      onClick={event=>{if(!moved.current || event.detail===0) setView(v=>(v+1)%8)}}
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
      onClick={()=>{setOpen(null);setOut(value=>!value)}} />
    {labels.map((label,index)=>
      <div key={index} className="office-drawer">
        <button type="button" aria-label={label} aria-expanded={open===index}
          onClick={()=>setOpen(current=>current===index ? null : index)} />
      </div>
    )}
  </div>
}

function OfficeItem({ name, label, lit=false }: { lit?:boolean; name: "lamp" | "laptop"; label:string }) {
  const [active, setActive] = useState(name === 'laptop' || lit)
  return <button type="button" className={`office-item office-${name}`}
    aria-label={label} aria-pressed={active} onClick={()=>setActive(value=>!value)}>
    {name==="lamp" && <span aria-hidden="true" />}
  </button>
}

export function OfficeScene({ text, night, onPhone }: { onPhone: () => void; night:boolean; text: (ru: string, en: string, ky: string) => string }) {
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
      <span className="studio-books" aria-hidden="true" />
      <div className="office-desk">
        <svg className="studio-wire" viewBox="0 0 1000 420" aria-hidden="true">
          <path d="M898 26 Q973 16 968 112 C969 190 931 322 971 368 C992 393 1020 358 1073 376 S1140 392 1177 386"
            fill="none" stroke="#262727" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
        <OfficeChest handle={text("Выдвинуть тумбу","Pull pedestal forward","Комодду жылдыруу")} labels={[
          text("Верхний ящик комода","Top drawer","Үстүңкү суурма"),
          text("Средний ящик комода","Middle drawer","Ортоңку суурма"),
          text("Нижний ящик комода","Bottom drawer","Төмөнкү суурма")
        ]} />
        <OfficeChair label={text("Кресло. Нажмите для поворота, перетащите вдоль стола","Chair. Click to swivel, drag along the desk","Кресло. Буруу үчүн басыңыз, жылдыруу үчүн сүйрөңүз")} />
        <div className="studio-table" role="img" aria-label={text("Белый письменный стол","White desk","Ак жазуу үстөлү")}>
          <i /><i /><i /><i />
        </div>
        <span className="studio-printer" aria-hidden="true" />
        <button type="button" className="studio-phone" onClick={onPhone}
          aria-label={text("Телефон — способы связи", "Phone — contact options", "Телефон — байланыш жолдору")} />
        <OfficeItem key={String(night)} lit={night} name="lamp" label={text("Настольная лампа","Desk lamp","Үстөл чырагы")} />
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
