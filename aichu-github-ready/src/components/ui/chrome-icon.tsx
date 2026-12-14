import { useId } from "react"
import type { LucideIcon } from "lucide-react"
import "./chrome-icon.css"

export function ChromeIcon({icon: Icon}: {icon: LucideIcon}) {
  const id = "silver" + useId().replace(/:/g,"")
  return <span aria-hidden="true" className="chrome-glyph">
    <svg width="0" height="0" className="chrome-defs">
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="6" y1="0" x2="17" y2="24">
          <stop stopColor="#383736"/>
          <stop offset=".14" stopColor="#fff"/>
          <stop offset=".24" stopColor="#a9a9aa"/>
          <stop offset=".36" stopColor="#fcfdff"/>
          <stop offset=".47" stopColor="#454443"/>
          <stop offset=".52" stopColor="#181818"/>
          <stop offset=".61" stopColor="#dedbd6"/>
          <stop offset=".72" stopColor="#fff"/>
          <stop offset=".83" stopColor="#686765"/>
          <stop offset="1" stopColor="#f3f4f4"/>
        </linearGradient>
      </defs>
    </svg>
    <Icon strokeWidth={1.95} color="#343332" />
    <Icon strokeWidth={1.36} color={`url(#${id})`} />
    <Icon strokeWidth={.4} color="#fff" opacity={.88} />
  </span>
}
