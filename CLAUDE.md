# Worms — repository conventions

AI tool for a venture investment team: screening, due diligence, portfolio monitoring, fund
memory, agents to come. Next.js 16, TypeScript, Postgres + pgvector. Open source, for any fund.

## Commands

- `npm run dev`: development server (embedded database, no key required).
- `npm run check`: types, tests, evaluations, translations, secret scan. Run before every commit.
- `npm run smoke`: the demo path in a browser (server running, fresh database via `npm run reset`).
- `npm run demo:build`: regenerates the sample data and its cache. Fails if a citation is not found.
- `npm run db:generate`: new migration after a change to `src/server/db/schema.ts`.

## Product rules, never to be bypassed

1. **Traceability.** Every claim from an analysis carries its sources (document, page, passage).
   Sources always go through `makeResolver` (`src/server/modules/analysis.ts`), which checks them
   against the indexed text. Without a source: "unverified".
2. **Human in the loop.** Every export goes through `requireApproval`. Never add an export route
   that does not call it.
3. **Isolation.** Every read of a deal goes through `requireDeal` (API) or `loadDeal` (pages).
   A deal's discussion goes through `postMessage` (`src/server/modules/dealflow.ts`): reserved for
   staffed people, closed before phase 1.
4. **Secrets.** Only in environment variables. `.env.example` documents each one.
5. **Data.** Fictional or public. Nothing confidential in `demo/` or `materials/`. No real fund's
   name, colours or logo on `main`: a real fund theme lives outside the repository and is loaded
   with `WORMS_FUND_CONFIG`.
6. **Nothing invented.** Without a connected model, Worms returns passages or abstains; it does
   not simulate an answer. No figure in the documentation that was not measured.
7. **A person decides.** No overall AI score or opinion on a deal. A future agent prepares, a
   person approves; nothing goes out on its own.

## Conventions

- Language. Documentation, commit messages and code identifiers are in **English** (British
  spelling). The interface is bilingual: French is the source language in the code, English the
  default at runtime (`locale` in `config/fund.json`). New or changed interface text: run
  `npm run i18n`, then add its translation to `src/i18n/en.json` (otherwise `npm run check`
  fails). A sentence with a variable plural is written as one template
  (`${n} pièce${n > 1 ? "s" : ""} jointe…`), not as JSX fragments. Entered or imported content is
  never translated; an area that must never be translated carries `translate="no"`. The sample
  analyses have their translation in `src/i18n/en-demo.json` (after `npm run demo:build`, run
  `npm run i18n` again); a quoted passage is never translated.
- Tone of text: factual, short sentences, no empty adjectives, no emoji.
- Colours, radii, shadows, durations: only through `src/styles/tokens.css`. `--brand` (brand
  accent, neutral graphite by default, set per fund in `config/fund.json`): identity and finish
  (logo, rules, main action, active marker, hovers), never meaning. `--green`: meaning only,
  approved, verified, positive impact, focus.
- The fund's name, language, logo, colours and starting vehicles are read from `config/fund.json`
  through `src/server/fund-config.ts`, never hard-coded. See `docs/configuration.md`.
- A screen shows what matters; detail folds (`Fold`, `details.fold`). Sources go through
  `<Sources>`: visible when the parent element marked `data-src` is hovered, always visible in an
  opened `show-src` block. Do not bring back permanent badges.
- Funnel: a received deck shows the preview and the documents, nothing else. What is added at a
  stage is declared in `DealTabs` (`src/components/app/deal-nav.tsx`), never hard-coded in a page.
- No instructions on screen: no sentence such as "expand", "hover", "click to". A title names, a
  figure informs; a secondary detail goes in a tooltip (`title`).
- Curves: `smoothPath` (`src/lib/curve.ts`), never straight segments nor decorative waves. No
  decorative illustration: identity rests on the logo (the worm with antennae) and typography.
- An analysis = a prompt in `prompts/<task>.md` (with its version) and a Zod schema in
  `src/lib/schemas.ts`. Changing a prompt: bump its version, run `npm run evals`. A lower score
  blocks.
- Errors shown to the user are `UserError`s, written to be read.
- Working data lives in `~/.worms`, never in the project (the dev server would reload in a loop).

## Definition of done

- `npm run check` passes.
- `npm run smoke` passes on a fresh database, without an API key.
- Every new screen has its empty, loading and error states, and reads well in the dark theme.
- `docs/progress.md` and, if a trade-off was made, `docs/decisions.md` are up to date.

## Where to look

`docs/architecture.md` architecture and data model · `docs/decisions.md` trade-offs ·
`docs/design.md` visual language · `docs/configuration.md` fund configuration ·
`demo/AUTHORING.md` writing sample data · `materials/README.md` bringing your own deals ·
`src/server/connectors/` email and meetings · `docs/history/` French build logs (archive).
