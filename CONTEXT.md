# TypeStory — Contexto do Projecto

 Actualizado: 2026-04-18

---

## O que é

TypeStory é um diário de teclado pessoal para macOS. Corre silenciosamente em background, regista keystrokes e palavras digitadas, e apresenta estatísticas diárias num dashboard web local. Todos os dados ficam na máquina — nada é enviado para servidores externos.

---

## Stack técnica

| Camada | Tecnologia |
|---|---|
| Tracker | Swift (CGEventTap, Input Monitoring) — binário compilado `tracker` |
| Menu bar | Python 3.11, rumps 0.4.0 |
| Backend / API | Flask 3, Flask-CORS, SQLite (WAL mode) |
| Frontend | React 19, TypeScript, Vite 8 |
| Estilos | Tailwind CSS v4, tailwindcss-animate |
| Componentes | shadcn/ui (Radix UI primitives) |
| i18n | Dicionários PT/EN em `src/i18n/` |
| Dados | `~/.typestory/data.db` (SQLite) |

---

## Estrutura de ficheiros

```
typestory/
├── tracker.swift       — Código fonte do tracker (Swift, CGEventTap, Input Monitoring)
├── tracker             — Binário compilado (build_tracker.sh)
├── build_tracker.sh    — Compila tracker.swift → tracker
├── menubar.py          — Menu bar app (rumps): ícone ⌨️ N, popover com stats live
├── dashboard.py        — Servidor Flask: API REST + serve frontend estático
├── database.py         — Wrapper SQLite thread-safe com toda a lógica de queries
├── start.sh            — CLI para start/stop/restart/status dos três processos
├── requirements.txt    — flask, flask-cors, pyspellchecker, rumps
├── com.typestory.app.plist — Template launchd para auto-start no login macOS
│
└── frontend/
    ├── index.html      — lang="pt", meta description
    ├── src/
    │   ├── App.tsx             — Raiz: routing por ?date=, grid principal, empty state
    │   ├── api/stats.ts        — fetchStats(), toggleTracker(), resetDay(), resetAll()
    │   ├── hooks/useStats.ts   — Polling a cada 10s, skip re-render se data igual
    │   ├── types/api.ts        — StatsResponse, Diversity, Records
    │   ├── contexts/
    │   │   ├── LangContext.tsx  — PT/EN, sincronia com document.documentElement.lang
    │   │   └── ThemeContext.tsx — Light/dark mode
    │   ├── i18n/
    │   │   ├── pt.ts           — Dicionário PT (default)
    │   │   └── en.ts           — Dicionário EN
    │   ├── components/
    │   │   ├── Header.tsx        — Nav: data anterior/seguinte, toggle tracker, reset, tema, lang
    │   │   ├── StatsGrid.tsx     — 4 tiles: total, streak, WPM, backspace%
    │   │   ├── WordsCard.tsx     — Top 10 palavras do dia com barras de progresso
    │   │   ├── KeysCard.tsx      — Top keys + atalhos com símbolos Unicode (⌘⇧⌥…)
    │   │   ├── ActivityCard.tsx  — Gráfico de barras por hora (0–23h)
    │   │   ├── AllTimeWords.tsx  — Top 10 palavras de sempre (com delete)
    │   │   ├── DiversityCard.tsx — Donut animado: % palavras únicas vs repetidas
    │   │   ├── NewWordsCard.tsx  — Tabs: "Novas" (pills) + "Em destaque" (ratio ranking)
    │   │   ├── HeatmapCard.tsx   — Calendário anual (existe mas NÃO está no App.tsx)
    │   │   ├── DashboardSkeleton.tsx — Skeleton de loading (animate-pulse)
    │   │   └── ui/               — Componentes shadcn + custom (kbd, empty, button-group…)
    │   ├── pages/
    │   │   └── Sobre.tsx         — Página "Sobre" com shortcuts e descrição
    │   └── index.css             — Tokens oklch, keyframes (bar-grow, progress-grow)
    └── dist/                     — Build de produção (servido pelo Flask)
```

---

