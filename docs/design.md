# Design

Living page: `/design` in the app. Single source of values: `src/styles/tokens.css`.

## Principles

1. **What matters first, detail on demand.** A screen shows a few figures and what needs action.
   The rest exists, folded: open a point for its detail, hover a claim for its source, open the
   document for the passage. Nothing is hidden, nothing clutters.
2. **Two accents.** The brand colour carries identity and finish: the worm's head in the logo,
   the rule at the top of the screen, the "Add a startup" action, the marker and icon of the active
   item, the rule under page titles, the hover of main buttons and cards, the chevron of an open
   block, underlines, text selection. It never carries meaning. Green carries meaning only:
   approved, verified, positive impact, keyboard focus. Everything else is white and neutral greys.
3. **Hierarchy comes from size and space**, not colour. Two weights.
4. **Air around, density within.** Generous margins between blocks, tight rows in the tables and
   grids where analysts work.
5. **A state is never told by colour alone.** Every badge has a label.
6. **Every claim has its source, quietly.** The source mark appears when the claim is hovered,
   without moving anything. Two exceptions stay visible because they are warnings: a quote not
   found word for word, and a figure without a source.
7. **Curves that do not lie.** Series are smoothed with monotone interpolation: the curve is
   fluid and passes through every measurement, without inventing dips or bumps.
8. **No instructions on screen.** No sentence explains a gesture ("expand", "hover", "click"). A
   chevron says a block opens; a button says what it does. A title names, a figure informs.

## Logo

A worm drawn in a single stroke that traces a "W", head raised, two antennae. The head takes the
brand colour; with the default neutral palette, the logo is a single colour. The symbol stands
alone, without a frame; in the navigation it is the icon of Worm Agents. Only the favicon keeps a
background tile, to stay legible in a browser tab.

Files in `public/brand/`: `worms-logo.svg` (full), `worms-symbol.svg` (symbol),
`worms-logo-mono.svg` and `worms-symbol-mono.svg` (monochrome), `worms-logo-inverse.svg`
(on dark), `favicon.svg`. The word "worms" is converted to paths: no font required.
Regenerate with `npm run logo`.

A fund's own logo is shown next to its name, set in `config/fund.json`
(see [configuration](configuration.md)). The worm stays the product mark.

## Palette

White background. Cards stand out by a border and a light shadow. Neutral greys. Text is a very
dark grey, never pure black.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#ffffff` | `#151513` | Page background |
| `--surface` | `#ffffff` | `#1c1c19` | Cards, sidebar |
| `--surface-raised` | `#ffffff` | `#232320` | Fields, buttons, floating panels |
| `--surface-sunken` | `#f5f5f4` | `#10100e` | Recessed areas, dealflow columns, gauge tracks |
| `--surface-hover` | `#efefed` | `#2a2a26` | Hover |
| `--line` | `#e6e6e3` | `#2e2e2a` | Separators |
| `--line-strong` | `#cfcfcb` | `#43433d` | Field borders |
| `--ink` | `#1a1a1a` | `#eceae3` | Main text |
| `--ink-2` | `#4f4f4d` | `#b5b2a9` | Secondary text |
| `--ink-3` | `#6b6b68` | `#94918a` | Metadata |
| `--brand` | `#3a3a37` | `#d6d3ca` | Brand: logo, top rule, active marker, title rule, open chevron |
| `--brand-solid` | `#3a3a37` | `#c9c6bc` | Fill of the main action and hover of main buttons |
| `--brand-line` | `#c4c4bf` | `#55554f` | Border of a deal card on hover |
| `--brand-ink` | `#1a1a1a` | `#f5f4ef` | Text in the brand colour (inbox counter) |
| `--brand-tint` | `#f0f0ee` | `#2a2a27` | Text selection, counter background |
| `--green` | `#2f8f5b` | `#2f8f5b` | Green marks: badges, rings, focus |
| `--green-ink` | `#1f6b43` | `#6cc893` | Green text |
| `--green-tint` | `#e2efe6` | `#1b2a21` | Background of an approved state |
| `--risk` | `#a13b25` | `#e08a72` | Risk, critical |
| `--warn` | `#7f560c` | `#d6a650` | Warning, to approve |
| `--info` | `#3d5670` | `#9bb3cd` | Neutral information |

