import { useSyncExternalStore } from "react"
import desktop from "@/assets/atelier/office-day.webp"

const smallScreen = window.matchMedia("(max-width: 860px)")
function watchSize(update: () => void) {
  smallScreen.addEventListener("change", update)
  return () => smallScreen.removeEventListener("change", update)
}

export default function AtelierPortrait() {
  const compact = useSyncExternalStore(watchSize, () => smallScreen.matches)
  return compact ? null : <img className="atelier-portrait" src={desktop} width={1672} height={941} alt="" aria-hidden="true" />
}
