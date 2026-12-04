import { defaults, eligible, forecast, futureValue, monthlyRate, realValue, pensionContribution, lisaContribution, wrappers, type Inputs, type Wrapper, type Point } from './simulator';
import { drawChart, chartYearAt, type Series, type SeriesId } from './chart';
import { amounts, forecastPortfolio, independentAllocation, type Mode, type Allocation } from './allocation';
import simulatorSource from './simulator.ts?raw';
import allocationSource from './allocation.ts?raw';

const repository = 'https://github.com/paul-marquick/uk-investment-simulator/blob/master/src/';
// Read the actual source at build time so line anchors follow edits automatically.
function sourceLink(name: string): string {
  for (const [file, source] of [['simulator.ts', simulatorSource], ['allocation.ts', allocationSource]]) {
    const lines = source.split('\n');
    const start = lines.findIndex(line => line.startsWith(`export function ${name}(`));
    if (start < 0) continue;
    const end = lines.findIndex((line, i) => i > start && line === '}');
    return `${repository}${file}#L${start + 1}-L${end < 0 ? start + 1 : end + 1}`;
  }
  throw new Error(`No source function for ${name}`);
}

function element<T extends HTMLElement = HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}
const form = element<HTMLFormElement>('inputs');
const slider = element<HTMLInputElement>('year');
const real = element<HTMLInputElement>('real');
const net = element<HTMLInputElement>('net');
const chart = document.querySelector<SVGSVGElement>('#chart')!;
const money = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 });
const pounds = (value: number) => money.format(value);
const percent = (value: number) => `${(value * 100).toFixed(3)}%`;
const rates = new Set<keyof Inputs>(['increase', 'annualReturn', 'fee', 'cashReturn', 'inflation', 'dividendYield', 'dividendTax', 'capitalGainsTax', 'pensionTax']);
const visible = new Set<Wrapper>(wrappers.map(w => w.id));
let inputs = { ...defaults };
let series: Series;
const mode = element<HTMLSelectElement>('allocation-mode');
const showTotal = element<HTMLInputElement>('show-total');
const allocation: Allocation = { mode: 'independent', selected: visible, weights: amounts(() => 1), priorities: amounts(id => wrappers.findIndex(w => w.id === id) + 1), custom: amounts(() => defaults.monthly / wrappers.length) };
let portfolio: ReturnType<typeof forecastPortfolio> | undefined;
const shared = () => allocation.mode !== 'independent';
const pennies = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });
function calculate(): void {
  if (shared()) {
    portfolio = forecastPortfolio(inputs, allocation);
    series = { ...portfolio.series, total: portfolio.total };
  } else {
    portfolio = undefined;
    const budgets = independentAllocation(inputs.monthly, new Set(wrappers.map(w => w.id)));
    const individual = Object.fromEntries(wrappers.map(w => [w.id, forecast(w.id, { ...inputs, monthly: budgets[w.id] })])) as Omit<Series, 'total'>;
    series = { ...individual, total: [] };
  }
}
function refreshAllocation(): void {
  const action = visible.size ? 'Deselect all wrappers' : 'Select all wrappers';
  const toggle = element<HTMLButtonElement>('toggle-wrappers');
  toggle.title = action;
  toggle.setAttribute('aria-label', action);
  document.getElementById('toggle-wrapper-marks')!.setAttribute('d', visible.size
    ? 'M3 3l4 4m0-4L3 7M3 10l4 4m0-4l-4 4M3 17l4 4m0-4l-4 4'
    : 'M2 5l2 2 4-4M2 12l2 2 4-4M2 19l2 2 4-4');
  for (const checkbox of document.querySelectorAll<HTMLInputElement>('[data-wrapper]')) {
    checkbox.checked = visible.has(checkbox.dataset.wrapper as Wrapper);
  }
  for (const w of wrappers) {
    const control = element<HTMLInputElement>(`amount-${w.id}`);
    const label = element(`amount-label-${w.id}`);
    const value = element(`allocation-${w.id}`);
    control.hidden = !['weighted', 'priority', 'custom'].includes(allocation.mode);
    control.disabled = !visible.has(w.id);
    if (allocation.mode === 'weighted') { control.value = String(allocation.weights[w.id]); control.max = '100'; control.step = 'any'; label.textContent = 'Weight'; }
    if (allocation.mode === 'priority') { control.value = String(allocation.priorities[w.id]); control.max = '6'; control.step = '1'; label.textContent = 'Priority (1 first)'; }
    if (allocation.mode === 'custom') { control.value = String(allocation.custom[w.id]); control.max = '100000'; control.step = 'any'; label.textContent = 'Target £/month'; }
    control.min = allocation.mode === 'priority' ? '1' : '0';
    label.hidden = control.hidden;
    value.textContent = portfolio ? `${pennies.format(portfolio.firstMonth[w.id])} first month` : '';
  }
  element('total-control').hidden = !shared();
  const summary = element('budget-summary');
  summary.hidden = !portfolio;
  if (portfolio) {
    const invested = Object.values(portfolio.firstMonth).reduce((sum, cost) => sum + cost, 0);
    summary.textContent = `First month · Budget ${pennies.format(inputs.monthly)} · Invested ${pennies.format(invested)} · Unallocated ${pennies.format(Math.max(0, inputs.monthly - invested))}`;
  }
  element('allocation-note').textContent = !shared() ? 'Each selected wrapper receives the full monthly budget in a separate scenario.' :
    `One shared budget of ${pennies.format(inputs.monthly)}/month. ${allocation.mode === 'custom' ? 'Targets are capped; over-budget targets scale down and unused cash stays outside.' : allocation.mode === 'priority' ? 'Lower rank numbers are funded first; ties follow displayed order.' : 'Unused capacity is redistributed to eligible selected wrappers with positive weights.'} ${portfolio && portfolio.openingUnused > .005 ? `${pennies.format(portfolio.openingUnused)} of the opening pot is unallocated.` : ''}`;
}

