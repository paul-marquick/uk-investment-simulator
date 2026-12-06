// Teaching examples only. The production functions calculate every displayed result.
import * as s from './simulator.js';
import * as a from './allocation.js';
import * as learning from './learning.js';

const currency = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });
const money = (n: number | null) => n === null ? 'locked' : currency.format(n);
const number = (n: number) => Number(n.toPrecision(9)).toString();
const wiki = 'https://en.wikipedia.org/wiki/';
const gov = 'https://www.gov.uk/';
const docs = 'https://github.com/paul-marquick/uk-investment-simulator/blob/master/docs/equations.md';

type Example = { reference: string; url: string; calculation: string; given: string };

export function workedExamples(input: s.Inputs, year: number): Record<string, Example> {
  const r = s.monthlyRate(input.annualReturn, input.fee);
  const { monthly: C, initial: P } = input;
  const N = year * 12;
  const selected = new Set<s.Wrapper>(['gia', 'isa']);
  const weights = a.amounts(id => id === 'gia' ? 1 : id === 'isa' ? 3 : 0);
  const caps = a.amounts(id => id === 'gia' ? 20 : id === 'isa' ? 100 : 0);
  const requested = a.amounts(id => id === 'gia' ? 60 : id === 'isa' ? 60 : 0);
  const total = a.portfolioTotal([{year: 1, balance: 1000, net: 1000, paid: 0, boost: 0, unused: 0}, {year: 1, balance: 2000, net: null, paid: 0, boost: 0, unused: 0}], 0);
  const ex = (reference: string, url: string, calculation: string, given: string): Example => ({reference, url, calculation, given});
  return {
    independentAllocation: ex('Model documentation', `${docs}#independent`, `C_GIA = ${money(C)} = ${money(a.independentAllocation(C, selected).gia)}\nC_ISA = ${money(C)} = ${money(a.independentAllocation(C, selected).isa)}\nSeparate scenarios, not a combined portfolio.`, `C = ${money(C)} per month; selected accounts = GIA, ISA`),
    equalAllocation: ex('Model documentation', `${docs}#equal`, `C_GIA = ${money(C)} / 2 = ${money(a.equalAllocation(C, selected).gia)}\nC_ISA = ${money(C)} / 2 = ${money(a.equalAllocation(C, selected).isa)}`, `C = ${money(C)} per month; N = 2 (GIA, ISA); no limits`),
    weightedAllocation: ex('Proportionality · Wikipedia', `${wiki}Proportionality_(mathematics)`, `C_GIA = ${money(C)} × 1 / (1 + 3) = ${money(a.weightedAllocation(C, weights).gia)}\nC_ISA = ${money(C)} × 3 / (1 + 3) = ${money(a.weightedAllocation(C, weights).isa)}`, `C = ${money(C)}; w_GIA = 1; w_ISA = 3; Σw = 4; no limits`),
    redistribute: ex('Model documentation', `${docs}#redistribution`, `Round 1:\nC_GIA = min(80 × 1 / 4, 10) = £10\nC_ISA = min(80 × 3 / 4, 100) = £60\nC remaining = 80 − 10 − 60 = £10\nRound 2 (ISA only):\nC_ISA = 60 + min(10, 100 − 60) = ${money(a.redistribute(80, weights, {...caps, gia: 10}, 100).isa)}\nC_GIA = ${money(a.redistribute(80, weights, {...caps, gia: 10}, 100).gia)}`, `C = £80; weights = 1 : 3; GIA capacity = £10; ISA capacity = £100; shared ISA cap = £100`),
    priorityAllocation: ex('Model documentation', `${docs}#priority`, `C_GIA = min(80, 20) = ${money(a.priorityAllocation(80, ['gia','isa'], caps, 100).gia)}\nC remaining = 80 − 20 = £60\nC_ISA = min(60, 100, 100) = ${money(a.priorityAllocation(80, ['gia','isa'], caps, 100).isa)}`, `C remaining = £80 initially; order = GIA, ISA; A_GIA = £20; A_ISA = £100; shared ISA cap = £100`),
    customAllocation: ex('Model documentation', `${docs}#custom`, `s = min(1, 80 / (60 + 60)) = 2/3\nC_GIA = min((2/3) × 60, 100) = ${money(a.customAllocation(80, requested, {...caps, gia: 100}, 100).gia)}\nC_ISA = min((2/3) × 60, 100) = ${money(a.customAllocation(80, requested, {...caps, gia: 100}, 100).isa)}`, `C = £80; q_GIA = £60; q_ISA = £60; A_GIA = £100; A_ISA = £100; shared ISA cap = £100; s = 2/3`),
    portfolioTotal: ex('Model documentation', `${docs}#portfolio-total`, `B total = 1000 + 2000 = ${money(total.balance)}\nAccessible net = 1000 + 0 = ${money(total.net)} (locked account excluded)`, `B₁ = £1,000; B₂ = £2,000; accessible net₁ = £1,000; account 2 locked`),
    monthlyRate: ex('Effective interest rate · Wikipedia', `${wiki}Effective_interest_rate`, `r = [(1 + (${number(input.annualReturn)}))(1 − ${number(input.fee)})]^(1/12) − 1 ≈ ${number(r)} (${number(r * 100)}% per month)`, `R = ${number(input.annualReturn)} (${number(input.annualReturn*100)}%); f = ${number(input.fee)} (${number(input.fee*100)}%)`),
    monthlyBalance: ex('Compound interest · Wikipedia', `${wiki}Compound_interest`, `Bₘ₊₁ = max(0, 1000 × (1 + (${number(r)})) − 0) + ${number(C)} ≈ ${money(s.monthlyBalance(1000, r, C))}`, `Bₘ = £1,000; r ≈ ${number(r)} per month; Tₘ = £0; Cₘ = ${money(C)}`),
    futureValue: ex('Future value · Wikipedia', `${wiki}Future_value`, `FV = ${r === 0 ? `${number(P)} + ${N} × ${number(C)}` : `${number(P)} × (1 + (${number(r)}))^${N} + ${number(C)} × [(1 + (${number(r)}))^${N} − 1]/(${number(r)})`} ≈ ${money(s.futureValue(P, C, r, N))}`, `P = ${money(P)}; C = ${money(C)} per month; r ≈ ${number(r)} per month; N = ${N} months`),
    contributionBudget: ex('Geometric progression · Wikipedia', `${wiki}Geometric_progression`, `Budgetᵧ = ${number(C)} × (1 + (${number(input.increase)}))^${year} ≈ ${money(s.contributionBudget(C, input.increase, year))} per month`, `M = ${money(C)} per month; g = ${number(input.increase)} (${number(input.increase*100)}%); y = ${year} years`),
    monthlyContribution: ex('Model documentation', `${docs}#contribution-cap`, `Cost = min(80, max(0, 50)/1.25) = ${money(s.monthlyContribution(80, 50, 1.25))}`, `Budgetᵧ = £80; A = £50; u = 1.25`),
    isaNet: ex('ISA rules · GOV.UK', `${gov}individual-savings-accounts`, `Net = ${money(s.isaNet(1000))} (accessible ISA)\nNet = ${money(s.isaNet(1000, false))} (JISA before 18)`, `B = £1,000; accessible = true (ISA), false (JISA before 18)`),
    pensionContribution: ex('Pension tax relief · GOV.UK', `${gov}tax-on-your-private-pension/pension-tax-relief`, `C = ${number(C)} / 0.8 ≈ ${money(s.pensionContribution(C))} gross`, `Cost = ${money(C)}; basic-rate relief = 20% (0.20); personal share = 0.80`),
    pensionNet: ex('Tax-free pension amounts · GOV.UK', `${gov}tax-on-pension/tax-free`, `Net = ${money(s.pensionNet(10000, 56, input.pensionTax))} (age 56)\nNet = 10000 − [10000 − min(0.25 × 10000, 268275)] × ${number(input.pensionTax)} ≈ ${money(s.pensionNet(10000, 57, input.pensionTax))} (age 57)`, `B = £10,000; age = 56 or 57; t = ${number(input.pensionTax)} (${number(input.pensionTax*100)}%); tax-free share = 25%; lump sum allowance = £268,275`),
    lisaContribution: ex('Lifetime ISA · GOV.UK', `${gov}lifetime-isa`, `C = 1.25 × ${number(C)} ≈ ${money(s.lisaContribution(C))}`, `Cost = ${money(C)}; bonus rate = 25% (0.25)`),
    lisaNet: ex('LISA withdrawals · GOV.UK', `${gov}lifetime-isa/withdrawing-money-from-your-lifetime-isa`, `Net = 0.75 × 1000 = ${money(s.lisaNet(1000, 59))} (age 59)\nNet = ${money(s.lisaNet(1000, 60))} (age 60)`, `B = £1,000; age = 59 or 60; charge before 60 = 25%`),
    dividendIncome: ex('Dividend yield · Wikipedia', `${wiki}Dividend_yield`, `Dₘ = 10000 × ${number(input.dividendYield)} / 12 ≈ ${money(s.dividendIncome(10000, input.dividendYield))}`, `Bₘ = £10,000; annual dividend yield = ${number(input.dividendYield)} (${number(input.dividendYield*100)}%)`),
    dividendTax: ex('Dividend tax · GOV.UK', `${gov}tax-on-dividends`, `Tₘ = ${number(input.dividendTax)} × [max(0, 480 + 50 − 500) − max(0, 480 − 500)] ≈ ${money(s.dividendTax(480, 50, input.dividendTax))}`, `S = £480; Dₘ = £50; tᴅ = ${number(input.dividendTax)} (${number(input.dividendTax*100)}%); dividend allowance = £500`),
    costBasis: ex('Model documentation', `${docs}#cost-basis`, `Basisₘ₊₁ = 1000 + 80 + 50 − 5 = ${money(s.costBasis(1000, 80, 50, 5))}`, `Basisₘ = £1,000; Cₘ = £80; Dₘ = £50; Tₘ = £5`),
    giaNet: ex('Capital gains on shares · GOV.UK', `${gov}tax-sell-shares/work-out-your-gain`, `Net = 10000 − ${number(input.capitalGainsTax)} × max(0, 10000 − 5000 − 3000) ≈ ${money(s.giaNet(10000, 5000, input.capitalGainsTax))}`, `B = £10,000; Basis = £5,000; CGT rate = ${number(input.capitalGainsTax)} (${number(input.capitalGainsTax*100)}%); exemption = £3,000`),
    realValue: ex('Purchasing power · Wikipedia', `${wiki}Purchasing_power`, `Real value = 10000 / (1 + (${number(input.inflation)}))^${year} ≈ ${money(s.realValue(10000, input.inflation, year))}`, `B = £10,000; i = ${number(input.inflation)} (${number(input.inflation*100)}%); years = ${year}`),
  };
}

