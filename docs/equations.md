# Model-specific equations

These are educational modelling choices, not prescribed financial advice or exact tax calculations. The functions in `src/allocation.ts` and `src/simulator.ts` define the actual implementation.

## Independent

Each selected wrapper is a separate experiment receiving the same budget C. It is not a portfolio total.

## Equal

With N selected wrappers, propose C/N for each. When N = 0, nothing is invested. Actual allocations also respect capacity (see redistribution).

## Redistribution

Propose a proportional split of remaining cash among selected accounts with positive weights and remaining capacity. Cap individual proposals and the combined adult ISA group. Repeat on remaining cash until capacity or budget is exhausted. The existing implementation uses a small numerical tolerance and bounded iteration. Money that cannot be allocated stays outside the portfolio.

## Priority

Visit selected wrappers in ascending rank order (ties follow the fixed displayed order). Allocate the minimum of remaining cash, remaining individual capacity and any applicable shared adult ISA capacity, then move to the next wrapper. This is a simulator-defined greedy allocation policy, not an optimal financial strategy.

## Custom

For requested targets q, scale all targets by min(1, budget / sum(q)) when the sum is positive, then cap by individual allowances. If the combined adult ISA proposals exceed their shared allowance, scale those proposals down proportionally. Do not redistribute shortfalls. The opening pot uses targets as relative weights instead.

## Portfolio total

Sum balances across wrappers. Accessible net sums only unlocked estimated withdrawal values. Child and adult accounts have different owners; their combined total is not one person's accessible wealth.

## Contribution cap

The model uses the minimum of available budget and remaining allowance divided by gross contribution per pound of out-of-pocket cost. For a basic-rate relief-at-source SIPP this factor is 1.25; for other accounts it is 1. Actual tax relief depends on eligibility. See [GOV.UK pension tax relief](https://www.gov.uk/tax-on-your-private-pension/pension-tax-relief) and [ISA rules](https://www.gov.uk/individual-savings-accounts).

## Cost basis

The model assumes all net dividends and new contributions buy more investments, increasing the cost basis. It ignores the complexities of actual share matching, pooling, losses and fund reporting. See [GOV.UK share gain calculations](https://www.gov.uk/tax-sell-shares/work-out-your-gain) for actual rules.

## Drawdown

The drawdown engine works in simulated full years. Growth and GIA dividend tax are calculated monthly, with withdrawals at year end. The monthly amount is an annual payment equivalent, not a monthly cash-flow simulation. Each strategy specifies a gross withdrawal request; the allocation engine clips to accessible balances and distributes or leaves a shortfall according to the selected allocation. No contribution caps apply. Actual tax-free pension amounts used reduce the remaining lump sum allowance. GIA basis is reduced pro rata on each sale and its annual CGT exemption is applied once per year. LISA charge is applied to gross withdrawals before age 60. This is a simplified deterministic educational model, not a tax calculation.

Fixed amount (12M), proportional amount (Bp), inflation escalation (12M(1+i)^y), positive growth only, annuity payment, one lump sum at a specified year-end age, and an illustrative adaptive rule (minimum of the inflation target and a percentage cap) are all implemented in `src/drawdown.ts`. The fixed-duration payment formula assumes a uniform constant return; mixed wrappers and access constraints may leave money at the target age or deplete it early. The annual pension tax rate is flat and does not include other income. No annuity pricing, crystallisation tracking or stochastic returns are implemented. See the Mathematics tab for variable definitions, worked examples, derivations/model rationale and links to functions.
