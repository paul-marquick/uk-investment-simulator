# UK Investment Simulator

A small static TypeScript learning tool for exploring UK investment wrappers, compounding and allocation strategies. No backend, JavaScript UI library or chart library. Bootstrap 5.3.9 CSS is loaded from jsDelivr with a pinned integrity hash; the app's TypeScript remains dependency-free.

**Live website:** https://paul-marquick.github.io/uk-investment-simulator/

## Run locally

Requires Node.js 20.19+ or 22.12+ (Vite 7).

```sh
npm install
npm run dev
```

Open the localhost URL printed by Vite. To build and preview:

```sh
npm test
npm run build
npm run preview
```

Deploy `dist/` to any static host, including GitHub Pages. Vite uses the GitHub Pages repository base path. No server-side code is required.

## Layout

- `index.html` — static markup and form inputs.
- `src/style.css` — plain CSS.
- `src/simulator.ts` — pure financial calculations, wrapper rules and defaults.
- `src/allocation.ts` — budget allocation, shared contribution limits and portfolio totals.
- `src/examples.ts` — worked examples and reference links.
- `src/mathematics.ts` — mathematical names, variables and derivations/model rationale.
- `src/drawdown.ts` — pure withdrawal functions and forecast.
- `src/drawdown-ui.ts` — withdrawal inputs and chart rendering.
- `docs/equations.md` — model-specific algorithm documentation.
- `src/chart.ts` — SVG chart, reveal and value interpolation.
- `src/main.ts` — inputs, rendering and event handling.
- `tests/*.test.mjs` — Node's built-in test runner (no test library).

## Model

Independent mode compares alternative scenarios with the same monthly budget (default £80) and starting balance. Shared modes divide one pot between selected wrappers:

- Equal: divide equally, redistributing blocked contributions.
- Weighted: divide in proportion to positive relative weights, redistributing blocked contributions.
- Priority: fund the lowest numbered priority first, then overflow to the next. Ties use displayed order.
- Custom: requested monthly amounts; over-budget requests scale down proportionally, and unused capacity is not redistributed.

A shared portfolio has one adult ISA allowance across Cash ISA, S&S ISA and LISA, plus the child's separate JISA/ISA allowance. Opening balances are already invested, not new subscriptions. Custom uses its targets as opening weights. Unallocated money stays outside the portfolio and does not grow. JISA money belongs to the child, so a portfolio total combines distinct owners.

Contributions occur at month-end. Investment return includes dividends. Cash ISA uses its own interest rate. Click inside the chart or use the age slider to inspect yearly snapshots. The selected year is preserved when assumptions change unless it was at the end of the forecast; the JISA uses a separate child age and converts to an adult ISA at 18.

UK 2026/27 rules are frozen for the forecast, with age 57 used for SIPP access (the normal minimum from April 2028). This is an educational model, not a personal tax calculation or investment recommendation. See the Investment Wrappers tab for limitations and official sources. Simplifications include full simulated tax years, basic-rate relief at source only, flat withdrawal tax, no pension carry-forward/taper/MPAA, and estimated GIA dividend tax and end-point CGT.

The small icon next to the wrapper list clears all selections, or selects all when none are selected. In shared mode clearing the selection leaves the entire budget unallocated. In independent mode selection only changes visibility and scale. In shared modes selection also recalculates actual balances, and the chart interpolates to the new values. Its axis retains its scale unless more headroom is required; replay resets the scale.

Each displayed equation links to its corresponding exported function in `src/simulator.ts`, `src/allocation.ts` or `src/drawdown.ts` on GitHub. Links are derived from the source imported by Vite, targeting `paul-marquick/uk-investment-simulator` on `master`; they will resolve when the matching files are pushed and visible. Because `master` evolves, an older deployment can have stale line anchors until rebuilt. The closed-form future value is a reference and test of the monthly recurrence. Every displayed equation has a collapsible worked example computed by its matching TypeScript function and a reference to Wikipedia, GOV.UK or `docs/equations.md`. Examples use live assumptions or explicitly illustrative values; they are not wrapper forecasts. The account list is vertical, weighted mode uses relative-weight sliders (0–100), and priority uses rank sliders (1–6, lower first). Shared modes show first-month budget, invested amount and unallocated amount before any relief or bonuses.

## Development principles

Prefer clarity over abstractions. Keep calculations separate from browser code. Add new financial assumptions only when needed and cover them with tests. No framework unless there is a compelling reason.

In custom mode, numeric fields specify monthly targets in pounds. Read-only coloured progress bars compare the actual first-month out-of-pocket contributions against the same total monthly budget; the amounts and percentages exclude bonuses and relief. Independent mode shows only the account checkboxes; equal mode has no per-account input. Reference links are displayed alongside each equation’s source link.


## Drawdown and mathematics (v0.5.0)

Five tabs: Learn, Accumulation, Drawdown, Mathematics and Investment Wrappers. Drawdown can start from final accumulation balances or manually specified account balances. Independent accumulation scenarios are never combined. Shared accumulation carries over the selected portfolio and GIA basis; the child-owned JISA is excluded from adult drawdown by default. A child-only independent scenario follows the child's own age. Set a later end age if the linked start age reaches or exceeds it.

