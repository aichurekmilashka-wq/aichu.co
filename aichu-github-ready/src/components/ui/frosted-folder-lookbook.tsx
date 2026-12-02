"use client"

import * as React from "react"
import look1 from "@/assets/lookbook/look-1.webp"
import look2 from "@/assets/lookbook/look-2.webp"
import look3 from "@/assets/lookbook/look-3.webp"
import look4 from "@/assets/lookbook/look-4.webp"
import "./frosted-folder-lookbook.css"

export type FolderSheet = {
  /** Portrait photo, about 3:4. */
  image: string
  alt?: string
  code?: string
  title: string
  detail?: string
}

export type FrostedFolderLookbookProps = {
  title?: string
  subtitle?: string
  line?: string
  footer?: string
  wordmark?: string
  /** Each folder displays up to four sheets. */
  sheets?: FolderSheet[]
  /** Render the closed folder as a launcher for a larger lookbook. */
  onLaunch?: () => void
  openLabel?: string
  closeLabel?: string
  tint?: string
  paper?: string
  background?: string
  animateInitialOpen?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  height?: string
  className?: string
}


const DEFAULT_SHEETS: FolderSheet[] = [
  { image: look1, alt: "Model in an oversized slate shell jacket", code: "Look 01", title: "Shell Jacket", detail: "Slate ripstop" },
  { image: look2, alt: "Model seated in a pale blue knit and wide trousers", code: "Look 02", title: "Ice Knit", detail: "Brushed merino" },
  { image: look3, alt: "Black cargo trousers with straps, mid stride", code: "Look 03", title: "Strap Cargo", detail: "Matte nylon" },
  { image: look4, alt: "Model in a long translucent teal raincoat", code: "Look 04", title: "Rain Coat", detail: "Frosted teal" },
]

const ASPECT = 0.75
const SPINE = 0.07
const HINT_H = 44
const PRINT_RATIO = 1.36
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

const PAPER = [
  { dx: 0.05, dy: -0.04, w: 0.9, h: 0.955, r: -1.6 },
  { dx: 0.062, dy: 0.004, w: 0.94, h: 0.93, r: 1.1 },
  { dx: 0.055, dy: 0.036, w: 0.86, h: 0.96, r: -0.5 },
]
const STACK = [
  { dx: -0.02, r: -2.2 },
  { dx: 0.025, r: 1.4 },
  { dx: -0.01, r: -0.8 },
  { dx: 0.015, r: 0.6 },
]
const SPREAD_R = [-3, 1.6, -1.4, 2.8]

function layoutFor(width: number, height: number, count: number, launcher: boolean, desktopLauncher: boolean) {
  const compact = width < 700
  const gutter = compact ? 16 : width < 1100 ? 40 : 56
  const padding = compact ? 12 : 20
  const cy = launcher ? height / 2 : (height - padding - HINT_H) / 2
  const areaHeight = cy * 2 - padding * 2
  const fh = launcher ? Math.min(height * .85, width * .81 / ASPECT) : Math.max(120, Math.round(compact
    ? Math.min(areaHeight / 1.14, (width - gutter * 2) / 1.1 / ASPECT)
    : Math.min(areaHeight / 1.3, height * 0.66, (width / 2 - gutter) / 1.23 / ASPECT)))
  const fw = Math.round(fh * ASPECT)
  const closed = { x: (width - fw) / 2, y: cy - fh / 2 }
  const cols = compact ? Math.min(2, Math.max(1, count)) : Math.max(1, count)
  const rows = Math.ceil(Math.max(1, count) / cols)
  const gap = Math.max(12, Math.round(fw * 0.06))
  const turn = Math.sin(((compact ? 1.5 : 3) * Math.PI) / 180) * (PRINT_RATIO / 2)
  const pw = Math.max(1, Math.floor(Math.min(
    (width - gutter * 2 - gap * (cols - 1)) / (cols + turn * 2),
    fw * 0.66,
    compact ? (fh * 1.1 - gap * (rows - 1)) / rows / PRINT_RATIO : fw,
  )))
  const ph = Math.round(pw * PRINT_RATIO)
  const cards = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / cols)
    const inRow = Math.min(cols, count - row * cols)
    return {
      x: width / 2 + (i % cols - (inRow - 1) / 2) * (pw + gap),
      y: cy + (row - (rows - 1) / 2) * (ph + gap),
      r: SPREAD_R[i] * (compact ? 0.5 : 1),
    }
  })
  // Desktop project folders were reduced to 80%; preserve the original binder-clip size.
  // Its jaw remains attached to the right edge at the original 41.5% height.
  const clipFolderWidth = desktopLauncher ? Math.round(fh * ASPECT / 0.8) : fw
  const bcW = clipFolderWidth * (compact ? 0.24 : 0.27)
  const jaw = { x: closed.x + fw - bcW * (8 / 120), y: closed.y + fh * 0.415 }
  const spreadBottom = cy + (rows * ph + (rows - 1) * gap) / 2
  const rest = compact
    ? { x: width / 2 + fw * 0.3, y: Math.max(closed.y + fh, spreadBottom) + bcW * 0.42, r: -16 }
    : { x: jaw.x + fw * 0.43 + bcW * 0.92, y: closed.y + fh * 0.97, r: 18 }
  const via = compact
    ? { x: jaw.x + bcW * 0.55, y: jaw.y + (rest.y - jaw.y) * 0.35 }
    : { x: jaw.x + (rest.x - jaw.x) * 0.85, y: jaw.y }
  return { width, compact, padding, cy, fw, fh, closed, pw, ph, cards, bcW, jaw, rest, via, desktopLauncher }
}

