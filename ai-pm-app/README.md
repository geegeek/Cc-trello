# AI Project Manager

Sistema di project management intelligente guidato da AI. Un assistente operativo che aiuta a gestire progetti in modo continuativo, tracciando contesto, task e stato di avanzamento.

## Stack

- **Frontend**: Next.js 16 (App Router) + TypeScript + Tailwind CSS
- **Backend**: Next.js API Routes (fullstack monorepo)
- **Database**: PostgreSQL via Prisma 7 (Prisma Postgres locale)
- **AI**: Claude API (Anthropic SDK) — `claude-sonnet-4-6`
- **Auth**: NextAuth v5 (JWT)
- **Drag & Drop**: @dnd-kit
- **State**: TanStack Query

## Funzionalità MVP

- ✅ Autenticazione (registrazione + login)
- ✅ Creazione e gestione macroprogetti
- ✅ Board Kanban con drag & drop
- ✅ Creazione task manuale
- ✅ Input testuale con analisi AI
- ✅ Input vocale con trascrizione (Web Speech API)
- ✅ Analisi AI degli aggiornamenti (Claude API)
- ✅ Pannello Suggerimenti AI con separazione sensibili/non sensibili
- ✅ Approvazione/rifiuto espliciti dei suggerimenti
- ✅ Audit trail completo per ogni task
- ✅ Soft delete obbligatorio (nessuna cancellazione irreversibile)
- ✅ Storico aggiornamenti con analisi AI

## Principio fondamentale: AI propone, utente approva

Le azioni sensibili (completare, archiviare, cancellare, rinominare) richiedono sempre conferma esplicita. L'AI non modifica mai lo stato in modo distruttivo automaticamente.

## Setup

### 1. Variabili d'ambiente

Crea `.env.local`:

```env
AUTH_SECRET=<openssl rand -hex 32>
ANTHROPIC_API_KEY=sk-ant-...
```

### 2. Database

```bash
# Avvia il server Prisma locale (mantieni attivo)
npx prisma dev

# In un altro terminale
npx prisma db push
npx prisma generate
```

### 3. Avvio

```bash
npm install
npm run dev
```

Apri http://localhost:3000

## Struttura

```
src/
├── app/
│   ├── api/              # Route handlers
│   │   ├── auth/         # NextAuth + registrazione
│   │   ├── projects/     # Progetti, colonne, task, eventi, suggerimenti
│   │   ├── tasks/        # Task singolo e storico
│   │   └── suggestions/  # Revisione suggerimenti AI
│   ├── login/
│   ├── register/
│   └── projects/         # Dashboard e board
├── components/
│   ├── board/            # KanbanBoard, Column, TaskCard, TaskDetailModal
│   ├── suggestions/      # SuggestionsPanel
│   └── EventInputPanel   # Input testo/voce + analisi AI
├── lib/
│   ├── prisma.ts         # Client Prisma singleton
│   ├── auth.ts           # NextAuth config
│   └── ai.ts             # Claude API + logica suggerimenti
└── types/
```

## Schema dati

| Entità | Scopo |
|---|---|
| User | Autenticazione |
| Project | Macroprogetto |
| BoardColumn | Colonne Kanban |
| Task | Task con soft delete e badge AI |
| TaskHistory | Audit trail completo |
| EventLog | Aggiornamenti testuali/vocali |
| AISuggestion | Suggerimenti AI (pending/approved/rejected) |

## Flusso AI

1. Utente inserisce aggiornamento (testo o voce)
2. Testo + contesto progetto → Claude API
3. Claude restituisce suggerimenti JSON strutturati
4. Suggerimenti salvati come `AISuggestion` con `status: PENDING`
5. Pannello "Suggerimenti AI" mostra le proposte divise per sensibilità
6. Azioni **sensibili** richiedono conferma esplicita
7. Ogni azione approvata viene loggata nel `TaskHistory`
