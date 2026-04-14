import { Skeleton } from "@/components/ui/skeleton"

// ── Card shell with skeleton rows ─────────────────────────────────────────────

function CardSkel({ rows = 5, className = "" }: { rows?: number; className?: string }) {
  return (
    <div className={`rounded-xl border bg-card p-5 ${className}`}>
      <Skeleton className="h-2.5 w-20 mb-5" />
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-2">
            <Skeleton className="h-3 w-6 shrink-0" />
            <Skeleton className="h-3 w-20 shrink-0" />
            <Skeleton className="h-2 flex-1 rounded-full" />
            <Skeleton className="h-3 w-7 shrink-0" />
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Stat tile ─────────────────────────────────────────────────────────────────

function TileSkel() {
  return (
    <div className="rounded-xl border bg-card p-4 flex flex-col gap-3 min-h-[88px]">
      <Skeleton className="h-2.5 w-16" />
      <Skeleton className="h-7 w-12" />
      <Skeleton className="h-2 w-20" />
    </div>
  )
}

// ── Dashboard skeleton ────────────────────────────────────────────────────────

export function DashboardSkeleton() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-20 animate-in fade-in duration-300">

      {/* Header */}
      <div className="grid grid-cols-3 items-center py-5 mb-2 gap-3">
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-24" />
        </div>
        <div className="flex items-center justify-center gap-1">
          <Skeleton className="h-7 w-7 rounded-lg" />
          <Skeleton className="h-7 w-16 rounded-lg" />
          <Skeleton className="h-7 w-7 rounded-lg" />
        </div>
        <div className="flex items-center justify-end gap-1">
          <Skeleton className="hidden sm:block h-7 w-9 rounded-lg" />
          <Skeleton className="h-7 w-7 rounded-lg" />
          <Skeleton className="h-7 w-16 rounded-lg" />
          <Skeleton className="h-7 w-7 rounded-lg" />
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">

        {/* Stats tiles — full width */}
        <div className="col-span-1 sm:col-span-2 lg:col-span-3 grid grid-cols-2 lg:grid-cols-4 gap-5">
          <TileSkel /><TileSkel /><TileSkel /><TileSkel />
        </div>

        {/* WordsCard (2 cols) + KeysCard (1 col) */}
        <CardSkel rows={8} className="col-span-1 sm:col-span-2" />
        <CardSkel rows={6} />

        {/* ActivityCard — full width */}
        <div className="col-span-1 sm:col-span-2 lg:col-span-3 rounded-xl border bg-card p-5">
          <Skeleton className="h-2.5 w-28 mb-5" />
          <Skeleton className="h-32 w-full rounded-lg" />
        </div>

        {/* AllTimeWords (2 cols) + DiversityCard (1 col) */}
        <CardSkel rows={10} className="col-span-1 sm:col-span-2" />
        <div className="rounded-xl border bg-card p-5 flex flex-col gap-4">
          <Skeleton className="h-2.5 w-20" />
          <Skeleton className="h-8 w-16" />
          <Skeleton className="h-2 w-full rounded-full" />
          <div className="flex justify-between pt-2">
            <Skeleton className="h-2.5 w-16" />
            <Skeleton className="h-2.5 w-16" />
          </div>
        </div>

        {/* HeatmapCard — full width */}
        <div className="col-span-1 sm:col-span-2 lg:col-span-3 rounded-xl border bg-card p-5">
          <Skeleton className="h-2.5 w-32 mb-5" />
          <Skeleton className="h-24 w-full rounded-lg" />
        </div>

      </div>
    </div>
  )
}
