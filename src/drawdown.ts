// Deterministic, annual end-of-year withdrawals; amounts are gross unless labelled net.
import { monthlyRate, monthlyBalance, dividendIncome, dividendTax, costBasis, rules, wrappers, type Wrapper } from './simulator.js';
import { allocate, amounts, ids, type Allocation, type Amounts } from './allocation.js';

export type WithdrawalStrategy = 'fixed' | 'percentage' | 'inflation' | 'interest' | 'duration' | 'lump' | 'dynamic';
export interface DrawdownInputs {
  startAge: number; endAge: number; childAge: number;
  annualReturn: number; cashReturn: number; fee: number; inflation: number;
  dividendYield: number; dividendTax: number; capitalGainsTax: number; pensionTax: number;
  strategy: WithdrawalStrategy; monthly: number; percentage: number; lump: number; lumpAge: number;
  opening: Amounts; giaBasis: number; pensionAllowance: number;
  allocation: Allocation;
}
export interface DrawdownPoint {
  year: number; balances: Amounts; grossByAccount: Amounts; netByAccount: Amounts;
  balance: number; requested: number; gross: number; net: number; tax: number;
  cumulativeGross: number; cumulativeNet: number; cumulativeShortfall: number;
}
const sum = (v: Amounts) => ids.reduce((total, id) => total + v[id], 0);

export function fixedWithdrawal(monthly: number): number {
  return 12 * monthly;
}
export function percentageWithdrawal(balance: number, fraction: number): number {
  return Math.max(0, balance * fraction);
}
export function inflationWithdrawal(monthly: number, inflation: number, year: number): number {
  return fixedWithdrawal(monthly) * (1 + inflation) ** year;
}
export function interestWithdrawal(growth: number): number {
  return Math.max(0, growth);
}
export function fixedDurationWithdrawal(principal: number, rate: number, periods: number): number {
  if (periods <= 0) return 0;
  if (rate === 0) return principal / periods;
  return principal * rate / -Math.expm1(-periods * Math.log1p(rate));
}
export function lumpWithdrawal(amount: number, age: number, targetAge: number): number {
  return age === targetAge ? amount : 0;
}
export function dynamicWithdrawal(monthly: number, inflation: number, year: number, balance: number, fraction: number): number {
  return Math.min(inflationWithdrawal(monthly, inflation, year), percentageWithdrawal(balance, fraction));
}
export function remainingBalance(balance: number, withdrawal: number): number {
  return Math.max(0, balance - withdrawal);
}
export function pensionWithdrawalTax(gross: number, allowance: number, taxRate: number): { tax: number; taxFree: number } {
  const taxFree = Math.min(gross * 0.25, allowance);
  return { taxFree, tax: (gross - taxFree) * taxRate };
}
export function giaWithdrawalTax(gross: number, balance: number, basis: number, taxRate: number): { tax: number; basisSold: number } {
  const basisSold = balance > 0 ? basis * Math.min(1, gross / balance) : 0;
  return { basisSold, tax: Math.max(0, gross - basisSold - rules.cgtAllowance) * taxRate };
}
export function lisaWithdrawalCharge(gross: number, age: number): number {
  return age < 60 ? gross * rules.lisaCharge : 0;
}
export function withdrawalShortfall(requested: number, gross: number): number {
  return Math.max(0, requested - gross);
}
export function withdrawalAllocation(budget: number, config: Allocation, balances: Amounts, age: number, childAge: number): Amounts {
  const available = amounts(id => id === 'sipp' && age < 57 || id === 'jisa' && childAge < 18 ? 0 : balances[id]);
  // No annual contribution caps apply to withdrawals. Custom targets are monthly.
  return allocate(budget, config, available, Infinity, 12);
}

export function forecastDrawdown(input: DrawdownInputs): DrawdownPoint[] {
  const years = input.endAge - input.startAge;
  const balances = { ...input.opening };
  const rates = amounts(id => id === 'cash' ? monthlyRate(input.cashReturn) : monthlyRate(input.annualReturn, input.fee));
  let basis = input.giaBasis, pensionAllowance = input.pensionAllowance;
  let cumulativeGross = 0, cumulativeNet = 0, cumulativeShortfall = 0;
  const initial = sum(balances);
  const durationPayment = fixedDurationWithdrawal(initial, (1 + input.annualReturn) * (1 - input.fee) - 1, years);
  const points: DrawdownPoint[] = [{year: 0, balances: {...balances}, grossByAccount: amounts(), netByAccount: amounts(), balance: initial, requested: 0, gross: 0, net: 0, tax: 0, cumulativeGross, cumulativeNet, cumulativeShortfall}];
  for (let year = 0; year < years; year++) {
    const before = sum(balances);
    let dividends = 0;
    for (let month = 0; month < 12; month++) for (const {id} of wrappers) {
      const dividend = id === 'gia' ? dividendIncome(balances.gia, input.dividendYield) : 0;
      const tax = id === 'gia' ? dividendTax(dividends, dividend, input.dividendTax) : 0;
      if (id === 'gia') { dividends += dividend; basis = costBasis(basis, 0, dividend, tax); }
      balances[id] = monthlyBalance(balances[id], rates[id], 0, tax);
    }
    const afterGrowth = sum(balances);
    const age = input.startAge + year + 1;
    const requested = {
      fixed: () => fixedWithdrawal(input.monthly),
      percentage: () => percentageWithdrawal(before, input.percentage),
      inflation: () => inflationWithdrawal(input.monthly, input.inflation, year),
      interest: () => interestWithdrawal(afterGrowth - before),
      duration: () => durationPayment,
      lump: () => lumpWithdrawal(input.lump, age, input.lumpAge),
      dynamic: () => dynamicWithdrawal(input.monthly, input.inflation, year, before, input.percentage),
    }[input.strategy]();
    const grossByAccount = withdrawalAllocation(requested, input.allocation, balances, age, input.childAge + year + 1);
    const netByAccount = amounts();
    for (const id of ids) {
      const gross = grossByAccount[id];
      let tax = 0;
      if (id === 'sipp') {
        const result = pensionWithdrawalTax(gross, pensionAllowance, input.pensionTax);
        pensionAllowance -= result.taxFree; tax = result.tax;
      } else if (id === 'gia') {
        const result = giaWithdrawalTax(gross, balances.gia, basis, input.capitalGainsTax);
        basis = Math.max(0, basis - result.basisSold); tax = result.tax;
      } else if (id === 'lisa') tax = lisaWithdrawalCharge(gross, age);
      balances[id] = remainingBalance(balances[id], gross);
      netByAccount[id] = gross - tax;
    }
    const gross = sum(grossByAccount), net = sum(netByAccount);
    cumulativeGross += gross; cumulativeNet += net;
    cumulativeShortfall += withdrawalShortfall(requested, gross);
    points.push({year: year + 1, balances: {...balances}, grossByAccount, netByAccount, balance: sum(balances), requested, gross, net, tax: gross - net, cumulativeGross, cumulativeNet, cumulativeShortfall});
  }
  return points;
}
