import { useState, useEffect, useCallback, useRef } from "react"
import { fetchStats } from "@/api/stats"
import type { StatsResponse } from "@/types/api"

export function useStats(date: string) {
  const [data, setData] = useState<StatsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const refresh = useCallback(async () => {
    try {
      const result = await fetchStats(date)
      setData(prev => {
        // Skip re-render if data hasn't changed
        if (prev && JSON.stringify(prev) === JSON.stringify(result)) return prev
        return result
      })
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error")
    } finally {
      setLoading(false)
    }
  }, [date])

  useEffect(() => {
    setLoading(true)
    refresh()
    timerRef.current = setInterval(refresh, 10_000)
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [refresh])

  return { data, loading, error, refresh }
}