function readInputs(): Inputs | null {
  if (!form.checkValidity()) return null;
  const result = { ...defaults };
  const values = new FormData(form);
  for (const key of Object.keys(defaults) as (keyof Inputs)[]) {
    result[key] = Number(values.get(key)) / (rates.has(key) ? 100 : 1);
  }
  return result.endAge > result.startAge ? result : null;
}
function display(value: number, year: number): number {
  return real.checked ? realValue(value, inputs.inflation, year) : value;
}
function graphValue(point: Point): number | null {
  const value = net.checked ? point.net : point.balance;
  return value === null ? null : display(value, point.year);
}
function render(animate = false, rescale = false, transition = false): void {
  const year = Number(slider.value);
  renderExample(year);
  element('year-label').textContent = `Year ${year} · Adult ${inputs.startAge + year} · Child ${inputs.childAge + year}`;
  element('results').innerHTML = wrappers.filter(w => visible.has(w.id)).map(w => {
    const p = series[w.id][year];
    const amount = (v: number) => pounds(display(v, year));
    const available = eligible(w.id, inputs);
    const name = w.id === 'jisa' ? (inputs.childAge + year < 18 ? 'JISA' : 'JISA → ISA') : w.name;
    return `<tr><td><span class="dot" style="background:${w.color}"></span>${name}</td>
      <td>${pounds(p.paid)}</td><td>${pounds(p.boost)}</td>
      <td>${available ? amount(p.balance) : 'Ineligible'}</td>
      <td>${p.net === null ? (available ? 'Locked' : '—') : amount(p.net)}</td><td>${shared() ? '—' : pounds(p.unused)}</td></tr>`;
  }).join('');
  if (portfolio) {
    const p = portfolio.total[year];
    element('results').insertAdjacentHTML('beforeend', `<tr class="total-row"><td>Total portfolio</td><td>${pounds(p.paid)}</td><td>${pounds(p.boost)}</td><td>${pounds(display(p.balance, year))}</td><td>${pounds(display(p.net ?? 0, year))}</td><td>${pounds(p.unused)}</td></tr>`);
  }
  const available = new Set<SeriesId>(wrappers.filter(w => eligible(w.id, inputs)).map(w => w.id));
  const selected = new Set<SeriesId>(visible);
  if (shared() && showTotal.checked) { available.add('total'); selected.add('total'); }
  drawChart(chart, series, {
    years: inputs.endAge - inputs.startAge, startAge: inputs.startAge, year,
    visible: selected, eligible: available, value: graphValue, animate, rescale, transition, stableScale: shared(),
  });
  element('chart-note').textContent = `${real.checked ? 'Today’s pounds.' : 'Nominal pounds.'} ${net.checked ? 'Estimated full withdrawal; locked accounts are omitted until accessible.' : 'Account balances before final withdrawal tax or charges.'} Click the chart or use the slider to inspect a year. ${shared() ? 'Shared contributions and balances recalculate when selection changes. The axis stays fixed unless more space is needed; replay resets the scale. Total net sums only accessible amounts (including the child’s). ' : 'The vertical axis adjusts to selected wrappers; financial values are unchanged. '}Identical forecasts may overlap.`;
}
function renderExample(year: number): void {
  const rate = monthlyRate(inputs.annualReturn, inputs.fee);
  const months = year * 12;
  const { initial, monthly } = inputs;
  const result = futureValue(initial, monthly, rate, months);
  const r = Number(rate.toPrecision(9));
  element('worked-equation').textContent = rate === 0
    ? `FV = ${initial} + ${monthly} × ${months} ≈ ${pennies.format(result)}`
    : `FV = ${initial}(1 + (${r}))^${months} + ${monthly}[(1 + (${r}))^${months} − 1]/(${r}) ≈ ${pennies.format(result)}`;
  element('worked-year').textContent = `After ${year} years (${months} months), with r ≈ ${r} per month.`;
}
function renderEquations(): void {
  const rate = monthlyRate(inputs.annualReturn, inputs.fee);
  const allocationEquations: Record<Mode, {title: string; equations: string[][]; note: string}> = {
    independent: {title: 'Independent allocation', equations: [['independentAllocation', 'Cⱼ = C for selected wrappers']], note: 'C is the budget per independent scenario.'},
    equal: {title: 'Equal allocation', equations: [['equalAllocation', 'Cⱼ = C / N'], ['redistribute', 'Repeat allocation of remaining C among eligible wrappers until budget or capacity is exhausted']], note: 'N is the number of selected wrappers. Allowances and age rules can change the actual allocation.'},
    weighted: {title: 'Weighted allocation', equations: [['weightedAllocation', 'Cⱼ = C × wⱼ / Σwₖ'], ['redistribute', 'Reallocate remaining budget in proportion to eligible positive weights']], note: 'Weights are relative; they need not sum to 100. Zero means no allocation.'},
    priority: {title: 'Priority allocation', equations: [['priorityAllocation', 'Cⱼ = min(C remaining, Aⱼ, applicable shared ISA cap)']], note: 'Visit wrappers in rank order; A is remaining out-of-pocket contribution capacity.'},
    custom: {title: 'Custom allocation', equations: [['customAllocation', 's = min(1, C / Σqₖ); Cⱼ = min(sqⱼ, Aⱼ)']], note: 'q is the monthly target after escalation. If the adult ISA group exceeds its shared cap, its allocations are reduced proportionally. Unused cash is not redistributed.'},
  };
  const blocks = [allocationEquations[allocation.mode],
    ...(shared() ? [{title: 'Portfolio total', equations: [['portfolioTotal', 'B total = ΣBⱼ; accessible net = Σ accessible netⱼ']], note: 'Combined adult and child balances; locked pots are excluded only from accessible net.'}] : []),
    { title: 'Compound growth', equations: [
      ['monthlyRate', `r = [(1 + R)(1 − f)]^(1/12) − 1 = ${percent(rate)}`],
      ['monthlyBalance', 'Bₘ₊₁ = max(0, Bₘ(1 + r) − Tₘ) + Cₘ'],
    ], note: 'B = balance, R = annual total return, f = fee, T = monthly tax (zero for sheltered growth), C = gross contribution. Cash ISA uses its own rate and zero fee.' },
    { title: 'Closed-form future value', equations: [
      ['futureValue', 'FV = P(1 + r)ᴺ + C[(1 + r)ᴺ − 1]/r; if r = 0, FV = P + NC'],
    ], note: 'Reference formula and test of the monthly recurrence for constant contributions and no additional tax. P = opening balance; N = months.' },
    { title: 'Contributions', equations: [
      ['contributionBudget', 'Budgetᵧ = M(1 + g)ʸ'],
      ['monthlyContribution', 'Cost = min(Budgetᵧ, max(0, A)/u)'],
    ], note: 'M = initial monthly budget, g = annual contribution increase, y = elapsed years, A = remaining annual allowance; u = 1 except SIPP (1.25). Cost is the out-of-pocket contribution.' },
    { title: 'ISA / JISA', equations: [
      ['isaNet', 'Net = B when accessible; otherwise unavailable'],
    ], note: 'Adult cap £20,000; JISA cap £9,000 until 18. Gross contribution equals cost.' },
    { title: 'SIPP', equations: [
      ['pensionContribution', `C = Cost / 0.8 (${pounds(pensionContribution(inputs.monthly))} per full budget, before allocation/limits)`],
      ['pensionNet', 'Net = B − [B − min(0.25B, £268,275)] × t (age ≥ 57)'],
    ], note: 't = assumed withdrawal tax. Access at 57 in this long-term model.' },
    { title: 'LISA', equations: [
      ['lisaContribution', `C = 1.25 × Cost (${pounds(lisaContribution(inputs.monthly))} per full budget, before allocation/limits)`],
      ['lisaNet', 'Net = 0.75B before 60; otherwise B'],
    ], note: '£4,000 annual subscription cap; contributions stop at 50.' },
    { title: 'GIA', equations: [
      ['dividendIncome', 'Dₘ = Bₘ × dividend yield / 12'],
      ['dividendTax', 'Tₘ = tᴅ[max(0, S + Dₘ − £500) − max(0, S − £500)]'],
      ['costBasis', 'Basisₘ₊₁ = Basisₘ + Cₘ + Dₘ − Tₘ'],
      ['giaNet', 'Net = B − CGT rate × max(0, B − Basis − £3,000)'],
    ], note: 'S = cumulative dividends earlier in the simulated tax year, tᴅ = dividend tax rate. Monthly balance uses monthlyBalance() above.' },
    { title: 'Inflation', equations: [
      ['realValue', `Real value = B / (1 + i)^years`],
    ], note: `i = ${percent(inputs.inflation)} (annual inflation rate). Converts the balance into today’s purchasing power.` },
  ];
  element('equations').innerHTML = blocks.map(({title, equations, note}) =>
    `<div><h3>${title}</h3>${equations.map(([name, equation]) =>
      `<p class="equation"><a class="function-name" href="${sourceLink(name)}" target="_blank" rel="noopener noreferrer">${name}()</a><code>${equation}</code></p>`).join('')}<p>${note}</p></div>`).join('');
}
function update(): void {
  const next = readInputs();
  const error = element('error');
  error.hidden = next !== null;
  if (!next) { error.textContent = 'Enter valid assumptions and an end age greater than the start age. Showing the last valid forecast.'; return; }
  const previousYear = Number(slider.value);
  const atEnd = previousYear === Number(slider.max);
  inputs = next;
  const years = inputs.endAge - inputs.startAge;
  calculate();
  refreshAllocation();
  slider.max = String(years);
  slider.value = String(atEnd ? years : Math.min(previousYear, years));
  element('duration').textContent = `${years} years · ${years * 12} months`;
  renderEquations();
  render(true);
}
element('legend').innerHTML = wrappers.map(w => `<div class="allocation-item"><label><input type="checkbox" data-wrapper="${w.id}" checked><span class="dot" style="background:${w.color}"></span>${w.name}</label><label for="amount-${w.id}" id="amount-label-${w.id}" class="allocation-value" hidden></label><input id="amount-${w.id}" data-amount="${w.id}" type="number" hidden><span class="allocation-value" id="allocation-${w.id}"></span></div>`).join('');
function allocationChanged(): void {
  calculate();
  refreshAllocation();
  renderEquations();
  render(false, true, shared());
}
mode.addEventListener('change', () => {
  allocation.mode = mode.value as Mode;
  calculate(); refreshAllocation(); renderEquations(); render(false, true, true);
});
showTotal.addEventListener('change', () => render(false, true));
element('toggle-wrappers').addEventListener('click', () => {
  if (visible.size) visible.clear();
  else for (const wrapper of wrappers) visible.add(wrapper.id);
  allocationChanged();
});
element('legend').addEventListener('change', event => {
  const input = event.target as HTMLInputElement;
  if (input.dataset.amount) {
    const id = input.dataset.amount as Wrapper;
    if (!input.checkValidity() || input.value === '') { refreshAllocation(); return; }
    const target = allocation.mode === 'weighted' ? allocation.weights : allocation.mode === 'priority' ? allocation.priorities : allocation.custom;
    target[id] = Number(input.value);
    allocationChanged();
    return;
  }
  const wrapper = input.dataset.wrapper as Wrapper;
  if (input.checked) visible.add(wrapper); else visible.delete(wrapper);
  allocationChanged();
});
const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
function selectTab(selected: HTMLButtonElement): void {
  for (const tab of tabs) {
    const active = tab === selected;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    element(tab.getAttribute('aria-controls')!).hidden = !active;
  }
}
for (const tab of tabs) {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', event => {
    let index = tabs.indexOf(tab);
    if (event.key === 'ArrowRight') index = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') index = (index + tabs.length - 1) % tabs.length;
    else if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = tabs.length - 1;
    else return;
    event.preventDefault();
    selectTab(tabs[index]);
    tabs[index].focus();
  });
}
form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('input', update);
form.addEventListener('reset', () => requestAnimationFrame(() => {
  slider.value = slider.max;
  update();
}));
slider.addEventListener('input', () => render());
chart.addEventListener('click', event => {
  const year = chartYearAt(chart, event, inputs.endAge - inputs.startAge);
  if (year === null) return;
  slider.value = String(year);
  render();
});
real.addEventListener('change', () => render(true));
net.addEventListener('change', () => render(true));
element('replay').addEventListener('click', () => render(true));
update();
