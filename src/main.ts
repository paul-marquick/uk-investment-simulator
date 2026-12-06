import './theme';
import { initLearn } from './learn-ui';
import { lessons } from './lessons';
import learningSource from './learning.ts?raw';
import { defaults, eligible, forecast, monthlyRate, realValue, pensionContribution, lisaContribution, wrappers, type Inputs, type Wrapper, type Point } from './simulator';
import { drawChart, chartYearAt, seriesColor, type Series, type SeriesId } from './chart';
import { amounts, forecastPortfolio, independentAllocation, type Mode, type Allocation } from './allocation';
import { workedExamples, drawdownExamples, foundationExamples } from './examples';
import { concepts, variables } from './mathematics';
import { syncDrawdown, drawdownExampleInputs } from './drawdown-ui';
import drawdownSource from './drawdown.ts?raw';
import simulatorSource from './simulator.ts?raw';
import allocationSource from './allocation.ts?raw';

const repository = 'https://github.com/paul-marquick/uk-investment-simulator/blob/master/src/';
// Read the actual source at build time so line anchors follow edits automatically.
function sourceLink(name: string): string {
  for (const [file, source] of [['simulator.ts', simulatorSource], ['allocation.ts', allocationSource], ['drawdown.ts', drawdownSource], ['learning.ts', learningSource]]) {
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
const allocation: Allocation = { mode: 'independent', selected: visible, weights: amounts(() => 50), priorities: amounts(id => wrappers.findIndex(w => w.id === id) + 1), custom: amounts(() => defaults.monthly / wrappers.length) };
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
  syncDrawdown(inputs, series, shared(), visible);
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
  element('legend').dataset.mode = allocation.mode;
  const totalWeight = wrappers.reduce((sum, x) => sum + (visible.has(x.id) ? allocation.weights[x.id] : 0), 0);
  for (const w of wrappers) {
    const control = element<HTMLInputElement>(`amount-${w.id}`);
    const label = element(`amount-label-${w.id}`);
    const value = element(`allocation-${w.id}`);
    const bar = element<HTMLProgressElement>(`share-${w.id}`);
    control.hidden = !['weighted', 'priority', 'custom'].includes(allocation.mode);
    control.disabled = !visible.has(w.id);
    control.type = allocation.mode === 'custom' ? 'number' : 'range';
    control.min = allocation.mode === 'priority' ? '1' : '0';
    if (allocation.mode === 'weighted') { control.max = '100'; control.step = '1'; control.value = String(allocation.weights[w.id]); label.textContent = `Weight ${allocation.weights[w.id]}`; }
    if (allocation.mode === 'priority') { control.max = '6'; control.step = '1'; control.value = String(allocation.priorities[w.id]); label.textContent = `Rank ${allocation.priorities[w.id]}`; }
    if (allocation.mode === 'custom') { control.max = '100000'; control.step = 'any'; control.value = String(allocation.custom[w.id]); label.textContent = 'Target £/month'; }
    label.hidden = control.hidden;
    const share = allocation.mode === 'weighted' ? `${visible.has(w.id) && totalWeight > 0 ? (100 * allocation.weights[w.id] / totalWeight).toFixed(1) : '0.0'}% target · ` : '';
    const actual = portfolio?.firstMonth[w.id] ?? 0;
    const fraction = inputs.monthly > 0 ? Math.min(1, actual / inputs.monthly) : 0;
    const custom = allocation.mode === 'custom';
    bar.hidden = !custom;
    bar.value = fraction;
    bar.setAttribute('aria-label', `${w.name}: ${(fraction * 100).toFixed(1)}% of monthly budget invested`);
    value.hidden = !shared();
    value.textContent = portfolio ? `${share}${pennies.format(actual)}/month${custom ? ` · ${(fraction * 100).toFixed(1)}%` : ''}` : '';
    control.setAttribute('aria-label', `${w.name} ${allocation.mode === 'priority' ? 'priority rank (1 first)' : allocation.mode === 'weighted' ? 'relative weight' : 'monthly target'}`);
  }
  element('total-control').hidden = !shared();
  const summary = element('budget-summary');
  summary.hidden = !portfolio;
  if (portfolio) {
    const invested = Object.values(portfolio.firstMonth).reduce((sum, cost) => sum + cost, 0);
    summary.textContent = `First month · Budget ${pennies.format(inputs.monthly)} · Invested ${pennies.format(invested)} · Unallocated ${pennies.format(Math.max(0, inputs.monthly - invested))}`;
  }
  element('allocation-note').textContent = !shared() ? 'Each selected wrapper receives the full monthly budget in a separate scenario.' :
    `One shared budget of ${pennies.format(inputs.monthly)}/month. ${allocation.mode === 'custom' ? 'Enter monthly targets in pounds. Bars show the actual first-month share of the budget, after limits (not bonuses or relief). Over-budget targets scale down; unused cash stays outside.' : allocation.mode === 'priority' ? 'Lower rank numbers are funded first; ties follow displayed order.' : 'Unused capacity is redistributed to eligible selected wrappers with positive weights.'} ${portfolio && portfolio.openingUnused > .005 ? `${pennies.format(portfolio.openingUnused)} of the opening pot is unallocated.` : ''}`;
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
  renderExamples(year);
  element('year-label').textContent = `Year ${year} · Adult ${inputs.startAge + year} · Child ${inputs.childAge + year}`;
  element('results').innerHTML = wrappers.filter(w => visible.has(w.id)).map(w => {
    const p = series[w.id][year];
    const amount = (v: number) => pounds(display(v, year));
    const available = eligible(w.id, inputs);
    const name = w.id === 'jisa' ? (inputs.childAge + year < 18 ? 'JISA' : 'JISA → ISA') : w.name;
    return `<tr><td><span class="dot" style="background:${seriesColor(w.id, w.color)}"></span>${name}</td>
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
function renderExamples(year: number): void {
  const examples = workedExamples(inputs, year);
  for (const output of document.querySelectorAll<HTMLElement>('[data-example]')) {
    output.textContent = examples[output.dataset.example!].calculation;
  }
  for (const output of document.querySelectorAll<HTMLElement>('[data-example-given]')) {
    output.textContent = examples[output.dataset.exampleGiven!].given;
  }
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
  const blocks = [...Object.values(allocationEquations).map(block => ({...block, equations: block.equations.filter(([name]) => name !== 'redistribute')})),
    {title: 'Redistribution and portfolio totals', equations: [['redistribute', 'Cⱼ = min(C remaining × wⱼ / Σw, remaining capacity Aⱼ)\nC remaining = C remaining − ΣCⱼ\nRepeat with eligible positive weights; accumulate the allocations, respecting the shared ISA cap.'], ['portfolioTotal', 'B total = ΣBⱼ\nAccessible net = Σ accessible netⱼ']], note: 'Combined adult and child balances; locked pots are excluded only from accessible net.'},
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
  const open = new Set(Array.from(document.querySelectorAll<HTMLDetailsElement>('#equations details[open]'), detail => detail.dataset.function));
  const examples = workedExamples(inputs, Number(slider.value));
  element('equations').innerHTML = blocks.map(({title, equations, note}) =>
    `<div><h3>${title}</h3><p>${note}</p>${equations.map(([name, equation]) => equationEntry(name,equation,examples[name],open.has(name),true)).join('')}</div>`).join('');
}
function equationEntry(name: string, equation: string, example: {url:string;reference:string;calculation:string;given:string}, open: boolean, accumulation: boolean): string {
  const [title, discipline, rationale] = concepts[name];
  const related = lessons.map((lesson, i) => ({lesson, i})).filter(({lesson}) => lesson.functions.includes(name));
  return `<details id="math-${name}" class="math-entry equation" data-function="${name}" ${open?'open':''}><summary>${title}</summary>
    <p class="muted">${discipline}</p><code>${equation}</code><p><strong>Variables:</strong> ${variables[name]}</p><p><strong>Derivation / model:</strong> ${rationale}</p>
    <div class="equation-links"><a class="function-name" href="${sourceLink(name)}" target="_blank" rel="noopener noreferrer">${name}()</a>
    <a class="reference-link" href="${example.url}" target="_blank" rel="noopener noreferrer">Reference: ${example.reference}</a></div>
    <p><strong>Worked example</strong></p><p class="example-given"><strong>Given:</strong> <span ${accumulation?`data-example-given="${name}"`: ''}>${example.given}</span></p><code class="example-calculation" ${accumulation?`data-example="${name}"`:''}>${example.calculation}</code>${related.length ? `<p class="related-links"><strong>Learn:</strong> ${related.map(({lesson, i}) => `<a href="#lesson-title" data-lesson-link="${i}">${i+1}. ${lesson.title}</a>`).join(' · ')}</p>` : ''}</details>`;
}
function renderFoundations(): void {
  element('foundation-equations').innerHTML = '<h3>Foundational mathematics</h3><p>Start with the Learn tab for a step-by-step introduction.</p>' + Object.entries(foundationExamples()).map(([name,example])=>equationEntry(name,example.equation,example,false,false)).join('');
}
function renderDrawdownEquations(): void {
  const config = drawdownExampleInputs();
  if(!config) return;
  const open = new Set(Array.from(document.querySelectorAll<HTMLDetailsElement>('#draw-equations details[open]'), detail => detail.dataset.function));
  const examples = drawdownExamples(config);
  element('draw-equations').innerHTML = `<div><h3>Drawdown and withdrawal taxation</h3><p>Annual end-of-year gross withdrawals; examples use the last valid drawdown assumptions.</p>${Object.entries(examples).map(([name, example])=>equationEntry(name,example.equation,example,open.has(name),false)).join('')}</div>`;
}
 document.addEventListener('drawdown-updated',renderDrawdownEquations);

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
element('legend').innerHTML = wrappers.map(w => `<div class="allocation-item"><label><input class="form-check-input" type="checkbox" data-wrapper="${w.id}" checked><span class="dot" style="background:${seriesColor(w.id, w.color)}"></span>${w.name}</label><label for="amount-${w.id}" id="amount-label-${w.id}" class="allocation-value" hidden></label><input id="amount-${w.id}" data-amount="${w.id}" type="number" hidden><progress class="allocation-share" id="share-${w.id}" max="1" value="0" style="--account-color:${seriesColor(w.id, w.color)}" hidden></progress><span class="allocation-value" id="allocation-${w.id}" hidden></span></div>`).join('');
function allocationChanged(): void {
  calculate();
  refreshAllocation();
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
function changeAllocationControl(event: Event): void {
  const input = event.target as HTMLInputElement;
  if (input.dataset.amount) {
    const id = input.dataset.amount as Wrapper;
    if (!input.checkValidity() || input.value === '') { refreshAllocation(); return; }
    const target = allocation.mode === 'weighted' ? allocation.weights : allocation.mode === 'priority' ? allocation.priorities : allocation.custom;
    target[id] = Number(input.value);
    allocationChanged();
    return;
  }
  if (!input.dataset.wrapper) return;
  const wrapper = input.dataset.wrapper as Wrapper;
  if (input.checked) visible.add(wrapper); else visible.delete(wrapper);
  allocationChanged();
}
element('legend').addEventListener('input', event => {
  if ((event.target as HTMLInputElement).type === 'range') changeAllocationControl(event);
});
element('legend').addEventListener('change', event => {
  if ((event.target as HTMLInputElement).type !== 'range') changeAllocationControl(event);
});
const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
function selectTab(selected: HTMLButtonElement): void {
  for (const tab of tabs) {
    const active = tab === selected;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    element(tab.getAttribute('aria-controls')!).hidden = !active;
  }
  if (selected.id === 'simulator-tab') element('replay').click();
  if (selected.id === 'drawdown-tab') element('draw-replay').click();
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
function openEquation(name: string): void {
  const entry = document.getElementById(`math-${name}`) as HTMLDetailsElement | null;
  if (!entry) return;
  selectTab(element<HTMLButtonElement>('mathematics-tab'));
  entry.open = true;
  entry.querySelector('summary')?.focus({preventScroll: true});
  entry.scrollIntoView({block: 'start'});
}
const openLesson = initLearn(sourceLink, openEquation);
element('mathematics-panel').addEventListener('click', event => {
  const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[data-lesson-link]');
  if (!link) return;
  event.preventDefault();
  openLesson(Number(link.dataset.lessonLink));
});
renderFoundations();
update();