### Brand colour

By default `--brand` is a neutral graphite, so that Worms carries no fund's identity. A fund sets
its own colours in `config/fund.json`; they replace the five `--brand-*` values on screen, in the
static tour and in the exports. The brand colour never carries meaning: risk is said in brick
(`--risk`), with an icon and a label.

### Measured contrast (WCAG; AA threshold 4.5 for body text)

| Pair | Light | Dark |
|---|---|---|
| `--ink` on `--bg` | 17.40 | 15.19 |
| `--ink-2` on `--bg` | 8.21 | 8.62 |
| `--ink-3` on `--bg` | 5.35 | 5.81 |
| `--ink-3` on `--surface-sunken` (light) / `--surface` (dark) | 4.90 | 5.43 |
| `--green-ink` on `--bg` | 6.48 | 8.99 |
| `--green-ink` on `--green-tint` | 5.47 | 7.37 |
| `--risk` on `--risk-tint` | 5.37 | 6.26 |
| `--warn` on `--warn-tint` | 5.42 | 6.99 |
| `--info` on `--info-tint` | 6.33 | 7.52 |
| Main button (`--ink-inverse` on `--ink`) | 17.40 | 13.73 |
| `--brand-ink` on `--brand-tint` | 15.25 | 13.07 |
| `--green` on `--bg` (non-text marks, threshold 3) | 4.04 | 4.53 |
| `--brand` on `--bg` (logo, rules, active marker, threshold 3) | 11.41 | 12.22 |
| Main action (`--ink-inverse` on `--brand-solid`) | 11.41 | 9.67 |
| Main action on hover (`--ink-inverse` on `--brand-ink`) | 17.40 | 15.00 |

All text passes AA. `--green` and `--brand` are never used for text. The active marker in
`--brand` is doubled by a background and a weight: the state does not depend on it. The `/design`
page recomputes these ratios from the tokens; with a fund palette, check them there.

## Typography

Geist Sans, bundled (`geist` package): no network call at build time. Weights 400 and 600 (500
for labels). Tabular figures (`.tnum`) on all numeric data.

| Role | Size / line height |
|---|---|
| Hero title | 40 / 44 |
| Page title | 28 / 34 |
| Block title | 20 / 28 |
| Reading text (memo) | 15 or 16 / 26 |
| Interface | 14 / 22 |
| Detail | 13 / 20 |
| Metadata, badge | 12 or 11 / 16 |

## Space, radii, shadows

- Spacing: 4 px base (4, 8, 12, 16, 20, 24, 32, 40, 48, 64).
- Radii: 4 (source marks), 6 (buttons, fields), 10 (inner blocks), 14 (cards), 20 (floating panels).
- Shadows: three diffuse levels. A single blur effect, behind the command palette.

## Motion

150 ms for hovers, 200 ms for panels, 250 ms for page entries; curve
`cubic-bezier(0.22, 1, 0.36, 1)`. Page transitions use the View Transitions API, skeletons show
while loading, answers stream as they are written. With `prefers-reduced-motion`, all animations
are disabled.

## Dashboards

"Today" and "Fund" share one layout: title and header sentence, date or name on the right with
the main action; two figure cards (`StatCard`), a summary banner with its action (`Banner`);
pill tabs (`Segmented`), then the list or the content. An empty state is a dashed frame, an icon,
a title and an action.

The thesis is set as a numbered questionnaire: single or double sliders for ranges (`.slider`,
selected segment in the brand colour), pills for sectors, fields that grow with the answer. An
"Unsaved changes" bar appears as soon as a setting changes.

## Components

In `src/components/ui.tsx`: button, badge, card, page header, section title, empty state, fields,
keyboard shortcut, skeleton, avatar, key figure, gauge, trend.
In `src/components/app/`: hover source mark and source drawer, foldable block, actual-versus-budget
curve, document upload with step tracking, command palette.

## Shortcuts

`⌘K` or `Ctrl+K` command palette · `n` add a startup · `g p` dealflow · `g b` inbox ·
`g f` portfolio · `g t` fund and thesis · `g a` connectors and log · `g d` design system ·
`Esc` close a panel.
