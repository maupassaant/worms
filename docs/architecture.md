# Architecture

Worms joins deck screening, due diligence and the fund's memory in a single flow: what the team
has seen, decided, passed on, and why. Every figure on screen points to the exact passage of the
document it comes from. Portfolio monitoring maps heterogeneous reports onto the fund's KPIs.
Agents will later prepare follow-ups, answers and documents to reconcile; a person approves.

What works and what is left is in [`progress.md`](progress.md); trade-offs are in
[`decisions.md`](decisions.md).

## Overview

```mermaid
flowchart TB
  Browser["Browser"] --> Next["Next.js 16 · App Router · React 19<br/>server actions · API routes · background jobs"]
  Next --> Ingest["Ingestion<br/>parse · chunk · embed · index"]
  Next --> Analysis["Analysis<br/>versioned prompt + Zod schema"]
  Next --> Team["Teamwork<br/>approvals · exports · comments · opinions"]
  Analysis --> Resolver["Citation check<br/>makeResolver: every quote matched<br/>against the indexed page text"]
  Ingest --> DB[("Postgres + pgvector<br/>(Drizzle; PGlite when no DATABASE_URL)")]
  Resolver --> DB
  Team --> DB
  Analysis --> Model{"Model connector"}
  Model -->|ANTHROPIC_API_KEY set| Claude["Anthropic API"]
  Model -->|no key| Cache["Versioned demo cache<br/>demo/cache"]
```

- **One application.** Next.js serves the interface, server actions, API routes and background
  jobs.
- **Database.** Postgres with pgvector. Without `DATABASE_URL`, an embedded Postgres (PGlite)
  starts in `~/.worms` with the same migrations: `npm run dev` is enough, no Docker needed.
- **Analyses.** Each task is a pair: a versioned prompt in `prompts/` and an output schema in
  `src/lib/schemas.ts`. The model is a connector. With an API key it computes; without one, the
  sample analyses come from a versioned cache (`demo/cache`), and anything outside the sample set
  is indexed and searchable but not analysed. Worms never simulates an answer.
- **Citation check.** The server checks every quote returned by the model against the indexed
  text of the page (`makeResolver`, `src/server/modules/analysis.ts`). A quote that cannot be
  found is shown as "unverified".
- **Human in the loop.** Every export goes through `requireApproval`. If the content changes after
  approval, it must be approved again.
- **Deal isolation.** Every read of a deal goes through `requireDeal` (API) or `loadDeal` (pages).
  A user sees only the deals they are a member of; a deal's discussion is open to the people
  staffed on it.

## Code map

```
src/app/                 screens and API routes
src/components/          design system (ui.tsx) and app components
src/styles/tokens.css    design tokens, single source
src/lib/schemas.ts       output schemas of the analyses (Zod)
src/server/ingest/       PDF, XLSX, DOCX, PPTX parsing; chunking; indexing
src/server/search/       BM25, vectors, fusion
src/server/ai/           model client, prompts, costs, audit
src/server/modules/      analysis, Q&A, memory, questions, teamwork, exports, vehicles
src/server/connectors/   email (IMAP, .eml) and meetings (contract only)
src/server/demo/         demo-mode cache, recording
src/server/fund-config.ts  fund name, language, logo, colours and vehicles (config/fund.json)
prompts/                 versioned prompts, one file per task
config/                  fund configuration and investment thesis
demo/                    sample data: specification, generated files, cache
materials/               your own deals
evals/                   evaluations per module and baseline scores
tests/                   unit and integration tests
artifact/                static tour of the demo (the Netlify site)
```

## How an analysis is produced

1. Documents are read page by page (slides, sheets, pages), split according to their type and
   indexed: BM25 for words, vectors for meaning (local n-gram hashing by default, Voyage
   embeddings when `VOYAGE_API_KEY` is set).
2. For each task, Worms sends the model a prompt written for a venture fund and a schema that
   fixes the shape of the answer.
3. The model cites document, page and passage. The server checks that the passage exists before
   anything is displayed.
4. Each new document produces a new version of the analysis, with its diff and an explanation:
   "the analysis changes because…".

## Data model

| Table | Role |
|---|---|
| `users`, `deal_members` | Accounts by role; a user sees only the deals they are a member of |
| `deals` | Company, logo, round, dealflow stage and date entered, reason and author of a pass, origin, current version |
| `deal_staff` | Who works on the deal (from phase 1); only these people write in its discussion |
| `documents`, `chunks` | Uploaded files, with folder, provenance and quarantine; indexed passages with their vector (pgvector, 512 dimensions) |
| `versions` | A full state of the analysis, frozen at each new document, with its diff and explanation |
| `extractions` | Deal sheet, red flags, questions, summary of the initial analysis |
| `vehicles`, `vehicle_holdings`, `deals.vehicle_key` | The fund's vehicles (seeded from `config/fund.json`), what each invested in a company, the vehicle a deal is proposed to |
| `conversations`, `conversation_members`, `chat_messages` | Internal messaging: general channel, direct messages, groups, mentions, read state |
| `memos` | Memo sections and manual edits |
| `claims`, `external_sources` | Deck claims cross-checked against external sources |
| `qa_messages`, `deep_dives` | Question history; "explore this point" analyses |
| `comments`, `tasks` | Collaboration; a comment on `decision` is an opinion on the decision to take |
| `people`, `company_people`, `person_links` | Memory: people, their companies, who in the team knows them |
| `decisions`, `company_memory`, `notes` | Memory: decisions kept (never overwritten), condition to revisit, follow-up date, tags, notes |
| `questions` | Deal questions: origin, reason, priority, order, recipient, candidate passages, cited answer |
| `approvals` | Human approvals required before any export |
| `portfolio_companies`, `company_events`, `reports`, `column_mappings`, `portfolio_kpis`, `lp_syntheses` | Portfolio monitoring: boards and news, remembered mappings |
| `audit_log`, `ai_calls` | Audit log; cost and latency of every model call |
| `inbound_emails` | Received emails, attachments, proposed deal, decision |
| `jobs`, `settings` | Background jobs; thesis, fund mailbox, fund name |

## Technical risks

| Risk | Answer |
|---|---|
| The model cites an inexact passage | Systematic server check; "unverified" label; measured in the evaluations |
| No API key on demo day | Demo mode on a versioned cache; the demo path is tested end to end without a key |
| No Docker on the demo machine | Embedded PGlite database: `npm run dev` or `npm start` is enough |
| Reports in unexpected formats | Generic "label → value" reading, proposed mapping, human validation, remembered mapping |
| Lexical search misses distant wording | Optional Voyage semantic vectors; model re-ranking when connected |
| Stale cache after editing sample documents | `tests/cache.test.ts` re-checks fingerprints and citations |

## Libraries

| Need | Choice | Why |
|---|---|---|
| Application | Next.js 16, React 19, TypeScript | Interface and server in one project |
| Styling | Tailwind 4 wired to `tokens.css` | CSS tokens are the source; Tailwind adds no value of its own |
| Accessible components | Radix (dialogs, menus), cmdk (command palette) | Focus, keyboard and screen readers handled |
| Database | Drizzle, `pg`, PGlite + pgvector | Same schema and migrations on real and embedded Postgres |
| Model | `@anthropic-ai/sdk`, Zod | Structured outputs validated against a schema |
| Document parsing | unpdf (PDF), exceljs (XLSX), mammoth (DOCX), jszip (PPTX) | Pure JavaScript, no system binaries |
| Exports | docx, pdfkit | Editable DOCX for the team, PDF for distribution |
| Tests | Vitest, Playwright | Unit and integration tests; the demo path in a real browser |
