import { useId, useRef, useState, type PointerEvent } from "react"
import rug from "@/assets/atelier/office-rug.webp"
import paper from "@/assets/atelier/litter-paper.webp"

const dust = [
  [511,181,1.4],[524,186,1.7],[532,171,1.2],[541,183,2.4],[544,191,1.1],
  [553,187,1.7],[514,190,2.1],[535,189,1.1],[550,174,1.2],[500,190,1.3],
]

type Props = {
  text:(ru:string,en:string,ky:string)=>string
  hasPaper:boolean
  dropZone:React.Ref<HTMLButtonElement>
  onRetrieve:(x:number,y:number)=>void
}

export default function OfficeRug({text,hasPaper,dropZone,onRetrieve}:Props) {
  const clip = useId().replace(/[^a-zA-Z0-9]/g,"")
  const [lift,setLift] = useState(0)
  const grab = useRef<{ pointer:number; y:number; lift:number; moved:boolean } | null>(null)
  const open = lift > .65
  const foldLeft = 565-145*lift
  const foldTop = 194-98*lift
  const tipX = 565-124*lift
  const tipY = 194-114*lift

  function start(event:PointerEvent<HTMLButtonElement>) {
    if(event.button!==0 || grab.current) return
    grab.current={pointer:event.pointerId,y:event.clientY,lift,moved:false}
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function move(event:PointerEvent<HTMLButtonElement>) {
    const current=grab.current
    if(current?.pointer!==event.pointerId) return
    const distance=current.y-event.clientY
    if(Math.abs(distance)>4) current.moved=true
    if(current.moved) setLift(Math.max(0,Math.min(1,current.lift+distance/48)))
  }

  function end(event:PointerEvent<HTMLButtonElement>) {
    const current=grab.current
    if(current?.pointer!==event.pointerId) return
    grab.current=null
    if(event.type==="pointercancel") setLift(current.lift)
    else setLift(current.moved ? Number(lift>.3) : Number(!open))
  }

  return <div className="office-rug">
    <svg viewBox="0 0 600 200" aria-hidden="true">
      <defs>
        <clipPath id={clip}>
          <path d={`M70 8H530L${565-35*(194-foldTop)/186} ${foldTop}L${foldLeft} 194H35Z`} />
        </clipPath>
        <linearGradient id={clip+"fold"} x2="0" y2="1">
          <stop stopColor="#956453"/>
          <stop offset="1" stopColor="#57332a"/>
        </linearGradient>
      </defs>
      <path d="M75 15H525L572 198H28Z" fill="#584038" opacity=".19"/>
      {lift>0 && <g opacity={lift}>
        <path d="M422 194L540 98L565 194Z" fill="#eae1d6"/>
        {dust.map(([x,y,r])=><circle key={x} cx={x} cy={y} r={r} fill="#745947" opacity=".57"/>)}
        <path d="M495 187q14-5 25 0m17 6q9-2 17 0" fill="none" stroke="#9e7d63" opacity=".55"/>
      </g>}
      <image href={rug} width="600" height="200" preserveAspectRatio="none" clipPath={`url(#${clip})`}/>
      {lift>0 && <path
        d={`M${foldLeft} 194L${565-35*(194-foldTop)/186} ${foldTop}Q${tipX+22} ${tipY+9} ${tipX} ${tipY}Q${tipX-18} ${tipY+58} ${foldLeft} 194Z`}
        fill={`url(#${clip}fold)`} stroke="#583225" strokeWidth="1.5"/>}
    </svg>
    <button type="button" className="office-rug-corner" aria-expanded={open}
      aria-label={open ? text("Опустить угол ковра","Lower the rug corner","Килемдин бурчун түшүрүү") : text("Приподнять угол ковра","Lift the rug corner","Килемдин бурчун көтөрүү")}
      onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
      onLostPointerCapture={event=>{ if(grab.current?.pointer===event.pointerId){setLift(grab.current.lift);grab.current=null} }}
      onClick={event=>{if(event.detail===0) setLift(Number(!open))}} />
    {open && <button className="office-rug-underneath" type="button" ref={dropZone} disabled={!hasPaper}
      aria-label={text("Достать бумагу из-под ковра","Retrieve the paper from under the rug","Килемдин астындагы кагазды алуу")}
      onClick={event=>{
        const box=event.currentTarget.getBoundingClientRect()
        onRetrieve(box.left+box.width/2,box.top+box.height/2)
      }}>
      {hasPaper && <img src={paper} alt="" draggable={false}/>}
    </button>}
  </div>
}
