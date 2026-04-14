import { useState, useEffect, useCallback } from "react"
import { useNavigate, Link } from "react-router-dom"
import { CalendarIcon, ChevronLeft, ChevronRight, Languages, MoreHorizontal, Moon, Play, Square, Sun, Trash2, TriangleAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogMedia, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  NavigationMenu, NavigationMenuList, NavigationMenuItem,
  NavigationMenuLink, navigationMenuTriggerStyle,
} from "@/components/ui/navigation-menu"
import { pt as ptLocale } from "react-day-picker/locale"
import { toggleTracker, resetDay, resetAll } from "@/api/stats"
import { Kbd } from "@/components/ui/kbd"
import { useLang } from "@/contexts/LangContext"
import { useTheme } from "@/contexts/ThemeContext"

// ── Date utilities ────────────────────────────────────────────────────────────

function addDays(dateStr: string, n: number) {
  const d = new Date(dateStr + "T00:00:00")
  d.setDate(d.getDate() + n)
  const y   = d.getFullYear()
  const m   = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

function formatDate(dateStr: string, months: string[]) {
  const [y, m, d] = dateStr.split("-").map(Number)
  return `${d} ${months[m - 1]} ${y}`
}


// ── Reset dialogs ─────────────────────────────────────────────────────────────

function ResetDayDialog({ date, open, onClose, onConfirm, months }: {
  date: string; open: boolean; onClose: () => void; onConfirm: () => void; months: string[]
}) {
  const { t } = useLang()
  return (
    <AlertDialog open={open} onOpenChange={v => !v && onClose()}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10">
            <Trash2 className="size-5 text-destructive" />
          </AlertDialogMedia>
          <AlertDialogTitle>{t("header.resetDayTitle", { date: formatDate(date, months) })}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("header.resetDayDesc")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onClose}>{t("header.cancel")}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}>
            {t("header.confirmResetDay")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function ResetAllDialog({ open, onClose, onConfirm }: {
  open: boolean; onClose: () => void; onConfirm: () => void
}) {
  const { t } = useLang()
  const confirmWord = t("header.confirmWord")
  const [value, setValue] = useState("")
  const confirmed = value === confirmWord
  const hasError  = value.length > 0 && !confirmed

  useEffect(() => { if (!open) setValue("") }, [open])

  return (
    <AlertDialog open={open} onOpenChange={v => !v && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10">
            <TriangleAlert className="size-5 text-destructive" />
          </AlertDialogMedia>
          <AlertDialogTitle>{t("header.resetAllTitle")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("header.resetAllDesc", { word: confirmWord }).split(confirmWord).reduce<React.ReactNode[]>((acc, part, i, arr) => {
              acc.push(part)
              if (i < arr.length - 1) acc.push(<span key={i} className="font-semibold text-foreground">{confirmWord}</span>)
              return acc
            }, [])}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <input
          value={value}
          onChange={e => setValue(e.target.value)}
          placeholder={confirmWord}
          autoComplete="off"
          spellCheck={false}
          className={`px-3 py-2 rounded-lg border bg-background text-base focus:outline-none focus:ring-2 transition-colors ${
            hasError
              ? "border-destructive/60 ring-2 ring-destructive/15 focus:border-destructive focus:ring-destructive/50"
              : "border-border hover:border-foreground/25 focus:border-destructive/50 focus:ring-destructive/50"
          }`}
        />
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onClose}>{t("header.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={onConfirm}
            disabled={!confirmed}>
            {t("header.confirmResetAll")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

// ── Header ────────────────────────────────────────────────────────────────────

interface Props {
  tracker: boolean
  onToggle: () => void
  date: string
  today: string
}

export function Header({ tracker, onToggle, date, today }: Props) {
  const navigate = useNavigate()
  const { t, lang, setLang } = useLang()
  const { theme, toggleTheme } = useTheme()
  const [pickerOpen, setPickerOpen]       = useState(false)
  const [resetDayOpen, setResetDayOpen]   = useState(false)
  const [resetAllOpen, setResetAllOpen]   = useState(false)

  const MONTHS_SH = t("heatmap.months").split(",")

  const go           = (d: string) => navigate(`/?date=${d}`)
  const isToday      = date === today
  const selectedDate = new Date(date + "T00:00:00")
  const todayDate    = new Date(today + "T00:00:00")

  const handleTracker = useCallback(
    async () => { await toggleTracker(tracker); onToggle() },
    [tracker, onToggle]
  )

  // ── Keyboard shortcuts ──────────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (["INPUT", "TEXTAREA"].includes(tag)) return
      // Não disparar shortcuts quando um modal/popover está aberto
      if (resetDayOpen || resetAllOpen || pickerOpen) return

      if (e.key === "ArrowLeft")  { e.preventDefault(); go(addDays(date, -1)) }
      if (e.key === "ArrowRight" && !isToday) { e.preventDefault(); go(addDays(date, 1)) }
      if (e.key === "t" || e.key === "T") handleTracker()
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [date, isToday, handleTracker, resetDayOpen, resetAllOpen, pickerOpen])

  const handleResetDay = async () => {
    await resetDay(date)
    setResetDayOpen(false)
    onToggle()
  }

  const handleResetAll = async () => {
    await resetAll()
    setResetAllOpen(false)
    navigate(`/?date=${today}`)
    onToggle()
  }

  return (
    <>
      <header className="grid grid-cols-3 items-center py-5 mb-2 gap-3">

        {/* Left — logo + nav */}
        <div className="flex items-center gap-1">
          <div className="flex items-center gap-2 mr-1">
            <span className="text-base font-bold tracking-tight">TypeStory</span>
            <Tooltip>
              <TooltipTrigger asChild>
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 cursor-default transition-colors
                  ${tracker ? "bg-green-400" : "bg-muted-foreground/40"}`} />
              </TooltipTrigger>
              <TooltipContent side="bottom">
                <p>{tracker ? t("header.trackerActive") : t("header.trackerInactive")}</p>
              </TooltipContent>
            </Tooltip>
          </div>
          <NavigationMenu>
            <NavigationMenuList>
              <NavigationMenuItem>
                <NavigationMenuLink asChild>
                  <Link to="/sobre" className={navigationMenuTriggerStyle}>
                    {t("header.about")}
                  </Link>
                </NavigationMenuLink>
              </NavigationMenuItem>
            </NavigationMenuList>
          </NavigationMenu>
        </div>

        {/* Center — date navigation */}
        <div className="flex items-center justify-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => go(addDays(date, -1))}
                className="flex items-center justify-center w-7 h-7 rounded-lg text-muted-foreground hover:bg-primary/10 hover:text-foreground active:opacity-70 transition-colors">
                <ChevronLeft className="size-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="flex items-center gap-2">
              <span>{t("header.prevDay")}</span>
              <Kbd>←</Kbd>
            </TooltipContent>
          </Tooltip>

          <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className={`gap-1.5 font-normal transition-colors ${isToday ? "font-semibold text-foreground bg-primary/10 hover:bg-primary/15" : "text-muted-foreground hover:bg-primary/10 hover:text-foreground"}`}>
                <CalendarIcon className="size-3.5 opacity-60" />
                {isToday ? t("header.today") : formatDate(date, MONTHS_SH)}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="center">
              <Calendar
                mode="single"
                selected={selectedDate}
                onSelect={(d) => {
                  if (d) {
                    const y   = d.getFullYear()
                    const m   = String(d.getMonth() + 1).padStart(2, "0")
                    const day = String(d.getDate()).padStart(2, "0")
                    go(`${y}-${m}-${day}`)
                  }
                  setPickerOpen(false)
                }}
                disabled={{ after: todayDate }}
                defaultMonth={selectedDate}
                captionLayout="dropdown"
                startMonth={new Date(todayDate.getFullYear() - 5, 0)}
                endMonth={todayDate}
                locale={lang === "pt" ? ptLocale : undefined}
              />
            </PopoverContent>
          </Popover>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => go(addDays(date, 1))}
                disabled={isToday}
                className="flex items-center justify-center w-7 h-7 rounded-lg text-muted-foreground hover:bg-primary/10 hover:text-foreground active:opacity-70 transition-colors disabled:opacity-20 disabled:cursor-default">
                <ChevronRight className="size-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="flex items-center gap-2">
              <span>{t("header.nextDay")}</span>
              <Kbd>→</Kbd>
            </TooltipContent>
          </Tooltip>
        </div>

        {/* Right — actions */}
        <div className="flex items-center justify-end gap-1">

          {/* Language toggle — hidden on mobile */}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLang(lang === "pt" ? "en" : "pt")}
            className="hidden sm:flex text-xs font-semibold text-muted-foreground w-9 px-0">
            {lang === "pt" ? "EN" : "PT"}
          </Button>

          {/* Theme toggle */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={toggleTheme}
                aria-label={theme === "dark" ? t("header.lightMode") : t("header.darkMode")}>
                {theme === "dark"
                  ? <Sun className="size-4" />
                  : <Moon className="size-4" />}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <p>{theme === "dark" ? t("header.lightMode") : t("header.darkMode")}</p>
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={tracker ? "destructive" : "outline"}
                size="sm"
                onClick={handleTracker}>
                {tracker
                  ? <><Square className="size-3 fill-current" /><span className="hidden sm:inline">{t("header.stop")}</span></>
                  : <><Play   className="size-3 fill-current" /><span className="hidden sm:inline">{t("header.start")}</span></>}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="flex items-center gap-2">
              <span>{tracker ? t("header.trackerStop") : t("header.trackerStart")}</span>
              <Kbd>T</Kbd>
            </TooltipContent>
          </Tooltip>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={t("header.moreOptions")}>
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem
                onClick={() => setLang(lang === "pt" ? "en" : "pt")}
                className="cursor-pointer sm:hidden">
                <Languages className="size-4 mr-2 opacity-60" />
                {lang === "pt" ? "Switch to English" : "Mudar para Português"}
              </DropdownMenuItem>
              <DropdownMenuSeparator className="sm:hidden" />
              <DropdownMenuItem
                onClick={() => setResetDayOpen(true)}
                className="text-destructive focus:text-destructive focus:bg-destructive/10 cursor-pointer">
                {isToday ? t("header.resetDayToday") : t("header.resetDay", { date: formatDate(date, MONTHS_SH) })}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => setResetAllOpen(true)}
                className="text-destructive focus:text-destructive focus:bg-destructive/10 cursor-pointer">
                {t("header.resetAll")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

      </header>

      <ResetDayDialog
        date={date}
        months={MONTHS_SH}
        open={resetDayOpen}
        onClose={() => setResetDayOpen(false)}
        onConfirm={handleResetDay}
      />
      <ResetAllDialog
        open={resetAllOpen}
        onClose={() => setResetAllOpen(false)}
        onConfirm={handleResetAll}
      />
    </>
  )
}
