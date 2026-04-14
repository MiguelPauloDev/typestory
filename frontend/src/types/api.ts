export interface Diversity {
  unique: number
  total: number
  pct: number
  avg_pct: number | null  // null quando não há histórico (primeiro dia)
}

export interface Records {
  best_day_count: number
  best_day_date: string
  best_day_keystrokes: number  // record de keystrokes num dia (para o tile Backspace)
  best_streak: number
}

export interface StatsResponse {
  date: string
  today: string
  yesterday: string
  total: number
  week_total: number
  wpm: number
  backspace_pct: number
  streak: number
  tracker: boolean
  top_words: [string, number][]
  top_words_alltime: [string, number][]
  has_more_words: boolean
  top_keys: [string, number][]
  top_shortcuts: [string, number][]
  activity: [string, number][]
  max_activity: number
  heatmap: [string, number][]
  diversity: Diversity
  diversity_history: [string, number | null][]
  records: Records
  new_words: string[]
  highlight_words: [string, number, number][]  // [word, count_today, ratio_vs_avg]
}

export interface WordsResponse {
  words: [string, number][]
  has_more: boolean
  offset: number
}
