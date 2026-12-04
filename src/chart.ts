import { wrappers, type Wrapper, type Point } from './simulator';

export type SeriesId = Wrapper | 'total';
export type Series = Record<SeriesId, Point[]>;
const curves = [...wrappers, { id: 'total' as const, name: 'Total portfolio', color: '#17212f' }];
export type ChartOptions = {
  years: number; startAge: number; year: number; visible: Set<SeriesId>; eligible: Set<SeriesId>;
  value: (point: Point) => number | null; animate: boolean; rescale?: boolean; transition?: boolean; stableScale?: boolean;
};
const money = new Intl.NumberFormat('en-GB', {
  style: 'currency', currency: 'GBP', notation: 'compact', maximumFractionDigits: 1,
});

// Chart coordinates are shared by rendering and click-to-inspect.
const left = 70, right = 736, top = 18, bottom = 290;

export function chartYearAt(svg: SVGSVGElement, event: MouseEvent, years: number): number | null {
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  if (point.x < left || point.x > right || point.y < top || point.y > bottom) return null;
  return Math.round((point.x - left) / (right - left) * years);
}

type Values = Record<SeriesId, (number | null)[]>;
type AnimationState = { max: number; frame: number; revealStart?: number; values: Values };
const animations = new WeakMap<SVGSVGElement, AnimationState>();

export function drawChart(svg: SVGSVGElement, series: Series, options: ChartOptions): void {
  const previous = animations.get(svg);
  if (previous) cancelAnimationFrame(previous.frame);
  const selected = curves.filter(w => options.eligible.has(w.id) && options.visible.has(w.id));
  const peak = Math.max(0, ...selected.flatMap(w => series[w.id].map(p => options.value(p) ?? 0)));
  // Leave a little headroom; use actual values rather than rounding the axis maximum.
  const minimum = options.stableScale && !options.animate ? previous?.max ?? 1 : 1;
  const target = selected.length ? Math.max(minimum, peak * 1.08) : (previous?.max ?? 1);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start = performance.now();
  const morph = !!(options.transition && previous && !reducedMotion);
  const from = (options.rescale || morph) && !reducedMotion ? (previous?.max ?? target) : target;
  const goal = Object.fromEntries(curves.map(w => [w.id, series[w.id].map(options.value)])) as Values;
  const state: AnimationState = {
    max: from, frame: 0, values: goal,
    revealStart: reducedMotion ? undefined : options.animate ? start : options.rescale && !morph ? previous?.revealStart : undefined,
  };
  animations.set(svg, state);
  function frame(time: number): void {
    const scaleProgress = from === target && !morph ? 1 : Math.min(1, Math.max(0, (time - start) / 350));
    const eased = 1 - (1 - scaleProgress) ** 3;
    state.max = from + (target - from) * eased;
    state.values = morph ? Object.fromEntries(curves.map(w => [w.id, goal[w.id].map((v, i) => {
      const old = previous!.values[w.id]?.[i];
      return v === null ? null : (old ?? 0) + (v - (old ?? 0)) * eased;
    })])) as Values : goal;
    const reveal = state.revealStart === undefined ? 1 : Math.min(1, Math.max(0, (time - state.revealStart) / 850));
    if (reveal === 1) state.revealStart = undefined;
    paint(svg, series, options, state.max, 1 - (1 - reveal) ** 2, state.values);
    if (scaleProgress < 1 || reveal < 1) state.frame = requestAnimationFrame(frame);
  }
  frame(start);
}

function paint(svg: SVGSVGElement, series: Series, options: ChartOptions, max: number, reveal: number, values: Values): void {
  const { years, startAge, year, visible } = options;
  const available = curves.filter(w => options.eligible.has(w.id) && visible.has(w.id));
  const magnitude = 10 ** Math.floor(Math.log10(max / 4));
  const step = ([1, 2, 2.5, 5, 10].find(n => n * magnitude >= max / 4) ?? 10) * magnitude;
  const x = (t: number) => left + (right - left) * t / years;
  const y = (v: number) => bottom - (bottom - top) * v / max;
  let html = '';
  for (let i = 0; i * step <= max; i++) {
    const position = y(i * step);
    html += `<line class="gridline" x1="${left}" x2="${right}" y1="${position}" y2="${position}"/>`;
    html += `<text x="${left - 8}" y="${position + 4}" text-anchor="end">${money.format(i * step)}</text>`;
  }
  const ticks = Math.min(6, years);
  for (let i = 0; i <= ticks; i++) {
    const t = Math.round(i * years / ticks);
    html += `<text x="${x(t)}" y="312" text-anchor="middle">${startAge + t}</text>`;
  }
  html += '<text x="403" y="327" text-anchor="middle">Adult age (JISA uses child age separately)</text>';
  html += `<line x1="${x(year)}" x2="${x(year)}" y1="${top}" y2="${bottom}" stroke="#94a3b8" stroke-dasharray="4 4"/>`;
  html += `<defs><clipPath id="reveal"><rect x="${left - 3}" y="${top - 4}" width="${(right - left + 6) * reveal}" height="${bottom - top + 8}"/></clipPath></defs><g clip-path="url(#reveal)">`;
  for (const w of available) {
    html += `<g data-series="${w.id}">`;
    let path = '', started = false;
    for (const p of series[w.id]) {
      const v = values[w.id][p.year];
      if (v === null) { started = false; continue; }
      path += `${started ? 'L' : 'M'}${x(p.year)},${y(v)} `;
      started = true;
    }
    if (path) html += `<path class="series" stroke="${w.color}" ${w.id === 'total' ? 'stroke-dasharray="7 4"' : ''} d="${path}"/>`;
    // A single accessible point still needs a marker.
    for (const p of series[w.id]) {
      const v = values[w.id][p.year];
      if (v !== null && (p.year === 0 || values[w.id][p.year - 1] === null)) {
        html += `<circle cx="${x(p.year)}" cy="${y(v)}" r="2.5" fill="${w.color}"/>`;
      }
    }
    const v = values[w.id][year];
    if (v !== null) html += `<circle cx="${x(year)}" cy="${y(v)}" r="4" fill="${w.color}" stroke="white"/>`;
    html += '</g>';
  }
  html += '</g>';
  svg.innerHTML = html;
}
