# Progress

What works, what is left. Phases 0 to 54 (the first build, November 2026) are logged in French in
[`history/progress-fr.md`](history/progress-fr.md). Trade-offs are in
[`decisions.md`](decisions.md).

## State

- **Works without a key:** dealflow, inbox, deal preview with sourced figures and red flags,
  cross-check, questions and Q&A on the data room, memo with evidence check and approved export,
  versions, team discussion, portfolio monitoring, fund memory, vehicles and thesis, settings and
  activity log, English and French interface.
- **Works with a key, tested against a fake server only:** live analysis of new documents, live
  Q&A, model re-ranking.
- **Not done:** live evaluation with a real model, OAuth for Gmail and Outlook, a meeting-notes
  provider, OCR, agents. See the [roadmap](roadmap.md).

## Phase 55 — Open-source release

- **Asked.** Make Worms a project for any venture fund, with no tie to the fund it was first
  built for: neutral identity, a theme per fund, English documentation, the files of a serious
  open-source project, continuous integration.
- **Done.**
  - The former fund's name, vehicles, colours and internal roadmap are gone from `main`; the
    sample fund is "Example Capital" with two fictional vehicles.
  - Neutral graphite brand accent in light and dark themes; logo files regenerated in one colour.
  - `config/fund.json` sets name, default language, logo, brand colours and starting vehicles,
    validated at start-up, with a JSON Schema and a fictional example (Acme Ventures). Brand
    colours apply on screen, in the static tour and in the exports (D106, D107).
  - English is the default language of the demo; at sign-in, the device language and the profile
    language are reconciled (D108).
  - Documentation rewritten in British English under `docs/`; French build logs archived (D109).
  - README with a demo GIF, screenshots produced by `npm run media`, an architecture diagram and
    the evaluation results in demo mode, stated as such.
  - MIT licence, `SECURITY.md`, `CONTRIBUTING.md`; GitHub Actions run `npm run check`, gitleaks,
    `npm run smoke` on a fresh database and `docker compose up` on every push (D110).
- **Checked.** `npm run check` passes (138 tests, evaluations at baseline, translations complete,
  secret scan clean); `npm run smoke` passes on a fresh database without a key (108 checks);
  gitleaks finds nothing in the history of any branch.
- **Fixed on the way.** The Docker image no longer built: the Dockerfile still copied a folder
  removed in D74. The new CI job found it; `docker compose up` now passes in CI.
- **Left.** Live evaluation with an API key. The SFDR Article 9 impact grid removed in D74 is not
  restored.
