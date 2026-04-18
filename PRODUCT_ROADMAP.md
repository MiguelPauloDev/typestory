# TypeStory — Product Roadmap
> Data: 2026-04-18

---

## Visão

> "O TypeStory mostra-te quantas palavras escreves por dia e o que mais escreves — e deixa-te partilhar isso."

O produto é uma ferramenta pessoal para Mac. Local-first, sem contas, sem cloud. O momento "uau" acontece em dois pontos: ver o contador crescer em tempo real, e partilhar um cartão visual com as tuas stats.

---

## Fora de Scope (para sempre)

- Sync entre Macs
- App Store
- Contas de utilizador / auth
- Notificações push
- 3D no cartão de partilha
- Suporte Windows/Linux

---

## v1.0 — Fundação Sólida

> Objectivo: produto funcional e fiável para uso próprio diário. Zero bugs críticos. Menu bar como ponto de entrada.

### 1.1 Corrigir bugs críticos de estado do tracker

**Complexidade:** Simples | **Impacto:** Alto | **Dependências:** Nenhuma

`tracker_running()` em `dashboard.py` verifica `"tracker.py"` no nome do processo, mas o Swift tracker chama-se `tracker`. O botão de arranque/paragem no dashboard está quebrado e o indicador de estado mostra sempre "parado".

Fix: atualizar `tracker_running()` para procurar `"tracker"` (sem extensão) e `/tracker/start` para lançar o binário Swift.

---

### 1.2 Tracker resiliente — recuperação automática após perda de permissão

**Complexidade:** Simples | **Impacto:** Alto | **Dependências:** 1.1

Quando o macOS desactiva o CGEventTap (`tapDisabledByUserInput`), o tracker fica em zombie: vivo mas surdo. Não captura nada e o utilizador não percebe.

Fix: tentar re-enable imediatamente; se falhar, chamar `shutdown()` para o PID desaparecer e o dashboard mostrar "parado" — permitindo que o utilizador perceba o problema e reinicie.

---

### 1.3 Menu Bar App — ícone nativo com contador live

**Complexidade:** Média | **Impacto:** Alto | **Dependências:** 1.1, 1.2

O menu bar é o ponto de entrada natural de uma ferramenta de background no Mac. O utilizador não tem de abrir o browser para ver o que está a acontecer.

**O que mostrar no popover:**
```
TypeStory                        [●]
────────────────────────────────────
  4 382                   palavras hoje
  "não" × 23              palavra mais usada
  ⌘C × 89  ⌘V × 67  ⌘Z × 31   top atalhos
  ────────────────────────────────
  Abrir dashboard →
```

**Implementação sugerida:** Swift app com `NSStatusItem` + `NSMenu` / `NSPopover`. A mesma app pode englobar o tracker (`CGEventTap`) e o launcher do Flask — eliminando a necessidade de `start.sh` para o utilizador final.

**Actualização do contador:** timer a cada 5s lê o total de palavras directamente do SQLite (lightweight, sem HTTP).

---

### 1.4 Cartão de Partilha — imagem exportável com as stats do dia

**Complexidade:** Média | **Impacto:** Alto | **Dependências:** Dashboard funcional

O segundo momento "uau" do produto. Um cartão visual premium que o utilizador pode partilhar no Twitter, LinkedIn, ou Discord.