## Arquitectura — decisões tomadas e porquê

### Backend

**Flask serve o React build directamente**
`dashboard.py` serve `frontend/dist` como static folder. Não há proxy de desenvolvimento em produção — `npm run build` → Flask serve. Evita CORS em prod e simplifica o deploy. CORS restrito a `http://localhost:7777`.

**SQLite com conexões thread-local**
`database.py` usa `threading.local()` para uma conexão por thread. O tracker Swift e o Flask escrevem/lêem concorrentemente com WAL mode — sem lock de escrita entre processos.

**Swift tracker com CGEventTap e Input Monitoring**
O tracker é um binário Swift nativo (`tracker`) que usa `CGEventTap` para capturar keystrokes. Requer permissão **Input Monitoring** (não Accessibility). Flush para SQLite a cada 5 segundos em batch. Handles `tapDisabledByTimeout` (re-enable automático) e `tapDisabledByUserInput` (tenta re-enable; se falhar, faz shutdown limpo).

**Menu bar app com rumps**
`menubar.py` corre como 3º processo. Lê SQLite directamente (sem depender do Flask) a cada 5 segundos. Mostra: ícone `⌨️ N`, estado do tracker (● / ○), total de palavras, top word, top 3 atalhos com labels PT (⌘C Copiar, etc.), botão dashboard, toggle tracker.

**Spell checker para filtrar palavras inválidas**
`pyspellchecker` filtra palavras sem sentido das listas. `TECH_WHITELIST` garante que termos técnicos (flask, react, sql…) não são filtrados. Stop words filtram-se só na exibição, não na gravação.

**PID e SIGTERM nos três processos**
`tracker`, `dashboard.py` e `menubar.py` escrevem PID em `~/.typestory/*.pid` e têm handlers SIGTERM para shutdown limpo.

**Log rotation com RotatingFileHandler**
Ambos os processos usam `RotatingFileHandler` (5 MB × 3 backups) para evitar logs infinitos.

**`_ks_buffer` dentro do lock**
Em `database.py`, `save_keystroke` faz commit a cada 50 keystokes e o counter `_ks_buffer` está dentro do `with self._lock:` para thread safety.

**WPM só conta teclas alfanuméricas**
A query `wpm_estimate` filtra `Key.%` (teclas especiais) e `%+%` (atalhos). Anteriormente contava todos os eventos, dando WPM inflacionado.

**Índices compostos para queries frequentes**
- `idx_w_date_word ON words(DATE(timestamp), word)` — otimiza `new_words` (subquery NOT IN)
- `idx_ks_key ON keystrokes(key)` — otimiza `top_keys`

### Frontend

**Grid 1→2→3 colunas**
`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`. Ordem dos cards: StatsGrid (full width), WordsCard, KeysCard, ActivityCard, AllTimeWords, DiversityCard, NewWordsCard.

**`useStats` com polling**
Polling a cada 10s sem WebSockets. O hook compara JSON para evitar re-renders desnecessários quando os dados não mudam.

**i18n sem biblioteca**
Sistema próprio: `t("key", { n: value })` com interpolação simples. Dicionários são objectos TypeScript tipados. `LangContext` expõe `t()`, `lang`, `setLang`.

**Lang toggle acessível em mobile**
Desktop: botão `hidden sm:flex` no header com texto "EN"/"PT". Mobile: `DropdownMenuItem` com ícone `Languages` no menu `MoreHorizontal` (`sm:hidden`).

**HeatmapCard removido do render, mantido no código**
O HeatmapCard foi removido do layout por decisão de UX (muito espaço, dados pouco accionáveis no contexto actual). O componente existe para eventual reintrodução.

**Tipografia normalizada**
Escala de tamanhos após auditoria:
- `text-[0.7rem]` ≈ 11px — exclusivo para símbolos em `Kbd`
- `text-xs` 12px — labels, badges, captions, CardTitle
- `text-sm` 14px — texto secundário, calendar
- `text-base` 16px — corpo, nomes de palavras
- `text-[2rem]` 32px — todos os números hero (StatsGrid + DiversityCard %)

