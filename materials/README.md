# Your materials

Put your own deals here: pitch decks and data rooms, one folder per company.

```
materials/
  my-company/
    deal.json                 (optional)
    Deck_Series_B.pdf         the deck: its name contains "deck" or "pitch"
    dataroom/…                PDF, XLSX, DOCX, PPTX, any sub-folders
    inbox/…                   files kept aside, to drop live during a demo
```

Then:

```bash
npm run materials        # ingests new files and runs the analysis if a model is connected
npm run demo:record      # freezes the analyses in demo/cache: the demo then runs without a key
```

On the very first start (empty database), the import runs on its own.

- **Without a model**: documents are indexed, browsable and searchable (search and sourced
  passages). Written analyses wait for the connector.
- **With `ANTHROPIC_API_KEY`**: screening, summary, memo and external cross-check are computed.

`deal.json`, every field optional:

```json
{
  "name": "My Company",
  "tagline": "What it does, for whom",
  "theme": "industrie",
  "city": "Lyon", "country": "France", "foundedYear": 2018,
  "website": "https://…",
  "stage": "phase1",
  "round": { "name": "Series B", "amountMEUR": 25, "preMoneyMEUR": 90 },
  "notes": "Free notes from the team, passed to the model.",
  "portfolio": { "investedAt": "2025-06-12", "ticketMEUR": 12, "ownershipPct": 10, "vehicle": "impact-1" }
}
```

`theme` values: the sector keys in `src/lib/thesis.ts` (`THEMES`), for example `industrie`,
`construction`, `agrifood`, `environnement`, `sante`.
`stage` values: `screening` (deck received), `phase1`, `phase2`, `dd`, `portfolio`, `passed`.
With `portfolio`, the company joins the portfolio of the given vehicle (`vehicle`, a vehicle key
from `config/fund.json`; by default the first active vehicle).

**Reminder**: public or fictional data only. No confidential document from a fund or from a
company in the dealflow. This folder is tracked by Git: whatever you put here leaves with the
repository.
