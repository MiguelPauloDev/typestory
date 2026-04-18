# TypeStory — Auditoria de Produto
> Data: 2026-04-18

---

## 1. AUDITORIA TÉCNICA

### 🔴 CRÍTICO

#### 1.1 `tracker_running()` e `/tracker/start` quebrados para o Swift tracker

**Ficheiro:** `dashboard.py:48-84`

`tracker_running()` verifica se `"tracker.py"` aparece na saída do `ps`. Mas o processo Swift chama-se `tracker` (binário nativo), não `tracker.py`. Resultado: a função devolve sempre `False` quando o Swift tracker está a correr.

Consequências em cascata:
- O indicador de estado no dashboard mostra "stopped" mesmo com o tracker activo
- O botão "Iniciar tracker" na UI tenta correr `subprocess.Popen([sys.executable, "tracker.py"])` — ficheiro que **não existe** — crashando silenciosamente
- Se o utilizador clicar "Iniciar" várias vezes, múltiplos processos tracker.py tentam arrancar (e falham), enquanto o Swift tracker continua a correr sem que o dashboard saiba

```python
# dashboard.py:31 — caminho errado
TRACKER_PATH = Path(__file__).parent / "tracker.py"  # ficheiro removido

# dashboard.py:58 — match errado para Swift
return "tracker.py" in result.stdout  # Swift process mostra-se como "tracker"
```

**Fix necessário:** `tracker_running()` deve procurar `"tracker"` (sem `.py`) no stdout do `ps`, e `/tracker/start` deve lançar `"./tracker"` (binário Swift) em vez de `tracker.py`.

---

#### 1.2 `tapDisabledByUserInput` — tracker para silenciosamente sem recuperação

**Ficheiro:** `tracker.swift:232-237`

Quando o macOS desactiva o CGEventTap por acção do utilizador (revogação de permissão, mudança de utilizador, lock screen, etc.), o código apenas imprime um erro para `stderr` e **não tenta re-enable o tap nem termina o processo**. O tracker continua "vivo" (PID existe), mas não captura nada — silenciosamente.

Compare com `tapDisabledByTimeout` que chama `CGEvent.tapEnable(tap: t, enable: true)` imediatamente. O `tapDisabledByUserInput` não faz o mesmo.

```swift
// tracker.swift:232 — sem recuperação
case .tapDisabledByUserInput:
    fputs("ERROR: Event tap disabled ...", stderr)
    // ← nada mais. tap continua inactivo.
```

**Fix necessário:** Tentar `CGEvent.tapEnable(tap: t, enable: true)`. Se falhar (permissão revogada), chamar `shutdown()` para que `start.sh status` e o dashboard vejam o tracker como parado e o utilizador possa perceber o problema.

---

### 🟡 MÉDIO

#### 2.1 Schema SQLite divergente entre Swift tracker e database.py

**Ficheiros:** `tracker.swift:87-102`, `database.py:99-115`

O Swift tracker cria as tabelas **sem** a coluna `id INTEGER PRIMARY KEY AUTOINCREMENT`. Se o Swift tracker arrancar primeiro e criar a BD, e depois o `database.py` (via Flask) tentar fazer `CREATE TABLE IF NOT EXISTS`, a tabela já existe — o `IF NOT EXISTS` não recria nem altera a estrutura. As queries do Flask não usam `id` directamente, portanto não crasham, mas a estrutura fica inconsistente.

Num cenário de reinstalação ou nova BD criada pelo Swift, queries que dependessem de AUTOINCREMENT (futuras features de remoção granular, por exemplo) partiriam sem aviso.

---

#### 2.2 README completamente desactualizado

**Ficheiro:** `README.md`

O README instrui:
- Instalar `pynput` via `requirements.txt` — não é usado pelo Swift tracker
- Conceder permissão **Accessibility** — o Swift tracker requer **Input Monitoring** (diferente)
- Refere `tracker.py` na estrutura de ficheiros — ficheiro removido
- Dashboard descrito com features antigas (sem mencionar cards actuais: DiversityCard, NewWordsCard, etc.)