**Design tokens em oklch**
Primary: `oklch(0.72 0.18 270)` (roxo TypeStory). Todos os tokens em oklch para que modificadores de opacidade (`bg-primary/10`) funcionem com `color-mix()` no Tailwind v4.

**DiversityCard com donut animado**
Anel SVG R=43, strokeWidth=7. `requestAnimationFrame` + `stroke-dashoffset` CSS transition (1s cubic-bezier). Centro: % em `text-[2rem]`, comparação com média histórica com ícones TrendingUp/Down/Minus.

**NewWordsCard — dois tabs**
- Tab "Novas": pills flex-wrap de palavras escritas hoje pela primeira vez (dados de `new_words`)
- Tab "Em destaque": lista rankeada com ratio colorido (verde ≥5×, primary ≥2×, muted resto) dos dados de `highlight_words: [word, count_today, ratio_vs_avg]`

---

## Bugs resolvidos

| Bug | Causa | Solução |
|---|---|---|
| Cmd+Tab deixa Cmd preso | macOS não entrega `key_release` de Cmd ao trocar app | Swift tracker usa flags nativas do CGEvent — sem necessidade de Quartz fallback |
| Servidor stale após mudar `database.py` | `start.sh restart` não matava o processo anterior | `lsof -ti :7777 \| xargs kill -9` força kill antes de reiniciar |
| HeatmapCard mostrava "2025" no título | Ano extraído de `heatmap[0][0].slice(0,4)` | `new Date().getFullYear()` directo |
| Label "Dez" aparecia no heatmap | Semana começa em 29 Dez por alinhamento a segunda-feira | Células antes de Jan 1 renderizadas como `<div>` transparente |
| Mobile: header transbordava | ~187px de botões num espaço de ~106px | Lang toggle `hidden sm:flex`; texto do botão tracker `hidden sm:inline` |
| Dashboard PID nunca escrito | `dashboard.py` não escrevia PID → `start.sh stop` não funcionava | PID write + SIGTERM handler + finally cleanup no `__main__` block |
| WPM inflacionado | Query contava modificadores e atalhos como "teclas" | Filtro `AND key NOT LIKE 'Key.%' AND key NOT LIKE '%+%'` |
| pyspellchecker silenciosamente ausente | Não estava em `requirements.txt` | Adicionado `pyspellchecker>=0.7.2` ao `requirements.txt` |
| Tracker não fazia flush ao sair | SIGTERM terminava sem commitar buffer de palavras | `shutdown()` no Swift chama `flushNow()` antes de `exit(0)` |
| `tracker_running()` sempre False | Verificava `"tracker.py"` no processo mas binário Swift chama-se `"tracker"` | `"tracker.py"` → `"tracker"` em `dashboard.py` |
| `tapDisabledByUserInput` silencioso | Tracker ficava vivo mas surdo sem aviso | Re-enable tentado; se falhar → `shutdown()` limpo |

---

## Estado actual (2026-04-18)

### Beta v0.2 publicado no GitHub

**Tracker**
- Swift nativo com CGEventTap + Input Monitoring (substituiu pynput)
- Flush em batch a cada 5s, resiliente a tapDisabledByTimeout e tapDisabledByUserInput
- Schema SQLite idêntico ao database.py

**Menu bar**
- `menubar.py` com rumps 0.4.0, timer de 5s
- Ícone `⌨️ N` com total de palavras live
- Popover: estado (● / ○), total, top word, top 3 atalhos com labels PT (⌘C Copiar, etc.)
- Toggle Iniciar/Parar tracker, botão Abrir dashboard
- `os.environ['LSUIElement'] = '1'` para esconder do Dock quando lançado via nohup
- **Problema pendente:** quando corrido directamente pelo Terminal (`python3.11 menubar.py`), o ícone do Python aparece no Dock — comportamento normal do macOS para scripts GUI; não acontece com `nohup`/`start.sh`

