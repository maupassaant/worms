# Contributing

Thank you for helping. Worms is a tool for investment teams, so two things come first: every
claim keeps its source, and a person approves anything that leaves the tool.

## Set up

```bash
npm install
```

```bash
npm run dev
```

No API key or Docker is needed: an embedded Postgres starts in `~/.worms` and the sample data
loads on first start.

## Before you open a pull request

```bash
npm run check
```

```bash
npm run reset && npm run build && npm start
```

Then, in another terminal:

```bash
npm run smoke
```

`check` runs types, tests, evaluations, translations and the secret scan; `smoke` walks the demo
path in a browser. Both run in CI and must pass.

## Rules

The product rules in [`CLAUDE.md`](CLAUDE.md) apply to every change. In short:

- Sources go through `makeResolver`; exports through `requireApproval`; deal reads through
  `requireDeal` or `loadDeal`.
- No real company, fund or person in `demo/` or `materials/`; no secret in the repository.
- A prompt change bumps the prompt's version; an evaluation score that drops blocks the change.
- Interface text is written in French in the code (source language) and translated in
  `src/i18n/en.json` (`npm run i18n` lists what is missing).
- Colours and sizes come from `src/styles/tokens.css` only.
- Documentation and commit messages are in English. One change per commit, with a message that
  says what and why.
- A trade-off goes in [`docs/decisions.md`](docs/decisions.md).