Seven annual withdrawal strategies (fixed, percentage, inflation adjusted, interest only, fixed duration, lump sum, adaptive cap) and four allocation modes (equal, weighted, priority, custom). Withdrawals are gross requests, paid at year end after monthly growth; the monthly equivalent is not paid monthly. Net receipts deduct estimated GIA realised gains tax, pension tax or LISA charge. Shortfall is gross unmet request, not net income. GIA uses a simplified pro-rata basis and resets the exemption annually; SIPP uses phased 25% tax-free payments limited by remaining allowance and flat tax on the rest; access age 57. The annuity payment formula assumes one common net growth rate, so mixed portfolios need not hit exactly zero at the target age. Constant rates and frozen tax rules only. See the Mathematics tab for all 35 named mathematical concepts, expandable examples, variables, derivations or modelling rationale, and references. This is not a pension product comparison, annuity quote, Monte Carlo model or personal financial calculator.

## Chart layers and themes (v0.5.1)

Drawdown defaults to fixed duration and shows individual remaining account balances and total capital in the existing SVG. Toggle annual gross/net income, a no-withdrawal comparison (the same model with zero withdrawals), or cumulative receipts/shortfall as overlays on the same pound axis. Annual income is a flow, not capital. Depletion age is the first projected year-end with less than a penny remaining, if reached. Mixed rates, restrictions and allocation rules may prevent exact target-age depletion. The light/dark/system picker applies to both charts and all tabs; preference is saved locally when storage is available. External page links open in a new tab.

## Guided learning (v0.6.0)

Learn is the default tab. Fourteen short lessons progress from constant sequences and arithmetic/geometric progressions through sums, percentages, powers, interest, monthly rates, regular contributions, inflation, fees, wrapper rules, allocation, drawdown and annuities. Each lesson has independent slider controls, an SVG chart, a numerical example, expandable notation and derivation, source and reference links, and a connection to the simulator. The lesson selector allows direct navigation; Previous and Next provide a sequential route. Lesson settings remain in memory while navigating, but are independent of the financial forecast.

`src/learning.ts` contains elementary pure functions; `src/lessons.ts` defines lesson content and numerical examples, reusing the existing financial functions; `src/learn-ui.ts` renders one lesson at a time. No runtime dependencies. The technical Mathematics tab remains a separate reference, with six foundational equations added (41 entries overall).

## GitHub Pages deployment (v0.6.1)

In repository Settings → Pages, choose GitHub Actions as the source. Push to `master` to run the deployment workflow, which installs locked dependencies, runs tests, builds `dist/` and publishes it. Manual runs are available from the Actions tab.

## Mobile layout (v0.6.2)

Bootstrap 5.3 provides the responsive form grid and base component styles. The existing theme picker sets both the application and Bootstrap colour mode. Charts use compact SVG coordinates on phones; tables scroll within their own containers. No Bootstrap JavaScript is required. If the CDN is unavailable, the application calculations and custom styles remain available.

## Responsive refinement (v0.6.3)

Desktop forecasts place the account controls beside the chart. Narrow layouts stack them, use compact two-column input grids (one column on very narrow phones), full-width sliders and scrollable result tables with a sticky account column. The five tabs and theme remain available at every screen size. No financial model changes.

## Theme controls (v0.6.4)

Three icon buttons in the header select system, light or dark. Each has an accessible name, tooltip and pressed state. The existing saved theme preference is retained. Icons are inline SVG, with no additional dependencies.

## Interface refinement (v0.6.5)

The Learn panel aligns with the header. Action buttons have restrained blue outlines, reset buttons use muted red, and the theme selector is a compact icon-only dropdown. Keyboard and outside-click dismissal are supported. No financial changes.

## Worked example inputs (v0.6.6)

Every mathematical example declares its input values before the calculation, using the symbols in the corresponding equation. Guided lessons and accumulation examples update the assignments with the live controls. The drawdown summary has a small gap above the results table.

## Conventional mathematical notation (v0.6.7)

Arithmetic and geometric progressions use term numbers starting at one: aₙ = a₁ + (n − 1)d and aₙ = a₁ × q^(n − 1). The matching learning functions take the term number, not elapsed steps. Financial time still starts at zero elapsed periods; all financial results are unchanged.

## Related mathematics (v0.6.8)

Each guided lesson links to its related equations by mathematical name. Selecting a link opens the Mathematics tab, expands the equation and scrolls to it. Linked equations link back to every relevant lesson; slider settings are retained while navigating. Source and external reference links remain separate.

## Worked substitutions (v0.6.9)

All 41 mathematics examples and 14 guided lessons use formula-first substitutions, retaining the result symbol on the left. Multi-step allocations and tax examples show the individual calculations on separate lines. The mathematical functions and financial assumptions are unchanged.

## Algebra and notation (v0.6.10)

The Mathematics tab begins with three expandable introductory references: basic algebra, mathematical notation and common mathematical and financial symbols. They explain the notation used by the simulator, including term numbering, Sₙ and summation, powers, roots, substitution, BODMAS, inequalities, functions and context-dependent symbol names. Small worked examples and Wikipedia links are included. These are explanatory references, not new financial calculation functions.
