import AtelierPortrait from "./AtelierPortrait"
import FrostedFolderLookbook from "@/components/ui/frosted-folder-lookbook"
import { useEffect, useRef, useState } from "react"
import { ExternalLink, X } from "lucide-react"
import salmon from "@/assets/atelier/masaka-0.webp"
import tuna from "@/assets/atelier/masaka-1.webp"
import shrimp from "@/assets/atelier/masaka-2.webp"
import nurba from "@/assets/atelier/og-nurba-poppies.webp"
import poppy from "@/assets/atelier/poppy-blossom-1-mobile.webp"
import roll from "@/assets/atelier/masaka-roll.webp"
import journey from "@/assets/atelier/nurba-journey.svg"
import mark from "@/assets/atelier/nurba-mark.svg"
import "./atelier.css"

type Props = {
  text: (ru: string, en: string, ky: string) => string
}

export function Atelier({ text }: Props) {
  const [selected, setSelected] = useState<number | null>(null)
  const [photo, setPhoto] = useState<number | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const projects: {
    name: string
    tint: string
    url: string
    format: string
    description: string
    sheets: { image: string; title: string }[]
    videos?: { src: string; title: string }[]
  }[] = [
    {
      name: "Masaka", url: "https://aichurekmilashka-wq.github.io/masaka/", tint: "#6ac9d3",
      format: text("Интерактивное меню", "Interactive menu", "Интерактивдүү меню"),
      description: text("Суши-бар в Бишкеке. В демоверсии меню тарелки движутся по ленте: гость выбирает блюдо и собирает заказ.", "A Bishkek sushi bar. In the demo, plates move along a conveyor so guests can pick a dish and build an order.", "Бишкектеги суши-бар. Демо менюда табактар тасма менен жылат. Конок тамак тандап, буйрутмасын түзөт."),
      sheets: [
        { image: salmon, title: text("Лосось", "Salmon", "Лосось") },
        { image: tuna, title: text("Тунец", "Tuna", "Тунец") },
        { image: shrimp, title: text("Креветка", "Shrimp", "Креветка") },
        { image: roll, title: text("Калифорния", "California roll", "Калифорния") },
      ],
    },
    {
      name: "Nurba", url: "https://aichurekmilashka-wq.github.io/Nurba-brat/", tint: "#76b7bd",
      format: text("Многоязычный сайт", "Multilingual website", "Көп тилдүү сайт"),
      description: text("Регуляторный консалтинг на пяти языках. Маки, рисованный талисман и папки услуг задают характер сайту.", "A regulatory consulting site in five languages, with poppies, an illustrated mascot and service folders.", "Беш тилдеги регулятордук консалтинг сайты. Кызгалдактар, тартылган тумар жана кызмат папкалары сайттын мүнөзүн ачат."),
      sheets: [
        { image: nurba, title: text("Обложка", "Cover", "Мукаба") },
        { image: poppy, title: text("Мак", "Poppy", "Кызгалдак") },
        { image: mark, title: text("Талисман", "Mascot", "Тумар") },
        { image: journey, title: text("Первый этап", "First stage", "Биринчи этап") },
      ],
    },
  ]
  const project = selected === null ? null : projects[selected]
  useEffect(() => {
    if (selected !== null) dialog.current?.showModal()
  }, [selected])

  return (
    <section className="atelier" id="about" aria-label={text("Рабочий стол ателье", "Atelier desktop", "Ательенин иш тактасы")}>
      <div className="desktop-surface">
        <h1 className="sr-only">{text("Диджитал-ателье AICHU", "AICHU digital atelier", "AICHU дижитал ательеси")}</h1>
        <AtelierPortrait />
        <div id="portfolio" className="desktop-projects" role="group" aria-label={text("Папки проектов", "Project folders", "Долбоор папкалары")}>
          {projects.map((item, index) => (
            <div key={item.name} className="desktop-file">
              <FrostedFolderLookbook title={item.name} subtitle={item.format} line="" footer="AICHU" wordmark={item.name}
                sheets={item.sheets} tint={item.tint} height="100%" background="transparent"
                openLabel={text("Открыть папку", "Open folder", "Папканы ачуу")}
                onLaunch={() => { setPhoto(null); setSelected(index) }} />
            </div>
          ))}
        </div>
      </div>
      <dialog ref={dialog} className="project-window" aria-labelledby="window-name" onClose={() => { setSelected(null); setPhoto(null) }}
        onClick={event => { if (event.target === dialog.current) dialog.current.close() }}>
        {project && <div>
          <div className="window-title"><h2 id="window-name">{project.name}</h2><button type="button" aria-label={text("Закрыть окно", "Close window", "Терезени жабуу")} onClick={() => dialog.current?.close()}><X size={20}/></button></div>
          <div className="window-body">

            <FrostedFolderLookbook key={project.name} defaultOpen animateInitialOpen title={project.name} subtitle={project.format} line="" footer="AICHU" wordmark={project.name}
              sheets={project.sheets} tint={project.tint} background="#101212" height="clamp(350px,64svh,690px)"
              openLabel={text("Разложить снимки", "Spread photos", "Сүрөттөрдү жайуу")} closeLabel={text("Собрать снимки", "Stack photos", "Сүрөттөрдү жыйноо")} />
            <p className="project-kind">{project.format}</p><p>{project.description}</p>
            <div className="media-list">
              {project.sheets.map((sheet, index) => <button key={sheet.image} type="button" aria-pressed={photo === index} onClick={() => setPhoto(photo === index ? null : index)}><img alt="" src={sheet.image}/>{sheet.title}</button>)}
              <a href={project.url} target="_blank" rel="noopener noreferrer">{text("Открыть сайт", "Visit website", "Сайтты ачуу")} <ExternalLink size={16}/></a>
            </div>
            {photo !== null && <figure className="project-photo"><img src={project.sheets[photo].image} alt={project.sheets[photo].title}/><figcaption>{project.sheets[photo].title}</figcaption></figure>}
            {project.videos?.map(video => <figure key={video.src}><video controls preload="metadata" src={video.src} aria-label={video.title}/><figcaption>{video.title}</figcaption></figure>)}
          </div>
        </div>}
      </dialog>
    </section>
  )
}
