// All rates are decimals. Money is in pounds. No browser dependencies.
export const wrappers = [
  { id: 'gia', name: 'GIA', color: '#64748b' },
  { id: 'isa', name: 'S&S ISA', color: '#2563eb' },
  { id: 'sipp', name: 'SIPP', color: '#7c3aed' },
  { id: 'lisa', name: 'LISA', color: '#0d9488' },
  { id: 'jisa', name: 'JISA → ISA', color: '#d97706' },
  { id: 'cash', name: 'Cash ISA', color: '#db2777' },
] as const;
export type Wrapper = typeof wrappers[number]['id'];

// 2026/27 snapshot, held constant for the forecast.
export const rules = {
  isa: 20_000, lisa: 4_000, jisa: 9_000, pension: 60_000,
  pensionMinimum: 3_600, pensionRelief: 0.20, lisaBonus: 0.25,
  lisaCharge: 0.25, dividendAllowance: 500, cgtAllowance: 3_000,
  lumpSumAllowance: 268_275,
};

export interface Inputs {
  startAge: number; endAge: number; childAge: number;
  initial: number; monthly: number; increase: number;
  annualReturn: number; fee: number; cashReturn: number; inflation: number;
  earnings: number; dividendYield: number; dividendTax: number;
  capitalGainsTax: number; pensionTax: number;
}
export interface Point {
  year: number; balance: number; net: number | null;
  paid: number; boost: number; unused: number; basis?: number;
}
export const defaults: Inputs = {
  startAge: 18, endAge: 65, childAge: 0, initial: 0, monthly: 80,
  increase: 0, annualReturn: 0.07, fee: 0.0025, cashReturn: 0.035,
  inflation: 0.02, earnings: 30_000, dividendYield: 0.02,
  dividendTax: 0.1075, capitalGainsTax: 0.18, pensionTax: 0.20,
};

export function monthlyRate(annualReturn: number, fee = 0): number {
  return ((1 + annualReturn) * (1 - fee)) ** (1 / 12) - 1;
}

export function futureValue(initial: number, monthly: number, rate: number, months: number): number {
  if (rate === 0) return initial + monthly * months;
  return initial * (1 + rate) ** months + monthly * Math.expm1(months * Math.log1p(rate)) / rate;
}

// Each displayed equation has a named, independently testable function.
export function contributionBudget(monthly: number, increase: number, year: number): number {
  return monthly * (1 + increase) ** year;
}

export function monthlyContribution(budget: number, remaining: number, allowanceUnits = 1): number {
  return Math.min(budget, Math.max(0, remaining) / allowanceUnits);
}

export function pensionContribution(cost: number): number {
  return cost / (1 - rules.pensionRelief);
}

export function lisaContribution(cost: number): number {
  return cost * (1 + rules.lisaBonus);
}

export function monthlyBalance(balance: number, rate: number, contribution: number, tax = 0): number {
  return Math.max(0, balance * (1 + rate) - tax) + contribution;
}

export function isaNet(balance: number, accessible = true): number | null {
  return accessible ? balance : null;
}

export function pensionNet(balance: number, age: number, taxRate: number): number | null {
  if (age < 57) return null;
  const taxFree = Math.min(balance * 0.25, rules.lumpSumAllowance);
  return balance - (balance - taxFree) * taxRate;
}

export function lisaNet(balance: number, age: number): number {
  return age < 60 ? balance * (1 - rules.lisaCharge) : balance;
}

export function dividendIncome(balance: number, yieldRate: number): number {
  return balance * yieldRate / 12;
}

export function dividendTax(previousDividends: number, dividend: number, taxRate: number): number {
  return (Math.max(0, previousDividends + dividend - rules.dividendAllowance)
    - Math.max(0, previousDividends - rules.dividendAllowance)) * taxRate;
}

export function costBasis(basis: number, contribution: number, dividend: number, tax: number): number {
  return basis + contribution + dividend - tax;
}

export function giaNet(balance: number, basis: number, taxRate: number): number {
  return balance - Math.max(0, balance - basis - rules.cgtAllowance) * taxRate;
}

export function eligible(wrapper: Wrapper, input: Inputs): boolean {
  return wrapper !== 'lisa' || input.startAge < 40;
}

export function annualLimit(wrapper: Wrapper, input: Inputs, year: number): number {
  const age = input.startAge + year;
  switch (wrapper) {
    case 'gia': return Infinity;
    case 'isa': case 'cash': return rules.isa;
    case 'jisa': return input.childAge + year < 18 ? rules.jisa : rules.isa;
    case 'lisa': return eligible(wrapper, input) && age < 50 ? rules.lisa : 0;
    case 'sipp': return age < 75
      ? Math.min(rules.pension, Math.max(rules.pensionMinimum, input.earnings)) : 0;
  }
}

export function forecast(wrapper: Wrapper, input: Inputs, schedule?: readonly number[]): Point[] {
  const years = input.endAge - input.startAge;
  const allowed = eligible(wrapper, input);
  const rate = wrapper === 'cash' ? monthlyRate(input.cashReturn) : monthlyRate(input.annualReturn, input.fee);
  const allowanceUnits = wrapper === 'sipp' ? pensionContribution(1) : 1;
  // Opening balance is already inside the wrapper, not a new contribution.
  let balance = allowed ? input.initial : 0;
  let basis = balance, paid = 0, boost = 0, unused = 0;
  function snapshot(year: number): Point {
    const age = input.startAge + year;
    let net: number | null;
    if (!allowed) net = null;
    else if (wrapper === 'gia') net = giaNet(balance, basis, input.capitalGainsTax);
    else if (wrapper === 'lisa') net = lisaNet(balance, age);
    // Long-term comparison uses age 57 throughout (from April 2028).
    else if (wrapper === 'sipp') net = pensionNet(balance, age, input.pensionTax);
    else net = isaNet(balance, wrapper !== 'jisa' || input.childAge + year >= 18);
    return { year, balance, net, paid, boost, unused, basis };
  }
  const points = [snapshot(0)];
  for (let year = 0; year < years; year++) {
    let remaining = annualLimit(wrapper, input, year), dividends = 0;
    const budget = contributionBudget(input.monthly, input.increase, year);
    for (let month = 0; month < 12; month++) {
      const requested = schedule ? schedule[year * 12 + month] ?? 0 : budget;
      const cost = monthlyContribution(requested, remaining, allowanceUnits);
      const gross = wrapper === 'sipp' ? pensionContribution(cost)
        : wrapper === 'lisa' ? lisaContribution(cost) : cost;
      remaining -= cost * allowanceUnits;
      // Total return already includes dividends. Only subtract their tax.
      const dividend = wrapper === 'gia' ? dividendIncome(balance, input.dividendYield) : 0;
      const tax = dividendTax(dividends, dividend, input.dividendTax);
      dividends += dividend;
      balance = monthlyBalance(balance, rate, gross, tax);
      basis = costBasis(basis, gross, dividend, tax);
      paid += cost;
      boost += gross - cost;
      unused += requested - cost;
    }
    points.push(snapshot(year + 1));
  }
  return points;
}

export function realValue(balance: number, inflation: number, year: number): number {
  return balance / (1 + inflation) ** year;
}
