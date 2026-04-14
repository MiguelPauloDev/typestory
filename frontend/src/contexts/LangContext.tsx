import { createContext, useContext, useState, useEffect } from "react"
import pt, { type Dict } from "@/i18n/pt"
import en from "@/i18n/en"

type Lang = "pt" | "en"

const dicts: Record<Lang, Dict> = { pt, en }

interface LangContextValue {
  lang: Lang
  setLang: (l: Lang) => void
  t: (key: keyof Dict, params?: Record<string, string | number>) => string
}

const LangContext = createContext<LangContextValue>({
  lang: "pt",
  setLang: () => {},
  t: (key) => key as string,
})

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const stored = localStorage.getItem("lang") as Lang | null
    return stored === "en" ? "en" : "pt"
  })

  // Sync <html lang=""> com a língua activa
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const setLang = (l: Lang) => {
    setLangState(l)
    localStorage.setItem("lang", l)
  }

  const t = (key: keyof Dict, params?: Record<string, string | number>): string => {
    let str = dicts[lang][key] ?? (key as string)
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        str = str.replace(`{${k}}`, String(v))
      })
    }
    return str
  }

  return (
    <LangContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LangContext.Provider>
  )
}

export function useLang() {
  return useContext(LangContext)
}