Um utilizador novo seguindo o README ficaria bloqueado logo no passo das permissões.

---

#### 2.3 `check_deps` em `start.sh` verifica `pynput` desnecessariamente

**Ficheiro:** `start.sh:54-58`

```bash
check_deps() {
  "$PYTHON" -c "import pynput, flask, flask_cors" 2>/dev/null && return
  ...
}
```

`pynput` só era necessário para o tracker Python. O Swift tracker não o usa. Se `pynput` não estiver instalado, `check_deps` dispara um `pip install` desnecessário (lento em ambientes sem internet). A verificação devia ser só `flask, flask_cors`.

---

#### 2.4 `templates/index.html` — dashboard antigo, dead code

**Ficheiro:** `templates/index.html`

Dashboard HTML/CSS standalone com ~1200 linhas. O Flask actual serve apenas `frontend/dist` (React build) e nunca chama `render_template`. Este ficheiro não é usado, mas ocupa espaço e pode confundir contribuidores sobre qual é o dashboard real.

---

### 🟢 BAIXO

#### 3.1 `top_words` — filtragem em Python pode ser lenta com BD grande

**Ficheiro:** `database.py:152-188`

O método faz queries em batches de 200 palavras e filtra em Python (stop words + spell check). Com uma BD de muitos meses e muitas stop words, pode demorar múltiplos round-trips ao SQLite. O `MAX_BATCHES=50` evita loop infinito mas pode devolver lista curta.

Melhoria possível: mover mais filtragem para SQL (stop words como lista IN, por exemplo).

---

#### 3.2 `new_words` — subquery NOT IN sem índice selectivo

**Ficheiro:** `database.py:411-426`

```sql
AND word NOT IN (
    SELECT DISTINCT word FROM words WHERE DATE(timestamp) < ?
)
```

Com meses de dados, o subselect pode crescer para dezenas de milhar de palavras. O `idx_w_date_word` ajuda, mas o `NOT IN` com subquery grande é intrinsecamente lento. Alternativa: CTE com LEFT JOIN / EXCEPT.

---

#### 3.3 `save_word` em `database.py` não tem lock — dead code

**Ficheiro:** `database.py:133-139`

`save_word` acede à BD sem `with self._lock:`. Nunca é chamado pelo Flask nem pelo Swift tracker (que escreve directamente via SQLite). É efectivamente dead code — não quebra nada, mas devia ser removido para clareza.

---

#### 3.4 CORS muito permissivo

**Ficheiro:** `dashboard.py:27`

```python
CORS(app, resources={r"/api/*": {"origins": "*"}, ...})
```

Aceitável para uso local, mas qualquer página web aberta no browser pode chamar a API e ler todos os dados de escrita do utilizador. Devia estar restrito a `localhost`.

---

## 2. AUDITORIA DE REQUISITOS

### Core: Captura

| Feature | Estado | Notas |
|---|---|---|
| Captura de palavras em tempo real | ✅ Funciona | Swift tracker: flush a cada 5s, word buffer no main thread |
| Captura de teclas individuais | ✅ Funciona | Todos os keycodes mapeados, Unicode via NSEvent |
| Captura de atalhos (Cmd, Ctrl, Opt) | ⚠️ Implementado com risco | Funciona enquanto o tap estiver activo; `tapDisabledByUserInput` pode silenciar tudo sem aviso |
| Palavras acentuadas (pt) | ✅ Funciona | `NSEvent.characters` captura dead keys (ã, ç, etc.) |
| Flush antes de sair (SIGTERM) | ✅ Funciona | `shutdown()` chama `flushNow()` antes de `exit(0)` |
| Resistência a Cmd+Tab (mod preso) | ✅ Resolvido | Swift usa flags nativas do CGEvent; não precisa de Quartz fallback como o Python |

### Core: Dashboard

