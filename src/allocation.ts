import { annualLimit, contributionBudget, eligible, forecast, pensionContribution, rules, wrappers, type Inputs, type Point, type Wrapper } from './simulator.js';

export type Mode = 'independent' | 'equal' | 'weighted' | 'priority' | 'custom';
export type Amounts = Record<Wrapper, number>;
export type Allocation = { mode: Mode; selected: ReadonlySet<Wrapper>; weights: Amounts; priorities: Amounts; custom: Amounts };
export const ids = wrappers.map(w => w.id);
export function amounts(value: (id: Wrapper) => number = () => 0): Amounts {
  return Object.fromEntries(ids.map(id => [id, value(id)])) as Amounts;
}
const sum = (values: Amounts) => ids.reduce((s, id) => s + values[id], 0);
const adultIsa = (id: Wrapper) => id === 'isa' || id === 'cash' || id === 'lisa';

export function independentAllocation(budget: number, selected: ReadonlySet<Wrapper>): Amounts {
  return amounts(id => selected.has(id) ? budget : 0);
}
export function equalAllocation(budget: number, selected: ReadonlySet<Wrapper>): Amounts {
  return amounts(id => selected.has(id) ? budget / selected.size : 0);
}
export function weightedAllocation(budget: number, weights: Amounts): Amounts {
  const total = sum(weights);
  return amounts(id => total > 0 ? budget * weights[id] / total : 0);
}
export function priorityAllocation(budget: number, order: readonly Wrapper[], caps: Amounts, adultCap: number): Amounts {
  const result = amounts();
  for (const id of order) {
    const cost = Math.max(0, Math.min(budget, caps[id], adultIsa(id) ? adultCap : Infinity));
    result[id] = cost;
    budget -= cost;
    if (adultIsa(id)) adultCap -= cost;
  }
  return result;
}
export function customAllocation(budget: number, requested: Amounts, caps: Amounts, adultCap: number): Amounts {
  // Custom amounts are targets, not weights. Scale down an over-budget request; never fill a shortfall automatically.
  const total = sum(requested);
  const scale = total > budget ? budget / total : 1;
  const result = amounts(id => Math.min(requested[id] * scale, caps[id]));
  const isaTotal = ids.reduce((s, id) => s + (adultIsa(id) ? result[id] : 0), 0);
  if (isaTotal > adultCap) for (const id of ids) if (adultIsa(id)) result[id] *= adultCap / isaTotal;
  return result;
}

// Distribute proportionally, then repeat with remaining budget and capacity.
// The adult's ISA/LISA/Cash ISA share a second, group-level cap.
export function redistribute(budget: number, weights: Amounts, caps: Amounts, adultCap: number): Amounts {
  const result = amounts();
  for (let round = 0; round <= ids.length + 1 && budget > 1e-8; round++) {
    const active = amounts(id => caps[id] - result[id] > 1e-8 && (!adultIsa(id) || adultCap > 1e-8) ? weights[id] : 0);
    const proposal = weightedAllocation(budget, active);
    const next = amounts(id => Math.min(proposal[id], Math.max(0, caps[id] - result[id])));
    const isaTotal = ids.reduce((s, id) => s + (adultIsa(id) ? next[id] : 0), 0);
    if (isaTotal > adultCap) for (const id of ids) if (adultIsa(id)) next[id] *= adultCap / isaTotal;
    const spent = sum(next);
    if (spent < 1e-8) break;
    for (const id of ids) { result[id] += next[id]; if (adultIsa(id)) adultCap = Math.max(0, adultCap - next[id]); }
    budget -= spent;
  }
  return result;
}

export function allocate(budget: number, config: Allocation, caps: Amounts, adultCap: number, escalation = 1): Amounts {
  const selected = config.selected;
  const capacity = amounts(id => selected.has(id) ? caps[id] : 0);
  if (config.mode === 'priority') {
    const order = ids.filter(id => selected.has(id)).sort((a, b) => config.priorities[a] - config.priorities[b]);
    return priorityAllocation(budget, order, capacity, adultCap);
  }
  if (config.mode === 'custom') return customAllocation(budget, amounts(id => selected.has(id) ? config.custom[id] * escalation : 0), capacity, adultCap);
  const weights = config.mode === 'equal' ? equalAllocation(1, selected) : amounts(id => selected.has(id) ? config.weights[id] : 0);
  return redistribute(budget, weights, capacity, adultCap);
}

export function portfolioTotal(points: readonly Point[], unused: number): Point {
  return {
    year: points[0]?.year ?? 0,
    balance: points.reduce((s, p) => s + p.balance, 0),
    net: points.reduce((s, p) => s + (p.net ?? 0), 0),
    paid: points.reduce((s, p) => s + p.paid, 0),
    boost: points.reduce((s, p) => s + p.boost, 0), unused,
  };
}

export function forecastPortfolio(input: Inputs, config: Allocation) {
  const years = input.endAge - input.startAge;
  const schedules = Object.fromEntries(ids.map(id => [id, [] as number[]])) as Record<Wrapper, number[]>;
  const unused = [0];
  let unspent = 0;
  // The opening pot is already invested, so no subscription allowance/bonus applies.
  // Custom uses the requested amounts as proportions; priority uses its first eligible wrapper.
  const initialConfig = { ...config, mode: config.mode === 'custom' ? 'weighted' as const : config.mode,
    weights: config.mode === 'custom' ? config.custom : config.weights };
  const opening = allocate(input.initial, initialConfig, amounts(id => eligible(id, input) ? Infinity : 0), Infinity);
  for (let year = 0; year < years; year++) {
    const remaining = amounts(id => annualLimit(id, input, year) / (id === 'sipp' ? pensionContribution(1) : 1));
    let adultRemaining = rules.isa;
    const budget = contributionBudget(input.monthly, input.increase, year);
    for (let month = 0; month < 12; month++) {
      const costs = allocate(budget, config, remaining, adultRemaining, (1 + input.increase) ** year);
      for (const id of ids) {
        schedules[id].push(costs[id]);
        remaining[id] = Math.max(0, remaining[id] - costs[id]);
        if (adultIsa(id)) adultRemaining = Math.max(0, adultRemaining - costs[id]);
      }
      unspent += Math.max(0, budget - sum(costs));
    }
    unused.push(unspent);
  }
  const series = Object.fromEntries(ids.map(id => [id, forecast(id, { ...input, initial: opening[id] }, schedules[id])])) as Record<Wrapper, Point[]>;
  const total = unused.map((value, year) => ({ ...portfolioTotal(ids.map(id => series[id][year]), value), year }));
  return { series, total, opening, openingUnused: Math.max(0, input.initial - sum(opening)), firstMonth: amounts(id => schedules[id][0] ?? 0) };
}