**Especificação visual:**
- Fundo escuro (#0a0a0f), sem gradientes
- Tipografia forte — número de palavras em destaque com ~80px
- Nome/username (configurável nas settings)
- Top 3 palavras como pills coloridas
- Data + total de teclas como linha secundária
- Logótipo TypeStory no canto
- Proporção: 1200×630px (OG image standard) ou 1080×1080 (Instagram/Twitter)
- Qualidade vem do layout e tipografia, não de efeitos

**Implementação:** botão "Partilhar" no dashboard gera o cartão via HTML Canvas (no browser) ou `OffscreenCanvas` → PNG → download. Alternativa: endpoint Flask que usa Pillow/puppeteer para render server-side.

**Sem 3D, sem glassmorphism, sem blur pesado.** Clareza e tipografia.

---

### 1.5 Corrigir README e onboarding

**Complexidade:** Simples | **Impacto:** Médio | **Dependências:** Nenhuma

O README actual instrui Accessibility permission (Python/pynput) mas o Swift tracker requer Input Monitoring. Um utilizador novo seguindo o README ficaria bloqueado.

- Actualizar instruções de permissões (Input Monitoring, não Accessibility)
- Remover referências a `tracker.py` e `pynput`
- Adicionar screenshot real
- Simplificar: 3 passos em vez de 5

---

### 1.6 Remoção de dead code e limpeza técnica

**Complexidade:** Simples | **Impacto:** Baixo | **Dependências:** Nenhuma

- Remover `templates/index.html` (dashboard antigo, nunca servido)
- Remover `save_word` de `database.py` (nunca chamado)
- Actualizar `start.sh` para não verificar `pynput`
- CORS: restringir a `localhost` em vez de `*`

---

## v2.0 — Experiência Melhorada

> Objectivo: tornar o produto delicioso para uso diário. Aproveitar os dados que já estão a ser capturados mas ainda não são mostrados.

### 2.1 Heatmap de actividade anual — página dedicada

**Complexidade:** Simples | **Impacto:** Médio | **Dependências:** v1.0 completo

O `HeatmapCard` existe no código e os dados `heatmap` já estão no payload da API. Foi removido do layout principal por ser grande. Solução: drawer ou página separada `/history` com o heatmap + sparkline de diversidade histórica.

O `diversity_history` (14 dias) também já está no payload e não está a ser usado visualmente.

---

### 2.2 Records pessoais com celebração

**Complexidade:** Simples | **Impacto:** Médio | **Dependências:** v1.0 completo

Os dados `records` (melhor dia, melhor streak, mais teclas num dia) já estão no payload mas não há UI dedicada. Adicionar um card de recordes com comparação visual: "Hoje: 3.241 palavras — 94% do teu recorde".

---

### 2.3 Top palavras de sempre — expandível com paginação

**Complexidade:** Simples | **Impacto:** Baixo | **Dependências:** v1.0 completo

A API `/api/words` já suporta `offset` + `limit` para paginação, mas a UI (`AllTimeWords`) mostra só top 10 sem "Ver mais". Adicionar botão "Ver mais" que carrega os próximos 10.

---

### 2.4 Settings persistentes — username para cartão de partilha

**Complexidade:** Simples | **Impacto:** Médio | **Dependências:** 1.4

Para o cartão de partilha funcionar bem, o utilizador precisa de configurar o seu nome. Um ficheiro `~/.typestory/settings.json` com `{ "username": "Miguel" }` serve o propósito sem necessidade de base de dados adicional.

---

### 2.5 Filtro de aplicação — ver stats por app activa

**Complexidade:** Complexa | **Impacto:** Alto | **Dependências:** Swift tracker activo

Capturar o nome da app em foco quando cada tecla é pressionada (`NSWorkspace.shared.frontmostApplication`). Guardar na BD. Permitir filtrar no dashboard: "O que escrevi no Slack hoje?" vs "no Xcode?"

Requer alteração ao schema (coluna `app` na tabela keystrokes), migração, e UI de filtro.

---

### 2.6 WPM histórico — sparkline nos últimos 14 dias

**Complexidade:** Simples | **Impacto:** Baixo | **Dependências:** v1.0 completo

Query simples: WPM estimado por dia nos últimos 14 dias. Sparkline SVG no card de WPM. Sem nova infra — só nova query e componente frontend.

---

## v3.0 — Crescimento e Partilha

> Objectivo: tornar o produto viral. Features que fazem alguém recomendar a um amigo.

### 3.1 "TypeStory Wrapped" — relatório mensal/anual

**Complexidade:** Média | **Impacto:** Alto | **Dependências:** 2.x completo

No final de cada mês (ou ano), o utilizador pode gerar um "relatório wrapped" com:
- Total de palavras escritas
- Dia mais produtivo
- Palavra mais usada do mês
- Progresso do streak
- Comparação com mês anterior

Gerado como cartão partilhável (extensão natural de 1.4) mas com layout diferente — mais narrativo, menos dashboard.

---

### 3.2 Galeria de cartões partilhados — templates visuais

**Complexidade:** Média | **Impacto:** Médio | **Dependências:** 1.4

Em vez de um cartão fixo, oferecer 3-4 templates:
- **Minimal** — número grande + top 3 palavras
- **Detail** — com gráfico de hora + streak
- **Personal best** — compara com recorde pessoal

O utilizador escolhe e exporta. Aumenta o incentivo de partilha.

---

### 3.3 Modo de foco — contador live na menu bar com meta diária

**Complexidade:** Simples | **Impacto:** Alto | **Dependências:** 1.3 (menu bar)

O utilizador define uma meta diária (ex: 500 palavras). O ícone da menu bar mostra progresso: `TypeStory 312/500`. Ao atingir a meta, o ícone muda e o popover celebra.

Simples de implementar — só precisa de settings (meta diária) e lógica no menu bar. Mas o impacto no engagement diário é alto.

---

### 3.4 Exportação de dados — CSV/JSON

**Complexidade:** Simples | **Impacto:** Médio | **Dependências:** v1.0 completo

Endpoint `/api/export?format=csv&date=2026-04` que gera CSV com todas as palavras e keystrokes do período. Permite ao utilizador usar os seus próprios dados noutras ferramentas (Obsidian, Notion, scripts Python).

Aumenta a confiança no produto: "os meus dados são meus, posso exportar quando quiser."

---

## Dependências por fase

```
v1.0:  1.1 → 1.2 → 1.3 (menu bar)
       1.4 (cartão) — paralelo a 1.3
       1.5, 1.6 — independentes, qualquer momento

v2.0:  v1.0 completo → qualquer ordem
       2.5 (filtro por app) requer mudança de schema — planear cedo

v3.0:  1.4 (cartão) → 3.1, 3.2
       1.3 (menu bar) → 3.3
       v1.0 → 3.4
```

---

## Matriz de priorização

| Feature | Complexidade | Impacto | Fase |
|---|---|---|---|
| Fix tracker_running() para Swift | Simples | Alto | v1.0 |
| Recuperação tapDisabledByUserInput | Simples | Alto | v1.0 |
| Menu bar app | Média | Alto | v1.0 |
| Cartão de partilha | Média | Alto | v1.0 |
| Fix README / onboarding | Simples | Médio | v1.0 |
| Dead code cleanup | Simples | Baixo | v1.0 |
| Heatmap — página dedicada | Simples | Médio | v2.0 |
| Records com celebração | Simples | Médio | v2.0 |
| Settings com username | Simples | Médio | v2.0 |
| WPM sparkline histórico | Simples | Baixo | v2.0 |
| Top palavras paginação | Simples | Baixo | v2.0 |
| Filtro por app activa | Complexa | Alto | v2.0 |
| Meta diária + foco na menu bar | Simples | Alto | v3.0 |
| TypeStory Wrapped | Média | Alto | v3.0 |
| Galeria de templates | Média | Médio | v3.0 |
| Exportação CSV/JSON | Simples | Médio | v3.0 |
