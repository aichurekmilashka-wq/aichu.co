import { DeskItem, readDeskValue, saveDeskValue } from "./DeskItem"
import { DesktopApps } from "./DesktopApps"
import AtelierPortrait from "./AtelierPortrait"
import FrostedFolderLookbook from "@/components/ui/frosted-folder-lookbook"
import { useEffect, useRef, useState } from "react"
import { ExternalLink, X } from "lucide-react"
import salmon from "@/assets/atelier/masaka-0.webp"
import tuna from "@/assets/atelier/masaka-1.webp"
import shrimp from "@/assets/atelier/masaka-2.webp"
import nurbaHome from "@/assets/atelier/nurba-home.webp"
import services from "@/assets/atelier/nurba-services.webp"
import process from "@/assets/atelier/nurba-process.webp"
import knowledge from "@/assets/atelier/nurba-knowledge.webp"
import roll from "@/assets/atelier/masaka-roll.webp"
import "./atelier.css"

type Props = {
  night: boolean
  text: (ru: string, en: string, ky: string) => string
}

export function Atelier({ text, night }: Props) {
  const [selected, setSelected] = useState<number | null>(null)
  const [photo, setPhoto] = useState<number | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const projects: {
    name: string
    tint: string
    coverClass?: string
    url: string
    format: string
    description: string
    sheets: { image: string; title: string; code: string; detail: string }[]
    videos?: { src: string; title: string }[]
  }[] = [
    {
      name: "Masaka", url: "https://aichurekmilashka-wq.github.io/masaka/", tint: "#ffbd9d", coverClass: "masaka-cover",
      format: text("Интерактивное меню", "Interactive menu", "Интерактивдүү меню"),
      description: text("Суши-бар в Бишкеке. В демоверсии меню тарелки движутся по ленте: гость выбирает блюдо и собирает заказ.", "A Bishkek sushi bar. In the demo, plates move along a conveyor so guests can pick a dish and build an order.", "Бишкектеги суши-бар. Демо менюда табактар тасма менен жылат. Конок тамак тандап, буйрутмасын түзөт."),
      sheets: [
        { image: salmon, code: "01", detail: text("Нигири","Nigiri","Нигири"), title: text("Лосось", "Salmon", "Лосось") },
        { image: tuna, code: "02", detail: text("Нигири","Nigiri","Нигири"), title: text("Тунец", "Tuna", "Тунец") },
        { image: shrimp, code: "03", detail: text("Нигири","Nigiri","Нигири"), title: text("Креветка", "Shrimp", "Креветка") },
        { image: roll, code: "04", detail: text("Ролл","Roll","Ролл"), title: text("Калифорния", "California roll", "Калифорния") },
      ],
    },
    {
      name: "Nurba", url: "https://aichurekmilashka-wq.github.io/Nurba-brat/", tint: "#76b7bd",
      format: text("Многоязычный сайт", "Multilingual website", "Көп тилдүү сайт"),
      description: text("Регуляторный консалтинг на пяти языках. Маки, рисованный талисман и папки услуг задают характер сайту.", "A regulatory consulting site in five languages, with poppies, an illustrated mascot and service folders.", "Беш тилдеги регулятордук консалтинг сайты. Кызгалдактар, тартылган тумар жана кызмат папкалары сайттын мүнөзүн ачат."),
      sheets: [
        { image: nurbaHome, code: "01", title: text("Главная", "Home", "Башкы бет"), detail: text("Первый экран", "Opening screen", "Биринчи экран") },
        { image: services, code: "02", title: text("Услуги", "Services", "Кызматтар"), detail: text("Каталог услуг", "Service directory", "Кызматтар каталогу") },
        { image: process, code: "03", title: text("Процесс", "Process", "Иш тартиби"), detail: text("Этапы работы", "Project stages", "Иш этаптары") },
        { image: knowledge, code: "04", title: text("База знаний", "Knowledge", "Билим базасы"), detail: text("Поиск по базе", "Search interface", "Издөө интерфейси") },
      ],
    },
  ]
  const [removed, setRemoved] = useState<string[]>(() => {
    try {
      const ids = JSON.parse(readDeskValue("trash") || "[]")
      return projects.map(item => item.name).filter(name => Array.isArray(ids) && ids.includes(name))
    } catch { return [] }
  })
  function updateTrash(next: string[]) {
    setRemoved(next)
    saveDeskValue("trash", JSON.stringify(next))
  }
  function launch(index: number) {
    setPhoto(null)
    setSelected(index)
  }
  const project = selected === null ? null : projects[selected]
  useEffect(() => {
    if (selected !== null) dialog.current?.showModal()
  }, [selected])

  return (
    <section className="atelier" id="about" aria-label={text("Рабочий стол ателье", "Atelier desktop", "Ательенин иш тактасы")}>
      <div className="desktop-surface">
        <h1 className="sr-only">{text("Диджитал-ателье AICHU", "AICHU digital atelier", "AICHU дижитал ательеси")}</h1>
        {!night && <AtelierPortrait />}
        <div id="portfolio" className="desktop-projects" role="group" aria-label={text("Папки проектов", "Project folders", "Долбоор папкалары")}>
          {projects.map((item, index) => (
            <DeskItem key={item.name} id={item.name} className="folder-slot" hidden={removed.includes(item.name)} onTrash={() => updateTrash([...removed, item.name])}>
              <div className="desktop-file">
              <FrostedFolderLookbook title={item.name} subtitle={item.format} line="" footer="AICHU" wordmark={item.name}
                sheets={item.sheets} tint={item.tint} className={item.coverClass} height="100%" background="transparent"
                openLabel={text("Открыть папку", "Open folder", "Папканы ачуу")}
                onLaunch={() => launch(index)} />
              </div>
            </DeskItem>
          ))}
        </div>
        <DesktopApps text={text} projects={projects.map(item => item.name)} removed={removed}
          restore={name => updateTrash(removed.filter(id => id !== name))} launch={launch}/>
      </div>
      <dialog ref={dialog} className="project-window" aria-labelledby="window-name" onClose={() => { setSelected(null); setPhoto(null) }}
        onClick={event => { if (event.target === dialog.current) dialog.current.close() }}>
        {project && <div>
          <div className="window-title"><h2 id="window-name">{project.name}</h2><button type="button" aria-label={text("Закрыть окно", "Close window", "Терезени жабуу")} onClick={() => dialog.current?.close()}><X size={20}/></button></div>
          <div className="window-body">

            <FrostedFolderLookbook key={project.name} defaultOpen animateInitialOpen title={project.name} subtitle={project.format} line="" footer="AICHU" wordmark={project.name}
              sheets={project.sheets} tint={project.tint} className={project.coverClass} background="#090a08" height="var(--lookbook-height)"
              openLabel={text("Разложить снимки", "Spread photos", "Сүрөттөрдү жайуу")} closeLabel={text("Собрать снимки", "Stack photos", "Сүрөттөрдү жыйноо")} />

            <div className="project-links"><a href={project.url} target="_blank" rel="noopener noreferrer">{text("Открыть сайт", "Visit website", "Сайтты ачуу")} <ExternalLink size={16}/></a></div>
            <details className="project-info"><summary>{text("О проекте и материалах", "Project and materials", "Долбоор жана материалдар")}</summary>
            <p>{project.description}</p><div className="media-list">
              {project.sheets.map((sheet, index) => <button key={sheet.image} type="button" aria-pressed={photo === index} onClick={() => setPhoto(photo === index ? null : index)}><img alt="" src={sheet.image}/>{sheet.title}</button>)}
            </div>
            {photo !== null && <figure className="project-photo"><img src={project.sheets[photo].image} alt={project.sheets[photo].title}/><figcaption>{project.sheets[photo].title}</figcaption></figure>}
            </details>
            {project.videos?.map(video => <figure key={video.src}><video controls preload="metadata" src={video.src} aria-label={video.title}/><figcaption>{video.title}</figcaption></figure>)}
          </div>
        </div>}
      </dialog>
    </section>
  )
}
