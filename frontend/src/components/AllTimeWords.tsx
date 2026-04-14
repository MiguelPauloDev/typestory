import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { X } from "lucide-react"
import { deleteWord } from "@/api/stats"
import { useLang } from "@/contexts/LangContext"

interface Props {
  words: [string, number][]
  onDelete: () => void
}

export function AllTimeWords({ words, onDelete }: Props) {
  const { t } = useLang()
  const max = words[0]?.[1] ?? 1

  const handleDelete = async (word: string) => {
    await deleteWord(word)
    onDelete()
  }

  return (
    <Card className="col-span-1 sm:col-span-2">
      <CardHeader>
        <CardTitle>{t("alltime.title")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {words.length === 0 && (
          <p className="text-base text-muted-foreground py-4 text-center">{t("alltime.empty")}</p>
        )}
        {words.map(([word, count], i) => (
          <div key={word} className="flex items-center gap-2 group py-0.5">
            <span className="min-w-[2rem] text-right text-xs tabular-nums text-muted-foreground/60 shrink-0 select-none font-mono">
              {i + 1}
            </span>
            <span className="w-24 sm:w-28 text-base truncate shrink-0">{word}</span>
            <Progress
              value={Math.round(count / max * 100)}
              className="flex-1"
            />
            <span className="min-w-[2.5rem] text-right text-sm tabular-nums text-muted-foreground shrink-0">
              {count.toLocaleString()}
            </span>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={() => handleDelete(word)}
                  aria-label={t("alltime.delete", { word })}
                  className="flex items-center justify-center w-7 h-7 rounded-md text-muted-foreground/30 hover:text-destructive hover:bg-destructive/10 active:bg-destructive/20 transition-colors shrink-0 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100">
                  <X className="size-3" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="left">
                <p>{t("alltime.delete", { word })}</p>
              </TooltipContent>
            </Tooltip>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
