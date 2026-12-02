import { useEffect, useRef, useState, type FormEvent } from "react"
import { Atelier } from "./components/Atelier"
import { initAnalytics, pauseAnalytics, isAnalyticsConfigured, isYandexMetricaConfigured, isGoogleAnalyticsConfigured, trackEvent } from "./analytics"
import LiquidNavbar from "@/components/ui/liquid-glass-navbar"
import SocialTooltip from "@/components/ui/social-media"
import { ApplicationRequestError, createApplicationEmail, normalizeApplicationPhone, sendApplicationRequest } from "./lib/application"
import { Home, Layers, Mail, Phone, MessageCircle, Send, Instagram, AtSign, Sun, Moon, Globe2 } from "lucide-react"

const translations: Record<string, [string, string]> = {"Портфолио":["Portfolio","Портфолио"]}

export default function App() {
  // The URL is the source of truth: every language has a permanent, shareable page.
  const language = (window.location.pathname.match(/\/(ru|en|ky)\/?$/)?.[1] || "ru") as "ru" | "en" | "ky"
  const changeLanguage = (next: "ru" | "en" | "ky") => {
    const prefix = window.location.pathname.replace(/(?:ru|en|ky)\/?$/, "").replace(/\/?$/, "/")
    window.location.assign(prefix + next + "/" + window.location.search + window.location.hash)
  }
  const [theme, setTheme] = useState<"dark" | "light">(() => localStorage.getItem("aichu-theme") === "light" ? "light" : "dark")
  const headerRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    let frame = 0
    const update = () => {
      if (headerRef.current) headerRef.current.style.top = Math.max(0, viewport.offsetTop) + "px"
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; update() })
    }
    // Sticky coordinates belong to the layout viewport; mobile browser controls
    // and the keyboard can pan the visible viewport within it.
    update()
    viewport.addEventListener("scroll", schedule, { passive: true })
    viewport.addEventListener("resize", schedule, { passive: true })
    window.addEventListener("scroll", schedule, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      viewport.removeEventListener("scroll", schedule)
      viewport.removeEventListener("resize", schedule)
      window.removeEventListener("scroll", schedule)
    }
  }, [])
  const tr = (text: string) => language === "ru" ? text : (translations[text]?.[language === "en" ? 0 : 1] || text)
  useEffect(() => { document.documentElement.lang = language }, [language])
  const [analyticsConsent, setAnalyticsConsent] = useState<"accepted" | "rejected" | null>(() => {
    const stored = localStorage.getItem("aichu-analytics-consent")
    return stored === "accepted" || stored === "rejected" ? stored : null
  })
  useEffect(() => { if (analyticsConsent === "accepted") initAnalytics() }, [analyticsConsent])
  const chooseAnalytics = (choice: "accepted" | "rejected") => {
    const wasAccepted = localStorage.getItem("aichu-analytics-consent") === "accepted"
    localStorage.setItem("aichu-analytics-consent", choice)
    if (choice === "rejected") {
      pauseAnalytics()
      // Reload to fully stop Yandex's script after revoking consent.
      if (wasAccepted && isYandexMetricaConfigured()) { window.location.reload(); return }
    }
    setAnalyticsConsent(choice)
    cookiePolicyRef.current?.close()
  }

  const applicationDialogRef = useRef<HTMLDialogElement>(null)
  const [applicationName, setApplicationName] = useState("")
  const [applicationPhone, setApplicationPhone] = useState("")
  const [applicationTeamSize, setApplicationTeamSize] = useState("")
  const applicationPhoneRef = useRef<HTMLInputElement>(null)
  const [applicationPhoneTouched, setApplicationPhoneTouched] = useState(false)
  const [applicationDraft, setApplicationDraft] = useState<ReturnType<typeof createApplicationEmail> | null>(null)
  const [applicationCopyStatus, setApplicationCopyStatus] = useState<"idle" | "copied" | "error">("idle")
  const [applicationStatus, setApplicationStatus] = useState<"idle" | "sending" | "sent" | "error" | "manual">("idle")
  const [applicationRateLimited, setApplicationRateLimited] = useState(false)
  const [applicationValidationError, setApplicationValidationError] = useState("")
  const applicationSubmittingRef = useRef(false)
  const leadsConfigured = true
  const requestIdentity = useRef<{signature: string; id: string} | null>(null)
  const phoneValidationMessage = language === "en"
    ? "Enter a phone number with + and country code, containing 7–15 digits."
    : language === "ky"
      ? "+ белгиси жана өлкөнүн коду менен 7–15 сандан турган телефон номерин жазыңыз."
      : "Введите номер с + и кодом страны: от 7 до 15 цифр."
  const applicationPhoneInvalid = !normalizeApplicationPhone(applicationPhone)
  useEffect(() => {
    applicationPhoneRef.current?.setCustomValidity(applicationPhoneInvalid ? phoneValidationMessage : "")
  }, [applicationPhoneInvalid, phoneValidationMessage])
  const openApplication = () => {
    if (applicationSubmittingRef.current) {
      applicationDialogRef.current?.showModal()
      return
    }
    setApplicationStatus("idle")
    setApplicationRateLimited(false)
    setApplicationValidationError("")
    setApplicationPhoneTouched(false)
    setApplicationDraft(null)
    setApplicationCopyStatus("idle")
    applicationDialogRef.current?.showModal()
  }
  const copyApplication = async () => {
    if (!applicationDraft) return
    try {
      await navigator.clipboard.writeText(applicationDraft.message)
      setApplicationCopyStatus("copied")
    } catch {
      setApplicationCopyStatus("error")
    }
  }
  const submitApplication = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (applicationSubmittingRef.current || applicationStatus === "sending") return
    const name = applicationName.trim()
    const phone = normalizeApplicationPhone(applicationPhone)
    const teamSize = Number(applicationTeamSize)
    const consentInput = event.currentTarget.elements.namedItem("consent") as HTMLInputElement | null
    const validTeam = Number.isInteger(teamSize) && teamSize >= 1 && teamSize <= 1000000
    const validName = !!name && name.length <= 120 && !/[\x00-\x1f<>]/.test(name)
    if (!validName || !phone || !validTeam || !consentInput?.checked) {
      setApplicationValidationError(!validName
        ? rezText("Укажите имя (до 120 символов, без < и >).", "Enter your name (up to 120 characters, without < or >).", "Атыңызды жазыңыз (120 белгиге чейин, < жана > белгилерисиз).")
        : !phone ? phoneValidationMessage
        : !validTeam ? rezText("Укажите количество человек в организации: целое число от 1 до 1 000 000.", "Enter the number of employees: a whole number from 1 to 1,000,000.", "Кызматкерлердин санын жазыңыз: 1ден 1 000 000го чейинки бүтүн сан.")
        : rezText("Поставьте галочку согласия на обработку данных, чтобы отправить заявку.", "Check the data processing consent box to send your request.", "Өтүнмөнү жөнөтүү үчүн маалыматтарды иштетүүгө макулдук кутучасын белгилеңиз."))
      if (!phone) setApplicationPhoneTouched(true)
      setApplicationStatus("error")
      const target = !validName ? event.currentTarget.querySelector<HTMLInputElement>('input[autocomplete="name"]')
        : !phone ? applicationPhoneRef.current
        : !validTeam ? event.currentTarget.querySelector<HTMLInputElement>('input[type="number"]') : consentInput
      target?.focus()
      return
    }
    setApplicationValidationError("")
    const draft = createApplicationEmail({ name, phone, teamSize })
    setApplicationDraft(draft)
    setApplicationCopyStatus("idle")
    const signature = JSON.stringify({ name, phone, teamSize, language })
    if (requestIdentity.current?.signature !== signature) requestIdentity.current = { signature, id: crypto.randomUUID() }
    const formData = new FormData()
    formData.set("id", requestIdentity.current.id)
    formData.set("language", language)
    formData.set("consent", "true")
    formData.set("subject", "Новая заявка с aichuuu.co")
    formData.set("from_name", "aichuuu.co")
    formData.set("name", name)
    formData.set("phone", phone)
    formData.set("team_size", String(teamSize))
    formData.set("source", "aichuuu.co")
    if (new FormData(event.currentTarget).has("botcheck")) formData.set("botcheck", "true")
    applicationSubmittingRef.current = true
    setApplicationRateLimited(false)
    setApplicationStatus("sending")
    try {
      await sendApplicationRequest(formData)
      setApplicationStatus("sent")
      setApplicationPhoneTouched(false)
      setApplicationName("")
      setApplicationPhone("")
      setApplicationTeamSize("")
      setApplicationDraft(null)
      trackEvent("lead_submit_success", { form: "application", page_language: language })
    } catch (error) {
      setApplicationRateLimited(error instanceof ApplicationRequestError && error.status === 429)
      setApplicationStatus("error")
    } finally {
      applicationSubmittingRef.current = false
    }
  }
  const cookiePolicyRef = useRef<HTMLDialogElement>(null)
  const openCookieSettings = () => cookiePolicyRef.current?.showModal()
  const analyticsServices = [
    isYandexMetricaConfigured() ? "Яндекс.Метрика" : null,
    isGoogleAnalyticsConfigured() ? "Google Analytics" : null
  ].filter(Boolean).join(" + ")
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return
      const anchor = event.target.closest<HTMLAnchorElement>("a[href]")
      if (!anchor) return
      const href = anchor.getAttribute("href") || ""
      const contactMethod = href.startsWith("tel:") ? "phone"
        : href.startsWith("mailto:") ? "email"
        : href.startsWith("https://t.me/") ? "telegram" : null
      if (contactMethod) trackEvent("contact_click", { contact_method: contactMethod, page_language: language })
      if (href === "#portfolio") trackEvent("product_navigation", { product_id: "all", page_language: language })
    }
    document.addEventListener("click", onClick)
    return () => document.removeEventListener("click", onClick)
  }, [language])
  useEffect(() => { localStorage.setItem("aichu-theme", theme) }, [theme])
  const languageMenuRef = useRef<HTMLDetailsElement>(null)
  const contactMenuRef = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!languageMenuRef.current?.contains(event.target as Node)) languageMenuRef.current?.removeAttribute("open")
      if (!contactMenuRef.current?.contains(event.target as Node)) contactMenuRef.current?.removeAttribute("open")
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        languageMenuRef.current?.removeAttribute("open")
        contactMenuRef.current?.removeAttribute("open")
      }
    }
    document.addEventListener("pointerdown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [])
  const rezText = (ru: string, en: string, ky: string) => language === "ru" ? ru : language === "en" ? en : ky
  const [section, setSection] = useState(0)
  useEffect(() => {
    const update = () => {
      const portfolio = document.getElementById("portfolio")
      setSection(portfolio && portfolio.getBoundingClientRect().top < window.innerHeight * 0.6 ? 1 : 0)
    }
    update()
    window.addEventListener("scroll", update, { passive: true })
    return () => window.removeEventListener("scroll", update)
  }, [])
  return (
    <main id="top" className={`min-h-screen bg-[#07142D] text-[#F4EAF0] ${theme === "light" ? "aichu-light" : ""}`}>
      <style>{`
        .aichu-light { background:#FFFFFF !important; color:#07142D !important; }
        .aichu-light .bg-\\[\\#07142D\\] { background-color:#FFFFFF !important; }
        .aichu-light .bg-\\[\\#091932\\], .aichu-light .bg-\\[\\#0B1C3B\\] { background-color:#fff !important; }
        .aichu-light .text-\\[\\#F4EAF0\\], .aichu-light [class*="text-[#F4EAF0]"] { color:#07142D !important; }
        .aichu-light [class*="border-[#F4EAF0]"] { border-color:rgba(7,20,45,.16) !important; }
        .aichu-light [class*="bg-[#F4EAF0]/"] { background-color:rgba(7,20,45,.06) !important; }
        .aichu-light .bg-\\[\\#F4EAF0\\] { background-color:#FFFFFF !important; }
        .aichu-light .text-\\[\\#07142D\\] { color:#07142D !important; }
        .aichu-light .hwf-root { color:#07142D !important; }
        .aichu-light .text-\\[\\#FDC21E\\] { color:#8A6000 !important; }
        .aichu-light .hover\\:text-\\[\\#FDC21E\\]:hover { color:#8A6000 !important; }
        .aichu-light .group:hover .group-hover\\:text-\\[\\#FDC21E\\] { color:#8A6000 !important; }
        .aichu-light .application-error { color:#B42318; }
        .aichu-light article:not([class*="bg-[#F4EAF0]"]) { background-color:#fff !important; }
        .aichu-light [class*="text-[#F4EAF0]/"] { color:rgba(7,20,45,.72) !important; }
      `}</style>
      <header ref={headerRef} className="sticky top-0 z-40 bg-[#07142D] px-2 py-2 text-[#F4EAF0] sm:px-4 md:px-8 lg:py-3">
        <div className="mx-auto flex max-w-[1440px] items-center justify-center">
          <LiquidNavbar
            ariaLabel={rezText("Основная навигация", "Main navigation", "Негизги багыттоо")}
            compact={true}
            tone={theme}
            sound={false}
            active={section}
            onChange={setSection}
            items={[
              { label: language === "ru" ? "Главная" : language === "ky" ? "Башкы бет" : "Home", href: "#top", icon: <Home size={18} strokeWidth={1.8} />, fx: "glow" },
              { label: tr("Портфолио"), href: "#portfolio", icon: <Layers size={18} strokeWidth={1.8} />, fx: "plane" },
            ]}
            endContent={
              <>
                <details ref={contactMenuRef} className="nimbus-language relative">
                  <summary
                    className="nimbus-action nimbus-language-summary"
                    onClick={() => languageMenuRef.current?.removeAttribute("open")}
                    aria-label={rezText("Способы связи", "Contact options", "Байланыш жолдору")}
                    title={rezText("Способы связи", "Contact options", "Байланыш жолдору")}
                  >
                    <Phone size={19} strokeWidth={1.8} aria-hidden="true" />
                  </summary>
                  <div className={`fixed right-3 top-16 z-[70] w-[min(18rem,calc(100vw-1.5rem))] rounded-xl border p-2 shadow-2xl sm:absolute sm:right-0 sm:top-full sm:mt-3 ${theme === "light" ? "border-[#07142D]/15 bg-white text-[#07142D]" : "border-[#F4EAF0]/20 bg-[#07142D] text-[#F4EAF0]"}`}>
                    <p className="px-3 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-[.16em] opacity-60">
                      {rezText("Способы связи", "Get in touch", "Байланыш жолдору")}
                    </p>
                    {[
                      { name: rezText("Позвонить", "Call", "Чалуу"), detail: "+996 503 030 997", href: "tel:+996503030997", icon: Phone },
                      { name: "WhatsApp", detail: "+996 503 030 997", href: "https://wa.me/996503030997", icon: MessageCircle },
                      { name: "Telegram", detail: "@Aichuuuco", href: "https://t.me/Aichuuuco", icon: Send },
                      { name: "Instagram", detail: "@aichuuu.co", href: "https://www.instagram.com/aichuuu.co/", icon: Instagram },
                      { name: "Threads", detail: "@aichuuu.co", href: "https://www.threads.net/@aichuuu.co", icon: AtSign },
                      { name: "Email", detail: "aichurekmilashka@icloud.com", href: "mailto:aichurekmilashka@icloud.com", icon: Mail },
                    ].map(({ name, detail, href, icon: Icon }) => (
                      <a
                        key={href}
                        href={href}
                        target={href.startsWith("https://") ? "_blank" : undefined}
                        rel={href.startsWith("https://") ? "noopener noreferrer" : undefined}
                        onClick={() => contactMenuRef.current?.removeAttribute("open")}
                        className="flex min-h-12 items-center gap-3 rounded-lg px-3 py-2 transition-colors hover:bg-[#FDC21E]/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FDC21E]"
                      >
                        <Icon size={19} strokeWidth={1.8} className="shrink-0" aria-hidden="true" />
                        <span className="min-w-0">
                          <span className="block text-sm font-medium">{name}</span>
                          <span className="block truncate text-[11px] opacity-65">{detail}</span>
                        </span>
                      </a>
                    ))}
                  </div>
                </details>
                <button
                  type="button"
                  className="nimbus-action"
                  onClick={openApplication}
                  aria-label={rezText("Открыть анкету", "Open request form", "Өтүнмө формасын ачуу")}
                  title={rezText("Открыть анкету", "Open request form", "Өтүнмө формасын ачуу")}
                >
                  <Mail size={19} strokeWidth={1.8} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="nimbus-action"
                  onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                  aria-label={language === "ru" ? (theme === "dark" ? "Включить светлую тему" : "Включить тёмную тему") : language === "ky" ? (theme === "dark" ? "Ачык теманы күйгүзүү" : "Караңгы теманы күйгүзүү") : (theme === "dark" ? "Switch to light theme" : "Switch to dark theme")}
                  title={language === "ru" ? "Тема" : language === "ky" ? "Тема" : "Theme"}
                >
                  {theme === "dark" ? <Sun size={19} strokeWidth={1.8} /> : <Moon size={19} strokeWidth={1.8} />}
                </button>
                <details ref={languageMenuRef} className="nimbus-language relative">
                  <summary
                    className="nimbus-action nimbus-language-summary"
                    onClick={() => contactMenuRef.current?.removeAttribute("open")}
                    aria-label={language === "ru" ? "Выбрать язык" : language === "ky" ? "Тилди тандоо" : "Choose language"}
                    title={language === "ru" ? "Язык" : language === "ky" ? "Тил" : "Language"}
                  >
                    <Globe2 size={19} strokeWidth={1.8} aria-hidden="true" />
                  </summary>
                  <div className={`absolute right-0 top-full z-50 mt-3 w-44 overflow-hidden rounded-xl border p-1 shadow-2xl ${theme === "light" ? "border-[#07142D]/15 bg-white text-[#07142D]" : "border-[#F4EAF0]/20 bg-[#07142D] text-[#F4EAF0]"}`}>
                    {([["ru", "Русский"], ["en", "English"], ["ky", "Кыргызча"]] as const).map(([code, label]) => (
                      <button
                        type="button"
                        key={code}
                        lang={code}
                        onClick={() => { languageMenuRef.current?.removeAttribute("open"); if (code !== language) changeLanguage(code) }}
                        aria-current={language === code ? "true" : undefined}
                        className="flex min-h-11 w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-[#FDC21E]/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FDC21E]"
                      >
                        <span>{label}</span>
                        {language === code && <span aria-hidden="true" className="text-[#C79400]">✓</span>}
                      </button>
                    ))}
                  </div>
                </details>
              </>
            }
          />
        </div>
      </header>
      <Atelier text={rezText} onRequest={openApplication} />
      <dialog ref={applicationDialogRef} aria-labelledby="application-heading" onClick={(event) => { if (event.target === applicationDialogRef.current) applicationDialogRef.current?.close() }} className="w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-[#FDC21E]/30 bg-[#07142D] p-0 text-[#F4EAF0] shadow-2xl backdrop:bg-[#07142D]/75">
        <div className="relative p-6 sm:p-9">
          <button type="button" onClick={() => applicationDialogRef.current?.close()} aria-label={rezText("Закрыть", "Close", "Жабуу")} className="absolute right-5 top-4 rounded-lg px-2 py-1 text-2xl text-[#F4EAF0]/70 hover:text-[#FDC21E]">×</button>
          <h2 id="application-heading" className="pr-8 text-2xl font-semibold">{rezText("Обсудим вашу задачу", "Tell us about your business", "Бизнесиңиз тууралуу айтып бериңиз")}</h2>
          <p className="mt-2 text-sm text-[#F4EAF0]/65">{rezText("Заполните короткую анкету для обращения в студию.", "Fill out this short request form.", "Кыскача өтүнмөнү толтуруңуз.")}</p>
          <form noValidate onSubmit={submitApplication} onChange={() => {
            setApplicationValidationError("")
            setApplicationDraft(null)
            setApplicationCopyStatus("idle")
            if (applicationStatus === "manual" || applicationStatus === "error") setApplicationStatus("idle")
          }} className="mt-7 space-y-5">
            {applicationValidationError && <p role="alert" className="application-error rounded-lg border border-red-400/40 p-3 text-sm text-red-300">{applicationValidationError}</p>}
            <label className="block text-sm">
              <span className="mb-2 block">{rezText("Ваше имя", "Your name", "Атыңыз")}</span>
              <input required disabled={applicationStatus === "sending"} maxLength={120} autoComplete="name" value={applicationName} onChange={(e) => setApplicationName(e.target.value)} className="w-full rounded-xl border border-[#F4EAF0]/25 bg-white/5 px-4 py-3 text-base text-[#F4EAF0] outline-none focus:border-[#FDC21E]" placeholder={rezText("Как к вам обращаться", "Your name", "Атыңыз")} />
            </label>
            <div className="block text-sm">
              <label htmlFor="application-phone" className="mb-2 block">{rezText("Номер телефона", "Phone number", "Телефон номери")}</label>
              <input id="application-phone" ref={applicationPhoneRef} required disabled={applicationStatus === "sending"} type="tel" inputMode="tel" maxLength={30} autoComplete="tel" value={applicationPhone}
                aria-invalid={applicationStatus !== "sent" && applicationPhoneTouched && applicationPhoneInvalid ? true : undefined}
                aria-describedby={applicationStatus !== "sent" && applicationPhoneTouched && applicationPhoneInvalid ? "application-phone-hint application-phone-error" : "application-phone-hint"}
                onChange={(e) => {
                  e.currentTarget.setCustomValidity(normalizeApplicationPhone(e.target.value) ? "" : phoneValidationMessage)
                  setApplicationPhone(e.target.value)
                }}
                onBlur={() => setApplicationPhoneTouched(true)}
                onInvalid={(e) => {
                  setApplicationPhoneTouched(true)
                  e.currentTarget.setCustomValidity(phoneValidationMessage)
                }}
                className="w-full rounded-xl border border-[#F4EAF0]/25 bg-white/5 px-4 py-3 text-base text-[#F4EAF0] outline-none focus:border-[#FDC21E]" placeholder="+996 503 030 997" />
              <span id="application-phone-hint" className="mt-2 block text-xs leading-relaxed text-[#F4EAF0]/65">{rezText("С кодом страны, например +996 503 030 997 или +7 999 123 45 67.", "Include the country code, for example +996 503 030 997 or +44 20 7946 0958.", "Өлкөнүн коду менен, мисалы +996 503 030 997 же +7 999 123 45 67.")}</span>
              {applicationStatus !== "sent" && applicationPhoneTouched && applicationPhoneInvalid && <span id="application-phone-error" role="alert" className="application-error mt-2 block text-xs text-red-300">{phoneValidationMessage}</span>}
            </div>
            <label className="block text-sm">
              <span className="mb-2 block">{rezText("Количество человек в организации", "Number of employees", "Уюмдагы кызматкерлердин саны")}</span>
              <input required disabled={applicationStatus === "sending"} type="number" min="1" max="1000000" step="1" value={applicationTeamSize} onChange={(e) => setApplicationTeamSize(e.target.value)} className="w-full rounded-xl border border-[#F4EAF0]/25 bg-white/5 px-4 py-3 text-base text-[#F4EAF0] outline-none focus:border-[#FDC21E]" placeholder="10" />
            </label>

            <input type="checkbox" name="botcheck" tabIndex={-1} aria-hidden="true" autoComplete="off" className="pointer-events-none absolute h-0 w-0 opacity-0" />
            <p className="text-xs leading-relaxed text-[#F4EAF0]/70">
              {rezText(
                "Имя, телефон и численность организации используются только для ответа на обращение и обсуждения вашей задачи. Заявки сохраняются в закрытой базе Supabase (Германия); доступ есть только у команды проекта. При отправке резервного письма используется ваше почтовое приложение. Данные могут обрабатываться за пределами вашей страны. Срок хранения зависит от используемого сервиса и нашей переписки. Запросить сведения о данных, исправление или удаление можно по адресу ",
                "Your name, phone number and organisation size are used only to respond to your request and discuss your needs. Requests are stored in a private Supabase database in Germany, accessible only to the project team. Backup emails use your email application. Data may be processed outside your country. Retention depends on the service used and our correspondence. For access, correction or deletion requests, contact ",
                "Атыңыз, телефонуңуз жана уюмдун көлөмү кайрылууңузга жооп берүү жана маселеңизди талкуулоо үчүн гана колдонулат. Өтүнмөлөр Supabase жабык базасында (Германия) сакталат; маалыматка долбоордун командасы гана жете алат. Камдык кат почта колдонмоңуз аркылуу жөнөтүлөт. Маалымат өлкөңүздөн тышкары иштетилиши мүмкүн. Сактоо мөөнөтү кызматка жана кат алышууга жараша болот. Маалыматка жетүү, оңдоо же өчүрүү боюнча кайрылыңыз: "
              )}
              <a href="mailto:aichurekmilashka@icloud.com" className="underline underline-offset-2 hover:text-[#FDC21E]">aichurekmilashka@icloud.com</a>.
              {" "}
              {leadsConfigured && (
                <a href="https://supabase.com/privacy" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[#FDC21E]">
                  {rezText("Политика Supabase", "Supabase privacy policy", "Supabase купуялык саясаты")}
                </a>
              )}
            </p>
            {!leadsConfigured && (
              <p className="text-xs leading-relaxed text-[#F4EAF0]/55">
                {rezText("Мы подготовим письмо с вашими данными. Отправьте его из почтового приложения; если оно не откроется, скопируйте текст ниже.", "We will prepare an email with your details. Send it from your mail app; if it does not open, copy the draft below.", "Маалыматтарыңыз менен кат даярдайбыз. Аны почта колдонмосунан жөнөтүңүз; колдонмо ачылбаса, төмөндөгү текстти көчүрүңүз.")}
              </p>
            )}
            <label className="flex items-start gap-3 text-xs leading-relaxed">
              <input type="checkbox" name="consent" required disabled={applicationStatus === "sending"} className="mt-1 h-4 w-4 shrink-0 accent-[#FDC21E]" />
              <span>{rezText("Согласен(на) на обработку указанных данных для ответа на заявку.", "I agree to processing these details to respond to my request.", "Өтүнмөмө жооп берүү үчүн көрсөтүлгөн маалыматтарды иштетүүгө макулмун.")}</span>
            </label>
            <button type="submit" disabled={applicationStatus === "sending" || applicationStatus === "sent"} className="w-full rounded-xl bg-[#FDC21E] px-5 py-3 font-semibold text-[#07142D] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-55">
              {applicationStatus === "sending" ? rezText("Отправляем…", "Sending…", "Жөнөтүлүүдө…") : applicationStatus === "sent" ? rezText("Отправлено", "Sent", "Жөнөтүлдү") : leadsConfigured ? rezText("Отправить", "Send request", "Жөнөтүү") : rezText("Подготовить письмо", "Prepare email", "Кат даярдоо")}
            </button>
            {applicationStatus === "sent" && <p role="status" className="text-sm text-[#FDC21E]">{rezText("Заявка отправлена. Мы свяжемся с вами по указанному номеру.", "Request sent. We will contact you at the phone number provided.", "Өтүнмө жөнөтүлдү. Көрсөтүлгөн номер боюнча байланышабыз.")}</p>}
            {applicationStatus === "error" && !applicationValidationError && <p role="alert" className="application-error text-sm text-red-300">{applicationRateLimited ? rezText("Достигнут лимит отправок. Для нового обращения напишите на почту ниже или попробуйте позже.", "Submission limit reached. Email us below for another request or try later.", "Жөнөтүү чегине жеттиңиз. Жаңы кайрылуу үчүн төмөнкү почтага жазыңыз же кийин аракет кылыңыз.") : rezText("Не удалось подтвердить отправку. Данные сохранены в форме. Повторите попытку или отправьте письмо по электронной почте.", "We could not confirm delivery. Your details remain in the form. Try again or send the request by email.", "Өтүнмөнү жөнөтүү ырасталган жок. Маалыматтар формада калды. Кайра аракет кылыңыз же электрондук почта аркылуу жөнөтүңүз.")}</p>}
            {applicationStatus === "manual" && <p role="status" className="text-sm text-[#FDC21E]">{rezText("Письмо подготовлено, но ещё не отправлено. Отправьте его из своей почты.", "Your email is prepared, but has not been sent. Send it from your mail app.", "Кат даяр, бирок жөнөтүлө элек. Аны почтаңыздан жөнөтүңүз.")}</p>}
            {applicationDraft && (applicationStatus === "manual" || applicationStatus === "error") && (
              <div className="space-y-3 rounded-xl border border-[#F4EAF0]/25 p-4">
                <p className="break-all text-sm">{rezText("Получатель", "Recipient", "Алуучу")}: <a href="mailto:aichurekmilashka@icloud.com" className="underline">aichurekmilashka@icloud.com</a></p>
                <textarea readOnly rows={5} value={applicationDraft.message} onFocus={(event) => event.currentTarget.select()} aria-label={rezText("Текст письма", "Email draft", "Каттын тексти")} className="w-full resize-y rounded-lg border border-[#F4EAF0]/25 bg-white/5 p-3 text-sm leading-relaxed" />
                <div className="flex flex-wrap gap-3 text-sm">
                  <a href={applicationDraft.mailto} className="ym-disable-tracklink inline-flex min-h-11 items-center rounded-lg border border-[#F4EAF0]/25 px-3 underline">{rezText("Открыть почту", "Open mail app", "Почтаны ачуу")}</a>
                  <button type="button" onClick={copyApplication} className="min-h-11 rounded-lg border border-[#F4EAF0]/25 px-3">{rezText("Скопировать текст", "Copy draft", "Текстти көчүрүү")}</button>
                </div>
                {applicationCopyStatus === "copied" && <p role="status" className="text-xs">{rezText("Текст скопирован. Вставьте его в письмо.", "Draft copied. Paste it into your email.", "Текст көчүрүлдү. Аны катка коюңуз.")}</p>}
                {applicationCopyStatus === "error" && <p role="status" className="text-xs">{rezText("Выделите текст выше и скопируйте его вручную.", "Select the draft above and copy it manually.", "Жогорудагы текстти белгилеп, кол менен көчүрүңүз.")}</p>}
              </div>
            )}
          </form>
        </div>
      </dialog>
      <footer id="contacts" className="mt-8 scroll-mt-28 border-t border-[#F4EAF0]/15 px-6 py-10 md:mt-12 md:px-12">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-10 text-sm md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:gap-6">
          <div className="text-center md:text-left">
            <p className="font-medium">aichuuu.co <span className="text-[#FDC21E]">/</span> {rezText("Диджитал-ателье", "Digital Atelier", "Дижитал ателье")}</p>
            <p className="mt-2 text-[#F4EAF0]/55">© {new Date().getFullYear()} aichuuu.co</p>
            {isAnalyticsConfigured() && <button type="button" onClick={openCookieSettings} className="mt-2 text-xs text-[#F4EAF0]/60 underline underline-offset-4 hover:text-[#FDC21E]">{language === "ru" ? "Настройки cookie" : language === "ky" ? "Cookie жөндөөлөрү" : "Cookie preferences"}</button>}
          </div>
          <div className="flex justify-center">
            <SocialTooltip items={[
              { icon: "instagram", ariaLabel: "Instagram", tooltip: "@aichuuu.co", href: "https://www.instagram.com/aichuuu.co/" },
              { icon: "threads", ariaLabel: "Threads", tooltip: "Threads · @aichuuu.co", href: "https://www.threads.net/@aichuuu.co" },
              { icon: "telegram", ariaLabel: "Telegram", tooltip: "@Aichuuuco", href: "https://t.me/Aichuuuco" },
              { icon: "email", ariaLabel: "Email", tooltip: "aichurekmilashka@icloud.com", href: "mailto:aichurekmilashka@icloud.com" },
              { icon: "phone", ariaLabel: language === "ru" ? "Телефон" : language === "ky" ? "Телефон" : "Phone", tooltip: "+996 503 030 997", href: "tel:+996503030997" },
            ]} />
          </div>
          <nav aria-label={language === "ru" ? "Навигация по странице" : language === "ky" ? "Барактын навигациясы" : "Page navigation"} className="flex justify-center text-[#F4EAF0]/70 md:justify-end">
            <a href="#top" className="transition-colors hover:text-[#FDC21E]">{language === "ru" ? "Наверх ↑" : language === "ky" ? "Жогору ↑" : "Back to top ↑"}</a>
          </nav>
        </div>
      </footer>
      {isAnalyticsConfigured() && analyticsConsent === null && (
        <aside role="region" aria-label={rezText("Настройки cookie", "Cookie preferences", "Cookie жөндөөлөрү")} className="fixed bottom-3 left-3 right-3 z-50 mx-auto max-w-[640px] rounded-2xl border border-[#FDC21E]/35 bg-[#07142D] p-5 text-[#F4EAF0] shadow-2xl sm:bottom-6 sm:p-6">
          <p className="text-[11px] font-semibold uppercase tracking-[.22em] text-[#FDC21E]">COOKIE &amp; PRIVACY</p>
          <p className="mt-3 text-sm leading-relaxed text-[#F4EAF0]/85">
            {rezText(
              "Мы используем необходимые cookie для работы сайта. С вашего согласия также включаем аналитику посещений, чтобы улучшать сайт. Вы можете принять или отклонить необязательные cookie.",
              "We use essential cookies to run this website. With your consent, we also use visit analytics to improve it. You can accept or decline optional cookies.",
              "Сайттын иштеши үчүн зарыл cookie файлдары колдонулат. Макулдугуңуз болсо гана сайтты жакшыртуу үчүн кирүүлөрдү талдайбыз. Кошумча cookie файлдарына макул болууга же баш тартууга болот."
            )}
          </p>
          <div className="mt-4 flex flex-col gap-2 min-[380px]:flex-row">
            <button type="button" onClick={() => chooseAnalytics("accepted")} className="min-h-11 flex-1 rounded-lg border border-[#FDC21E]/80 px-4 py-2 text-sm font-medium text-[#F4EAF0] transition-colors hover:bg-[#FDC21E]/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDC21E]">
              {rezText("Принять", "Accept", "Макул болуу")}
            </button>
            <button type="button" onClick={() => chooseAnalytics("rejected")} className="min-h-11 flex-1 rounded-lg border border-[#FDC21E]/80 px-4 py-2 text-sm font-medium text-[#F4EAF0] transition-colors hover:bg-[#FDC21E]/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDC21E]">
              {rezText("Отклонить", "Decline", "Баш тартуу")}
            </button>
          </div>
          <button type="button" onClick={openCookieSettings} className="mt-3 min-h-9 text-left text-xs text-[#F4EAF0]/70 underline decoration-[#F4EAF0]/40 underline-offset-4 transition-colors hover:text-[#FDC21E]">
            {rezText("Подробнее о cookie и данных", "How cookies and data are used", "Cookie жана маалыматтар тууралуу")}
          </button>
        </aside>
      )}
      {isAnalyticsConfigured() && (
        <dialog ref={cookiePolicyRef} aria-labelledby="cookie-policy-title" className="fixed inset-0 m-auto max-h-[90dvh] w-[min(94vw,680px)] overflow-y-auto rounded-2xl border border-[#FDC21E]/40 bg-[#07142D] p-0 text-[#F4EAF0] shadow-2xl backdrop:bg-[#07142D]/80">
          <div className="p-5 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[.22em] text-[#FDC21E]">AICHUUU.CO / PRIVACY</p>
                <h2 id="cookie-policy-title" className="mt-2 text-xl font-semibold">
                  {rezText("Cookie и обработка данных", "Cookies and data processing", "Cookie жана маалыматтарды иштетүү")}
                </h2>
              </div>
              <button type="button" onClick={() => cookiePolicyRef.current?.close()} aria-label={rezText("Закрыть", "Close", "Жабуу")} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#F4EAF0]/25 text-xl hover:border-[#FDC21E]">×</button>
            </div>
            <div className="mt-5 space-y-4 text-sm leading-relaxed text-[#F4EAF0]/80">
              <p>{rezText(
                "На сайте используются необходимые технологии хранения настроек (например, выбора темы и решения о cookie). Они нужны для работы интерфейса и не используются для рекламы.",
                "The website uses essential storage for preferences, such as your theme and cookie choice. These are used to operate the interface, not for advertising.",
                "Сайт интерфейстин иштеши үчүн зарыл болгон жөндөөлөрдү (мисалы, теманы жана cookie тандоосун) сактайт. Алар жарнама үчүн колдонулбайт."
              )}</p>
              <p>{rezText(
                "Только с вашего согласия мы подключаем аналитику. Она может обрабатывать сведения о просмотренных страницах, действиях на сайте, параметрах устройства и браузера, IP-адресе и идентификаторах cookie. Цель — статистика посещений и улучшение сайта.",
                "Only with your consent do we enable analytics. It may process visited pages, on-site actions, device and browser details, IP addresses and cookie identifiers. The purpose is visitor statistics and website improvement.",
                "Макулдугуңуз менен гана аналитика иштетилет. Ал ачылган барактар, сайттагы аракеттер, түзмөк жана браузер, IP дарек жана cookie идентификаторлору тууралуу маалыматтарды иштете алат. Максат — кирүүлөрдү талдоо жана сайтты жакшыртуу."
              )}</p>
              <p>{rezText(
                "Поставщики аналитики:", "Analytics providers:", "Аналитика кызматтары:"
              )} <span className="font-medium text-[#F4EAF0]">{analyticsServices}</span>. {rezText(
                "Данные могут передаваться этим поставщикам, в том числе для обработки за пределами вашей страны. Сроки хранения аналитических cookie зависят от настроек и политик поставщиков.",
                "Data may be shared with these providers, including processing outside your country. Analytics cookie retention depends on provider settings and policies.",
                "Маалыматтар бул кызматтарга, анын ичинде өлкөңүздөн тышкары иштетүү үчүн берилиши мүмкүн. Аналитикалык cookie файлдарын сактоо мөөнөтү кызматтын жөндөөлөрүнө жана саясатына жараша болот."
              )}</p>
              <p>{rezText(
                "Условия обработки данных поставщиками:",
                "Providers’ data processing policies:",
                "Кызматтардын маалыматтарды иштетүү эрежелери:"
              )}{" "}
                {isYandexMetricaConfigured() && <a className="underline underline-offset-4 hover:text-[#FDC21E]" href="https://yandex.com/legal/confidential/" target="_blank" rel="noopener noreferrer">Yandex Privacy</a>}
                {isYandexMetricaConfigured() && isGoogleAnalyticsConfigured() && " · "}
                {isGoogleAnalyticsConfigured() && <a className="underline underline-offset-4 hover:text-[#FDC21E]" href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Google Privacy</a>}
              </p>
              <p>{rezText(
                "Ваш выбор сохраняется в браузере до его изменения или удаления данных сайта. Аналитика не загружается до согласия. Согласие можно изменить или отозвать в любой момент через «Настройки cookie» внизу сайта; при отзыве аналитика отключается после перезагрузки страницы. Отказ не ограничивает доступ к сайту.",
                "Your choice is saved in the browser until you change it or clear site data. Analytics will not load before consent. You can change or withdraw consent any time using “Cookie preferences” in the footer; analytics stops after a page reload when withdrawn. Declining does not restrict access to this website.",
                "Тандооңуз өзгөртүлмөйүнчө же сайттын маалыматы өчүрүлмөйүнчө браузерде сакталат. Макулдук берилмейинче аналитика жүктөлбөйт. Макулдукту каалаган убакта барактын аягындагы «Cookie жөндөөлөрү» аркылуу өзгөртсөңүз болот; баш тартканда аналитика барак жаңыртылгандан кийин токтойт. Баш тартуу сайтты колдонууга тоскоол болбойт."
              )}</p>
              <p>{rezText(
                "По вопросам обработки данных: ", "For privacy inquiries: ", "Маалыматтарды иштетүү боюнча суроолор: "
              )}<a className="underline underline-offset-4 hover:text-[#FDC21E]" href="mailto:aichurekmilashka@icloud.com">aichurekmilashka@icloud.com</a></p>
            </div>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <button type="button" onClick={() => chooseAnalytics("accepted")} className="min-h-11 flex-1 rounded-lg border border-[#FDC21E]/80 px-4 py-2 text-sm font-medium hover:bg-[#FDC21E]/15">{rezText("Принять аналитику", "Accept analytics", "Аналитикага макул болуу")}</button>
              <button type="button" onClick={() => chooseAnalytics("rejected")} className="min-h-11 flex-1 rounded-lg border border-[#FDC21E]/80 px-4 py-2 text-sm font-medium hover:bg-[#FDC21E]/15">{rezText("Отклонить аналитику", "Decline analytics", "Аналитикадан баш тартуу")}</button>
            </div>
          </div>
        </dialog>
      )}
    </main>
  )
}