type Layout = ReturnType<typeof layoutFor>
type Spring = { value: number; velocity: number }

function spring(value: number): Spring {
  return { value, velocity: 0 }
}

function restState(count: number, open: boolean) {
  const value = Number(open)
  return {
    cover: spring(value),
    clip: spring(value),
    prints: Array.from({ length: count }, () => spring(value)),
  }
}

function springStep(axis: Spring, target: number, stiffness: number, damping: number, dt: number) {
  axis.velocity += ((target - axis.value) * stiffness - axis.velocity * damping) * dt
  axis.value += axis.velocity * dt
}

function settled(axis: Spring, target: number) {
  return Math.abs(axis.value - target) < 0.002 && Math.abs(axis.velocity) < 0.02
}

/** Release the clip, swing the cover, then slide the prints out. Close in reverse order. */
function step(state: ReturnType<typeof restState>, open: boolean, dt: number) {
  const { clip, cover, prints } = state
  springStep(clip, open || cover.value > 0.02 ? 1 : 0, 110, 19, dt)

  const home = prints.every((print) => print.value <= 0.06)
  const swingOut = open ? clip.value > 0.4 || cover.value > 0.001 : !home
  springStep(cover, swingOut ? 1.07 : -0.07, 22, 5.4, dt)
  if (cover.value > 1) {
    cover.value = 1
    cover.velocity = cover.velocity > 0.3 ? -cover.velocity * 0.3 : 0
  } else if (cover.value < 0) {
    cover.value = 0
    cover.velocity = cover.velocity < -0.3 ? -cover.velocity * 0.24 : 0
  }

  prints.forEach((print, i) => {
    const readyToLeave = cover.value > 0.56 && (i === prints.length - 1 || prints[i + 1].value > 0.2)
    const readyToReturn = i === 0 || prints[i - 1].value < 0.8 || print.value < 0.98
    const target = open ? Number(readyToLeave || print.value > 0.02) : Number(!readyToReturn)
    springStep(print, target, 90, 15.5, dt)
  })
}

