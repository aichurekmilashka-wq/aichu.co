import office from "@/assets/atelier/office-day.webp"
import mobileOffice from "@/assets/atelier/office-day-mobile.webp"
import "./office-scene.css"
import slippers from "@/assets/atelier/office-slippers.webp"
import OfficeTrash from "./OfficeTrash"

export function OfficeScene({ text }: { text: (ru: string, en: string, ky: string) => string }) {
  return (
    <section id="about" className="office-scene" aria-labelledby="office-title">
      <h1 id="office-title" className="sr-only">
        {text("Кабинет Айчурек", "Aichurek’s office", "Айчүрөктүн кабинети")}
      </h1>
      <picture>
        <source media="(max-width: 640px)" srcSet={mobileOffice} width={760} height={941} />
        <img src={office} width={1672} height={941} fetchPriority="high"
          alt={text(
            "Деревянный рабочий стол, бордовое кресло с подставкой для ног и красный телефон на белом фоне.",
            "A wooden desk, burgundy executive chair with a footrest, and a red telephone against a white background.",
            "Ак фондо жыгач иш үстөлү, бут койгучтуу кочкул кызыл кресло жана кызыл телефон."
          )} />
      </picture>
      <img className="office-slippers" src={slippers} width={157} height={85} alt="" />
      <OfficeTrash text={text} />
    </section>
  )
}
