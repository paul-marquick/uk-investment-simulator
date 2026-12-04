# UK Investment Simulator

A small static TypeScript learning tool for exploring UK investment wrappers, compounding and allocation strategies. No backend, CSS framework, UI library or chart library. No runtime dependencies.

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

Deploy `dist/` to any static host, including GitHub Pages. Vite uses relative asset paths. No server-side code is required.

## Layout

- `index.html` — static markup and form inputs.
- `src/style.css` — plain CSS.
- `src/simulator.ts` — pure financial calculations, wrapper rules and defaults.
- `src/allocation.ts` — budget allocation, shared contribution limits and portfolio totals.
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

UK 2026/27 rules are frozen for the forecast, with age 57 used for SIPP access (the normal minimum from April 2028). This is an educational model, not a personal tax calculation or investment recommendation. See the Information tab for limitations and official sources. Simplifications include full simulated tax years, basic-rate relief at source only, flat withdrawal tax, no pension carry-forward/taper/MPAA, and estimated GIA dividend tax and end-point CGT.

The small icon next to the wrapper list clears all selections, or selects all when none are selected. In shared mode clearing the selection leaves the entire budget unallocated. In independent mode selection only changes visibility and scale. In shared modes selection also recalculates actual balances, and the chart interpolates to the new values. Its axis retains its scale unless more headroom is required; replay resets the scale.

Each displayed equation links to its corresponding exported function in `src/simulator.ts` or `src/allocation.ts` on GitHub. Links are derived from the source imported by Vite, targeting `paul-marquick/uk-investment-simulator` on `master`; they will resolve when the matching files are pushed and visible. Because `master` evolves, an older deployment can have stale line anchors until rebuilt. The closed-form future value is a reference and test of the monthly recurrence. A collapsible worked example substitutes the current assumptions and inspected year into that formula; it is a separate constant-contribution example, not a wrapper forecast. Shared modes show first-month budget, invested amount and unallocated amount before any relief or bonuses.

## Development principles

Prefer clarity over abstractions. Keep calculations separate from browser code. Add new financial assumptions only when needed and cover them with tests. No framework unless there is a compelling reason.
