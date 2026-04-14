import { useEffect } from "react"
import { Link } from "react-router-dom"
import { KeyboardIcon, ChevronLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Kbd, KbdGroup } from "@/components/ui/kbd"
import { useLang } from "@/contexts/LangContext"

export default function Sobre() {
  const { t, lang } = useLang()

  useEffect(() => {
    document.title = lang === "pt" ? "TypeStory — Sobre" : "TypeStory — About"
    return () => { document.title = "TypeStory" }
  }, [lang])

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-16 pb-20 animate-in fade-in duration-300">

      <div className="flex items-center gap-3 mb-10">
        <div className="flex items-center justify-center size-10 rounded-xl bg-primary/10 text-primary">
          <KeyboardIcon className="size-5" />
        </div>
        <div>
          <h1 className="text-base font-bold tracking-tight">TypeStory</h1>
          <p className="text-sm text-muted-foreground">{t("sobre.subtitle")}</p>
        </div>
      </div>

      <div className="space-y-8 text-sm text-muted-foreground leading-relaxed">

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-foreground">{t("sobre.whatTitle")}</h2>
          <p>{t("sobre.whatBody")}</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-foreground">{t("sobre.howTitle")}</h2>
          <p>{t("sobre.howBody")}</p>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-foreground">{t("sobre.shortcutsTitle")}</h2>
          <div className="space-y-2">
            {[
              { keys: ["←", "→"], desc: t("sobre.shortcutNav") },
              { keys: ["T"],        desc: t("sobre.shortcutTracker") },
            ].map(({ keys, desc }) => (
              <div key={desc} className="flex items-center gap-3">
                <KbdGroup>
                  {keys.map(k => <Kbd key={k}>{k}</Kbd>)}
                </KbdGroup>
                <span>{desc}</span>
              </div>
            ))}
          </div>
        </section>

      </div>

      <div className="mt-12">
        <Button variant="ghost" size="sm" asChild className="text-muted-foreground gap-1">
          <Link to="/"><ChevronLeft className="size-4" />{t("sobre.back")}</Link>
        </Button>
      </div>

    </div>
  )
}
