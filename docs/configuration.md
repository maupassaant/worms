# Configuring Worms for your fund

Everything that makes Worms yours lives in one file: `config/fund.json`.

| Field | Required | What it sets |
|---|---|---|
| `name` | yes | The management company's name, shown in the sidebar. |
| `locale` | no, `en` by default | Interface language when a person has not chosen one (`en` or `fr`). |
| `logo` | no | The fund's logo, shown next to its name. The worm stays the product logo. |
| `theme` | no | Brand colours for the light and dark themes. Without it, Worms uses a neutral graphite accent. |
| `vehicles` | yes | The vehicles created on first start. |

The file is checked when Worms starts. A mistake stops the server with the field to fix, for
example `theme.light.brand: a colour is written #rrggbb`. Editors that read JSON Schema
(VS Code, JetBrains) show the documentation of each field and flag errors as you type, through the
`$schema` line at the top of the file.

To use another file, set `WORMS_FUND_CONFIG`:

```bash
WORMS_FUND_CONFIG=config/examples/acme-ventures.json npm run dev
```

The same variable works for the static tour: `WORMS_FUND_CONFIG=… npm run artifact`.

## Example

`config/examples/acme-ventures.json` sets a fictional fund with a logo and a teal accent:

```json
{
  "$schema": "../fund.schema.json",
  "name": "Acme Ventures",
  "locale": "en",
  "logo": { "src": "acme-ventures-logo.svg", "alt": "Acme Ventures" },
  "theme": {
    "light": { "brand": "#0f766e", "brandSolid": "#0f766e" },
    "dark": { "brand": "#4fb3a6" }
  },
  "vehicles": [ … ]
}
```

## Colours

Only `brand` is required in each mode. The other values are derived from it:

| Key | Used for | Default |
|---|---|---|
| `brand` | Head of the worm in the logo, top rule, active marker, rule under page titles, hovers | — |
| `brandSolid` | Fill that carries text: white in light mode, near-black in dark mode | `brand` (light), a lighter `brand` (dark) |
| `brandInk` | Text in the brand colour | `brand` mixed with the text colour |
| `brandTint` | Text selection, counters | `brand` mixed with the page background |
| `brandLine` | Card border on hover | `brand` mixed with the page background |

If you give only `light`, the dark theme reuses that colour, lightened to stay visible on a dark
background. Check the contrast of `brandSolid` against its text: white in light mode, `#1f1f1c` in
dark mode, at least 4.5:1.

The brand colour is identity, never meaning. Risk, warnings and validation keep their own
colours (`--risk`, `--warn`, `--green` in `src/styles/tokens.css`), whatever the fund's palette.
The colours apply to the screen, the static tour and the PDF and DOCX exports.

## Logo

`logo.src` is a path relative to the configuration file: `.svg`, `.png`, `.jpg` or `.webp`.
Worms serves it at `/api/fund/logo`. A square image reads best; it is shown at 16 pixels next to
the fund name.

## Vehicles

Each vehicle has a stable `key` (used in URLs), a `name`, a `vintage`, a `currency`
(`EUR`, `USD`, `GBP`, `CHF`), a `status` (`actif`: investing, `levee`: fundraising,
`historique`: closed to new deals), committed capital in millions (`committedM`), an investment
`period` and a `thesis` (stages, ticket range in millions, geographies, sectors). A published
thesis (`thesisPublished: true`) checks every deal proposed to the vehicle.

Vehicles are read on first start only. After that they live in the database and are edited in the
app (Fund › Vehicles). To start again from the file, reset the database: `npm run reset`, or
`docker compose down -v` with Docker.

The sample deals are attached to the first vehicle whose status is `actif`.

The fund name works the same way: a partner can rename the fund in the app, and that name then
takes precedence over the file.

## The investment thesis

The fund's thesis questionnaire (stages, round sizes, sectors, weights) has its own file,
`config/thesis.json`, because it is edited by the investment team in the app rather than set once.
