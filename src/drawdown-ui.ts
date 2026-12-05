import { defaults, wrappers, type Inputs, type Point, type Wrapper } from './simulator';
import { amounts, type Allocation, type Mode } from './allocation';
import { forecastDrawdown, type DrawdownInputs, type DrawdownPoint, type WithdrawalStrategy } from './drawdown';
import { drawChart, chartYearAt, seriesColor, type Series } from './chart';

const form = document.querySelector<HTMLFormElement>('#drawdown-inputs')!;
const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
const money = (v: number) => v.toLocaleString('en-GB', {style:'currency',currency:'GBP',maximumFractionDigits:0});
const svg = document.querySelector<SVGSVGElement>('#draw-chart')!;
const yearSlider = get<HTMLInputElement>('draw-year');
const extra = [
  {id:'total',name:'Total remaining capital',color:'#17212f',dash:''},
  {id:'baseline',name:'Without withdrawals',color:'#64748b',dash:'8 5'},
  {id:'gross',name:'Annual gross withdrawal',color:'#b45309',dash:'7 3'},
  {id:'net',name:'Annual net receipts',color:'#0f766e',dash:'2 4'},
  {id:'received',name:'Cumulative net receipts',color:'#0f766e',dash:'10 4 2 4'},
  {id:'shortfall',name:'Cumulative gross shortfall',color:'#b45309',dash:'2 4'},
];
// Paint the total behind individual accounts, so a single-account scenario keeps its colour.
const curves = [extra[0], ...wrappers, ...extra.slice(1)];
const notes: Record<WithdrawalStrategy,string> = {
  fixed:'Fixed annual gross withdrawal = 12 × monthly equivalent.', percentage:'Withdraw a percentage of the opening balance each year.', inflation:'Increase the initial withdrawal with inflation each year.', interest:'Withdraw positive net investment growth only (across all included balances before withdrawal tax).', duration:'Fixed annual payment calculated using the investment return after fees. Exact depletion requires uniform returns, no additional tax and full accessibility; mixed wrappers may differ.', lump:'One gross withdrawal at the chosen year-end age.', dynamic:'An inflation-adjusted target capped at a percentage of the opening balance. This is one illustrative feedback rule, not a safe-withdrawal recommendation.'
};
let accumulation: Inputs = defaults, sourceSeries: Series | undefined, shared = false, selected = new Set<Wrapper>();
let points: DrawdownPoint[] = [], baseline: DrawdownPoint[] = [], config: DrawdownInputs | undefined;
const weights = amounts(() => 50), priorities = amounts(id => wrappers.findIndex(w => w.id === id)+1), custom = amounts(() => 100);
const enabled = new Set<Wrapper>(wrappers.map(w=>w.id));
get('manual-balances').innerHTML = wrappers.map(w=>`<label>${w.name} (£)<input class="form-control" name="opening-${w.id}" type="number" min="0" max="100000000" step="any" value="${w.id==='isa'?250000:0}" required></label>`).join('');
get('draw-accounts').innerHTML = wrappers.map(w=>`<div class="allocation-item"><label><input class="form-check-input" type="checkbox" data-draw-wrapper="${w.id}" checked><span class="dot" style="background:${seriesColor(w.id, w.color)}"></span>${w.name}</label><span class="allocation-value" id="draw-value-${w.id}"></span><input data-draw-allocation="${w.id}" id="draw-amount-${w.id}" type="range" aria-label="${w.name} withdrawal allocation"></div>`).join('');
const num = (name: string) => Number(field(name).value);
function configureControls(): void {
  const strategy = field('strategy').value;
  const shown = strategy === 'fixed' || strategy === 'inflation' ? ['monthly'] : strategy === 'dynamic' ? ['monthly','percentage'] : strategy === 'percentage' ? ['percentage'] : strategy === 'lump' ? ['lump','lumpAge'] : [];
  for (const el of form.querySelectorAll<HTMLElement>('[data-draw-field]')) { el.hidden = !shown.includes(el.dataset.drawField!); (el.querySelector('input')!).disabled = el.hidden; }
  const manual = field('source').value === 'manual';
  field('startAge').readOnly = !manual;
  get('manual-opening').hidden = !manual;
  for (const el of get('manual-opening').querySelectorAll<HTMLInputElement>('input')) el.disabled = !manual;
  get('draw-scenario-label').hidden = manual || shared;
  const mode = field('allocation').value;
  for (const w of wrappers) {
    const control = get<HTMLInputElement>(`draw-amount-${w.id}`);
    control.hidden = mode === 'equal';
    control.disabled = !enabled.has(w.id);
    control.type = mode === 'custom' ? 'number' : 'range';
    control.min = mode === 'priority' ? '1' : '0';
    control.max = mode === 'priority' ? '6' : mode === 'weighted' ? '100' : '10000000';
    control.step = mode === 'custom' ? 'any' : '1';
    control.value = String((mode === 'priority' ? priorities : mode === 'custom' ? custom : weights)[w.id]);
    get(`draw-value-${w.id}`).textContent = mode === 'equal' ? '' : mode === 'priority' ? `Rank ${control.value}` : mode === 'weighted' ? `Weight ${control.value}` : 'Target £/month';
  }
  get('draw-strategy-note').textContent = notes[strategy as WithdrawalStrategy];
}
function read(): DrawdownInputs | undefined {
  const manual = field('source').value === 'manual';
  const scenario = field('scenario').value as Wrapper;
  const fromChild = !manual && !shared && scenario === 'jisa';
  const start = manual ? num('startAge') : fromChild ? accumulation.childAge + accumulation.endAge - accumulation.startAge : accumulation.endAge;
  if (!manual) field('startAge').value = String(start);
  // Child-only scenarios may start below adult age 18; access remains locked until 18.
  field('startAge').min = manual ? '18' : '0';
  if (!form.checkValidity() || num('endAge') <= start || (field('strategy').value === 'lump' && (num('lumpAge') <= start || num('lumpAge') > num('endAge')))) return;
  const opening = manual ? amounts(id=>num(`opening-${id}`)) : amounts(id => sourceSeries && (shared ? selected.has(id) : id === scenario && selected.has(id)) ? sourceSeries[id].at(-1)!.balance : 0);
  if (!fromChild && !field('allowChild').checked) opening.jisa = 0;
  const giaBasis = manual ? num('giaBasis') : opening.gia > 0 ? sourceSeries?.gia.at(-1)?.basis ?? opening.gia : 0;
  const childAge = manual ? num('childAge') : accumulation.childAge + accumulation.endAge - accumulation.startAge;
  const allocation: Allocation = {mode: field('allocation').value as Mode, weights, priorities, custom, selected:new Set([...enabled].filter(id => id !== 'jisa' || field('allowChild').checked || fromChild))};
  if (fromChild) allocation.selected = new Set(enabled.has('jisa') ? ['jisa'] : []);
  get('draw-source-note').textContent = manual ? 'Manual balances are already invested. Enter the actual GIA cost basis if modelling gains.' : shared ? 'Linked to final accumulation balances; changing accumulation updates this portfolio. Child-owned capital is excluded from the drawdown portfolio unless enabled.' : `Linked to final ${wrappers.find(w=>w.id===scenario)?.name ?? 'selected'} scenario. Independent scenarios are never added together.`;
  return {...accumulation, startAge:start, endAge:num('endAge'), childAge, annualReturn:num('annualReturn')/100, strategy:field('strategy').value as WithdrawalStrategy, monthly:num('monthly'), percentage:num('percentage')/100, lump:num('lump'), lumpAge:num('lumpAge'), opening, giaBasis, pensionAllowance:num('pensionAllowance'), allocation};
}
function render(animate = false): void {
  if (!config || !points.length) return;
  const year = Number(yearSlider.value), p = points[year];
  get('draw-year-label').textContent = `Age ${config.startAge + year} · Year ${year}`;
  get('draw-summary').textContent = `Requested ${money(p.requested)} · Gross ${money(p.gross)} · Tax / charges ${money(p.tax)} · Net ${money(p.net)} · Total net to date ${money(p.cumulativeNet)} · Gross shortfall to date ${money(p.cumulativeShortfall)}`;
  const depletedAge = (id?: Wrapper): string => {
    const initial = id ? config!.opening[id] : points[0].balance;
    if (initial < 0.01) return '—';
    const depleted = points.find(x => (id ? x.balances[id] : x.balance) < 0.01);
    return depleted ? String((id === 'jisa' ? config!.childAge : config!.startAge) + depleted.year) : '—';
  };
  get('draw-results').innerHTML = wrappers.filter(w=>config!.opening[w.id]>0).map(w=>`<tr><td><span class="dot" style="background:${seriesColor(w.id, w.color)}"></span>${w.name}</td><td>${money(p.balances[w.id])}</td><td>${money(p.grossByAccount[w.id])}</td><td>${money(p.netByAccount[w.id])}</td><td>${depletedAge(w.id)}</td></tr>`).join('')+`<tr class="total-row"><td>Total</td><td>${money(p.balance)}</td><td>${money(p.gross)}</td><td>${money(p.net)}</td><td>${depletedAge()}</td></tr>`;
  const series = Object.fromEntries(curves.map(w=>[w.id,points.map((x):Point=>({year:x.year,balance:w.id==='total'?x.balance:w.id==='baseline'?baseline[x.year].balance:w.id==='gross'?x.gross:w.id==='net'?x.net:w.id==='received'?x.cumulativeNet:w.id==='shortfall'?x.cumulativeShortfall:x.balances[w.id as Wrapper],net:null,paid:0,boost:0,unused:0}))]));
  const visible = new Set<string>();
  if (get<HTMLInputElement>('draw-per-account').checked) for (const w of wrappers) if(config.opening[w.id]>0) visible.add(w.id);
  if (get<HTMLInputElement>('draw-total').checked) visible.add('total');
  if (get<HTMLInputElement>('draw-income').checked) { visible.add('gross'); visible.add('net'); }
  if (get<HTMLInputElement>('draw-baseline').checked) visible.add('baseline');
  if (get<HTMLInputElement>('draw-cumulative').checked) { visible.add('received'); visible.add('shortfall'); }
  get('draw-legend').innerHTML = curves.filter(w=>visible.has(w.id)).map(w=>`<span><svg width="24" height="10" aria-hidden="true"><line x1="1" x2="23" y1="5" y2="5" stroke="${seriesColor(w.id,w.color)}" stroke-width="2.5" ${'dash' in w && w.dash ? `stroke-dasharray="${w.dash}"` : ''}/></svg>${w.name}</span>`).join('');
  drawChart(svg,series,{years:points.length-1,startAge:config.startAge,year,visible,eligible:visible,value:p=>p.balance,animate,transition:!animate,curves,axisLabel:'Age'});
}
function update(animate = false): void {
  configureControls();
  const next = read();
  get('draw-error').hidden = !!next;
  if (!next) { get('draw-error').textContent = 'Enter valid values, an end age greater than start age, and a lump sum age within the withdrawal period. Showing the last valid forecast.'; return; }
  const wasEnd = yearSlider.value === yearSlider.max;
  config=next; points=forecastDrawdown(config);
  baseline=forecastDrawdown({...config, strategy:'fixed', monthly:0});
  yearSlider.max=String(points.length-1); yearSlider.value=String(wasEnd?points.length-1:Math.min(Number(yearSlider.value),points.length-1));
  render(animate);
  document.dispatchEvent(new Event('drawdown-updated'));
}
export function drawdownExampleInputs(): DrawdownInputs | undefined { return config; }
export function syncDrawdown(input: Inputs, series: Series, isShared: boolean, selection: ReadonlySet<Wrapper>): void {
  accumulation=input;sourceSeries=series;shared=isShared;selected=new Set(selection);
  const scenario=field('scenario').value;
  field('scenario').innerHTML=wrappers.filter(w=>selected.has(w.id)).map(w=>`<option value="${w.id}">${w.name}</option>`).join('');
  if(selected.has(scenario as Wrapper)) field('scenario').value=scenario;
  update();
}
form.addEventListener('submit',e=>e.preventDefault());
form.addEventListener('input',e=>{
  const el=e.target as HTMLInputElement;
  if(el.dataset.drawWrapper) { const id=el.dataset.drawWrapper as Wrapper; if(el.checked)enabled.add(id);else enabled.delete(id); }
  if(el.dataset.drawAllocation) { if(!el.checkValidity()||el.value==='')return; const target=field('allocation').value==='priority'?priorities:field('allocation').value==='custom'?custom:weights;target[el.dataset.drawAllocation as Wrapper]=Number(el.value); }
  update();
});
yearSlider.addEventListener('input',()=>render());
get('draw-replay').addEventListener('click',()=>render(true));
for (const id of ['draw-per-account','draw-total','draw-income','draw-baseline','draw-cumulative']) get(id).addEventListener('change',()=>render());
svg.addEventListener('click',e=>{const year=chartYearAt(svg,e,points.length-1);if(year!==null){yearSlider.value=String(year);render();}});
