const pt = {
  // App
  loading: "A carregar…",
  "error.offline": "Sem ligação ao servidor — a tentar reconectar…",
  "empty.title": "Sem atividade",
  "empty.descToday": "Ainda sem registos para hoje.",
  "empty.descPast": "Sem atividade registada neste dia.",
  "empty.startTracker": "Iniciar tracker",

  // Header
  "header.trackerActive": "Tracker activo",
  "header.trackerInactive": "Tracker inactivo",
  "header.trackerStop": "Parar tracker",
  "header.trackerStart": "Iniciar tracker",
  "header.stop": "Parar",
  "header.start": "Iniciar",
  "header.prevDay": "Dia anterior",
  "header.nextDay": "Próximo dia",
  "header.today": "Hoje",
  "header.about": "Sobre",
  "header.moreOptions": "Mais opções",
  "header.resetDay": "Zerar dia {date}",
  "header.resetDayToday": "Zerar dia de hoje",
  "header.resetAll": "Zerar todos os dados",
  "header.resetDayTitle": "Zerar dia {date}?",
  "header.resetDayDesc": "Os dados deste dia serão apagados permanentemente.",
  "header.resetAllTitle": "Zerar todos os dados?",
  "header.resetAllDesc": "Todo o histórico será apagado permanentemente. Escreve {word} para confirmar.",
  "header.cancel": "Cancelar",
  "header.confirmResetDay": "Zerar dia",
  "header.confirmResetAll": "Zerar tudo",
  "header.confirmWord": "ZERAR",
  "header.lightMode": "Modo claro",
  "header.darkMode": "Modo escuro",

  // StatsGrid
  "stats.totalToday": "Total hoje",
  "stats.weekTotal": "{n} esta semana",
  "stats.totalTooltip": "Total de teclas registadas hoje",
  "stats.streak": "Streak",
  "stats.streakSub": "melhor: {n} dias",
  "stats.streakTooltip": "Dias consecutivos com atividade registada",
  "stats.speed": "Velocidade",
  "stats.speedSub": "palavras por minuto",
  "stats.speedTooltip": "Estimativa baseada no total de teclas",
  "stats.backspace": "Correções",
  "stats.backspaceSub": "recorde: {n} teclas",
  "stats.backspaceTooltip": "Percentagem de correções sobre o total de teclas",

  // WordsCard
  "words.title": "Palavras — {date}",
  "words.empty": "Ainda sem dados para este dia.",
  "words.delete": "Apagar \"{word}\"",

  // KeysCard
  "keys.title": "Top teclas",
  "keys.tabKeys": "Teclas",
  "keys.tabShortcuts": "Atalhos",
  "keys.empty": "Ainda sem dados para mostrar.",

  // ActivityCard
  "activity.title": "Actividade por hora",
  "activity.peak": "pico às {h}h",
  "activity.hour": "{h}h",
  "activity.total": "{n} teclas no total",

  // HeatmapCard
  "heatmap.title": "Calendário — {year}",
  "heatmap.legendLess": "Menos",
  "heatmap.legendMore": "Mais",
  "heatmap.legendOld": "← Jan",
  "heatmap.legendNow": "hoje →",
  "heatmap.noActivity": "sem atividade",
  "heatmap.keys": "{n} teclas",
  "heatmap.scale0": "sem atividade",
  "heatmap.scale1": "1–4 teclas",
  "heatmap.scale2": "5–14 teclas",
  "heatmap.scale3": "15–29 teclas",
  "heatmap.scale4": "30+ teclas",
  "heatmap.dayMon": "Seg",
  "heatmap.dayWed": "Qua",
  "heatmap.dayFri": "Sex",
  "heatmap.days": "Seg,Ter,Qua,Qui,Sex,Sáb,Dom",
  "heatmap.months": "Jan,Fev,Mar,Abr,Mai,Jun,Jul,Ago,Set,Out,Nov,Dez",

  // AllTimeWords
  "alltime.title": "Top palavras — de sempre",
  "alltime.empty": "Ainda sem dados para mostrar.",
  "alltime.delete": "Apagar \"{word}\"",

  // DiversityCard
  "diversity.title": "Vocabulário",
  "diversity.empty": "Ainda sem dados para este dia.",
  "diversity.avg": "média: {n}%",
  "diversity.tooltip": "Percentagem de palavras únicas no total escrito",
  "diversity.unique": "{n} únicas",
  "diversity.total": "{n} no total",
  "diversity.uniqueLabel": "únicas",
  "diversity.aboveAvg": "+{n} p.p. acima da média",
  "diversity.belowAvg": "−{n} p.p. abaixo da média",
  "diversity.onAvg": "na média histórica",
  "diversity.avgTooltip": "Média do % de palavras únicas em todos os dias anteriores",

  // NewWordsCard
  "newwords.title": "Hoje",
  "newwords.tabNew": "Novas",
  "newwords.tabHighlight": "Em destaque",
  "newwords.emptyNew": "Ainda sem palavras novas hoje.",
  "newwords.emptyHighlight": "Ainda sem destaques para hoje.",
  "newwords.newPillTooltip": "Palavra escrita hoje pela primeira vez",
  "newwords.ratioTooltip": "{n}× acima da média histórica",

  // Sobre
  "sobre.subtitle": "O teu diário de teclado",
  "sobre.whatTitle": "O que é?",
  "sobre.whatBody": "O TypeStory regista silenciosamente as tuas teclas em segundo plano e transforma-as em estatísticas diárias — palavras mais escritas, teclas mais usadas, atalhos, atividade por hora e diversidade vocabular.",
  "sobre.howTitle": "Como funciona?",
  "sobre.howBody": "Um agente local corre no teu sistema e escuta os eventos de teclado. Os dados ficam guardados localmente — nada é enviado para nenhum servidor externo.",
  "sobre.shortcutsTitle": "Atalhos úteis",
  "sobre.shortcutNav": "Navegar entre dias",
  "sobre.shortcutTracker": "Iniciar / parar tracker",
  "sobre.back": "Voltar",
}

export default pt
export type Dict = typeof pt
