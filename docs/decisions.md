# Decisions

Each entry: the decision, what was set aside, and why. Entries D1 to D105 were written in French
during the first build and are kept as written in
[`history/decisions-fr.md`](history/decisions-fr.md); the ones that still shape the code are
summarised below. New entries are written in English.

## Foundations (summary of the archive)

- **D2. Analyses are a versioned prompt plus an output schema; the model is a connector.**
  Changing what Worms asks the model means editing a file in `prompts/` and bumping its version,
  then re-running the evaluations.
- **D3, D4. No API key was available during the build.** The sample analyses were written by hand
  and checked by program (every quote found word for word). The live path is tested against a
  fake server. Live evaluation is the first item of the roadmap.
- **D6. Postgres with pgvector, and an embedded Postgres (PGlite) when Docker is absent.** Same
  schema and migrations on both.
- **D11. Citations are checked by the server**, against the indexed page text, rather than
  trusted from the model. A quote that is not found is shown as unverified.
- **D16. Without a model, Worms writes nothing about an unknown document.** It indexes, searches
  and shows passages; it never simulates an answer.
- **D21. Every export requires an explicit approval, checked on the server.** A change after
  approval requires a new approval.
- **D30, D76. Bringing a document into the loop stays a human gesture; agents prepare, a person
  approves.** Nothing is sent on its own.
- **D33. The brand colour is separate from meaning.** Risk, warnings and validation have their own
  colours.
- **D43. No discussion before the first call; after it, the discussion is reserved for the staffed
  team.**
- **D58, D63. Worms tells the fund's vehicles apart** (main, parallel, co-investment SPV); they live
  in the database once seeded.
- **D74. The SFDR Article 9 impact grid was removed**, along with the AI's overall opinion on a
  deal. A person does the work of judgement. **D81. Portfolio monitoring came back.**
- **D78. Opinions on the decision, no vote.** The team writes; the decision stays with people.
- **D91. The static tour is hosted on Netlify and rebuilt from `main`.**
- **D104, D105. English is applied at render time, from a dictionary extracted from the code.**
  Sample analyses are translated; quoted sources never are.

## Open-source release

**D106. The fund is configured in one file, `config/fund.json`.**
Name, default language, logo, brand colours and starting vehicles were spread across
`config/vehicles.json`, the CSS tokens and the static SVG files. They now sit in one file,
validated with Zod at start-up, with a JSON Schema (`config/fund.schema.json`) for editors.
`WORMS_FUND_CONFIG` points to another file, which keeps any real fund theme outside the
repository. Only the brand accent is themable: meaning colours (risk, warning, validation) stay
fixed so that a fund palette can never blur them. Set aside: a TypeScript configuration file
(comments and types, but it must be compiled for the standalone server and the static tour) and
a settings screen (the theme is set once, by whoever installs Worms).

**D107. The default palette is a neutral graphite.**
Worms no longer carries any fund's identity. The graphite accent is close to the text colour, so
the logo reads as a single colour and the green of meaning stands out more. A fund that wants
colour sets it in `config/fund.json`; the example `config/examples/acme-ventures.json` shows a
teal theme. Set aside: picking a new signature colour, which would only replace one identity with
another.

**D108. English is the default language; documentation is written in British English.**
The interface stays bilingual, with French as the source language in the code. Without a choice
on the device, Worms opens in the language set in `config/fund.json` (English). At sign-in, the
device choice and the profile language are reconciled, so that dates follow the interface. The
smoke run pins French for its source-text checks and verifies the English default separately.

**D109. Documentation moves to `docs/`; the French build logs are archived.**
The root keeps what a visitor looks for first: README, licence, contributing and security notes.
Architecture, design, demo script and roadmap are rewritten in English. The French decision log,
progress log, benchmark and value estimate are archived in `docs/history/`, unchanged except for
the removal of the former fund's name. Set aside: a full translation of the archive (about 120 KB
of dated, superseded notes).

**D110. MIT licence and a continuous-integration workflow.**
MIT keeps the project easy to reuse. Every push runs `npm run check` (types, tests, evaluations,
translations, secret scan) and `npm run smoke` on a fresh database, without an API key.
