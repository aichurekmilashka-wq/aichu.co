import office from "@/assets/atelier/office-day.webp"
import mobileOffice from "@/assets/atelier/office-day-mobile.webp"
import "./office-scene.css"

export function OfficeScene({ text }: { text: (ru: string, en: string, ky: string) => string }) {
  return (
    <section id="about" className="office-scene" aria-labelledby="office-title">
      <h1 id="office-title" className="sr-only">
        {text("Кабинет Айчурек", "Aichurek’s office", "Айчүрөктүн кабинети")}
      </h1>
      <picture>
        <source media="(max-width: 640px)" srcSet={mobileOffice} width={960} height={914} />
        <img src={office} width={1536} height={1024} fetchPriority="high"
          alt={text(
            "Айчурек пишет за деревянным столом, сидя в красном бархатном кресле. Рядом с блокнотом лежит калькулятор.",
            "Aichurek sits in a red velvet chair, writing at a wooden desk with a calculator beside her notebook.",
            "Айчүрөк кызыл баркыт креслодо отуруп, жыгач үстөлдө жазып жатат. Дептеринин жанында калькулятор турат."
          )} />
      </picture>
    </section>
  )
}
