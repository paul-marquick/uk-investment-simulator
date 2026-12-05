import { wrappers, type Wrapper, type Point } from './simulator';

export type SeriesId = Wrapper | 'total';
export type Series = Record<SeriesId, Point[]>;
const curves = [...wrappers, { id: 'total' as const, name: 'Total portfolio', color: '#17212f' }];
export function seriesColor(id: string, fallback: string): string {
  return `var(--series-${id}, ${fallback})`;
}
export type ChartOptions = {
  years: number; startAge: number; year: number; visible: ReadonlySet<string>; eligible: ReadonlySet<string>;
  curves?: readonly {id: string; name: string; color: string; dash?: string}[]; axisLabel?: string;
  value: (point: Point) => number | null; animate: boolean; rescale?: boolean; transition?: boolean; stableScale?: boolean;
};
const money = new Intl.NumberFormat('en-GB', {
  style: 'currency', currency: 'GBP', notation: 'compact', maximumFractionDigits: 1,
});

// Chart coordinates are shared by rendering and click-to-inspect.
const compact = matchMedia('(max-width: 575.98px)');
function chartBounds() {
  return { left: compact.matches ? 66 : 70, right: compact.matches ? 382 : 736, top: 18, bottom: 290 };
}
const redraws = new Map<SVGSVGElement, () => void>();
compact.addEventListener('change', () => { for (const redraw of redraws.values()) redraw(); });

export function chartYearAt(svg: SVGSVGElement, event: MouseEvent, years: number): number | null {
  const { left, right, top, bottom } = chartBounds();
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  if (point.x < left || point.x > right || point.y < top || point.y > bottom) return null;
  return Math.round((point.x - left) / (right - left) * years);
}

type Values = Record<string, (number | null)[]>;
type AnimationState = { max: number; frame: number; revealStart?: number; values: Values };
const animations = new WeakMap<SVGSVGElement, AnimationState>();

export function drawChart(svg: SVGSVGElement, series: Record<string, Point[]>, options: ChartOptions): void {
  svg.setAttribute('viewBox', compact.matches ? '0 0 400 330' : '0 0 760 330');
  redraws.set(svg, () => drawChart(svg, series, { ...options, animate: false, transition: false, rescale: false }));
  const previous = animations.get(svg);
  if (previous) cancelAnimationFrame(previous.frame);
  const activeCurves = options.curves ?? curves;
  const selected = activeCurves.filter(w => options.eligible.has(w.id) && options.visible.has(w.id));
  const peak = Math.max(0, ...selected.flatMap(w => series[w.id].map(p => options.value(p) ?? 0)));
  // Leave a little headroom; use actual values rather than rounding the axis maximum.
  const minimum = options.stableScale && !options.animate ? previous?.max ?? 1 : 1;
  const target = selected.length ? Math.max(minimum, peak * 1.08) : (previous?.max ?? 1);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start = performance.now();
  const morph = !!(options.transition && previous && !reducedMotion);
  const from = (options.rescale || morph) && !reducedMotion ? (previous?.max ?? target) : target;
  const goal = Object.fromEntries(activeCurves.map(w => [w.id, series[w.id].map(options.value)])) as Values;
  const state: AnimationState = {
    max: from, frame: 0, values: goal,
    revealStart: reducedMotion ? undefined : options.animate ? start : options.rescale && !morph ? previous?.revealStart : undefined,
  };
  animations.set(svg, state);
  function frame(time: number): void {
    const scaleProgress = from === target && !morph ? 1 : Math.min(1, Math.max(0, (time - start) / 350));
    const eased = 1 - (1 - scaleProgress) ** 3;
    state.max = from + (target - from) * eased;
    state.values = morph ? Object.fromEntries(activeCurves.map(w => [w.id, goal[w.id].map((v, i) => {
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

function paint(svg: SVGSVGElement, series: Record<string, Point[]>, options: ChartOptions, max: number, reveal: number, values: Values): void {
  const { left, right, top, bottom } = chartBounds();
  const { years, startAge, year, visible } = options;
  const available = (options.curves ?? curves).filter(w => options.eligible.has(w.id) && visible.has(w.id));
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
  const ticks = Math.min(compact.matches ? 4 : 6, years);
  for (let i = 0; i <= ticks; i++) {
    const t = Math.round(i * years / ticks);
    html += `<text x="${x(t)}" y="312" text-anchor="middle">${startAge + t}</text>`;
  }
  html += `<text x="${(left + right) / 2}" y="327" text-anchor="middle">${options.axisLabel ?? (compact.matches ? 'Adult age' : 'Adult age (JISA uses child age separately)')}</text>`;
  html += `<line x1="${x(year)}" x2="${x(year)}" y1="${top}" y2="${bottom}" stroke="var(--chart-guide)" stroke-dasharray="4 4"/>`;
  html += `<defs><clipPath id="${svg.id}-reveal"><rect x="${left - 3}" y="${top - 4}" width="${(right - left + 6) * reveal}" height="${bottom - top + 8}"/></clipPath></defs><g clip-path="url(#${svg.id}-reveal)">`;
  for (const w of available) {
    const color = seriesColor(w.id, w.color);
    const dash = ('dash' in w ? w.dash : undefined) ?? (w.id === 'total' ? '7 4' : '');
    html += `<g data-series="${w.id}">`;
    let path = '', started = false;
    for (const p of series[w.id]) {
      const v = values[w.id][p.year];
      if (v === null) { started = false; continue; }
      path += `${started ? 'L' : 'M'}${x(p.year)},${y(v)} `;
      started = true;
    }
    if (path) html += `<path class="series" stroke="${color}" ${dash ? `stroke-dasharray="${dash}"` : ''} d="${path}"/>`;
    // A single accessible point still needs a marker.
    for (const p of series[w.id]) {
      const v = values[w.id][p.year];
      if (v !== null && (p.year === 0 || values[w.id][p.year - 1] === null)) {
        html += `<circle cx="${x(p.year)}" cy="${y(v)}" r="2.5" fill="${color}"/>`;
      }
    }
    const v = values[w.id][year];
    if (v !== null) html += `<circle cx="${x(year)}" cy="${y(v)}" r="4" fill="${color}" stroke="var(--page-bg)"/>`;
    html += '</g>';
  }
  html += '</g>';
  svg.innerHTML = html;
}
