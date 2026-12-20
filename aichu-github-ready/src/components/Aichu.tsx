import { useEffect, useLayoutEffect, useRef } from "react"
import portrait from "@/assets/atelier/aichu-seated.webp"
import { seatPosition } from "./seatPosition"
import "./aichu.css"

export type Visit = {target:Element, apply:()=>void}
let enqueue: ((request:Visit)=>void) | undefined
export function visit(target:Element|null, apply:()=>void) {
  if (!target || !enqueue || matchMedia("(prefers-reduced-motion: reduce)").matches) apply()
  else enqueue({target,apply})
}

export function Aichu({label}: {label:string}) {
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    const element=box.current!
    const room=element.closest<HTMLElement>(".office-scene")!
    const chair=room.querySelector<HTMLElement>(".office-chair")!
    const align=()=>{
      if (element.hasAttribute("data-ready")) return
      const p=seatPosition(element,room,chair,.10)
      element.style.left=p.x+"px"
      element.style.top=p.y-element.getBoundingClientRect().height*.967+"px"
    }
    align()
    const size=new ResizeObserver(align)
    const motion=new MutationObserver(align)
    size.observe(room)
    motion.observe(chair,{attributes:true})
    return ()=>{size.disconnect();motion.disconnect()}
  },[])
  useEffect(()=>{
    const element = box.current!
    const controller = new AbortController()
    const pending: Visit[] = []
    enqueue = task=>pending.push(task)
    function fallback() {
      enqueue = undefined
      pending.splice(0).forEach(task=>task.apply())
    }
    const timeout = setTimeout(fallback,15000)
    import("./aichuModel").then(({mount})=>controller.signal.aborted ? undefined : mount(element,controller.signal))
      .then(run=>{
        if (!run || controller.signal.aborted) return
        clearTimeout(timeout)
        enqueue = run
        pending.splice(0).forEach(run)
      }).catch(()=>{
        if (controller.signal.aborted) return
        clearTimeout(timeout)
        controller.abort()
        fallback()
      })
    return ()=>{
      clearTimeout(timeout)
      controller.abort()
      enqueue = undefined
    }
  },[])
  return <div ref={box} className="office-aichu" data-behind="" data-seated="">
    <img src={portrait} width="1088" height="1600" alt="Aichu" draggable={false} fetchPriority="high" />
    <button type="button" aria-label={label} />
  </div>
}
