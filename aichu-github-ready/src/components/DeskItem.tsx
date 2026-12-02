import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react"

type Position = { x: number; y: number }
type Layout = Partial<Record<"compact" | "wide", Position>>
const mode = (): "compact" | "wide" => matchMedia("(max-width:860px)").matches ? "compact" : "wide"
const clamp = (value: number) => Math.max(0, Math.min(1, value))

export function readDeskValue(key: string) {
  try { return localStorage.getItem("atelier.desktop." + key) } catch { return null }
}

export function saveDeskValue(key: string, value: string) {
  try { localStorage.setItem("atelier.desktop." + key, value) } catch { /* The desktop still works in memory. */ }
}

function readPositions(id: string): Layout {
  try {
    const data = JSON.parse(readDeskValue("position." + id) || "{}")
    const positions: Layout = {}
    for (const size of ["wide", "compact"] as const) {
      const p = data?.[size]
      if (Number.isFinite(p?.x) && Number.isFinite(p?.y)) positions[size] = { x: clamp(p.x), y: clamp(p.y) }
    }
    return positions
  } catch { return {} }
}

type Drag = { id: number; startX: number; startY: number; offsetX: number; offsetY: number; moved: boolean }

export function DeskItem({ id, className, children, onTrash, hidden }: {
  id: string; className: string; children: ReactNode; onTrash?: () => void; hidden?: boolean
}) {
  const [positions, setPositions] = useState(() => readPositions(id))
  const [preview, setPreview] = useState<Position | null>(null)
  const [size, setSize] = useState(mode)
  const drag = useRef<Drag | null>(null)
  const suppressClick = useRef(false)
  const item = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const media = matchMedia("(max-width:860px)")
    const resize = () => { drag.current = null; setPreview(null); setSize(mode()) }
    media.addEventListener("change", resize)
    return () => media.removeEventListener("change", resize)
  }, [])

  function positionAt(x: number, y: number): Position {
    const el = item.current!
    const surface = el.closest(".desktop-surface")!.getBoundingClientRect()
    return {
      x: clamp((x - surface.left - 8) / Math.max(1, surface.width - el.offsetWidth - 16)),
      y: clamp((y - surface.top - 8) / Math.max(1, surface.height - el.offsetHeight - 16)),
    }
  }
  function save(position: Position) {
    const next = { ...positions, [size]: position }
    setPositions(next)
    saveDeskValue("position." + id, JSON.stringify(next))
  }
  function start(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0) return
    const box = e.currentTarget.getBoundingClientRect()
    drag.current = { id: e.pointerId, startX: e.clientX, startY: e.clientY, offsetX: e.clientX - box.left, offsetY: e.clientY - box.top, moved: false }
    suppressClick.current = false
    // Capture on the button so an ordinary tap still activates its native click.
    const button = (e.target as Element).closest("button")
    ;(button || e.currentTarget).setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const state = drag.current
    if (!state || state.id !== e.pointerId) return
    if (!state.moved && Math.hypot(e.clientX - state.startX, e.clientY - state.startY) < 6) return
    state.moved = true
    suppressClick.current = true
    setPreview(positionAt(e.clientX - state.offsetX, e.clientY - state.offsetY))
  }
  function finish(e: PointerEvent<HTMLDivElement>) {
    const state = drag.current
    if (!state || state.id !== e.pointerId) return
    drag.current = null
    setPreview(null)
    if (!state.moved) return
    const bin = e.currentTarget.closest(".desktop-surface")?.querySelector('[data-desk-id="trash"] button')?.getBoundingClientRect()
    if (onTrash && bin && e.clientX >= bin.left && e.clientX <= bin.right && e.clientY >= bin.top && e.clientY <= bin.bottom) onTrash()
    else save(positionAt(e.clientX - state.offsetX, e.clientY - state.offsetY))
  }
  const pos = preview ?? positions[size]
  return <div className={"desk-slot " + className}>
    <div ref={item} data-desk-id={id} hidden={hidden} className={["desk-item", pos && "is-placed", preview && "is-moving"].filter(Boolean).join(" ")}
      style={pos ? { "--desk-x":pos.x, "--desk-y":pos.y } as CSSProperties : undefined}
      onPointerDown={start} onPointerMove={move} onPointerUp={finish}
      onLostPointerCapture={() => { drag.current = null; setPreview(null) }}
      onClickCapture={e => { if (e.detail && suppressClick.current) { e.stopPropagation(); suppressClick.current = false } }}
      onKeyDown={e => {
        if (e.key === "Delete" && onTrash) { e.preventDefault(); onTrash(); return }
        const arrows: Record<string, [number, number]> = { ArrowLeft:[-24,0], ArrowRight:[24,0], ArrowUp:[0,-24], ArrowDown:[0,24] }
        const delta = arrows[e.key]
        if (!delta) return
        e.preventDefault()
        const box = e.currentTarget.getBoundingClientRect()
        save(positionAt(box.left + delta[0], box.top + delta[1]))
      }}>{children}</div>
  </div>
}
