import { useState, useEffect } from "react"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { ScrollArea } from "@/components/ui/scroll-area"
import { X } from "lucide-react"
import { fetchWords, deleteWord } from "@/api/stats"
import { useLang } from "@/contexts/LangContext"

interface Props {
  date: string
  label: string
  words: [string, number][]
  hasMore: boolean
  onDelete: () => void
}

export function WordsCard({ date, label, words: initial, hasMore: initialHasMore, onDelete }: Props) {
  const { t } = useLang()
  const [words, setWords] = useState(initial)

  // Load all pages on mount / when date changes
  useEffect(() => {
    let cancelled = false
    // Snapshot imutável do initial no momento em que o effect arranca —
    // evita que mudanças de initial durante a paginação desviem o offset
    const snapshot = [...initial]
    const snapshotHasMore = initialHasMore

    async function loadAll() {
      let all = snapshot
      let hasMore = snapshotHasMore

      while (hasMore) {
        const res = await fetchWords(date, all.length)
        if (cancelled) return
        all = [...all, ...res.words]
        hasMore = res.has_more
      }

      if (!cancelled) setWords(all)
    }

    setWords(snapshot)
    if (snapshotHasMore) loadAll()

    return () => { cancelled = true }
  }, [date, initial, initialHasMore])

  const handleDelete = async (word: string) => {
    await deleteWord(word)
    onDelete()
  }

  const maxCount = words[0]?.[1] ?? 1

  return (
    <Card className="col-span-1 sm:col-span-2">
      <CardHeader>
        <CardTitle>{t("words.title", { date: label })}</CardTitle>
      </CardHeader>
      <CardContent className="pb-0">
        <div className="relative">
          <ScrollArea className="h-[360px]">
            <div className="space-y-2 pr-3 pb-8">
            {words.length === 0 && (
              <p className="text-base text-muted-foreground py-4 text-center">
                {t("words.empty")}
              </p>
            )}
            {words.map(([word, count], i) => (
              <div key={word} className="flex items-center gap-2 group py-0.5">
                <span className="min-w-[2rem] text-right text-xs tabular-nums text-muted-foreground/60 shrink-0 select-none font-mono">
                  {i + 1}
                </span>
                <span className="w-24 sm:w-28 text-base truncate shrink-0">{word}</span>
                <Progress
                  value={Math.round(count / maxCount * 100)}
                  className="flex-1"
                />
                <span className="min-w-[2.5rem] text-right text-sm tabular-nums text-muted-foreground shrink-0">
                  {count.toLocaleString()}
                </span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={() => handleDelete(word)}
                      aria-label={t("words.delete", { word })}
                      className="flex items-center justify-center w-7 h-7 rounded-md text-muted-foreground/30 hover:text-destructive hover:bg-destructive/10 active:bg-destructive/20 transition-colors shrink-0 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100">
                      <X className="size-3" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="left">
                    <p>{t("words.delete", { word })}</p>
                  </TooltipContent>
                </Tooltip>
              </div>
            ))}
            </div>
          </ScrollArea>
          {/* Fade overlay */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 rounded-b-[inherit]"
            style={{ background: "linear-gradient(to bottom, transparent, var(--card))" }} />
        </div>
      </CardContent>
    </Card>
  )
}
