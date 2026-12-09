import { useRef, useState, type PointerEvent } from "react"
import office from "@/assets/atelier/office-day.webp"
import mobileOffice from "@/assets/atelier/office-day-mobile.webp"
import "./office-scene.css"
import leftSlipper from "@/assets/atelier/office-slipper-left.webp"
import rightSlipper from "@/assets/atelier/office-slipper-right.webp"
import OfficeTrash from "./OfficeTrash"

function OfficeSlipper({ side, src, alt }: { side:"left" | "right"; src:string; alt:string }) {
  const [left, setLeft] = useState<number>()
  const [liftedBottom, setLiftedBottom] = useState<number>()
  const slipperGrab = useRef<{ pointer:number; x:number; y:number } | null>(null)

  function grabSlipper(event:PointerEvent<HTMLImageElement>) {
    if (event.button !== 0 || slipperGrab.current) return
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
  }

  const airborne = liftedBottom !== undefined

  return <img className={`office-slippers office-slippers--${side}${airborne ? " is-airborne" : ""}`} src={src} alt={alt}
    draggable={false}
    style={{ left:left === undefined ? undefined : `${left}%`, bottom:airborne ? `${liftedBottom}%` : undefined }}
    onPointerDown={grabSlipper} onPointerMove={moveSlipper}
    onLostPointerCapture={releaseSlipper}
    onDoubleClick={()=>setLeft(undefined)} />
}

export function OfficeScene({ text }: { text: (ru: string, en: string, ky: string) => string }) {
  return (
    <section id="about" className="office-scene" aria-labelledby="office-title">
      <h1 id="office-title" className="sr-only">
        {text("Кабинет Айчурек", "Aichurek’s office", "Айчүрөктүн кабинети")}
      </h1>
      <picture>
        <source media="(max-width: 640px)" srcSet={mobileOffice} width={760} height={941} />
        <img src={office} width={1672} height={941} fetchPriority="high"
          alt={text(
            "Деревянный рабочий стол, бордовое кресло с подставкой для ног и красный телефон на белом фоне.",
            "A wooden desk, burgundy executive chair with a footrest, and a red telephone against a white background.",
            "Ак фондо жыгач иш үстөлү, бут койгучтуу кочкул кызыл кресло жана кызыл телефон."
          )} />
      </picture>
      <OfficeSlipper side="left" src={leftSlipper}
        alt={text("Левый пушистый тапочек", "Left fluffy slipper", "Сол үлпүлдөк тапочка")} />
      <OfficeSlipper side="right" src={rightSlipper}
        alt={text("Правый пушистый тапочек", "Right fluffy slipper", "Оң үлпүлдөк тапочка")} />
      <OfficeTrash text={text} />
    </section>
  )
}
