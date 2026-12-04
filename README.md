# Worms

[![CI](https://github.com/maupassaant/worms/actions/workflows/ci.yml/badge.svg)](https://github.com/maupassaant/worms/actions/workflows/ci.yml)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-lightgrey.svg)](LICENSE)
[![Live demo](https://img.shields.io/badge/demo-worms--demo.netlify.app-lightgrey.svg)](https://worms-demo.netlify.app)

**Worms is an open-source AI workspace for venture capital teams that takes a deal from the
deck to the investment committee, with every figure linked to the passage it comes from.**

![Worms: from the dealflow to a red flag and its verified source](docs/images/demo.gif)

[Live demo](https://worms-demo.netlify.app) (static tour, no installation, fictional data) ·
[Five-minute demo script](docs/demo.md) · [Architecture](docs/architecture.md) ·
[Configure it for your fund](docs/configuration.md)

## Run it

```bash
docker compose up
```

Then open http://localhost:3000. No key is needed: without `ANTHROPIC_API_KEY`, Worms starts in
**demo mode** and serves precomputed analyses of the sample deals. The password of every demo
account is `worms-demo` (pre-filled on the sign-in screen).

Without Docker (Node 20.9 or later), with an embedded Postgres:

```bash
npm install
```

```bash
npm run dev
```

The database is created, migrated and seeded on first start.

To connect a model, copy `.env.example` to `.env` and set `ANTHROPIC_API_KEY`; new documents are
then analysed live. With Docker: `ANTHROPIC_API_KEY=… docker compose up`.

## What sets it apart

- **Figures linked to their source, and checked.** The model must cite document, page and
  passage. Before anything is shown, the server looks for the passage in the indexed page text;
  a quote that is not found word for word is labelled *unverified*. One click opens the document
  on the highlighted passage.
- **Evaluations that block a regression.** Each module has scores in
  [`evals/baseline.json`](evals/baseline.json). `npm run evals` fails if a score drops, and it
  runs in CI on every push. Prompts are versioned files in [`prompts/`](prompts).
- **Human approval before every export.** A memo, a CSV or an Excel export leaves Worms only after
  a person approves it, checked on the server. If the content changes, it must be approved again.
- **Deal isolation.** A user sees only the deals they are a member of; the API answers 404 to
  anyone else. A deal's discussion is reserved for the people staffed on it.
- **It abstains rather than invents.** Asked something the data room does not answer, Worms says
  so and names the document to request. Without a model it returns passages, never a simulated
  answer.
- **A person decides.** No overall AI score or verdict on a deal: the team writes its opinions,
  the committee decides.
- **Your fund, your colours.** Name, logo, brand colours, default language and vehicles sit in
  one file, [`config/fund.json`](config/fund.json). See the [Acme Ventures
  example](config/examples/acme-ventures.json).

| Deal preview | Source of a red flag |
|---|---|
| ![Deal preview](docs/images/deal.png) | ![Verified source](docs/images/source.png) |
| **Dealflow** | **Dark theme** |
| ![Dealflow](docs/images/dealflow.png) | ![Dark theme](docs/images/deal-dark.png) |

## What it does

| Module | In one sentence |
|---|---|
| Today | My priorities (tasks, follow-ups, emails, memos, alerts) and a search across deals, decks, people and pages |
| Inbox | Each email is typed (deck, document for a deal, report, returning passed company, introduction) and Worms proposes the next step |
| Dealflow | Deals by stage, drag and drop; a received deck is passed (reason kept) or continued |
| Preview | Deal sheet, key figures with sources, red flags, "already seen by the fund", the team's opinions |
| Cross-check | Deck claims against external sources: confirmed, contradicted, not verifiable |
| Questions | Questions from the analysis with reason and priority, several in one message to the founder, a cited answer archives a question; free questions on the data room |
| Memo | Ten sections opening with risks, every figure sourced, an evidence check per section, DOCX and PDF export after approval |
| Versions | Each new document recomputes the analysis and explains the change |
| Portfolio | Heterogeneous reports mapped to one schema, remembered mappings, variance alerts, LP summary |
| Memory | Companies and people that outlive deals: decisions, conditions to revisit, follow-ups, notes, relationship map, approved export |
| Fund | Vehicles (main, parallel, co-investment SPV), thesis as a questionnaire, team and decision rights |
| Settings | Profile, notifications, connectors (fund mailbox over IMAP, model), activity log |
| Language | Interface, sample analyses and exports in English or French; quoted passages stay in their language |

## Architecture

```mermaid
flowchart LR
  subgraph App["Next.js 16 · React 19 · TypeScript"]
    UI["Screens and server actions"] --> Mods["Modules<br/>analysis · Q&A · memo · memory<br/>portfolio · exports"]
    Mods --> Check["Citation check<br/>(makeResolver)"]
    Mods --> Approve["Approval gate<br/>(requireApproval)"]
    UI --> Scope["Deal isolation<br/>(requireDeal)"]
  end
  Docs["Decks and data rooms<br/>PDF · XLSX · DOCX · PPTX<br/>email (IMAP, .eml)"] --> Ingest["Ingestion<br/>parse · chunk · index"]
  Ingest --> DB[("Postgres + pgvector<br/>PGlite when no DATABASE_URL")]
  Mods --> Search["Hybrid search<br/>BM25 + vectors"] --> DB
  Mods --> Prompts["Versioned prompts<br/>+ Zod schemas"]
  Prompts --> Model{"Model connector"}
  Model -->|key set| Claude["Anthropic API"]
  Model -->|no key| Cache["Demo cache"]
  Evals["Evaluations<br/>block a lower score"] -.-> Mods
```

Details, data model and trade-offs: [`docs/architecture.md`](docs/architecture.md),
[`docs/decisions.md`](docs/decisions.md).

## Evaluation results

`npm run evals` on the sample deal, **in demo mode, without a model**. No API key was available
when these results were produced, so the model itself has not been evaluated yet: the sample
analyses were written by hand and are checked by program. These figures measure the pipeline
(citation checking, traceability, abstention, retrieval, mapping), not the quality of a model's
answers. A live run (`npm run evals -- --live`, with `ANTHROPIC_API_KEY`) replays the Q&A through
the model on the same questions; it is the first item of the [roadmap](docs/roadmap.md).

**Components that use no model** (measured as they run in production):

| Module | Metric | Result | Target |
|---|---|---|---|
| Q&A | Hybrid search: expected passage in the top 6 | 100% (29 of 29 questions) | 85% |
| Q&A | Extractive mode: abstains on unanswerable questions | 75% (indicative) | — |
| Portfolio | Report labels mapped correctly by rules | 100% (16 of 16 rows) | 90% |
| Portfolio | New report of an already mapped company imported without intervention | 100% (1 of 1) | 100% |

**Checks on the precomputed sample analyses** (hand-written, then verified by program):

| Module | Metric | Result | Target |
|---|---|---|---|
| Traceability | Citations found word for word in the documents | 100% (81 citations) | 100% |
| Screening | Deal-sheet fields filled correctly | 100% (20 of 20) | 90% |
| Screening | Numeric fields backed by a verified source | 100% (14 fields) | 100% |
| Screening | Red flags of the trap deal detected and sourced | 100% (6) | 100% |
| Memo | Numeric blocks traced to a source | 100% (19 blocks) | 100% |
| Memo | Risk section not empty | 100% | 100% |
| Q&A | Answers correct and sourced | 100% (33 of 33) | 85% |
| Q&A | Unanswerable questions: no invented answer | 100% (4 of 4) | 100% |

The test suite has 138 tests (unit and integration, including the live path against a fake model
server); the browser smoke run makes 108 checks along the demo path, on a fresh database and
without a key.

## Configure it for your fund

```bash
WORMS_FUND_CONFIG=config/examples/acme-ventures.json npm run dev
```

Everything is in one documented file; editors validate it through its JSON Schema. See
[`docs/configuration.md`](docs/configuration.md). Your own decks and data rooms go in
`materials/` ([guide](materials/README.md)); the fund mailbox connects over IMAP
(`WORMS_IMAP_*` in [`.env.example`](.env.example)).

## Commands

| Command | Effect |
|---|---|
| `npm run dev` | Development server |
| `npm run build`, then `npm start` | Production server |
| `npm test` | Unit and integration tests |
| `npm run evals` | Scores per module, compared with `evals/baseline.json`; fails if one drops |
| `npm run smoke` | The demo path in a browser (server running, fresh database) |
| `npm run check` | Types, tests, evaluations, translations, secret scan |
| `npm run reset` | Empties the embedded database and uploaded files |
| `npm run materials` | Ingests `materials/` |
| `npm run demo:build` | Regenerates the sample data and its cache, citations checked |
| `npm run demo:record` | Freezes analyses computed by the model into the cache |
| `npm run artifact` | Builds the static tour (the Netlify site) into `artifact/dist/` |
| `npm run media` | Regenerates the images of this README from the running app |

## Known limits

- **The model has not been evaluated live yet** (see above). The live path is tested against a
  fake server.
- **One full sample deal** (Oriel Carbon); the other sample companies have a deck or a profile.
- **Without a model**, an unknown document is indexed and searchable but not analysed, and free
  Q&A returns passages, not written answers.
- **Search is mostly lexical by default.** For distant wording, set `VOYAGE_API_KEY` or connect a
  model (re-ranking).
- **IMAP polling has not been tested against a real mailbox**; email handling is tested on `.eml`
  files. OAuth for Gmail and Outlook is not done.
- **Meetings**: notes are entered by hand; no provider is connected.
- **Scanned PDFs**: no OCR; only a connected model reads them, as images.
- **Single server**: background jobs run in the application process.
- **The SFDR Article 9 impact grid was removed** during the build (decision D74); portfolio impact
  KPIs and covenants remain.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md). All data in this
repository is fictional or public.

## Licence

[MIT](LICENSE).
