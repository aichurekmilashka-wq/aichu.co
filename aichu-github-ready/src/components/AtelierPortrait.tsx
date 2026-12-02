import { useEffect, useId, useRef, useSyncExternalStore } from "react"
import desktop from "@/assets/atelier/desktop-wallpaper.webp"
import mobile from "@/assets/atelier/mobile-wallpaper.webp"

const smallScreen = window.matchMedia("(max-width: 860px)")
function watchSize(update: () => void) {
  smallScreen.addEventListener("change", update)
  return () => smallScreen.removeEventListener("change", update)
}

// The paths follow the inside edges of the eyelids in each original portrait.
const portraits = {
  desktop: {
    image: desktop, width: 1920, height: 1080, center: [550, 460], travel: 3.4,
    eyes: "M503 468 Q519 462 535 472 Q516 481 503 468Z M573 459 Q577 450 593 444 Q592 455 573 459Z",
  },
  mobile: {
    image: mobile, width: 720, height: 1280, center: [366, 332], travel: 5.2,
    eyes: "M298 345 Q322 335 344 350 Q318 365 298 345Z M400 333 Q406 315 431 308 Q428 326 400 333Z",
  },
}

export default function AtelierPortrait() {
  const compact = useSyncExternalStore(watchSize, () => smallScreen.matches)
  const portrait = portraits[compact ? "mobile" : "desktop"]
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  const graphic = useRef<SVGSVGElement>(null)
  const pupils = useRef<SVGUseElement>(null)

  useEffect(() => {
    const element = graphic.current
    const layer = pupils.current
    if (!element || !layer) return
    const motion = window.matchMedia("(any-pointer: fine) and (prefers-reduced-motion: no-preference)")
    function reset() { layer?.removeAttribute("transform") }
    function follow(event: PointerEvent) {
      if (!element || !layer || event.pointerType !== "mouse" || !motion.matches) return
      const rect = element.getBoundingClientRect()
      const dx = event.clientX - rect.left - rect.width * portrait.center[0] / portrait.width
      const dy = event.clientY - rect.top - rect.height * portrait.center[1] / portrait.height
      const distance = Math.max(100, Math.hypot(dx, dy))
      layer.setAttribute("transform", `translate(${dx / distance * portrait.travel} ${dy / distance * portrait.travel * 0.45})`)
    }
    window.addEventListener("pointermove", follow, { passive: true })
    document.documentElement.addEventListener("pointerleave", reset)
    window.addEventListener("blur", reset)
    motion.addEventListener("change", reset)
    return () => {
      window.removeEventListener("pointermove", follow)
      document.documentElement.removeEventListener("pointerleave", reset)
      window.removeEventListener("blur", reset)
      motion.removeEventListener("change", reset)
      reset()
    }
  }, [portrait])

  return <svg ref={graphic} className="atelier-portrait" viewBox={`0 0 ${portrait.width} ${portrait.height}`} aria-hidden="true">
    <defs>
      <image id={id + "portrait"} href={portrait.image} width={portrait.width} height={portrait.height} />
      <clipPath id={id + "eyes"}><path d={portrait.eyes} /></clipPath>
    </defs>
    <use href={"#" + id + "portrait"} />
    <g clipPath={`url(#${id}eyes)`}><use ref={pupils} href={"#" + id + "portrait"} /></g>
  </svg>
}
