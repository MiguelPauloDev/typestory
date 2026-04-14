import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Kbd, KbdGroup } from "@/components/ui/kbd"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { ScrollArea } from "@/components/ui/scroll-area"
import { KeyboardIcon, CommandIcon } from "lucide-react"
import { useLang } from "@/contexts/LangContext"

interface Props {
  keys: [string, number][]
  shortcuts: [string, number][]
}

// ── Key symbol map ────────────────────────────────────────────────────────────

const KEY_SYMBOLS: Record<string, { symbol: string; label: string }> = {
  Cmd:       { symbol: "⌘", label: "Command" },
  Command:   { symbol: "⌘", label: "Command" },
  Shift:     { symbol: "⇧", label: "Shift" },
  Alt:       { symbol: "⌥", label: "Alt / Option" },
  Opt:       { symbol: "⌥", label: "Option" },
  Option:    { symbol: "⌥", label: "Option" },
  Ctrl:      { symbol: "⌃", label: "Control" },
  Control:   { symbol: "⌃", label: "Control" },
  Tab:       { symbol: "⇥", label: "Tab" },
  Backspace: { symbol: "⌫", label: "Backspace" },
  Delete:    { symbol: "⌦", label: "Delete" },
  Enter:     { symbol: "↵", label: "Enter" },
  Return:    { symbol: "↵", label: "Return" },
  Esc:       { symbol: "⎋", label: "Escape" },
  Escape:    { symbol: "⎋", label: "Escape" },
  Up:        { symbol: "↑", label: "Up" },
  Down:      { symbol: "↓", label: "Down" },
  Left:      { symbol: "←", label: "Left" },
  Right:     { symbol: "→", label: "Right" },
  CapsLock:  { symbol: "⇪", label: "Caps Lock" },
}

// ── Label renderers ───────────────────────────────────────────────────────────

function KeyLabel({ label }: { label: string }) {
  const mapped = KEY_SYMBOLS[label]
  if (!mapped) return <Kbd>{label}</Kbd>
  return (
    <Tooltip>
      <TooltipTrigger asChild><Kbd>{mapped.symbol}</Kbd></TooltipTrigger>
      <TooltipContent side="top"><p>{mapped.label}</p></TooltipContent>
    </Tooltip>
  )
}

function SymbolKbd({ part }: { part: string }) {
  const mapped = KEY_SYMBOLS[part]
  if (!mapped) return <Kbd>{part}</Kbd>
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Kbd>{mapped.symbol}</Kbd>
      </TooltipTrigger>
      <TooltipContent side="top">
        <p>{mapped.label}</p>
      </TooltipContent>
    </Tooltip>
  )
}

function ShortcutLabel({ label }: { label: string }) {
  const parts = label.split("+").filter(Boolean)
  if (parts.length <= 1) {
    const mapped = KEY_SYMBOLS[label]
    if (mapped) return (
      <Tooltip>
        <TooltipTrigger asChild><Kbd>{mapped.symbol}</Kbd></TooltipTrigger>
        <TooltipContent side="top"><p>{mapped.label}</p></TooltipContent>
      </Tooltip>
    )
    return <Kbd>{label}</Kbd>
  }
  return (
    <KbdGroup>
      {parts.map((part, i) => <SymbolKbd key={i} part={part} />)}
    </KbdGroup>
  )
}

// ── Bar row ───────────────────────────────────────────────────────────────────

function BarRow({ label, count, max, shortcut = false, accent }: {
  label: string
  count: number
  max: number
  shortcut?: boolean
  accent?: boolean
}) {
  const pct = Math.round(count / max * 100)
  return (
    <div className="flex items-center gap-3">
      <div className={`${shortcut ? "w-24" : "w-16"} shrink-0 flex items-center`}>
        {shortcut
          ? <ShortcutLabel label={label} />
          : <KeyLabel label={label} />}
      </div>
      <Progress
        value={pct}
        className={`flex-1 ${accent ? "[&>[data-slot=progress-indicator]]:bg-orange-400" : ""}`}
      />
      <span className="w-8 text-right text-sm tabular-nums text-muted-foreground shrink-0">{count}</span>
    </div>
  )
}

// ── Scrollable list with fade ─────────────────────────────────────────────────

function FadeList({ children, height = "h-[300px]" }: { children: React.ReactNode; height?: string }) {
  return (
    <div className={`relative ${height}`}>
      <ScrollArea className="h-full">
        <div className="space-y-3 pr-3 pb-8">
          {children}
        </div>
      </ScrollArea>
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-12 z-10"
        style={{ background: "linear-gradient(to bottom, transparent, var(--card))" }}
      />
    </div>
  )
}

// ── KeysCard ──────────────────────────────────────────────────────────────────

export function KeysCard({ keys, shortcuts }: Props) {
  const { t } = useLang()
  const maxK = keys[0]?.[1] ?? 1
  const maxS = shortcuts[0]?.[1] ?? 1
  const hasShortcuts = shortcuts.length > 0

  if (!hasShortcuts) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("keys.title")}</CardTitle>
        </CardHeader>
        <CardContent>
          <FadeList>
            {keys.length === 0
              ? <p className="text-base text-muted-foreground py-2">{t("keys.empty")}</p>
              : keys.map(([key, count]) => (
                <BarRow key={key} label={key} count={count} max={maxK} accent />
              ))
            }
          </FadeList>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("keys.title")}</CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="keys">
          <TabsList className="w-full mb-4">
            <TabsTrigger value="keys" className="flex-1">
              <KeyboardIcon className="size-3.5" />
              {t("keys.tabKeys")}
              <Badge variant="secondary" className="ml-0.5 h-4 px-1 text-xs">
                {keys.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="shortcuts" className="flex-1">
              <CommandIcon className="size-3.5" />
              {t("keys.tabShortcuts")}
              <Badge variant="secondary" className="ml-0.5 h-4 px-1 text-xs">
                {shortcuts.length}
              </Badge>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="keys" className="mt-0">
            <FadeList>
              {keys.length === 0
                ? <p className="text-base text-muted-foreground py-2">{t("keys.empty")}</p>
                : keys.map(([key, count]) => (
                  <BarRow key={key} label={key} count={count} max={maxK} accent />
                ))
              }
            </FadeList>
          </TabsContent>

          <TabsContent value="shortcuts" className="mt-0">
            <FadeList>
              {shortcuts.map(([s, count]) => (
                <BarRow key={s} label={s} count={count} max={maxS} shortcut />
              ))}
            </FadeList>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
