import { useEffect, useRef } from "react"
import portrait from "@/assets/atelier/aichu-portrait.png"
import "./aichu.css"

export type Visit = {target:HTMLElement, apply:()=>void}
let enqueue: ((request:Visit)=>void) | undefined
export function visit(target:HTMLElement|null, apply:()=>void) {
  if (!target || !enqueue || matchMedia("(prefers-reduced-motion: reduce)").matches) apply()
  else enqueue({target,apply})
}

export function Aichu({label}: {label:string}) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const element = box.current!
    const controller = new AbortController()
    const pending: Visit[] = []
    enqueue = task=>pending.push(task)
    function fallback() {
      enqueue = undefined
      pending.splice(0).forEach(task=>task.apply())
    }
    const timeout = setTimeout(fallback,3500)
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
  return <div ref={box} className="office-aichu">
    <img src={portrait} width="1088" height="1600" alt="Aichu" draggable={false} fetchPriority="high" />
    <button type="button" aria-label={label} />
  </div>
}
