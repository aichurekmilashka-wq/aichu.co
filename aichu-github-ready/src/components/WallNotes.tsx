import { visit } from "./Aichu"
import { useEffect, useRef, useState } from "react"
import "./wall-notes.css"

type Note = { id:string; message:string }
const endpoint="https://kbnhwitwttcemvysbeco.supabase.co/functions/v1/wall-notes"

export function WallNotes({text:t}:{text:(ru:string,en:string,ky:string)=>string}) {
  const wall=useRef<HTMLDivElement>(null)
  const dialog=useRef<HTMLDialogElement>(null)
  const [notes,setNotes]=useState<Note[]|null>(null)
  const [draft,setDraft]=useState("")
  const [reading,read]=useState<Note|null>(null)
  const [busy,send]=useState(false)
  const [error,setError]=useState("")
  useEffect(()=>{
    const controller=new AbortController()
    async function refresh(){
      if(document.hidden)return
      try {
        const response=await fetch(endpoint,{signal:controller.signal,cache:"no-store"})
        if(!response.ok)return
        const data=await response.json()
        if(Array.isArray(data))setNotes(data.slice(0,6))
      } catch { /* Leave existing messages in place while offline. */ }
    }
    void refresh()
    const timer=setInterval(refresh,60000)
    document.addEventListener("visibilitychange",refresh)
    return ()=>{controller.abort();clearInterval(timer);document.removeEventListener("visibilitychange",refresh)}
  },[])
  const label=t("Оставить послание","Leave a message","Билдирүү калтыруу")
  function open(note:Note|null){
    read(note)
    setError("")
    dialog.current?.showModal()
  }
  async function publish(){
    if(!draft.trim()||busy)return
    send(true)
    setError("")
    try {
      const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:draft.trim()})})
      if(response.status===429)return setError(t("Подожди немного и попробуй снова.","Please wait before posting again.","Бир аз күтө тур."))
      if(!response.ok)throw Error()
      const note:Note=await response.json()
      if(!note.id||typeof note.message!=="string")throw Error()
      visit(wall.current,()=>setNotes(old=>[note,...(old||[]).filter(n=>n.id!==note.id)].slice(0,6)))
      setDraft("")
      dialog.current?.close()
    } catch {setError(t("Не опубликовано. Проверь текст и попробуй ещё раз.","Not posted. Check the message and retry.","Жарыяланган жок. Кайра аракет кыл."))}
    finally {send(false)}
  }
  if(!notes)return null
  return <>
    <button className="note-pad" type="button" aria-label={label} title={label} onClick={e=>visit(e.currentTarget,()=>open(null))}>
      <svg viewBox="0 0 160 52" aria-hidden="true">
        <defs>
          <linearGradient id="pad-paper" x2=".24" y2="1">
            <stop stopColor="#f3df82"/><stop offset=".25" stopColor="#fff5a8"/><stop offset="1" stopColor="#fff08c"/>
          </linearGradient>
          <linearGradient id="pad-edge">
            <stop stopColor="#e0c765"/><stop offset=".48" stopColor="#f1db7b"/><stop offset="1" stopColor="#dcc15c"/>
          </linearGradient>
          <radialGradient id="pad-shadow">
            <stop stopColor="#342915" stopOpacity=".48"/><stop offset="1" stopColor="#342915" stopOpacity="0"/>
          </radialGradient>
        </defs>
        <ellipse cx="76" cy="39" rx="98" ry="17" fill="url(#pad-shadow)" transform="rotate(-2 76 39)"/>
        <path d="M5 32L133 28L155 9V24L133 44L5 48Z" fill="#ab8d48"/>
        <path d="M5 31L133 27V43L5 47Z" fill="url(#pad-edge)"/>
        {[0,2,3,6,8,11,12,14].map(y=><path key={y} d="M5 32L133 28L155 9" transform={`translate(0 ${y})`}
          fill="none" stroke={y%3?"#8e7536":"#fff7c0"} strokeWidth=".7" opacity=".55"/>)}
        <path d="M5 31L30 12L155 8L133 27Z" fill="#fff3a2"/>
        <path d="M4 28L31 10L156 6L133 25Z" fill="#e1c560"/>
        <g className="top-sheet">
          <path d="M3 27L30 9L155 5Q147 16 132 24Z" fill="url(#pad-paper)"/>
          <path d="M3 27L132 24Q146 17 155 5" fill="none" stroke="#fff9cd" strokeWidth="1.5"/>
          <path d="M118 24Q130 23 139 19L132 24Z" fill="#fffac4"/>
        </g>
      </svg>
    </button>
    <div ref={wall} className="wall-notes">
      {notes.map(note=><button type="button" key={note.id} dir="auto" onClick={e=>visit(e.currentTarget,()=>open(note))}>{note.message}</button>)}
    </div>
    <dialog className="note-sheet" ref={dialog} aria-label={label} onCancel={e=>{if(busy)e.preventDefault()}}>
      <button className="note-close" type="button" disabled={busy} aria-label={t("Закрыть","Close","Жабуу")} onClick={()=>dialog.current?.close()}>×</button>
      {reading?<p dir="auto">{reading.message}</p>:<form onSubmit={e=>{e.preventDefault();void publish()}}>
        <strong>{label}</strong>
        <small>{t("Текст увидят все посетители. Не указывай личные данные.","Everyone can read this. Leave out personal details.","Баары көрөт. Жеке маалымат жазба.")}</small>
        <textarea autoFocus aria-label={label} required maxLength={100} value={draft} disabled={busy} onChange={e=>setDraft(e.target.value)} />
        {error&&<small role="alert">{error}</small>}
        <button disabled={busy||!draft.trim()}>{busy?"…":t("Повесить на стену","Post on the wall","Дубалга илүү")}</button>
      </form>}
    </dialog>
  </>
}
