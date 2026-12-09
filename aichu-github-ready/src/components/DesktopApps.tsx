import { useEffect, useId, useRef, useState } from "react"
import { Gamepad2, Folder, RotateCcw, X } from "lucide-react"
import { DeskItem, readDeskValue, saveDeskValue } from "./DeskItem"
import { Calculator } from "./Calculator"
import computerIcon from "@/assets/atelier/computer-icon.webp"
import trashIcon from "@/assets/atelier/trash-icon.svg"
import notesIcon from "@/assets/atelier/notes-icon.webp"
import calculatorIcon from "@/assets/atelier/calculator-icon.webp"

type Translate = (ru: string, en: string, ky: string) => string
const apps = [
  { id: "computer", image: computerIcon, label: ["Мой компьютер", "My Computer", "Менин компьютерим"] },
  { id: "trash", image: trashIcon, label: ["Корзина", "Trash", "Себет"] },
  { id: "games", image: null, label: ["Игры", "Games", "Оюндар"] },
  { id: "notes", image: notesIcon, label: ["Заметки", "Notes", "Жазуулар"] },
  { id: "calculator", image: calculatorIcon, label: ["Калькулятор", "Calculator", "Калькулятор"] },
] as const

function GamesIcon() {
  const id = useId()
  const color = "#ac9ccf"
  const dark = "#625375"
  return <Gamepad2 className="desk-glyph" aria-hidden="true" size={54} strokeWidth={1.5} color={dark} fill={`url(#${id})`}>
    <defs><linearGradient id={id} x1="0%" y1="0%" x2="60%" y2="100%">
      <stop stopColor="#ffffff"/><stop offset=".18" stopColor={color} stopOpacity=".6"/>
      <stop offset=".48" stopColor={color}/><stop offset=".56" stopColor="#eef6f7"/><stop offset=".76" stopColor={color}/><stop offset="1" stopColor={dark}/>
    </linearGradient></defs>
    <g fill={dark}><path d="M6 11h4m-2-2v4" fill="none"/><circle cx="15" cy="12" r=".65"/><circle cx="18" cy="10" r=".65"/></g>
  </Gamepad2>
}

const faces = ["◆", "●", "✦", "▲"]
function deal() {
  const cards = [...faces, ...faces]
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[cards[i], cards[j]] = [cards[j], cards[i]]
  }
  return cards
}

function Pairs({ text }: { text: Translate }) {
  const [cards, setCards] = useState(deal)
  const [found, setFound] = useState<number[]>([])
  const [open, setOpen] = useState<number[]>([])
  useEffect(() => {
    if (open.length !== 2) return
    const timer = window.setTimeout(() => setOpen([]), 850)
    return () => clearTimeout(timer)
  }, [open])
  function flip(i: number) {
    if (open.includes(i) || found.includes(i) || open.length === 2) return
    if (open.length && cards[open[0]] === cards[i]) {
      setFound([...found, open[0], i])
      setOpen([])
    } else setOpen([...open, i])
  }
  return <>
    <p aria-live="polite">{found.length === cards.length ? text("Все пары найдены!", "All pairs found!", "Бардык түгөйлөр табылды!") : text("Найди пары", "Find the pairs", "Түгөйлөрүн тап")}</p>
    <div className="desk-cards">{cards.map((face, i) => {
      const shown = found.includes(i) || open.includes(i)
      return <button type="button" key={i} onClick={() => flip(i)} disabled={found.includes(i)} aria-label={shown ? face : text("Карта", "Card", "Карта") + " " + (i + 1)}>{shown ? face : "·"}</button>
    })}</div>
    <button className="desk-action" onClick={() => { setOpen([]); setFound([]); setCards(deal()) }}><RotateCcw size={16}/>{text("Сыграть заново", "Play again", "Кайра ойноо")}</button>
  </>
}

export function DesktopApps({ text, projects, removed, restore, launch }: {
  text: Translate; projects: string[]; removed: string[]; restore: (id: string) => void; launch: (index: number) => void
}) {
  const [active, setActive] = useState<typeof apps[number] | null>(null)
  const [note, setNote] = useState(() => readDeskValue("note") || "")
  const dialog = useRef<HTMLDialogElement>(null)
  const isCalculator = active?.id === "calculator"
  useEffect(() => {
    if (!active) return
    dialog.current?.showModal()
    if (active.id === "calculator") dialog.current?.querySelector("output")?.focus()
  }, [active])
  return <>
    <div className="desk-apps">{apps.map(app => <DeskItem key={app.id} id={app.id} className="desk-app-slot">
      <button type="button" className="desk-shortcut" aria-haspopup="dialog" onClick={() => setActive(app)}>
        {app.image ? <img className="desk-glyph" src={app.image} alt="" draggable={false}/> : <GamesIcon/>}
        <span>{text(app.label[0], app.label[1], app.label[2])}</span>
      </button>
    </DeskItem>)}</div>
    <dialog ref={dialog} className={isCalculator ? "desk-window desk-calculator-window" : "desk-window"}
      aria-labelledby="desk-title" onClose={() => setActive(null)}
      onClick={e => { if (e.target === dialog.current) dialog.current?.close() }}>
      {active && <div>
        <div className="desk-title">
          <h2 id="desk-title" className={isCalculator ? "sr-only" : undefined}>{text(active.label[0], active.label[1], active.label[2])}</h2>
          <button type="button" aria-label={text("Закрыть", "Close", "Жабуу")} onClick={() => dialog.current?.close()}><X size={19}/></button>
        </div>
        <div className="desk-body">
          {active.id === "computer" && projects.map((name, i) => <button key={name} className="desk-action" onClick={() => { dialog.current?.close(); launch(i) }}><Folder size={20}/>{name}</button>)}
          {active.id === "trash" && (removed.length ? removed.map(name =>
            <button key={name} className="desk-action" onClick={() => restore(name)}><RotateCcw size={18}/>{text("Восстановить", "Restore", "Калыбына келтирүү")} {name}</button>
          ) : <p>{text("Корзина пуста", "Trash is empty", "Себет бош")}</p>)}
          {active.id === "games" && <Pairs text={text}/>}
          {active.id === "calculator" && <Calculator text={text}/>}
          {active.id === "notes" && <textarea aria-label={text(active.label[0], active.label[1], active.label[2])} placeholder={text("Напиши заметку…", "Write a note…", "Жазуу калтыр…")} value={note} onChange={e => { setNote(e.target.value); saveDeskValue("note", e.target.value) }}/>}
        </div>
      </div>}
    </dialog>
  </>
}
