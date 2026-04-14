import { Sparkles, TrendingUp } from "lucide-react"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useLang } from "@/contexts/LangContext"

interface Props {
  newWords: string[]
  highlightWords: [string, number, number][]  // [word, count_today, ratio_vs_avg]
}

// ── Scrollable list with fade ─────────────────────────────────────────────────

function FadeList({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative h-[268px]">
      <ScrollArea className="h-full">
        <div className="pb-8">
          {children}
        </div>
      </ScrollArea>
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-12 z-10"
        style={{ background: "linear-gradient(to bottom, transparent, var(--card))" }}
      />
    </div>
  )
}

// ── New words — pill cloud ────────────────────────────────────────────────────

function NewWordsList({ words }: { words: string[] }) {
  const { t } = useLang()

  if (words.length === 0) {
    return (
      <div className="flex items-center justify-center h-[268px]">
        <p className="text-sm text-muted-foreground text-center">{t("newwords.emptyNew")}</p>
      </div>
    )
  }

  return (
    <FadeList>
      <div className="flex flex-wrap gap-1.5 pt-1 pr-3">
        {words.map(word => (
          <Tooltip key={word}>
            <TooltipTrigger asChild>
              <span className="inline-flex items-center rounded-full border border-border bg-muted/50 px-2.5 py-0.5 text-sm font-medium text-foreground transition-colors hover:bg-primary/10 hover:border-primary/30 hover:text-primary cursor-default select-none">
                {word}
              </span>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <p>{t("newwords.newPillTooltip")}</p>
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
    </FadeList>
  )
}

// ── Highlight words — ranked list ─────────────────────────────────────────────

function HighlightList({ words }: { words: [string, number, number][] }) {
  const { t } = useLang()

  if (words.length === 0) {
    return (
      <div className="flex items-center justify-center h-[268px]">
        <p className="text-sm text-muted-foreground text-center">{t("newwords.emptyHighlight")}</p>
      </div>
    )
  }

  return (
    <FadeList>
      <div className="space-y-2.5 pr-3 pt-1">
        {words.map(([word, count, ratio]) => {
          // Colour the ratio badge: green-ish for ≥5×, primary for 2–5×, muted otherwise
          const ratioClass =
            ratio >= 5
              ? "bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20"
              : ratio >= 2
              ? "bg-primary/10 text-primary border-primary/20"
              : "bg-muted text-muted-foreground border-border"

          return (
            <div key={word} className="flex items-center gap-2.5">
              {/* Word */}
              <span className="flex-1 text-sm font-medium truncate">{word}</span>
              {/* Count */}
              <span className="text-xs tabular-nums text-muted-foreground shrink-0">{count}×</span>
              {/* Ratio badge */}
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold tabular-nums shrink-0 cursor-default ${ratioClass}`}>
                    {ratio >= 10
                      ? `${Math.round(ratio)}×`
                      : `${ratio.toFixed(1).replace(".0", "")}×`
                    }
                  </span>
                </TooltipTrigger>
                <TooltipContent side="left">
                  <p>{t("newwords.ratioTooltip", { n: ratio >= 10 ? Math.round(ratio) : ratio })}</p>
                </TooltipContent>
              </Tooltip>
            </div>
          )
        })}
      </div>
    </FadeList>
  )
}

// ── NewWordsCard ──────────────────────────────────────────────────────────────

export function NewWordsCard({ newWords, highlightWords }: Props) {
  const { t } = useLang()

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("newwords.title")}</CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="new">
          <TabsList className="w-full mb-4">
            <TabsTrigger value="new" className="flex-1">
              <Sparkles className="size-3.5" />
              {t("newwords.tabNew")}
              {newWords.length > 0 && (
                <Badge variant="secondary" className="ml-0.5 h-4 px-1 text-xs">
                  {newWords.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="highlight" className="flex-1">
              <TrendingUp className="size-3.5" />
              {t("newwords.tabHighlight")}
              {highlightWords.length > 0 && (
                <Badge variant="secondary" className="ml-0.5 h-4 px-1 text-xs">
                  {highlightWords.length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="new" className="mt-0">
            <NewWordsList words={newWords} />
          </TabsContent>

          <TabsContent value="highlight" className="mt-0">
            <HighlightList words={highlightWords} />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
