import { useSearchParams } from "react-router-dom"
import { Play, KeyboardIcon, WifiOff } from "lucide-react"
import { useStats } from "@/hooks/useStats"
import { toggleTracker } from "@/api/stats"
import { useLang } from "@/contexts/LangContext"
import { Header } from "@/components/Header"
import { StatsGrid } from "@/components/StatsGrid"
import { WordsCard } from "@/components/WordsCard"
import { KeysCard } from "@/components/KeysCard"
import { ActivityCard } from "@/components/ActivityCard"
import { AllTimeWords } from "@/components/AllTimeWords"
import { DiversityCard } from "@/components/DiversityCard"
import { Button } from "@/components/ui/button"
import { DashboardSkeleton } from "@/components/DashboardSkeleton"
import {
  Empty, EmptyContent, EmptyDescription,
  EmptyHeader, EmptyMedia, EmptyTitle,
} from "@/components/ui/empty"

export default function App() {
  const [params] = useSearchParams()
  // Calculado dentro do componente para se actualizar após meia-noite
  const today = new Date().toISOString().slice(0, 10)
  const date = params.get("date") ?? today
  const { data, loading, error, refresh } = useStats(date)
  const { t } = useLang()

  if (loading && !data) {
    return <DashboardSkeleton />
  }

  if (!data) return null

  const isToday = data.date === data.today
  const isEmpty = data.total === 0

  // Formatar data para o título do WordsCard — "Hoje" ou "15 Jan"
  const MONTHS_SH = t("heatmap.months").split(",")
  const wordLabel = isToday
    ? t("header.today")
    : (() => {
        const [, m, d] = data.date.split("-").map(Number)
        return `${d} ${MONTHS_SH[m - 1]}`
      })()

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-20">
      {error && data && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2 text-sm text-destructive animate-in fade-in duration-200">
          <WifiOff className="size-3.5 shrink-0" />
          <span>{t("error.offline")}</span>
        </div>
      )}
      <Header
        tracker={data.tracker}
        onToggle={refresh}
        date={data.date}
        today={data.today}
      />

      {isEmpty ? (
        <Empty className="min-h-[40vh] animate-in fade-in duration-300">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <KeyboardIcon />
            </EmptyMedia>
            <EmptyTitle>{t("empty.title")}</EmptyTitle>
            <EmptyDescription>
              {isToday ? t("empty.descToday") : t("empty.descPast")}
            </EmptyDescription>
          </EmptyHeader>
          {isToday && !data.tracker && (
            <EmptyContent>
              <Button
                size="sm"
                onClick={async () => { await toggleTracker(false); refresh() }}>
                <Play className="size-3 fill-current" />
                {t("empty.startTracker")}
              </Button>
            </EmptyContent>
          )}
        </Empty>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 animate-in fade-in duration-300">
          <StatsGrid data={data} />
          <WordsCard date={data.date} label={wordLabel} words={data.top_words} hasMore={data.has_more_words} onDelete={refresh} />
          <KeysCard keys={data.top_keys} shortcuts={data.top_shortcuts} />
          <ActivityCard activity={data.activity} maxActivity={data.max_activity} />
          <AllTimeWords words={data.top_words_alltime} onDelete={refresh} />
          <DiversityCard diversity={data.diversity} history={data.diversity_history} />
        </div>
      )}
    </div>
  )
}
