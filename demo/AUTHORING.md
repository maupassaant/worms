# Writing a fictional company for the Worms demo

One company is one file, `demo/companies/<slug>.ts`, whose default export is a `CompanySpec`
(types in `demo/types.ts`). The full model to follow is `demo/companies/oriel.ts`.

The file holds the company's documents (their content) and the precomputed AI outputs
(screening, memo, Q&A, verification). `npx tsx demo/build/build.ts <slug>` generates the files,
reads them back and checks every citation. The work is done when the command prints `✓ <slug>`
without errors.

The sample documents are written in French, the source language of the interface. Their analyses
are translated for the English interface in `src/i18n/en-demo.json` (run `npm run i18n` after
`npm run demo:build`); a quoted passage is never translated.

## Ground rules

- Everything is fictional: company, founders, customers, investors, advisers, standards, media.
  Use no real company, fund or person name. Real regulations (CSRD, SFDR, EU taxonomy, RE2020…)
  may be cited, without making them say what they do not say.
- Dates: today is 18 November 2026. Last closed quarter: Q3 2026 (30 September 2026).
- Tone of an investment professional: factual, with figures, short sentences. No empty adjectives
  ("innovative", "unique", "leader"), no emoji, no em dash as an aside in the AI outputs. Decks may
  keep the sales tone of a real deck.
- Consistent figures: one indicator has the same value everywhere, except for a deliberate
  inconsistency flagged as a red flag. Check growth rates, shares and multiples by hand.
- Every deal has reservations: at least three red flags, even for a good company (customer
  concentration, sales cycle, regulatory dependency, missing metric…).
- A value absent from the documents stays empty (`value: ""`) with a `detail` that says so.
  Invent nothing.

## Documents

| format | rendered as | cited "page" |
|---|---|---|
| `slides-pdf` | 16:9 PDF deck | slide |
| `report-pdf` | A4 PDF report | page |
| `xlsx` | workbook | sheet |
| `docx` | Word document | whole document (page 1) |
| `pptx` | presentation | slide |

- Deck: 12 to 14 slides, exactly one of them with `chart.asImage: true` (chart as an image).
- Data room: 7 to 9 documents besides the deck and reports, in mixed formats (at least two
  `xlsx`, one `docx`, one `pptx`, the rest `report-pdf`). Numbered file names (`02_…`, `03_…`).
- Reports: four quarters, `category: "reporting"`, `period` among `2025-T4`, `2026-T1`,
  `2026-T2`, `2026-T3`.
- PDF tables: keep first-column labels short (under 30 characters), otherwise they wrap and can no
  longer be cited.
- In an `xlsx`, numbers are numbers (`11600000`, `79`, `28.5`), never strings. In a PDF, DOCX or
  PPTX table, write values as text with their unit (`"9,1 M€"`, `"72 %"`).

## Citations

A citation is `{ doc: "<key>", quote: "<passage, word for word>" }`. The page is found
automatically.

- The passage must exist verbatim in the document (case, accents and punctuation included;
  spaces and line breaks are tolerated). 25 words at most, within a single paragraph or line.
- Table row (all formats): cells separated by ` | `. In an `xlsx`, numbers are written with
  space thousands separators and a decimal comma:
  `"ARR abonnements SaaS (fin de période) | 8 300 000 | 9 100 000"`,
  `"Clémence Aubrac | 2 850 000 | 28,5"`. The start of a row may be cited.
- Key figures on a slide (`stats`): the value and its label are on two different lines; cite the
  label (`"ARR à fin septembre 2026"`), never value and label together.
- Chart as an image: `{ doc, page: <slide number>, quote: "", visual: true }`.
- To see the exact text as the parser reads it: `npx tsx demo/build/build.ts <slug> --dump`.
- Every filled deal-sheet field, every criterion and every memo block that contains a figure must
  have at least one citation. Regulatory references ("Article 9", "activité 8.2") do not count as
  figures; a recommendation block without numeric data may therefore go without a source.

## Expected AI outputs

- `variants`: one variant per state of the analysis. Unless told otherwise, a single `v1` variant
  whose `requires` lists the deck and the main data-room documents.
  - `screening`: `one_liner`, `verdict` (3 sentences), the 16 `fiche` fields, the 6 criteria,
    3 to 7 red flags, exactly 10 questions.
  - `memo`: the 11 sections (`risks` gets the most care), 2 to 6 blocks each.
  - `impact` and `contradictor`: legacy fields. They are still accepted and kept in the cache, but
    the application no longer reads them.
- `qa`: 6 questions, 5 of them answerable (sources required, `must_include` = 1 or 2 exact
  fragments of the answer) and 1 not answerable from the data room (`answerable: false`, no
  source; the answer says the information is missing and what to request). Ids `<slug>-q1`…
- `externalSources` and `claims`: 5 to 7 deck claims cross-checked against fictional external
  sources (registry, press, report, open database). Mix `confirmee`, `contredite` (only if the
  case warrants it) and `non_verifiable`. The `excerpt` must exist verbatim in the source `body`.
- `deepDives`: 2 in-depth analyses, targets `flag:<id>` or `memo:<section key>`.
- `team`: 3 or 4 comments, 3 or 4 tasks.

## Portfolio companies (`portfolio`)

Quarterly reports feed portfolio monitoring. They should differ from one company to another
(labels, units, format) while staying readable by the importer:

- Each report holds a "label → value" table for its quarter:
  - vertical `xlsx`: `["Indicateur", "Réalisé", "Budget"]`, then one row per indicator;
  - horizontal `xlsx`: a header of quarters (`"T4 2025"`, `"T1 2026"`…); the importer takes the
    quarter's column;
  - `report-pdf` table: values as text with their unit (`"12,8 M€"`, `"410 k€"`, `"71 %"`,
    `"118 ETP"`).
- The unit must be readable: in the value (`"12,8 M€"`) or in the label (`"ARR (k€)"`,
  `"Trésorerie (M€)"`, `"Marge brute (%)"`, `"ARR (euros)"`).
- Normalised KPI keys: `arr`, `revenue` (quarter revenue), `gross_margin_pct`, `ebitda` (quarter),
  `cash`, `burn` (average monthly), `headcount`, `customers`, `nrr_pct`, `impact_primary` (the
  company's main impact KPI), `ghg_scope12`, `women_mgmt_pct`, `accident_rate`. Each report covers
  at least 8, including `impact_primary`.
- `portfolio.expected`: for each quarter, the expected normalised value of each KPI present
  (whole euros for amounts, a plain number for percentages). This is the ground truth of the
  evaluation.
- `portfolio.plan`: the business plan by quarter for `arr`, `cash`, `ebitda`, `impact_primary`.
- `portfolio.covenants`: 2 impact commitments (e.g. `impact_primary >= threshold`,
  `women_mgmt_pct >= 30`).
- `portfolio.lpSynthesis`: 4 to 6 blocks sourced on the reports, for the last quarter (Q3 2026).
- The `2026-T3` report carries `inbox: true` (it is dropped live during the demo).

## Checks

```bash
npx tsx demo/build/build.ts <slug>          # must print ✓
npx tsx demo/build/build.ts <slug> --dump   # text of each document, as the parser reads it
npx tsc --noEmit -p . 2>&1 | grep "demo/companies/<slug>"   # no output expected
```

## Logo

One logo per company, drawn for the demo: `demo/logos/<slug of the name>.svg`, square (viewBox
64 × 64), transparent background, legible in light and dark themes. The seed stores it.
