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
        <source media="(max-width: 640px)" srcSet={mobileOffice} width={1024} height={1024} />
        <img src={office} width={1536} height={1024} fetchPriority="high"
          alt={text(
            "Айчурек в красном жилете сидит за деревянным столом и держит у уха трубку красного проводного телефона.",
            "Aichurek wears a red vest and holds a red telephone receiver to her ear while sitting at a wooden desk.",
            "Кызыл жилет кийген Айчүрөк жыгач үстөлдө отуруп, кызыл телефондун трубкасын кулагына такап турат."
          )} />
      </picture>
    </section>
  )
}
