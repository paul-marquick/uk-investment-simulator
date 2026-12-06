import { lessons } from './lessons';
import { concepts } from './mathematics';

// Only the active lesson is rendered. Keep each lesson's slider values in memory.
export function initLearn(sourceLink: (name: string) => string, openEquation: (name: string) => void): (lessonIndex: number) => void {
  const root = document.getElementById('learn-panel')!;
  const picker = root.querySelector<HTMLSelectElement>('#lesson-picker')!;
  const previous = root.querySelector<HTMLButtonElement>('#lesson-previous')!;
  const next = root.querySelector<HTMLButtonElement>('#lesson-next')!;
  const content = root.querySelector<HTMLElement>('#lesson-content')!;
  const values = lessons.map(lesson => lesson.controls.map(control => control.value));
  let index = 0;
  const compact = matchMedia('(max-width: 575.98px)');
  const colours = ['var(--accent)', 'var(--series-lisa, #0d9488)', 'var(--series-sipp, #7c3aed)'];
  const link = (url: string, label: string) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  picker.innerHTML = lessons.map((lesson,i)=>`<option value="${i}">${i+1}. ${lesson.title}</option>`).join('');
  function renderExample(): void {
    const lesson = lessons[index];
    const example = lesson.example(values[index]);
    const format = (value: number) => new Intl.NumberFormat('en-GB', lesson.currency ? {style:'currency',currency:'GBP',maximumFractionDigits:2} : {maximumFractionDigits:2}).format(value);
    const maximum = Math.max(1,...example.curves.flatMap(c=>c.values));
    const count = Math.max(...example.curves.map(c=>c.values.length));
    const right = compact.matches ? 350 : 720;
    content.querySelector('svg')!.setAttribute('viewBox', compact.matches ? '0 0 370 260' : '0 0 740 260');
    const x = (n: number) => 76 + n / Math.max(1,count-1)*(right-76);
    const y = (n: number) => 210 - n / maximum*190;
    // Three lessons plot sample input amounts rather than time/term indices.
    const xFactor = index===3 ? 10 : index===10 || index===11 ? 20 : 1;
    const ticks = Array.from(new Set(Array.from({length:6},(_,i)=>Math.round(i*(count-1)/5))));
    const grid = Array.from({length:5},(_,i)=>{const v=maximum*i/4;return `<line x1="76" x2="${right}" y1="${y(v)}" y2="${y(v)}" class="gridline"/><text x="68" y="${y(v)+4}" text-anchor="end">${format(v)}</text>`;}).join('');
    const markers = index===3 ? values[index][1]/10 : index===4 ? values[index][1] : index===10 || index===11 ? values[index][0]/20 : null;
    const marker = markers===null?'':`<line x1="${x(markers)}" x2="${x(markers)}" y1="20" y2="210" stroke="var(--chart-guide)" stroke-dasharray="4 4"/>`;
    content.querySelector('svg')!.innerHTML = `${grid}${marker}${ticks.map(n=>`<text x="${x(n)}" y="230" text-anchor="middle">${n*xFactor + (index===0 || index===1 ? 1 : 0)}</text>`).join('')}<text x="${(76+right)/2}" y="250" text-anchor="middle">${lesson.axis}</text>${example.curves.map((c,j)=>`<polyline points="${c.values.map((v,k)=>`${x(k)},${y(v)}`).join(' ')}" stroke="${colours[j]}" fill="none" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>${c.values.length<=12?c.values.map((v,k)=>`<circle cx="${x(k)}" cy="${y(v)}" r="3" fill="${colours[j]}"/>`).join(''):''}`).join('')}`;
    content.querySelector('#lesson-results')!.innerHTML = example.curves.map((c,j)=>{
      const display = c.values.length<=8 ? c.values.map(format).join(', ') : `${c.values.slice(0,5).map(format).join(', ')}, …, ${format(c.values[c.values.length-1])}`;
      return `<div class="lesson-result"><strong><span class="dot" style="background:${colours[j]}"></span>${c.name}</strong><span>${display}</span></div>`;
    }).join('');
    content.querySelector('#lesson-given')!.textContent=lesson.given(values[index]);
    content.querySelector('#lesson-calculation')!.textContent=example.calculation;
    content.querySelector('#lesson-takeaway')!.textContent=example.takeaway;
    content.querySelector('#lesson-steps')!.textContent=example.steps?.join(' · ')??'';
  }
  function showLesson(focus = false): void {
    const lesson = lessons[index];
    picker.value=String(index);
    root.querySelector('#lesson-counter')!.textContent=`Lesson ${index+1} of ${lessons.length}`;
    const progress=root.querySelector<HTMLProgressElement>('#lesson-progress')!;
    progress.max=lessons.length; progress.value=index+1;
    previous.disabled=index===0; next.textContent=index===lessons.length-1?'Open simulator':'Next lesson →';
    const extra = index===1 ? ` · ${link('https://en.wikipedia.org/wiki/Geometric_progression','Geometric progression')}` : index===2 ? ` · ${link('https://en.wikipedia.org/wiki/Arithmetic_progression#Sum','Arithmetic series')}` : index===10 ? ` · ${link('https://www.gov.uk/tax-on-your-private-pension/pension-tax-relief','Pension tax relief')}` : '';
    content.innerHTML=`<h2 id="lesson-title" tabindex="-1">${index+1}. ${lesson.title}</h2><p>${lesson.intuition}</p>
      <div class="lesson-demo"><h3>Try it yourself</h3><p class="muted">${lesson.question}</p>
      <div class="lesson-controls">${lesson.controls.map((c,i)=>`<label><span>${c.label}</span><output id="lesson-value-${i}">${c.suffix==='£'?'£':''}${values[index][i]}${c.suffix==='%'?'%':''}</output><input class="form-range" type="range" data-control="${i}" min="${c.min}" max="${c.max}" step="${c.step}" value="${values[index][i]}"></label>`).join('')}</div>
      <svg viewBox="0 0 740 260" role="img" aria-label="${lesson.title}: chart. Numerical values are listed below."></svg><div id="lesson-results"></div><p id="lesson-steps"></p><p><strong>Worked example</strong></p><p class="example-given"><strong>Given:</strong> <span id="lesson-given"></span></p><code id="lesson-calculation"></code><p><strong>What to notice:</strong> <span id="lesson-takeaway"></span></p><button type="button" id="lesson-reset">Reset example</button></div>
      <p class="related-links"><strong>Related mathematics:</strong> ${lesson.functions.map(name=>`<a href="#math-${name}" data-math-link="${name}">${concepts[name][0]}</a>`).join(' · ')}</p>
      <details class="lesson-maths"><summary>Show the mathematics and TypeScript</summary><code>${lesson.equation}</code><p><strong>Symbols:</strong> ${lesson.variables}</p><p><strong>Why it works:</strong> ${lesson.derivation}</p><p><strong>Source:</strong> ${lesson.functions.map(name=>link(sourceLink(name),`${name}()`)).join(' · ')}</p><p><strong>Further reading:</strong> ${link(lesson.reference[1],lesson.reference[0])}${extra}</p></details>
      <h3>Where this is used</h3><p>${lesson.application}</p><button type="button" id="lesson-application">Explore in ${lesson.tab==='simulator'?'Accumulation':lesson.tab==='information'?'Investment Wrappers':'Drawdown'} →</button>`;
    renderExample();
    content.querySelector('#lesson-reset')!.addEventListener('click',()=>{ values[index]=lesson.controls.map(c=>c.value); showLesson(); content.querySelector<HTMLButtonElement>('#lesson-reset')!.focus(); });
    content.querySelector('#lesson-application')!.addEventListener('click',()=>openTab(lesson.tab));
    if(focus) content.querySelector<HTMLElement>('#lesson-title')!.focus();
  }
  function openTab(tab: string): void {
    const button=document.getElementById(`${tab}-tab`) as HTMLButtonElement;
    button.click(); button.focus();
  }
  content.addEventListener('click', event => {
    const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[data-math-link]');
    if (!link) return;
    event.preventDefault();
    openEquation(link.dataset.mathLink!);
  });
  content.addEventListener('input', event=>{
    const input=event.target as HTMLInputElement;
    if(input.dataset.control===undefined)return;
    const i=Number(input.dataset.control), c=lessons[index].controls[i];
    values[index][i]=Number(input.value);
    content.querySelector(`#lesson-value-${i}`)!.textContent=`${c.suffix==='£'?'£':''}${input.value}${c.suffix==='%'?'%':''}`;
    renderExample();
  });
  picker.addEventListener('change',()=>{ index=Number(picker.value); showLesson(true); });
  previous.addEventListener('click',()=>{ if(index>0){ index--; showLesson(true); } });
  next.addEventListener('click',()=>{ if(index<lessons.length-1){ index++; showLesson(true); } else openTab('simulator'); });
  compact.addEventListener('change', renderExample);
  showLesson();
  return (lessonIndex: number) => {
    if (!lessons[lessonIndex]) return;
    openTab('learn');
    if (index !== lessonIndex) {
      index = lessonIndex;
      showLesson();
    }
    const heading = content.querySelector<HTMLElement>('#lesson-title')!;
    heading.focus({preventScroll: true});
    heading.scrollIntoView({block: 'start'});
  };
}
