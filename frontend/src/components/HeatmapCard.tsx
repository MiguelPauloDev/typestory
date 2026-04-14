import { useRef, useEffect } from "react"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useLang } from "@/contexts/LangContext"

interface Props { heatmap: [string, number][] }

const CELL = 12   // px — cell size
const GAP  = 3    // px — gap between cells

const SCALE = [
  "var(--heatmap-0)",
  "var(--heatmap-1)",
  "var(--heatmap-2)",
  "var(--heatmap-3)",
  "var(--heatmap-4)",
]

// count === -1 means future date
function cellColor(count: number): string {
  if (count < 0)  return SCALE[0]   // future — same empty colour
  if (count === 0) return SCALE[0]
  if (count < 5)   return SCALE[1]
  if (count < 15)  return SCALE[2]
  if (count < 30)  return SCALE[3]
  return SCALE[4]
}

function formatDay(dateStr: string, months: string[]): string {
  const [, m, d] = dateStr.split("-").map(Number)
  return `${d} ${months[m - 1]}`
}

const TODAY     = new Date().toISOString().slice(0, 10)
const YEAR      = new Date().getFullYear()
const YEAR_STR  = YEAR.toString()
const JAN_FIRST = `${YEAR_STR}-01-01`

export function HeatmapCard({ heatmap }: Props) {
  const { t } = useLang()
  const scrollRef = useRef<HTMLDivElement>(null)

  const MONTHS_SH = t("heatmap.months").split(",")
  const year = YEAR_STR

  // GitHub style: only Mon, Wed, Fri labels
  const DAY_LABELS: string[] = [
    t("heatmap.dayMon"),
    "",
    t("heatmap.dayWed"),
    "",
    t("heatmap.dayFri"),
    "",
    "",
  ]

  // Group flat array into columns of 7 (one per week, Mon-first)
  const weeks: [string, number][][] = []
  for (let i = 0; i < heatmap.length; i += 7)
    weeks.push(heatmap.slice(i, i + 7))

  // Month label at transitions — skip weeks entirely before Jan 1
  const monthLabels: string[] = weeks.map((week, wi) => {
    // First visible cell in this week (>= Jan 1)
    const firstVisible = week.find(([d]) => d >= JAN_FIRST)?.[0]
    if (!firstVisible) return ""
    const m = parseInt(firstVisible.split("-")[1]) - 1
    // Show label only on the first week where this month appears
    const prevVisible = wi > 0
      ? weeks[wi - 1].find(([d]) => d >= JAN_FIRST)?.[0]
      : undefined
    if (!prevVisible) return MONTHS_SH[m]  // first visible week
    return parseInt(prevVisible.split("-")[1]) - 1 !== m ? MONTHS_SH[m] : ""
  })

  // Scroll to today on mount (full-year view — today is not always at the end)
  const prevWeekCountRef = useRef(0)
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    if (weeks.length !== prevWeekCountRef.current) {
      el.scrollLeft = el.scrollWidth
      prevWeekCountRef.current = weeks.length
    }
  }, [weeks.length])

  const cellStyle: React.CSSProperties = { width: CELL, height: CELL, borderRadius: 2, flexShrink: 0 }

  return (
    <Card className="col-span-1 sm:col-span-2 lg:col-span-3">
      <CardHeader>
        <CardTitle>{t("heatmap.title", { year })}</CardTitle>
      </CardHeader>
      <CardContent>
        <div ref={scrollRef} className="overflow-x-auto no-scrollbar w-full">
          <div className="flex w-max" style={{ gap: `${GAP}px` }}>

            {/* Day-of-week labels */}
            <div className="flex flex-col shrink-0" style={{ gap: `${GAP}px`, paddingTop: CELL + GAP }}>
              {DAY_LABELS.map((label, i) => (
                <div
                  key={i}
                  className="text-xs text-muted-foreground/60 select-none flex items-center justify-end pr-1"
                  style={{ height: CELL, width: 28 }}>
                  {label}
                </div>
              ))}
            </div>

            {/* Week columns */}
            {weeks.map((week, wi) => (
              <div key={wi} className="flex flex-col" style={{ gap: `${GAP}px` }}>

                {/* Month label */}
                <div
                  className="text-xs font-medium text-muted-foreground/60 select-none whitespace-nowrap flex items-center"
                  style={{ height: CELL }}>
                  {monthLabels[wi]}
                </div>

                {/* Day cells */}
                {week.map(([day, count]) => {
                  const isBeforeYear = day < JAN_FIRST
                  const isFuture     = count < 0
                  const isToday      = day === TODAY

                  // Cells before Jan 1 — invisible placeholder (keeps column structure)
                  if (isBeforeYear) return (
                    <div key={day} style={{ ...cellStyle, background: "transparent" }} />
                  )

                  return (
                    <Tooltip key={day}>
                      <TooltipTrigger asChild>
                        <div
                          style={{
                            ...cellStyle,
                            background: cellColor(count),
                            outline: isToday ? "2px solid var(--color-primary)" : undefined,
                            outlineOffset: "1px",
                          }}
                          className="cursor-default transition-opacity hover:opacity-70"
                        />
                      </TooltipTrigger>
                      {!isFuture && (
                        <TooltipContent side="top" className="text-center">
                          <p className="font-medium">{formatDay(day, MONTHS_SH)}</p>
                          <p className="text-muted-foreground text-xs">
                            {count > 0
                              ? t("heatmap.keys", { n: count.toLocaleString() })
                              : t("heatmap.noActivity")}
                          </p>
                        </TooltipContent>
                      )}
                    </Tooltip>
                  )
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Legend */}
        <div className="flex items-center justify-between mt-3 gap-2">
          <span className="text-xs text-muted-foreground/60 shrink-0">{t("heatmap.legendOld")}</span>
          <div className="flex items-center gap-1">
            <span className="text-xs text-muted-foreground/60 mr-1">{t("heatmap.legendLess")}</span>
            {SCALE.map((color, i) => (
              <Tooltip key={i}>
                <TooltipTrigger asChild>
                  <div
                    style={{ ...cellStyle, background: color }}
                    className="cursor-default transition-opacity hover:opacity-70"
                  />
                </TooltipTrigger>
                <TooltipContent side="top">
                  <p className="text-xs">{t(`heatmap.scale${i}` as "heatmap.scale0")}</p>
                </TooltipContent>
              </Tooltip>
            ))}
            <span className="text-xs text-muted-foreground/60 ml-1">{t("heatmap.legendMore")}</span>
          </div>
          <span className="text-xs text-muted-foreground/60 shrink-0">{t("heatmap.legendNow")}</span>
        </div>
      </CardContent>
    </Card>
  )
}