**Dashboard**
- 7 cards completos: StatsGrid, WordsCard, KeysCard, ActivityCard, AllTimeWords, DiversityCard, NewWordsCard
- NewWordsCard: tab "Novas" (pills) + tab "Em destaque" (ratio ranking colorido)
- DiversityCard com donut animado, comparação com média, tooltips, i18n
- Lang toggle desktop (header) e mobile (dropdown)
- Banner offline quando API não responde
- CORS restrito a localhost:7777

**Infra**
- 3 processos geridos por `start.sh` (tracker, dashboard, menubar)
- PID + SIGTERM handlers nos três processos
- Log rotation 5 MB × 3 backups
- Dead code removido: templates/index.html, save_word(), check_accessibility, pynput

---

## API `/api/stats` — campos disponíveis

| Campo | Tipo | Descrição |
|---|---|---|
| `date` | string | Data a que se referem os dados (YYYY-MM-DD) |
| `today` | string | Data de hoje |
| `yesterday` | string | Data de ontem |
| `total` | number | Total de keystrokes no dia |
| `week_total` | number | Total de keystrokes nos últimos 7 dias |
| `wpm` | number | Estimativa de WPM (só teclas alfanuméricas) |
| `backspace_pct` | number | % de backspaces sobre o total |
| `streak` | number | Dias consecutivos com actividade |
| `tracker` | boolean | Se o tracker está a correr |
| `top_words` | `[string, number][]` | Top 10 palavras do dia |
| `top_words_alltime` | `[string, number][]` | Top 10 palavras de sempre |
| `has_more_words` | boolean | Se há mais palavras além do top 10 |
| `top_keys` | `[string, number][]` | Top teclas do dia |
| `top_shortcuts` | `[string, number][]` | Top atalhos do dia |
| `activity` | `[string, number][]` | Actividade por hora (0–23h) |
| `max_activity` | number | Pico de actividade (para normalizar barras) |
| `heatmap` | `[string, number][]` | Dados anuais para o heatmap |
| `diversity` | `Diversity` | % palavras únicas + comparação com média |
| `diversity_history` | `[string, number\|null][]` | Últimos 14 dias de % diversidade |
| `records` | `Records` | Recordes pessoais |
| `new_words` | `string[]` | Palavras escritas hoje pela primeira vez |
| `highlight_words` | `[string, number, number][]` | Palavras com frequência alta hoje (word, count, ratio) |

---

## Próximos passos planeados

**v1.0 — prioridade imediata**
- Cartão de partilha — imagem exportável com stats do dia (HTML Canvas → PNG)
  * Visual dark, tipografia forte, top 3 palavras como pills, logótipo TypeStory
  * Botão "Partilhar" no dashboard, download directo
- Screenshot real para substituir o placeholder no README

**Backlog**
- Heatmap anual — página dedicada ou drawer (componente existe, dados no payload)
- Sparkline de histórico de diversidade no DiversityCard (`diversity_history` já no payload)
- Records pessoais com card dedicado no dashboard
- Filtro por app activa (requer alteração ao schema SQLite)

---

## Comandos úteis

```bash
# Iniciar tudo
bash start.sh start

# Forçar kill do servidor se stale
lsof -ti :7777 | xargs kill -9

# Build do frontend
cd frontend && npm run build

# Estado dos processos
bash start.sh status

# Instalar auto-start no login (substituir caminho)
sed -i '' "s|TYPESTORY_DIR|$(pwd)|g; s|TYPESTORY_DATADIR|$HOME/.typestory|g" com.typestory.app.plist
cp com.typestory.app.plist ~/Library/LaunchAgents/
launchctl load ~/Library/LaunchAgents/com.typestory.app.plist
```

---

## Dados e privacidade

- Tudo local: `~/.typestory/data.db` (SQLite)
- Logs: `~/.typestory/tracker.log`, `~/.typestory/dashboard.log`, `~/.typestory/menubar.log`
- PID files: `~/.typestory/tracker.pid`, `~/.typestory/dashboard.pid`, `~/.typestory/menubar.pid`
- Reset completo: botão "Reset all data" no header (requer confirmação digitando "ZERAR"/"RESET")
