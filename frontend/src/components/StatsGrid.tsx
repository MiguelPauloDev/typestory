import type { StatsResponse } from "@/types/api"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useLang } from "@/contexts/LangContext"

interface Props { data: StatsResponse }

function Tile({ label, value, sub, tooltip }: {
  label: string
  value: React.ReactNode
  sub?: React.ReactNode
  tooltip?: string
}) {
  const inner = (
    <div className="rounded-xl border bg-card p-4 flex flex-col gap-1.5 min-h-[88px] w-full">
      <span className="text-xs uppercase tracking-widest font-semibold text-muted-foreground select-none">
        {label}
      </span>
      <span className="text-[2rem] font-bold tracking-tight tabular-nums leading-none">
        {value}
      </span>
      {sub && (
        <span className="text-xs text-muted-foreground">{sub}</span>
      )}
    </div>
  )

  if (!tooltip) return inner

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className="cursor-default w-full">{inner}</div>
      </TooltipTrigger>
      <TooltipContent side="bottom">
        <p>{tooltip}</p>
      </TooltipContent>
    </Tooltip>
  )
}

export function StatsGrid({ data }: Props) {
  const { t } = useLang()
  return (
    <div className="col-span-1 sm:col-span-2 lg:col-span-3 grid grid-cols-2 lg:grid-cols-4 gap-5">
      <Tile
        label={t("stats.totalToday")}
        value={data.total.toLocaleString()}
        sub={t("stats.weekTotal", { n: data.week_total.toLocaleString() })}
        tooltip={t("stats.totalTooltip")}
      />
      <Tile
        label={t("stats.streak")}
        value={`${data.streak}d`}
        sub={t("stats.streakSub", { n: data.records.best_streak })}
        tooltip={t("stats.streakTooltip")}
      />
      <Tile
        label={t("stats.speed")}
        value={data.wpm}
        sub={t("stats.speedSub")}
        tooltip={t("stats.speedTooltip")}
      />
      <Tile
        label={t("stats.backspace")}
        value={<>{data.backspace_pct}<span className="text-base font-medium ml-0.5">%</span></>}
        sub={t("stats.backspaceSub", { n: data.records.best_day_keystrokes.toLocaleString() })}
        tooltip={t("stats.backspaceTooltip")}
      />
    </div>
  )
}
