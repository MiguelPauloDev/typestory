import type { Dict } from "./pt"

const en: Dict = {
  // App
  loading: "Loading…",
  "error.offline": "Server unreachable — retrying…",
  "empty.title": "No activity",
  "empty.descToday": "No activity recorded today yet.",
  "empty.descPast": "No activity recorded on this day.",
  "empty.startTracker": "Start tracker",

  // Header
  "header.trackerActive": "Tracker active",
  "header.trackerInactive": "Tracker inactive",
  "header.trackerStop": "Stop tracker",
  "header.trackerStart": "Start tracker",
  "header.stop": "Stop",
  "header.start": "Start",
  "header.prevDay": "Previous day",
  "header.nextDay": "Next day",
  "header.today": "Today",
  "header.about": "About",
  "header.moreOptions": "More options",
  "header.resetDay": "Reset day {date}",
  "header.resetDayToday": "Reset today",
  "header.resetAll": "Reset all data",
  "header.resetDayTitle": "Reset day {date}?",
  "header.resetDayDesc": "The data for this day will be permanently deleted.",
  "header.resetAllTitle": "Reset all data?",
  "header.resetAllDesc": "All history will be permanently deleted. Type {word} to confirm.",
  "header.cancel": "Cancel",
  "header.confirmResetDay": "Reset day",
  "header.confirmResetAll": "Reset all",
  "header.confirmWord": "RESET",
  "header.lightMode": "Light mode",
  "header.darkMode": "Dark mode",

  // StatsGrid
  "stats.totalToday": "Today's total",
  "stats.weekTotal": "{n} this week",
  "stats.totalTooltip": "Total keystrokes recorded today",
  "stats.streak": "Streak",
  "stats.streakSub": "best: {n} days",
  "stats.streakTooltip": "Consecutive days with recorded activity",
  "stats.speed": "Speed",
  "stats.speedSub": "words per minute",
  "stats.speedTooltip": "Estimate based on total keystrokes",
  "stats.backspace": "Corrections",
  "stats.backspaceSub": "best: {n} keys",
  "stats.backspaceTooltip": "Percentage of corrections over total keystrokes",

  // WordsCard
  "words.title": "Words — {date}",
  "words.empty": "No data for this day yet.",
  "words.delete": "Delete \"{word}\"",

  // KeysCard
  "keys.title": "Top keys",
  "keys.tabKeys": "Keys",
  "keys.tabShortcuts": "Shortcuts",
  "keys.empty": "No data to show yet.",

  // ActivityCard
  "activity.title": "Hourly activity",
  "activity.peak": "peak at {h}:00",
  "activity.hour": "{h}:00",
  "activity.total": "{n} keys total",

  // HeatmapCard
  "heatmap.title": "Calendar — {year}",
  "heatmap.legendLess": "Less",
  "heatmap.legendMore": "More",
  "heatmap.legendOld": "← Jan",
  "heatmap.legendNow": "today →",
  "heatmap.noActivity": "no activity",
  "heatmap.keys": "{n} keys",
  "heatmap.scale0": "no activity",
  "heatmap.scale1": "1–4 keys",
  "heatmap.scale2": "5–14 keys",
  "heatmap.scale3": "15–29 keys",
  "heatmap.scale4": "30+ keys",
  "heatmap.dayMon": "Mon",
  "heatmap.dayWed": "Wed",
  "heatmap.dayFri": "Fri",
  "heatmap.days": "Mon,Tue,Wed,Thu,Fri,Sat,Sun",
  "heatmap.months": "Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec",

  // AllTimeWords
  "alltime.title": "Top words — all time",
  "alltime.empty": "No data to show yet.",
  "alltime.delete": "Delete \"{word}\"",

  // DiversityCard
  "diversity.title": "Vocabulary",
  "diversity.empty": "No data for this day yet.",
  "diversity.avg": "avg: {n}%",
  "diversity.tooltip": "Percentage of unique words in total typed",
  "diversity.unique": "{n} unique",
  "diversity.total": "{n} total",
  "diversity.uniqueLabel": "unique",
  "diversity.aboveAvg": "+{n} p.p. above average",
  "diversity.belowAvg": "−{n} p.p. below average",
  "diversity.onAvg": "at historical average",
  "diversity.avgTooltip": "Average % of unique words across all previous days",

  // NewWordsCard
  "newwords.title": "Today",
  "newwords.tabNew": "New",
  "newwords.tabHighlight": "Trending",
  "newwords.emptyNew": "No new words yet today.",
  "newwords.emptyHighlight": "No highlights for today yet.",
  "newwords.newPillTooltip": "Word typed today for the first time",
  "newwords.ratioTooltip": "{n}× above historical average",

  // Sobre
  "sobre.subtitle": "Your keyboard diary",
  "sobre.whatTitle": "What is it?",
  "sobre.whatBody": "TypeStory silently records your keystrokes in the background and turns them into daily statistics — most typed words, most used keys, shortcuts, hourly activity and vocabulary diversity.",
  "sobre.howTitle": "How does it work?",
  "sobre.howBody": "A local agent runs on your system and listens to keyboard events. Data is stored locally — nothing is sent to any external server.",
  "sobre.shortcutsTitle": "Useful shortcuts",
  "sobre.shortcutNav": "Navigate between days",
  "sobre.shortcutTracker": "Start / stop tracker",
  "sobre.back": "Back",
}

export default en
