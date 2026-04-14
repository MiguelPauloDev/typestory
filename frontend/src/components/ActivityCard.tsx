import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useLang } from "@/contexts/LangContext"

interface Props { activity: [string, number][]; maxActivity: number }

export function ActivityCard({ activity, maxActivity }: Props) {
  const { t } = useLang()
  const max = Math.max(maxActivity, 1)
  const total = activity.reduce((s, [, n]) => s + n, 0)
  const peakHour = activity.find(([, n]) => n === max)?.[0]

  return (
    <Card className="col-span-1 sm:col-span-2 lg:col-span-3">
      <CardHeader className="flex flex-row items-start justify-between pb-2">
        <CardTitle>{t("activity.title")}</CardTitle>
        {peakHour && maxActivity > 0 && (
          <span className="text-xs text-muted-foreground shrink-0">
            {t("activity.peak", { h: peakHour })}
          </span>
        )}
      </CardHeader>
      <CardContent>
        <div className="flex items-end gap-1 h-32 mb-1.5">
          {activity.map(([hour, count], i) => {
            const isPeak   = count === max && count > 0
            const pct      = Math.max(2, Math.round(count / max * 100))
            const opacity  = count === 0 ? 0.06 : 0.82
            const color    = isPeak ? "var(--color-chart-4)" : "var(--color-chart-1)"
            const delay    = `${i * 12}ms`

            return (
              <Tooltip key={hour}>
                <TooltipTrigger asChild>
                  <div
                    className="flex-1 rounded-t cursor-default transition-opacity duration-150 hover:opacity-100"
                    style={{
                      height: `${pct}%`,
                      background: color,
                      opacity,
                      "--bar-opacity": opacity,
                      animation: `bar-grow 400ms cubic-bezier(0.4,0,0.2,1) ${delay} both`,
                    } as React.CSSProperties}
                  />
                </TooltipTrigger>
                {/* Tooltip no estilo ChartTooltipContent */}
                <TooltipContent
                  side="top"
                  className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs shadow-xl">
                  <span
                    className="size-2 shrink-0 rounded-[2px]"
                    style={{ background: color, opacity: 1 }}
                  />
                  <span className="text-muted-foreground">{t("activity.hour", { h: hour })}</span>
                  <span className="font-mono font-medium tabular-nums text-foreground ml-1">
                    {count.toLocaleString()}
                  </span>
                </TooltipContent>
              </Tooltip>
            )
          })}
        </div>
        <div className="flex gap-1">
          {activity.map(([hour, count]) => {
            const h = parseInt(hour)
            const isTick = h % 6 === 0  // show 00, 06, 12, 18
            const isPeak = count === max && count > 0
            return (
              <div
                key={hour}
                className="flex-1 text-center select-none">
                <span className={`text-xs ${
                  isPeak
                    ? "text-foreground font-semibold"
                    : isTick
                      ? "text-muted-foreground/60"
                      : "invisible"
                }`}>
                  {isTick || isPeak ? hour : "·"}
                </span>
              </div>
            )
          })}
        </div>
        {total > 0 && (
          <p className="text-sm text-muted-foreground mt-2 text-right">
            {t("activity.total", { n: total.toLocaleString() })}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