export function FrostedFolderLookbook({
  title = "File 01",
  subtitle = "Capsule wardrobe lookbook",
  line = "Studio archive · 2027",
  footer = "Handle with care",
  wordmark = "Folio",
  sheets = DEFAULT_SHEETS,
  onLaunch,
  openLabel = "Open file",
  closeLabel = "Close file",
  tint = "#62c8d4",
  paper = "#f3f7f9",
  background = "#090a08",
  animateInitialOpen = false,
  defaultOpen = false,
  onOpenChange,
  height = "100svh",
  className,
}: FrostedFolderLookbookProps) {
  const launcher = Boolean(onLaunch)
  const list = sheets.slice(0, 4)
  const count = list.length
  const id = "ffl" + React.useId().replace(/[^a-zA-Z0-9]/g, "")
  const [open, setOpen] = React.useState(defaultOpen)
  const [layout, setLayout] = React.useState<Layout | null>(null)
  const rootRef = React.useRef<HTMLDivElement>(null)
  const shellRef = React.useRef<HTMLDivElement>(null)
  const coverRef = React.useRef<HTMLDivElement>(null)
  const faceRef = React.useRef<HTMLDivElement>(null)
  const clipRef = React.useRef<SVGSVGElement>(null)
  const printRefs = React.useRef<(HTMLDivElement | null)[]>([])
  const gradientRef = React.useRef<SVGLinearGradientElement>(null)
  const lightRef = React.useRef<SVGFEDistantLightElement>(null)
  const glossRef = React.useRef<SVGRectElement>(null)
  const motion = React.useRef({
    layout: null as Layout | null,
    state: restState(count, defaultOpen && !animateInitialOpen),
    open: defaultOpen,
    reduced: false,
    frame: 0,
    pointerX: 0, pointerY: 0, hover: 0,
    tiltX: spring(0), tiltY: spring(0), lift: spring(0),
  })

  const paint = React.useCallback(() => {
    const m = motion.current
    const l = m.layout
    const shell = shellRef.current
    const cover = coverRef.current
    if (!l || !shell || !cover) return
    const angle = clamp01(m.state.cover.value) * 180
    const radians = angle * Math.PI / 180
    const leftEdge = l.compact ? 0 : Math.min(0, SPINE * l.fw + (1 - SPINE) * l.fw * Math.cos(radians))
    const bx = (l.width - leftEdge - l.fw) / 2
    const by = l.closed.y
    const tiltX = m.tiltX.value
    const tiltY = m.tiltY.value
    const tilt = 10 - 7.5 * (angle / 180)
    shell.style.transformOrigin = `${l.width / 2 - bx}px ${l.cy - by}px`
    shell.style.transform = `translate3d(${bx}px,${by}px,0) rotateX(${-tiltY * tilt}deg) rotateY(${tiltX * tilt}deg)`
    shell.style.setProperty("--ffl-lx", `${50 + tiltX * 40}%`)
    shell.style.setProperty("--ffl-ly", `${38 + tiltY * 34}%`)
    shell.style.setProperty("--ffl-fl", String(Math.sin(radians) * 0.2))
    cover.style.transform = `rotateY(${-angle}deg)`
    const front = angle < 90
    if (faceRef.current) faceRef.current.style.opacity = front ? "1" : "0"

    m.state.prints.forEach(({ value, velocity }, i) => {
      const el = printRefs.current[i]
      const card = l.cards[i]
      if (!el || !card) return
      const stack = STACK[i]
      const hx = bx + l.fw * (0.535 + stack.dx)
      const hy = by + l.fh * (0.04 + i * 0.012) + l.ph / 2
        - m.lift.value * (1 - clamp01(m.state.cover.value * 6)) * (0.06 + 0.012 * i) * l.fh
      const swing = Math.max(-5, Math.min(5, velocity * 1.5)) * (card.x < hx ? 1 : -1)
      const depth = (1 - clamp01(value)) * l.fw * 0.007 * (1 + i * 0.2)
      const x = hx + (card.x - hx) * value - l.pw / 2 - bx - tiltX * depth
      const y = hy + (card.y - hy) * value - l.ph / 2 - by - tiltY * depth
      const r = stack.r + (card.r - stack.r) * value + swing * Math.sin(clamp01(value) * Math.PI)
      el.style.transform = `translate3d(${x}px,${y}px,0) rotate(${r}deg)`
      el.style.zIndex = front ? "2" : "6"
    })

    const u = Math.max(0, Math.min(1.02, m.state.clip.value))
    const jx = (1 - u) ** 2 * l.jaw.x + 2 * (1 - u) * u * l.via.x + u ** 2 * l.rest.x
    const jy = (1 - u) ** 2 * l.jaw.y + 2 * (1 - u) * u * l.via.y + u ** 2 * l.rest.y
    if (clipRef.current && !l.desktopLauncher) {
      clipRef.current.style.transform = `translate3d(${jx - l.jaw.x - bx + l.closed.x}px,${jy - l.jaw.y}px,0) rotate(${l.rest.r * u}deg)`
    }
    gradientRef.current?.setAttribute("gradientTransform", `rotate(${18 + tiltX * 50 + tiltY * 24} .5 .5)`)
    lightRef.current?.setAttribute("azimuth", String(235 + tiltX * 70))
    glossRef.current?.setAttribute("x", String(86 + tiltX * 9))
  }, [])

  const kick = React.useCallback(() => {
    const m = motion.current
    if (m.frame) return
    let previous: number | undefined
    const tick = (now: number) => {
      m.frame = 0
      if (m.reduced) {
        m.state = restState(m.state.prints.length, m.open)
        m.tiltX = spring(0)
        m.tiltY = spring(0)
        m.lift = spring(0)
        paint()
        return
      }

      let remaining = previous === undefined ? 0.016 : Math.min(100, now - previous) / 1000
      previous = now
      while (remaining > 1e-6) {
        const dt = Math.min(remaining, 0.008)
        remaining -= dt
        step(m.state, m.open, dt)
        springStep(m.tiltX, m.pointerX, 70, 11.5, dt)
        springStep(m.tiltY, m.pointerY, 70, 11.5, dt)
        springStep(m.lift, m.hover, 150, 14, dt)
      }
      const goal = Number(m.open)
      const folderSettled = m.state.cover.value === goal && m.state.cover.velocity === 0
        && settled(m.state.clip, goal) && m.state.prints.every((print) => settled(print, goal))
      if (folderSettled) m.state = restState(m.state.prints.length, m.open)
      paint()
      if (!folderSettled || !settled(m.tiltX, m.pointerX) || !settled(m.tiltY, m.pointerY) || !settled(m.lift, m.hover)) {
        m.frame = requestAnimationFrame(tick)
      }
    }
    m.frame = requestAnimationFrame(tick)
  }, [paint])

  React.useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const m = motion.current
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    function updateMotionPreference() {
      m.reduced = media.matches
      if (m.reduced) m.pointerX = m.pointerY = m.hover = 0
      kick()
    }
    updateMotionPreference()
    media.addEventListener("change", updateMotionPreference)
    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (width < 10 || height < 10) return
      const measured = layoutFor(width, height, count, launcher, launcher && window.matchMedia("(min-width: 861px)").matches)
      m.layout = measured
      if (m.state.prints.length !== count) m.state = restState(count, m.open)
      setLayout(measured)
    })
    resize.observe(root)
    return () => {
      resize.disconnect()
      media.removeEventListener("change", updateMotionPreference)
      cancelAnimationFrame(m.frame)
      m.frame = 0
    }
  }, [count, kick, launcher])

  React.useLayoutEffect(() => {
    paint()
  }, [layout, paint])

  const toggle = React.useCallback((next?: boolean) => {
    const m = motion.current
    const target = next ?? !m.open
    if (target === m.open) return
    m.open = target
    if (target) m.hover = 0
    setOpen(target)
    onOpenChange?.(target)
    kick()
  }, [kick, onOpenChange])

  React.useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") toggle(false)
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [open, toggle])

  function trackPointer(event: React.PointerEvent<HTMLDivElement>) {
    const m = motion.current
    if (event.pointerType !== "mouse" || m.reduced) return
    const bounds = event.currentTarget.getBoundingClientRect()
    m.pointerX = clamp01((event.clientX - bounds.left) / bounds.width) * 2 - 1
    m.pointerY = clamp01((event.clientY - bounds.top) / bounds.height) * 2 - 1
    kick()
  }

  function liftPrints(event: React.PointerEvent, active: boolean) {
    const m = motion.current
    if (event.pointerType !== "mouse" || m.reduced) return
    m.hover = Number(active && !m.open)
    kick()
  }

  const fw = layout?.fw ?? 0
  const fh = layout?.fh ?? 0
  const pw = layout?.pw ?? 0
  const bcW = layout?.bcW ?? 0
  const pcH = fh * 0.17
  const vars = {
    "--ffl-bg": background,
    "--ffl-tint": tint,
    "--ffl-paper": paper,
    "--ffl-t": `${Math.max(14, Math.min(24, fw * 0.077))}px`,
    "--ffl-s": `${Math.max(9, Math.min(12, fw * 0.04))}px`,
    "--ffl-c": `${Math.max(9.5, Math.min(13, pw * 0.065))}px`,
    "--ffl-m": `${Math.max(6, Math.round(pw * 0.05))}px`,
    height,
  } as React.CSSProperties

  const binderClip = (
    <svg ref={clipRef} className="ffl-bclip" viewBox="0 0 120 64" width={bcW} height={bcW * (64 / 120)}
            style={layout?.desktopLauncher ? {
              position: "static", display: "block", margin: 0, width: "100%", height: "100%",
              maxWidth: "none", maxHeight: "none", transform: "none",
            } : { marginLeft: fw - bcW * (104 / 120), marginTop: fh * 0.415 - bcW * (32 / 120) }}
            aria-hidden="true">
            <defs>
              <linearGradient id={id + "w"} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#f3f8f9" />
                <stop offset=".5" stopColor="#8b9a9f" />
                <stop offset="1" stopColor="#dfe9eb" />
              </linearGradient>
              <linearGradient id={id + "b"} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#2c3134" />
                <stop offset=".35" stopColor="#0c0e0f" />
                <stop offset="1" stopColor="#1b1f21" />
              </linearGradient>
              <linearGradient id={id + "g"} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
                <stop offset=".5" stopColor="#ffffff" stopOpacity=".5" />
                <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
              <clipPath id={id + "k"}>
                <path d="M76 5h30a5 5 0 0 1 5 5v44a5 5 0 0 1-5 5H76z" />
              </clipPath>
            </defs>
            <path d="M80 15C60 19 46 27 31 23.5a9 9 0 1 0 0 17C46 37 60 45 80 49" fill="none" stroke={`url(#${id}w)`} strokeWidth="2.6" strokeLinecap="round" />
            <path d="M76 5h30a5 5 0 0 1 5 5v44a5 5 0 0 1-5 5H76z" fill={`url(#${id}b)`} />
            <g clipPath={`url(#${id}k)`}>
              <rect ref={glossRef} x="86" y="5" width="9" height="54" fill={`url(#${id}g)`} />
            </g>
            <path d="M76 5v54" stroke="#3b4246" strokeWidth="1.4" />
          </svg>
  )

  return (
    <div
      ref={rootRef}
      className={["ffl-root", launcher && "ffl-launcher", open && "ffl-open", className].filter(Boolean).join(" ")}
      style={vars}
      onPointerMove={trackPointer}
      onPointerLeave={() => {
        const m = motion.current
        m.pointerX = m.pointerY = m.hover = 0
        kick()
      }}
    >
      {!launcher && <div className="ffl-glow" aria-hidden="true" />}
      <div className="ffl-rig" aria-hidden={launcher || undefined} style={{ visibility: layout ? "visible" : "hidden" }}>
        <div
          ref={shellRef}
          className="ffl-shell"
          style={{ width: fw, height: fh }}
          onClick={launcher ? undefined : () => toggle()}
          onPointerEnter={(event) => liftPrints(event, true)}
          onPointerLeave={(event) => liftPrints(event, false)}
        >
          <div className="ffl-back" aria-hidden="true" />
          {layout && !layout.compact && <div className="ffl-tab" aria-hidden="true" />}
          {PAPER.map((page, i) => (
            <div key={i} className={`ffl-paper${i === PAPER.length - 1 ? " ffl-ruled" : ""}`} aria-hidden="true"
              style={{
                left: `${(0.5 + page.dx - page.w / 2) * 100}%`,
                top: `${(0.5 + page.dy - page.h / 2) * 100}%`,
                width: `${page.w * 100}%`, height: `${page.h * 100}%`,
                transform: `rotate(${page.r}deg)`,
              }}
            />
          ))}
          <div id={`${id}-prints`} aria-hidden={!open}>
            {list.map((sheet, i) => (
              <div
                key={i}
                ref={(el) => { printRefs.current[i] = el }}
                className="ffl-sheet"
                style={{ width: pw, height: layout?.ph ?? 0 }}
                role="group"
                aria-label={[sheet.code, sheet.title].filter(Boolean).join(" — ")}
                onClick={(event) => {
                  if (motion.current.open) event.stopPropagation()
                }}
              >
                <div className="ffl-in">
                  <div className="ffl-photo">
                    <img src={sheet.image} alt={sheet.alt ?? sheet.title} width={640} height={860} decoding="async" loading="lazy" draggable={false} />
                  </div>
                  <div className="ffl-cap">
                    <span className="ffl-name">{sheet.title}</span>
                    {sheet.code && <span className="ffl-code">{sheet.code}</span>}
                    {sheet.detail && <span className="ffl-det">{sheet.detail}</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div ref={coverRef} className="ffl-cover" style={{ left: `${SPINE * 100}%` }}>
            <div className="ffl-sheen" aria-hidden="true" />
            <div ref={faceRef} className="ffl-face" aria-hidden={open}>
              <div className="ffl-head">
                <h2 className="ffl-title">{title}</h2>
                {subtitle && <p>{subtitle}</p>}
                {line && <p>{line}</p>}
              </div>
              <div className="ffl-foot">
                {footer ? <p>{footer}</p> : <span />}
                {wordmark && (
                  <svg className="ffl-mark" viewBox="0 0 300 84" role="img" aria-label={wordmark}>
                    <defs>
                      <linearGradient id={id + "c"} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor="#ffffff" />
                        <stop offset=".42" stopColor="#a9c3ca" />
                        <stop offset=".56" stopColor="#f4fdff" />
                        <stop offset="1" stopColor="#7fa3ad" />
                      </linearGradient>
                      <filter id={id + "f"} x="-8%" y="-30%" width="116%" height="160%" colorInterpolationFilters="sRGB">
                        <feTurbulence type="fractalNoise" baseFrequency="0.016 0.03" numOctaves="2" seed="4" result="n" />
                        <feDisplacementMap in="SourceGraphic" in2="n" scale="24" xChannelSelector="R" yChannelSelector="G" result="d" />
                        <feGaussianBlur in="d" stdDeviation="1.5" result="b" />
                        <feColorMatrix in="b" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 16 -6" result="goo" />
                        <feGaussianBlur in="goo" stdDeviation="1.6" result="h" />
                        <feSpecularLighting in="h" surfaceScale="4" specularConstant="1.25" specularExponent="18" lightingColor="#ffffff" result="s">
                          <feDistantLight ref={lightRef} azimuth="235" elevation="44" />
                        </feSpecularLighting>
                        <feComposite in="s" in2="goo" operator="in" result="sp" />
                        <feComposite in="goo" in2="sp" operator="arithmetic" k1="0" k2="0.78" k3="0.7" k4="0" />
                      </filter>
                    </defs>
                    <text x="150" y="60" textAnchor="middle" textLength="250" lengthAdjust="spacingAndGlyphs"
                      fontFamily="'Arial Black','Helvetica Neue',Impact,system-ui,sans-serif" fontWeight="900" fontStyle="italic" fontSize="60"
                      fill="none" stroke={`url(#${id}c)`} strokeWidth="4.6" strokeLinejoin="round" filter={`url(#${id}f)`}>
                      {wordmark}
                    </text>
                  </svg>
                )}
              </div>
              <svg className="ffl-pclip" viewBox="0 0 24 94" width={pcH * (24 / 94)} height={pcH} style={{ top: -pcH * 0.13 }} aria-hidden="true">
                <defs>
                  <linearGradient ref={gradientRef} id={id + "p"} x1="0" y1="0" x2="1" y2="0" gradientTransform="rotate(18 .5 .5)">
                    <stop offset="0" stopColor="#8fa1a6" />
                    <stop offset=".3" stopColor="#f6fbfc" />
                    <stop offset=".5" stopColor="#7c8d92" />
                    <stop offset=".72" stopColor="#eef6f7" />
                    <stop offset="1" stopColor="#6d7d82" />
                  </linearGradient>
                </defs>
                <path d="M9 26V72a4.5 4.5 0 0 0 9 0V12a8 8 0 0 0-16 0V80a10 10 0 0 0 20 0V30" fill="none" stroke={`url(#${id}p)`} strokeWidth="2.1" strokeLinecap="round" />
              </svg>
            </div>
          </div>
          <div className="ffl-spine" style={{ width: `${SPINE * 100}%` }} aria-hidden="true" />
          {layout?.desktopLauncher ? (
            <div className="ffl-desktop-clip-anchor" aria-hidden="true" style={{
              position: "absolute", right: -bcW * (16 / 120), top: "41.5%",
              width: bcW, height: bcW * (64 / 120), marginTop: -bcW * (32 / 120),
              zIndex: 9, pointerEvents: "none", overflow: "visible",
            }}>
              {binderClip}
            </div>
          ) : binderClip}
        </div>
      </div>
      {onLaunch ? (
        <button type="button" className="ffl-launch" aria-haspopup="dialog" aria-label={`${openLabel} — ${title}`} onClick={onLaunch}
          onPointerEnter={(event) => liftPrints(event, true)} onPointerLeave={(event) => liftPrints(event, false)} />
      ) : <button type="button" className="ffl-hint" style={{ bottom: layout?.padding ?? 12, minHeight: HINT_H }}
        aria-expanded={open} aria-controls={`${id}-prints`} aria-label={`${open ? closeLabel : openLabel} — ${title}`}
        onClick={() => toggle()}>
        {open ? closeLabel : openLabel}
      </button>}
    </div>
  )
}

export default FrostedFolderLookbook