import * as d from './drawdown.js';
export function drawdownExamples(input: d.DrawdownInputs): Record<string, Example & {equation: string}> {
  const m = input.monthly, p = input.percentage, i = input.inflation;
  const principal = Object.values(input.opening).reduce((sum, value) => sum + value, 0);
  const r = (1 + input.annualReturn) * (1 - input.fee) - 1, n = input.endAge-input.startAge;
  const ex = (equation:string,reference:string,url:string,calculation:string,given:string) => ({equation,reference,url,calculation,given});
  const annuity = `${wiki}Annuity_(finance_theory)`;
  const selected = new Set<s.Wrapper>(['gia','isa']);
  const allocation: a.Allocation = {mode:'equal',selected,weights:a.amounts(()=>1),priorities:a.amounts(()=>1),custom:a.amounts()};
  const allocated = d.withdrawalAllocation(100,allocation,a.amounts(id=>id==='gia'?20:id==='isa'?200:0),65,18);
  const pension = d.pensionWithdrawalTax(10000,input.pensionAllowance,input.pensionTax);
  const gia = d.giaWithdrawalTax(10000,20000,10000,input.capitalGainsTax);
  return {
    fixedWithdrawal: ex('W = 12M','Model documentation',`${docs}#drawdown`, `W = 12 × ${number(m)} ≈ ${money(d.fixedWithdrawal(m))} gross per year`, `M = ${money(m)} per month; 12 months per year`),
    percentageWithdrawal: ex('W = max(0, Bp)','Proportionality · Wikipedia',`${wiki}Proportionality_(mathematics)`, `W = max(0, 100000 × ${number(p)}) ≈ ${money(d.percentageWithdrawal(100000,p))}`, `B = £100,000; p = ${number(p)} (${number(p*100)}%)`),
    inflationWithdrawal: ex('Wᵧ = 12M(1+i)ʸ','Geometric progression · Wikipedia',`${wiki}Geometric_progression`, `Wᵧ = 12 × ${number(m)} × (1 + (${number(i)}))^1 ≈ ${money(d.inflationWithdrawal(m,i,1))}`, `M = ${money(m)} per month; i = ${number(i)} (${number(i*100)}%); y = 1 elapsed year`),
    interestWithdrawal: ex('W = max(0, G)','Positive part · Wikipedia',`${wiki}Positive_and_negative_parts`, `W = max(0, 500) = ${money(d.interestWithdrawal(500))}\nW = max(0, −500) = ${money(d.interestWithdrawal(-500))}`, `G = £500 or −£500 (two cases)`),
    fixedDurationWithdrawal: ex('W = Pr/[1−(1+r)⁻ᴺ]; if r=0, W=P/N','Annuity · Wikipedia',annuity, `W = ${r===0?`${number(principal)} / ${n}`:`${number(principal)} × (${number(r)}) / [1 − (1 + (${number(r)}))^(−${n})]`} ≈ ${money(d.fixedDurationWithdrawal(principal,r,n))} per year`, `P = ${money(principal)}; r = ${number(r)} (${number(r*100)}%); N = ${n} years`),
    lumpWithdrawal: ex('W = L when a = a*; otherwise 0','Indicator function · Wikipedia',`${wiki}Indicator_function`, `W = ${money(d.lumpWithdrawal(input.lump,input.lumpAge,input.lumpAge))} (a = ${input.lumpAge} = a*)\nW = ${money(d.lumpWithdrawal(input.lump,input.lumpAge+1,input.lumpAge))} (a = ${input.lumpAge+1}, not a*)`, `L = ${money(input.lump)}; a* = ${input.lumpAge}; a = ${input.lumpAge} or ${input.lumpAge+1}`),
    dynamicWithdrawal: ex('Wᵧ = min(12M(1+i)ʸ, Bp)','Model documentation',`${docs}#drawdown`, `Wᵧ = min(12 × ${number(m)} × (1 + (${number(i)}))^1, 100000 × ${number(p)}) ≈ ${money(d.dynamicWithdrawal(m,i,1,100000,p))}`, `M = ${money(m)} per month; i = ${number(i)} (${number(i*100)}%); y = 1; B = £100,000; p = ${number(p)} (${number(p*100)}%)`),
    remainingBalance: ex('B next = max(0, B after growth − W actual)','Model documentation',`${docs}#drawdown`, `B next = max(0, 10500 − 1000) = ${money(d.remainingBalance(10500,1000))}`, `B after growth = £10,500; W actual = £1,000`),
    pensionWithdrawalTax: ex('F=min(0.25G,A); T=(G−F)t; A next=A−F','Pension tax-free amounts · GOV.UK',`${gov}tax-on-pension/tax-free`, `F = min(0.25 × 10000, ${number(input.pensionAllowance)}) ≈ ${money(pension.taxFree)}\nT = (10000 − ${number(pension.taxFree)}) × ${number(input.pensionTax)} ≈ ${money(pension.tax)}\nA next = ${number(input.pensionAllowance)} − ${number(pension.taxFree)} ≈ ${money(input.pensionAllowance-pension.taxFree)}`, `G = £10,000; A = ${money(input.pensionAllowance)}; t = ${number(input.pensionTax)} (${number(input.pensionTax*100)}%); tax-free share = 25%`),
    giaWithdrawalTax: ex('K sold = K×G/B; T=max(0,G−K sold−3000)t','Capital gains on shares · GOV.UK',`${gov}tax-sell-shares/work-out-your-gain`, `K sold = 10000 × 10000 / 20000 = ${money(gia.basisSold)}\nT = max(0, 10000 − ${number(gia.basisSold)} − 3000) × ${number(input.capitalGainsTax)} ≈ ${money(gia.tax)}`, `G = £10,000; B = £20,000; K = £10,000; t = ${number(input.capitalGainsTax)} (${number(input.capitalGainsTax*100)}%); exemption = £3,000`),
    lisaWithdrawalCharge: ex('T=0.25G before age 60; otherwise 0','LISA withdrawals · GOV.UK',`${gov}lifetime-isa/withdrawing-money-from-your-lifetime-isa`, `T = 0.25 × 1000 = ${money(d.lisaWithdrawalCharge(1000,59))} (age 59)\nT = ${money(d.lisaWithdrawalCharge(1000,60))} (age 60)`, `G = £1,000; age = 59 or 60; charge rate before 60 = 25%`),
    withdrawalShortfall: ex('S=max(0,W requested−W actual)','Model documentation',`${docs}#drawdown`, `S = max(0, 1000 − 800) = ${money(d.withdrawalShortfall(1000,800))}`, `W requested = £1,000; W actual = £800`),
    withdrawalAllocation: ex('For equal allocation: Gⱼ = min(W/N, accessible Bⱼ) initially.\nRedistribute remaining W − ΣGⱼ to accounts with capacity.\nΣGⱼ ≤ W; 0 ≤ Gⱼ ≤ accessible Bⱼ','Model documentation',`${docs}#drawdown`, `G_GIA = min(100 / 2, 20) = £20\nG_ISA = min(100 / 2, 200) = £50 initially\nG_ISA = 50 + (100 − 20 − 50) = ${money(allocated.isa)} after redistribution\nG_GIA = ${money(allocated.gia)}\nΣGⱼ = 20 + 80 = £100 ≤ W`, `W = £100; B_GIA = £20; B_ISA = £200; mode = equal; N = 2 selected accounts; adult age = 65; child age = 18`),
  };
}

