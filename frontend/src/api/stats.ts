import type { StatsResponse, WordsResponse } from "@/types/api"

export async function fetchStats(date: string): Promise<StatsResponse> {
  const res = await fetch(`/api/stats?date=${date}`)
  if (!res.ok) throw new Error(`fetchStats failed: ${res.status}`)
  return res.json()
}

export async function fetchWords(date: string, offset: number, limit = 10): Promise<WordsResponse> {
  const res = await fetch(`/api/words?date=${date}&offset=${offset}&limit=${limit}`)
  if (!res.ok) throw new Error(`fetchWords failed: ${res.status}`)
  return res.json()
}

export async function deleteWord(word: string): Promise<void> {
  const res = await fetch("/word/delete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ word }),
  })
  if (!res.ok) throw new Error(`deleteWord failed: ${res.status}`)
}

export async function toggleTracker(running: boolean): Promise<void> {
  const res = await fetch(`/tracker/${running ? "stop" : "start"}`, { method: "POST" })
  if (!res.ok) throw new Error(`toggleTracker failed: ${res.status}`)
}

export async function resetDay(date: string): Promise<void> {
  const res = await fetch("/api/reset/day", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ date }),
  })
  if (!res.ok) throw new Error(`resetDay failed: ${res.status}`)
}

export async function resetAll(): Promise<void> {
  const res = await fetch("/api/reset/all", { method: "POST" })
  if (!res.ok) throw new Error(`resetAll failed: ${res.status}`)
}
