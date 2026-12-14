import { useCallback, useRef, useState, type PointerEvent } from "react"
import "./office-scene.css"
import masaka from "@/assets/atelier/masaka-0.webp"
import nurba from "@/assets/atelier/nurba-home.webp"
import wallGallery from "@/assets/atelier/office-wall-gallery.webp"
import desk from "@/assets/atelier/office-desk.webp"
import leftSlipper from "@/assets/atelier/office-slipper-left.webp"
import rightSlipper from "@/assets/atelier/office-slipper-right.webp"
import OfficeRug from "./OfficeRug"
import OfficeTrash, { type SlipperSide, type WastebasketHandle } from "./OfficeTrash"

type SlipperProps = {
  side:SlipperSide
  src:string
  alt:string
  initialLeft?:number
  onDeposit:(side:SlipperSide,x:number,y:number)=>void
}

function OfficeSlipper({ side, src, alt, initialLeft, onDeposit }:SlipperProps) {
  const [left, setLeft] = useState(initialLeft)
  const [liftedBottom, setLiftedBottom] = useState<number>()
  const slipperGrab = useRef<{ pointer:number; x:number; y:number } | null>(null)

  function grabSlipper(event:PointerEvent<HTMLImageElement>) {
    if (event.button !== 0 || slipperGrab.current) return
    event.preventDefault()
    const image = event.currentTarget
    const scene = image.parentElement!
    slipperGrab.current = {
      pointer:event.pointerId,
      x:event.clientX-scene.getBoundingClientRect().left-image.offsetLeft,
      y:event.clientY-scene.getBoundingClientRect().top-image.offsetTop,
    }
    setLiftedBottom((scene.clientHeight-image.offsetTop-image.offsetHeight)/scene.clientHeight*100)
    image.setPointerCapture(event.pointerId)
  }

  function moveSlipper(event:PointerEvent<HTMLImageElement>) {
    const grab = slipperGrab.current
    if (grab?.pointer !== event.pointerId) return
    const image = event.currentTarget
    const scene = image.parentElement!.getBoundingClientRect()
    const nextLeft = Math.max(0, Math.min(scene.width-image.offsetWidth, event.clientX-scene.left-grab.x))
    const nextTop = Math.max(0, Math.min(scene.height-image.offsetHeight, event.clientY-scene.top-grab.y))
    setLeft(nextLeft/scene.width*100)
    setLiftedBottom((scene.height-nextTop-image.offsetHeight)/scene.height*100)
  }

  function releaseSlipper(event:PointerEvent<HTMLImageElement>) {
    if (slipperGrab.current?.pointer !== event.pointerId) return
    slipperGrab.current = null
    setLiftedBottom(undefined)
    if(event.type==="pointerup") onDeposit(side,event.clientX,event.clientY)
  }

  const airborne = liftedBottom !== undefined

  return <img className={`office-slippers office-slippers--${side}${airborne ? " is-airborne" : ""}`} src={src} alt={alt}
    draggable={false}
    style={{ left:left === undefined ? undefined : `${left}%`, bottom:airborne ? `${liftedBottom}%` : undefined }}
    onPointerDown={grabSlipper} onPointerMove={moveSlipper}
    onPointerUp={releaseSlipper} onLostPointerCapture={releaseSlipper}
    onDoubleClick={()=>setLeft(undefined)} />
}

function OfficeItem({ name, label }: { name: "lamp" | "laptop" | "chest"; label:string }) {
  const [active, setActive] = useState(false)
  return <button type="button" className={`office-item office-${name}`}
    aria-label={label} aria-pressed={active} onClick={()=>setActive(value=>!value)} />
}

export function OfficeScene({ text }: { text: (ru: string, en: string, ky: string) => string }) {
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
    if(!basket.current?.depositSlipper(side,x,y)) return
    setSlippers(current=>({...current,[side]:"inside"}))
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
        <img src={wallGallery} width={1000} height={968} draggable={false}
          alt={text("Галерея из двенадцати винтажных рам", "Gallery of twelve vintage frames", "Он эки эски алкактан турган галерея")} />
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
      <OfficeItem name="chest" label={text("Верхний ящик комода","Top drawer","Үстүңкү суурма")} />
      <div className="office-desk">
        <img src={desk} width={1600} height={612} draggable={false}
          alt={text("Ореховый стол на точёных ножках", "Walnut desk with turned legs", "Оюлган буттуу жаңгак үстөл")} />
        <OfficeItem name="lamp" label={text("Настольная лампа","Desk lamp","Үстөл чырагы")} />
        <OfficeItem name="laptop" label={text("Экран ноутбука","Laptop screen","Ноутбуктун экраны")} />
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
