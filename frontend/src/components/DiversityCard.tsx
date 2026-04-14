import { useEffect, useState } from "react"
import { TrendingUp, TrendingDown, Minus } from "lucide-react"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import type { Diversity } from "@/types/api"
import { useLang } from "@/contexts/LangContext"

interface Props {
  diversity: Diversity
  history: [string, number | null][]
}

// ── Donut ─────────────────────────────────────────────────────────────────────

function DiversityDonut({ unique, total, pct, avg_pct }: Diversity) {
  const { t } = useLang()

  // R=43 px (viewBox units), strokeWidth=7 → inner ⌀ = 79 units → ~152px at 192px container
  const R = 43
  const CX = 50, CY = 50
  const circumference = 2 * Math.PI * R

  // Arc animates from 0 on mount
  const [offset, setOffset] = useState(circumference)
  useEffect(() => {
    const id = requestAnimationFrame(() =>
      setOffset(circumference - (pct / 100) * circumference)
    )
    return () => cancelAnimationFrame(id)
  }, [pct, circumference])

  const diff    = avg_pct !== null ? pct - avg_pct : null
  const isAbove = diff !== null && diff > 0
  const isBelow = diff !== null && diff < 0

  return (
    <div className="flex flex-col items-center justify-center flex-1 gap-4 pb-2">

      {/* ── Ring ─────────────────────────────────────────────────────────── */}
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            className="relative w-full max-w-[192px] aspect-square mx-auto cursor-default select-none"
            role="img"
            aria-label={`${pct}% ${t("diversity.uniqueLabel")}`}
          >
            <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
              {/* Track (repeated words) */}
              <circle
                cx={CX} cy={CY} r={R}
                fill="none"
                stroke="var(--color-muted)"
                strokeWidth="7"
              />
              {/* Arc (unique words) */}
              <circle
                cx={CX} cy={CY} r={R}
                fill="none"
                stroke="var(--color-primary)"
                strokeWidth="7"
                strokeOpacity="0.85"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                style={{ transition: "stroke-dashoffset 1s cubic-bezier(0.4, 0, 0.2, 1)" }}
              />
            </svg>

            {/* Center text — % is the hero */}
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
              <div className="flex items-start leading-none">
                <span className="text-[2rem] font-bold tracking-tight text-primary tabular-nums">
                  {pct}
                </span>
                <span className="text-base font-semibold text-primary/70 mt-0.5">%</span>
              </div>
              <span className="text-sm text-muted-foreground leading-none">
                {t("diversity.uniqueLabel")}
              </span>
            </div>
          </div>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          <p>{t("diversity.tooltip")}</p>
        </TooltipContent>
      </Tooltip>

      {/* ── Counts ───────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <div className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-primary/70 shrink-0" />
          <span>{t("diversity.unique", { n: unique })}</span>
        </div>
        <span className="text-muted-foreground/25">·</span>
        <div className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-muted-foreground/25 shrink-0" />
          <span>{t("diversity.total", { n: total })}</span>
        </div>
      </div>

      {/* ── Avg comparison ───────────────────────────────────────────────── */}
      {diff !== null && (
        <Tooltip>
          <TooltipTrigger asChild>
            <div
              className={cn(
                "flex items-center gap-1.5 text-sm cursor-default select-none",
                isAbove ? "text-primary/80" : "text-muted-foreground/60"
              )}
            >
              {isAbove  && <TrendingUp   className="size-3.5 shrink-0" />}
              {isBelow  && <TrendingDown className="size-3.5 shrink-0" />}
              {!isAbove && !isBelow && <Minus className="size-3.5 shrink-0" />}
              <span>
                {isAbove
                  ? t("diversity.aboveAvg", { n: diff })
                  : isBelow
                  ? t("diversity.belowAvg", { n: Math.abs(diff) })
                  : t("diversity.onAvg")}
              </span>
            </div>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <p>{t("diversity.avgTooltip")}</p>
            {avg_pct !== null && (
              <p className="text-muted-foreground">{t("diversity.avg", { n: avg_pct })}</p>
            )}
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  )
}

// ── Card ─────────────────────────────────────────────────────────────────────

export function DiversityCard({ diversity, history: _ }: Props) {
  const { t } = useLang()

  return (
    <Card className="flex flex-col h-full">
      <CardHeader>
        <CardTitle>{t("diversity.title")}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col flex-1 pt-0">
        {diversity.total === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">
            {t("diversity.empty")}
          </p>
        ) : (
          <DiversityDonut {...diversity} />
        )}
      </CardContent>
    </Card>
  )
}