| Feature | Estado | Notas |
|---|---|---|
| Dashboard no browser | ✅ Funciona | Flask serve React dist em localhost:7777 |
| Navegação por datas (prev/next) | ✅ Funciona | `?date=YYYY-MM-DD` no URL, botões no header |
| Auto-refresh a cada 10 segundos | ✅ Funciona | `useStats` hook com polling |
| Banner offline | ✅ Funciona | Mostra dados anteriores + aviso quando API não responde |
| Dark/light mode | ✅ Funciona | ThemeContext + toggle no header |
| Toggle idioma EN/PT | ✅ Funciona | LangContext, desktop e mobile |

### Cards

| Feature | Estado | Notas |
|---|---|---|
| Total de palavras hoje | ✅ Funciona | StatsGrid, número hero |
| Streak (dias consecutivos) | ✅ Funciona | `database.streak()` |
| Velocidade WPM | ✅ Funciona | Só conta teclas alfanuméricas, exclui modificadores |
| Correcções (backspace%) | ✅ Funciona | `backspace_ratio()` |
| Top palavras do dia com barras | ✅ Funciona | WordsCard, barras de progresso relativas |
| Top teclas com toggle Teclas/Atalhos | ✅ Funciona | KeysCard com símbolos Unicode (⌘⇧⌥) |
| Gráfico de actividade por hora | ✅ Funciona | ActivityCard, 0–23h |
| Top palavras de sempre | ✅ Funciona | AllTimeWords com delete individual |
| Vocabulário / % palavras únicas | ✅ Funciona | DiversityCard com donut animado e média histórica |
| Palavras novas hoje (primeira vez) | ✅ Funciona | NewWordsCard, tab "Novas" com pills |
| Palavras em destaque (ratio vs avg) | ✅ Funciona | NewWordsCard, tab "Em destaque" com ranking colorido |
| Heatmap anual | ⚠️ Implementado, não visível | HeatmapCard existe mas foi removido do layout; dados no payload |
| Estado do tracker (dot indicator) | ⚠️ Quebrado | `tracker_running()` sempre devolve False com Swift tracker |

### Infra

| Feature | Estado | Notas |
|---|---|---|
| PID files + SIGTERM handlers | ✅ Funciona | Ambos os processos (tracker + dashboard) |
| Log rotation (5MB × 3) | ✅ Funciona | RotatingFileHandler no dashboard.log |
| SQLite WAL mode | ✅ Funciona | Ambos os processos usam WAL + NORMAL sync |
| Auto-start via launchd | ✅ Template existe | `com.typestory.app.plist`, instalação manual |
| Reset dia / Reset total | ✅ Funciona | Com confirmação ("ZERAR" / "RESET") |
| Spell check PT + EN | ✅ Funciona | `pyspellchecker`, whitelist técnica |

### Não implementado

| Feature | Estado |
|---|---|
| Menu bar app (ícone nativo macOS) | ❌ Não implementado |
| Cartão de partilha (imagem exportável) | ❌ Não implementado |
| Notificações de milestone | ❌ Fora de scope |
| Sync entre Macs | ❌ Fora de scope |

---

## Resumo de Prioridades de Fix

| # | Problema | Ficheiro | Gravidade |
|---|---|---|---|
| 1 | `tracker_running()` + `/tracker/start` quebrados para Swift | `dashboard.py:48–84` | 🔴 |
| 2 | `tapDisabledByUserInput` sem recuperação | `tracker.swift:232` | 🔴 |
| 3 | README desactualizado (Accessibility vs Input Monitoring) | `README.md` | 🟡 |
| 4 | `check_deps` verifica pynput desnecessariamente | `start.sh:55` | 🟡 |
| 5 | Schema sem `id` no Swift tracker | `tracker.swift:87` | 🟡 |
| 6 | `templates/index.html` dead code | `templates/` | 🟢 |
| 7 | `top_words` filtragem lenta com BD grande | `database.py:152` | 🟢 |
| 8 | `new_words` subquery NOT IN | `database.py:408` | 🟢 |
| 9 | `save_word` sem lock, dead code | `database.py:133` | 🟢 |
| 10 | CORS `origins: "*"` | `dashboard.py:27` | 🟢 |
