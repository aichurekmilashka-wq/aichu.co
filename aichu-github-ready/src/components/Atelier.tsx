import FrostedFolderLookbook from "@/components/ui/frosted-folder-lookbook"
import { useEffect, useRef, useState, type CSSProperties } from "react"
import { ExternalLink, Monitor, X } from "lucide-react"
import salmon from "@/assets/atelier/masaka-0.webp"
import tuna from "@/assets/atelier/masaka-1.webp"
import shrimp from "@/assets/atelier/masaka-2.webp"
import nurba from "@/assets/atelier/og-nurba-poppies.webp"
import poppy from "@/assets/atelier/poppy-blossom-1-mobile.webp"
import mark from "@/assets/atelier/nurba-mark.svg"
import "./atelier.css"

type Props = {
  text: (ru: string, en: string, ky: string) => string
  onRequest: () => void
}

export function Atelier({ text, onRequest }: Props) {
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
      name: "Masaka", url: "https://aichurekmilashka-wq.github.io/masaka/", tint: "#ed9061",
      format: text("Интерактивное меню", "Interactive menu", "Интерактивдүү меню"),
      description: text("Суши-бар в Бишкеке. В демоверсии меню тарелки движутся по ленте: гость выбирает блюдо и собирает заказ.", "A Bishkek sushi bar. In the demo, plates move along a conveyor so guests can pick a dish and build an order.", "Бишкектеги суши-бар. Демо менюда табактар тасма менен жылат. Конок тамак тандап, буйрутмасын түзөт."),
      sheets: [
        { image: salmon, title: text("Лосось", "Salmon", "Лосось") },
        { image: tuna, title: text("Тунец", "Tuna", "Тунец") },
        { image: shrimp, title: text("Креветка", "Shrimp", "Креветка") },
      ],
    },
    {
      name: "Nurba", url: "https://aichurekmilashka-wq.github.io/Nurba-brat/", tint: "#9bbbab",
      format: text("Многоязычный сайт", "Multilingual website", "Көп тилдүү сайт"),
      description: text("Регуляторный консалтинг на пяти языках. Маки, рисованный талисман и папки услуг задают характер сайту.", "A regulatory consulting site in five languages, with poppies, an illustrated mascot and service folders.", "Беш тилдеги регулятордук консалтинг сайты. Кызгалдактар, тартылган тумар жана кызмат папкалары сайттын мүнөзүн ачат."),
      sheets: [
        { image: nurba, title: text("Обложка", "Cover", "Мукаба") },
        { image: poppy, title: text("Мак", "Poppy", "Кызгалдак") },
        { image: mark, title: text("Талисман", "Mascot", "Тумар") },
      ],
    },
  ]
  const project = selected === null ? null : projects[selected]
  useEffect(() => {
    if (selected !== null) dialog.current?.showModal()
  }, [selected])

  return (
    <section className="atelier" id="about" aria-label={text("Рабочий стол ателье", "Atelier desktop", "Ательенин иш тактасы")}>
      <div className="monitor-case">
        <div className="crt">
          <div className="desktop-bar">
            <span><Monitor size={16} aria-hidden="true" /> AICHU</span>
            <span>{text("Рабочий стол", "Desktop", "Иш тактасы")}</span>
          </div>
          <div className="desktop-surface">
            <div className="desktop-intro">
              <p>{text("Диджитал-ателье", "Digital atelier", "Дижитал ателье")}</p>
              <h1>{text("У продукта", "Your product", "Продукттун")}<br/>{text("есть сюжет.", "has a story.", "окуясы бар.")}</h1>
              <p>{text("Создаю развлекательные сериалы для брендов. Продукт становится частью истории, за которой хочется следить.", "I create entertainment series for brands, turning products into part of a story worth following.", "Бренддер үчүн кызыктуу сериалдарды жаратып, продуктту көрүүчү улантып көргүсү келген окуянын бөлүгүнө айлантам.")}</p>
              <button type="button" className="atelier-request" onClick={onRequest}>{text("Обсудить сериал", "Discuss a series", "Сериал тууралуу сүйлөшүү")}</button>
            </div>
            <div id="portfolio" className="desktop-projects" role="group" aria-label={text("Папки проектов", "Project folders", "Долбоор папкалары")}>
              {projects.map((item, index) => (
                <button key={item.name} type="button" className="desktop-file" style={{ "--folder-color": item.tint } as CSSProperties}
                  aria-haspopup="dialog" aria-label={text("Открыть папку", "Open folder", "Папканы ачуу") + " — " + item.name}
                  onClick={() => { setPhoto(null); setSelected(index) }}>
                  <span className="glass-icon" aria-hidden="true"><i className="folder-back"/><i className="insert-sheet"/><img src={item.sheets[0].image} alt=""/><i className="folder-front"/></span>
                  <span className="filename">{item.name}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="desktop-status"><span>{text("Портфолио", "Portfolio", "Портфолио")}</span><span>{text("2 проекта", "2 projects", "2 долбоор")}</span></div>
        </div>
        <div className="bezel" aria-hidden="true"><b>aichu</b><i/></div>
      </div>
      <dialog ref={dialog} className="project-window" aria-labelledby="window-name" onClose={() => { setSelected(null); setPhoto(null) }}
        onClick={event => { if (event.target === dialog.current) dialog.current.close() }}>
        {project && <div>
          <div className="window-title"><h2 id="window-name">{project.name}</h2><button type="button" aria-label={text("Закрыть окно", "Close window", "Терезени жабуу")} onClick={() => dialog.current?.close()}><X size={20}/></button></div>
          <div className="window-body">
            <p className="project-kind">{project.format}</p><p>{project.description}</p>
            <FrostedFolderLookbook key={project.name} defaultOpen animateInitialOpen title={project.name} subtitle={project.format} line="" footer="AICHU" wordmark={project.name}
              sheets={project.sheets} tint={project.tint} background="#101212" height="clamp(320px,44vh,480px)"
              openLabel={text("Разложить снимки", "Spread photos", "Сүрөттөрдү жайуу")} closeLabel={text("Собрать снимки", "Stack photos", "Сүрөттөрдү жыйноо")} />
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