export function foundationExamples(): Record<string, Example & {equation: string}> {
  const entries: [string, string, string, string, string][] = [
    ['arithmeticProgression', 'aₙ = a₁ + (n − 1)d', `a₆ = 1 + (6 − 1) × 1 = ${learning.arithmeticProgression(1,1,6)}`, 'Arithmetic_progression', 'a₁ = 1 (first term); d = 1 (common difference); n = 6 (sixth term)'],
    ['geometricProgression', 'aₙ = a₁ × q^(n − 1)', `a₆ = 1 × 2^(6 − 1) = ${learning.geometricProgression(1,2,6)}`, 'Geometric_progression', 'a₁ = 1 (first term); q = 2 (common ratio); n = 6 (sixth term)'],
    ['arithmeticSeries', 'Sₙ = n[2a₁ + (n − 1)d]/2', `S₆ = 6[2 × 1 + (6 − 1) × 1]/2 = ${learning.arithmeticSeries(1,1,6)}`, 'Arithmetic_progression#Sum', 'a₁ = 1 (first term); d = 1 (common difference); n = 6 (number of terms)'],
    ['geometricSeries', 'Sₙ = a₁(1 − qⁿ)/(1 − q); q = 1: Sₙ = na₁', `S₆ = 1 × (1 − 2^6)/(1 − 2) = ${learning.geometricSeries(1,2,6)}`, 'Geometric_series', 'a₁ = 1 (first term); q = 2 (common ratio); n = 6 (number of terms)'],
    ['percentageOf', 'Part = Vp/100', `Part = 80 × 25 / 100 = £${learning.percentageOf(80,25)}`, 'Percentage', 'V = £80 (whole quantity); p = 25 (percentage)'],
    ['simpleInterest', 'B = P(1 + nr)', `B = 100 × (1 + 10 × 0.10) = £${learning.simpleInterest(100,.1,10)}`, 'Interest#Simple_interest', 'P = £100 (principal); r = 0.10 (10% per period); n = 10 (periods)'],
  ];
  return Object.fromEntries(entries.map(([name,equation,calculation,reference,given])=>[name,{equation,calculation,given,url:`${wiki}${reference}`,reference:reference.split('#')[0].replaceAll('_',' ')}]));
}
