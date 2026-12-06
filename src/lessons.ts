import { arithmeticProgression, geometricProgression, arithmeticSeries, geometricSeries, percentageOf, simpleInterest } from './learning.js';
import { futureValue, monthlyRate, monthlyBalance, realValue, pensionContribution, lisaContribution, monthlyContribution } from './simulator.js';
import { amounts, weightedAllocation } from './allocation.js';
import { remainingBalance, fixedDurationWithdrawal } from './drawdown.js';

type Control = { label: string; min: number; max: number; step: number; value: number; suffix?: string };
type Curve = { name: string; values: number[] };
type Example = { curves: Curve[]; calculation: string; takeaway: string; steps?: string[] };
export type Lesson = {
  title: string; summary: string; intuition: string; question: string; controls: Control[];
  equation: string; variables: string; derivation: string; functions: string[];
  reference: [string, string]; application: string; tab: string; axis: string; currency?: boolean;
  given: (values: number[]) => string;
  example: (values: number[]) => Example;
};

// Keep the point index separate from its displayed mathematical coordinate.
export function lessonChartTicks(axis: string, count: number): { index: number; label: number }[] {
  const factor = axis === 'Percentage (%)' ? 10 : axis === 'Example payment (£)' || axis === 'Budget (£)' ? 20 : 1;
  const offset = axis === 'Term number' ? 1 : 0;
  // Show every point on short charts (including a six-term sum's empty sum).
  const tickCount = count <= 7 ? count : 6;
  return Array.from({length: tickCount}, (_, i) => {
    const index = Math.round(i * (count - 1) / Math.max(1, tickCount - 1));
    return {index, label: index * factor + offset};
  });
}

const control = (label: string, min: number, max: number, step: number, value: number, suffix = ''): Control => ({label,min,max,step,value,suffix});
const sequence = (count: number, term: (n: number) => number) => Array.from({length: count}, (_, n) => term(n));
const curve = (name: string, values: number[]): Curve => ({name,values});
const number = (n: number) => new Intl.NumberFormat('en-GB', {maximumFractionDigits: 2}).format(n);
const money = (n: number) => new Intl.NumberFormat('en-GB', {style:'currency',currency:'GBP'}).format(n);
const wiki = (name: string, slug: string): [string,string] => [name,`https://en.wikipedia.org/wiki/${slug}`];
export const lessons: Lesson[] = [
  {
    title:'Numbers and patterns', summary:'Repeat, add or multiply.',
    intuition:'Start with 1. You can repeat it, add another 1, or double it. These three rules create very different patterns. No financial knowledge is needed.',
    question:'Change the starting number and number of terms. Which pattern grows fastest?',
    controls:[control('Starting number',1,5,1,1),control('Number of terms',3,10,1,6)],
    equation:'Repeat: aₙ = a₁    Add 1: aₙ = a₁ + (n − 1)    Double: aₙ = a₁ × 2^(n − 1)',
    variables:'a₁ = first term; n = term number (first term is 1).',
    derivation:'The first term is already given. To reach term n, add or multiply n − 1 times. A constant sequence is both arithmetic (difference zero) and geometric (ratio one, for a nonzero starting value).',
    functions:['arithmeticProgression','geometricProgression'],reference:wiki('Sequence','Sequence'),
    application:'Depositing the same amount without interest adds a fixed number each time; reinvesting returns can create a multiplying pattern.',tab:'simulator',axis:'Term number',
    given: ([a,count]) => `a₁ = ${a} (first term); n = ${count} (term number); difference = 0 or 1; ratio = 2 for doubling`,
    example:([a,n])=>({curves:[curve('Repeat',sequence(n,k=>arithmeticProgression(a,0,k+1))),curve('Add 1',sequence(n,k=>arithmeticProgression(a,1,k+1))),curve('Double',sequence(n,k=>geometricProgression(a,2,k+1)))],calculation:`Repeat: aₙ = ${a} = ${arithmeticProgression(a,0,n)}\nAdd 1: aₙ = ${a} + (${n} − 1) = ${arithmeticProgression(a,1,n)}\nDouble: aₙ = ${a} × 2^(${n} − 1) = ${geometricProgression(a,2,n)}`,takeaway:'Adding the same amount gives steady growth. Multiplying by the same number gives increasingly large changes.'})
  },
  {
    title:'Arithmetic and geometric progressions',summary:'Compare a constant difference and a constant ratio.',
    intuition:'An arithmetic progression (AP) adds a fixed difference. A geometric progression (GP) multiplies by a fixed ratio. Set the difference to zero to get 1, 1, 1, …; set the ratio to two to get 1, 2, 4, 8, … .',
    question:'Try a difference of zero and a ratio of one, then increase each.',
    controls:[control('Starting number',1,10,1,1),control('Common difference (d)',0,5,1,1),control('Common ratio (q)',1,2,.05,2)],
    equation:'AP: aₙ = a₁ + (n − 1)d    GP: aₙ = a₁ × q^(n − 1)',variables:'a₁ = first term; d = common difference; q = common ratio; n = term number (1, 2, 3, …).',
    derivation:'To reach term n from the first term, add d exactly n − 1 times or multiply by q exactly n − 1 times. These are the closed forms of the corresponding step-by-step rules.',
    functions:['arithmeticProgression','geometricProgression'],reference:wiki('Arithmetic progression','Arithmetic_progression'),application:'Simple interest is arithmetic; compounding and percentage contribution increases are geometric.',tab:'simulator',axis:'Term number',
    given: ([a,d,q]) => `a₁ = ${a} (first term); d = ${d} (difference); q = ${q} (ratio); n = 6 (sixth term)`,
    example:([a,d,q])=>({curves:[curve('Arithmetic',sequence(6,n=>arithmeticProgression(a,d,n+1))),curve('Geometric',sequence(6,n=>geometricProgression(a,q,n+1)))],calculation:`AP: aₙ = ${a} + (6 − 1) × ${d} = ${number(arithmeticProgression(a,d,6))}\nGP: aₙ = ${a} × ${q}^(6 − 1) ≈ ${number(geometricProgression(a,q,6))}`,takeaway:'The common difference controls linear growth; the common ratio controls exponential growth.'})
  },
  {
    title:'Sequences and series',summary:'Add the terms of a sequence.',
    intuition:'A sequence lists numbers. A series adds them together. For example, six deposits of £1 give £6; the terms 1, 2, 4, 8, 16, 32 sum to 63.',
    question:'Increase the number of terms and compare the running totals.',controls:[control('Number of terms',1,10,1,6),control('Common difference',0,3,1,1),control('Common ratio',1,2,.05,2)],
    equation:'AP sum: Sₙ = n[2a₁ + (n − 1)d]/2    GP sum: Sₙ = a₁(1 − qⁿ)/(1 − q)',variables:'n = number of terms; a₁ = first term; d = difference; q = ratio. If q = 1, Sₙ = na₁.',
    derivation:'Pair the first and last arithmetic terms to obtain n times their average. For the geometric sum, subtract qS from S: (1 − q)S = a₁(1 − qⁿ). The symbol Σ means add the indicated terms.',
    functions:['arithmeticSeries','geometricSeries'],reference:wiki('Geometric series','Geometric_series'),application:'Regular end-of-period deposits earn different numbers of periods of interest. Their final values form a geometric series.',tab:'simulator',axis:'Terms included',
    given: ([n,d,q]) => `a₁ = 1 (first term); d = ${d} (difference); q = ${q} (ratio); n = ${n} (number of terms)`,
    example:([n,d,q])=>({curves:[curve('Arithmetic sum',sequence(n+1,k=>arithmeticSeries(1,d,k))),curve('Geometric sum',sequence(n+1,k=>geometricSeries(1,q,k)))],calculation:`AP: Sₙ = ${n}[2 × 1 + (${n} − 1) × ${d}]/2 = ${number(arithmeticSeries(1,d,n))}\nGP: Sₙ = ${q===1?`${n} × 1`:`1 × (1 − ${q}^${n})/(1 − ${q})`} ≈ ${number(geometricSeries(1,q,n))}`,takeaway:'A running total adds all terms so far, rather than showing only the current term.'})
  },
  {
    title:'Fractions and percentages',summary:'Understand what a percentage actually means.',
    intuition:'Percent means per hundred. 10% of £100 is £10. To find 10% of any number, multiply by 10 and divide by 100.',question:'Change the amount and percentage. What happens at 0% and 100%?',
    controls:[control('Amount',10,200,10,100,'£'),control('Percentage',0,100,5,10,'%')],equation:'Part = Whole × p / 100',variables:'p = percentage, e.g. 10 rather than 0.10.',derivation:'p percent is the fraction p/100. Multiplication by that fraction selects the corresponding part of the whole.',functions:['percentageOf'],reference:wiki('Percentage','Percentage'),application:'Interest rates, fees, inflation, bonuses and tax rates use percentages.',tab:'simulator',axis:'Percentage (%)',currency:true,
    given: ([a,p]) => `Whole = ${money(a)}; p = ${p} (percentage)`,
    example:([a,p])=>({curves:[curve('Part of the whole',sequence(11,n=>percentageOf(a,n*10)))],calculation:`Part = ${a} × ${p}/100 = ${money(percentageOf(a,p))}`,takeaway:`${p}% is the decimal fraction ${number(p/100)}.`,steps:[`Whole: ${money(a)}`,`Selected part: ${money(percentageOf(a,p))}`]})
  },
  {
    title:'Powers and exponents',summary:'Learn a shorthand for repeated multiplication.',
    intuition:'2³ means 2 × 2 × 2, not 2 × 3. The exponent tells us how many times to multiply by the base. Any positive base raised to zero equals one.',question:'Try a base of 1.1. Repeated 10% growth is repeated multiplication by 1.1.',
    controls:[control('Base',1,3,.1,2),control('Exponent',0,8,1,3)],equation:'qⁿ = q × q × … × q (n factors)',variables:'q = positive base; n = non-negative integer exponent.',derivation:'A power is repeated multiplication. The zero-factor product is one. Powers count multiplications, not term positions. The geometric progression starting at 1 gives qⁿ as its (n + 1)th term.',functions:['geometricProgression'],reference:wiki('Exponentiation','Exponentiation'),application:'The factor (1 + r)ⁿ is repeated growth at rate r for n periods.',tab:'simulator',axis:'Exponent',
    given: ([q,n]) => `q = ${q} (base); n = ${n} (exponent)`,
    example:([q,n])=>({curves:[curve('Power',sequence(9,k=>geometricProgression(1,q,k+1)))],calculation:`qⁿ = ${q}^${n} = ${n?Array.from({length:n},()=>q).join(' × '):'1'} ≈ ${number(geometricProgression(1,q,n+1))}`,takeaway:'The exponent counts multiplication steps, not repeated addition.'})
  },
  {
    title:'Simple and compound interest',summary:'See arithmetic and geometric growth in pounds.',
    intuition:'Simple interest earns the same amount on the original deposit each year. Compound interest earns a return on the original deposit and previous returns. Real investments can fall as well as rise.',question:'Compare the two at 0% and at 10%. Extend the investment period.',
    controls:[control('Starting money',10,1000,10,100,'£'),control('Annual interest',0,20,1,10,'%'),control('Years',1,30,1,10)],equation:'Simple: Bₙ = P(1 + nr)    Compound: Bₙ = P(1 + r)ⁿ',variables:'P = principal; r = annual rate as a decimal; n = years.',derivation:'Simple interest adds Pr each year. Compound interest multiplies by 1+r each year, the geometric progression already introduced.',functions:['simpleInterest','futureValue'],reference:wiki('Compound interest','Compound_interest'),application:'The accumulation engine compounds returns each month.',tab:'simulator',axis:'Years',currency:true,
    given: ([p,r,n]) => `P = ${money(p)}; r = ${r/100} (${r}% per year); n = ${n} years`,
    example:([p,r,n])=>({curves:[curve('Simple',sequence(n+1,k=>simpleInterest(p,r/100,k))),curve('Compound',sequence(n+1,k=>futureValue(p,0,r/100,k)))],calculation:`Simple: Bₙ = ${p} × (1 + ${n} × ${r/100}) ≈ ${money(simpleInterest(p,r/100,n))}\nCompound: Bₙ = ${p} × (1 + ${r/100})^${n} ≈ ${money(futureValue(p,0,r/100,n))}`,takeaway:'Compound growth becomes increasingly different over longer periods.'})
  },
  {
    title:'Annual and monthly rates',summary:'Divide time into smaller periods.',
    intuition:'An effective annual return of 12% means £100 becomes £112 after a year. To get the same result with monthly compounding, the monthly rate must be slightly less than 1%.',question:'Try different annual rates. Compare equivalent monthly compounding with simply dividing the rate by 12.',
    controls:[control('Annual effective rate',0,30,1,12,'%')],equation:'(1 + r)¹² = 1 + R    ⇒    r = (1 + R)^(1/12) − 1',variables:'R = annual effective return; r = equivalent monthly rate, both as decimals.',derivation:'Twelve equal monthly growth factors must multiply to one annual factor. Take the positive twelfth root and subtract one.',functions:['monthlyRate','futureValue'],reference:wiki('Effective interest rate','Effective_interest_rate'),application:'This is the monthly rate calculation used by the simulator, before adding fees.',tab:'simulator',axis:'Months',currency:true,
    given: ([R]) => `R = ${R/100} (${R}% annually); starting balance = £100; 12 months per year; no fees; r ≈ ${monthlyRate(R/100).toPrecision(9)} per month`,
    example:([r])=>{const m=monthlyRate(r/100);return {curves:[curve('Equivalent rate',sequence(13,k=>futureValue(100,0,m,k))),curve('Annual rate ÷ 12',sequence(13,k=>futureValue(100,0,r/1200,k)))],calculation:`r = (1 + ${r/100})^(1/12) − 1 ≈ ${m.toPrecision(9)} (${(m*100).toFixed(4)}% per month)\nBalance after 12 months = ${money(futureValue(100,0,m,12))}`,takeaway:'An annual effective rate is not generally twelve times the effective monthly rate.'};}
  },
  {
    title:'Regular contributions and future value',summary:'Combine savings and compound growth.',
    intuition:'Suppose you add £10 at the end of each month. The earliest deposit grows for the longest time. Every later deposit earns one fewer month of growth.',question:'Set the return to zero to recover simple addition. Then increase it.',
    controls:[control('Opening money',0,1000,50,0,'£'),control('Monthly deposit',0,100,5,10,'£'),control('Annual return',0,20,1,10,'%'),control('Months',1,120,1,12)],equation:'Bₙ₊₁ = Bₙ(1+r) + C    FV = P(1+r)ⁿ + C[(1+r)ⁿ − 1]/r',variables:'P = opening principal; C = end-of-month deposit; r = monthly rate; n = months. At r = 0, FV = P + nC.',derivation:'Expanding the recurrence gives P(1+r)ⁿ + C[1 + (1+r) + … + (1+r)ⁿ⁻¹]. Substitute the geometric series formula from lesson 3.',functions:['monthlyBalance','futureValue','monthlyRate'],reference:wiki('Future value','Future_value'),application:'This is the core accumulation equation when contributions and returns are constant, without tax or allowances.',tab:'simulator',axis:'Months',currency:true,
    given: ([p,c,R,n]) => `P = ${money(p)}; C = ${money(c)} per month; R = ${R}% annually; r ≈ ${monthlyRate(R/100).toPrecision(9)} per month; n = ${n} months`,
    example:([p,c,R,n])=>{const r=monthlyRate(R/100);let b=p;const balances=sequence(n+1,k=>k?(b=monthlyBalance(b,r,c)):b);return {curves:[curve('Contributions only',sequence(n+1,k=>p+k*c)),curve('With growth',balances)],calculation:`B₁ = ${p} × (1 + ${r.toPrecision(9)}) + ${c} ≈ ${money(balances[1])}\nFV = ${r===0?`${p} + ${n} × ${c}`:`${p} × (1 + ${r.toPrecision(9)})^${n} + ${c} × [(1 + ${r.toPrecision(9)})^${n} − 1]/${r.toPrecision(9)}`} ≈ ${money(futureValue(p,c,r,n))}\nRepeated monthly calculation = ${money(b)}`,takeaway:'The closed-form equation and repeated monthly steps agree under these assumptions.'};}
  },
  {
    title:'Inflation and purchasing power',summary:'Compare nominal money with its real value.',
    intuition:'If something costs £100 today and prices rise 5% a year, it costs £105 next year. Money can grow while its purchasing power falls.',question:'Compare your investment return with inflation. Try setting both rates equal.',
    controls:[control('Annual return',0,10,1,4,'%'),control('Inflation',0,10,1,2,'%'),control('Years',1,30,1,10)],equation:'Nominal B = P(1+R)ⁿ    Real value V = B/(1+i)ⁿ',variables:'P = initial money; R = annual return; i = annual inflation; n = years.',derivation:'A basket of goods costs (1+i)ⁿ times as much after n years. Dividing by that price factor expresses future money in today’s purchasing power.',functions:['futureValue','realValue'],reference:wiki('Purchasing power','Purchasing_power'),application:'The Today’s money checkbox applies realValue() to forecast balances.',tab:'simulator',axis:'Years',currency:true,
    given: ([R,i,n]) => `P = £100; R = ${R/100} (${R}%); i = ${i/100} (${i}%); n = ${n} years; B = ${money(futureValue(100,0,R/100,n))}`,
    example:([r,i,n])=>{const b=futureValue(100,0,r/100,n);return {curves:[curve('Nominal',sequence(n+1,k=>futureValue(100,0,r/100,k))),curve('Today’s money',sequence(n+1,k=>realValue(futureValue(100,0,r/100,k),i/100,k)))],calculation:`B = 100 × (1 + ${r/100})^${n} ≈ ${money(b)}\nV = ${b.toPrecision(9)} / (1 + ${i/100})^${n} ≈ ${money(realValue(b,i/100,n))}`,takeaway:'Inflation adjustment is division by a compounded price factor.'};}
  },
  {
    title:'Fees and net returns',summary:'See how small recurring charges accumulate.',
    intuition:'A percentage fee reduces the amount that remains invested. Over many years, even a small difference in the growth factor can make a large difference.',question:'Increase the fee and compare the two growth paths.',controls:[control('Annual return',0,15,1,7,'%'),control('Annual fee',0,5,.25,1,'%'),control('Years',1,40,1,20)],equation:'Net annual factor = (1+R)(1−f)    r = [(1+R)(1−f)]^(1/12) − 1',variables:'R = annual gross return; f = annual fee; r = monthly net rate.',derivation:'Apply growth, then multiply by the fraction retained after the annual fee. Convert the resulting effective annual factor to a monthly factor. This is the simulator’s simplified fee convention.',functions:['monthlyRate','futureValue'],reference:wiki('Compound interest','Compound_interest'),application:'The accumulation simulator uses this convention for investment fees; the Cash ISA has a separate rate.',tab:'simulator',axis:'Years',currency:true,
    given: ([R,f,n]) => `P = £100; R = ${R/100} (${R}%); f = ${f/100} (${f}%); n = ${n} years; r ≈ ${monthlyRate(R/100,f/100).toPrecision(9)} per month after fees`,
    example:([R,f,n])=>{const gross=monthlyRate(R/100),net=monthlyRate(R/100,f/100);return {curves:[curve('Without fees',sequence(n+1,k=>futureValue(100,0,gross,k*12))),curve('After fees',sequence(n+1,k=>futureValue(100,0,net,k*12)))],calculation:`Net annual factor = (1 + ${R/100})(1 − ${f/100}) ≈ ${((1+R/100)*(1-f/100)).toFixed(5)}\nr = [(1 + ${R/100})(1 − ${f/100})]^(1/12) − 1 ≈ ${net.toPrecision(9)}\nBalance after ${n} years = ${money(futureValue(100,0,net,n*12))}`,takeaway:'Fees change the multiplication factor, not merely the final balance.'};}
  },
  {
    title:'Allowances, bonuses and tax rules',summary:'Introduce bounds and proportional adjustments.',
    intuition:'An allowance is a limit. A bonus increases what goes in. A LISA’s 25% bonus and a relief-at-source pension’s basic-rate gross-up both turn £80 of eligible payments into £100, for different reasons. Access and eligibility rules differ.',question:'Change the budget or the illustrative remaining contribution capacity. The model assumes eligibility and basic-rate relief.',controls:[control('Planned payment',0,200,10,80,'£'),control('Remaining payment capacity',0,200,10,100,'£')],equation:'C = min(budget, capacity)    LISA gross = 1.25C    Pension gross = C/(1−0.20)',variables:'C = accepted personal contribution, with capacity expressed in net personal-payment units.',derivation:'The min function implements an upper bound. A 25% bonus multiplies by 1.25. With 20% relief on the gross pension contribution, the personal payment is 80% of gross, so divide by 0.8.',functions:['monthlyContribution','lisaContribution','pensionContribution'],reference:['GOV.UK: Lifetime ISA','https://www.gov.uk/lifetime-isa'],application:'The Investment Wrappers tab explains limits and eligibility. The Mathematics tab includes withdrawal charges, dividend tax and capital gains models.',tab:'information',axis:'Example payment (£)',currency:true,
    given: ([b,c]) => `budget = ${money(b)}; capacity = ${money(c)}; C = ${money(monthlyContribution(b,c))}; bonus = 25%; pension relief = 20%`,
    example:([b,c])=>{const v=monthlyContribution(b,c);return {curves:[curve('Accepted payment',sequence(11,k=>monthlyContribution(k*20,c))),curve('With bonus / basic relief',sequence(11,k=>lisaContribution(monthlyContribution(k*20,c))))],calculation:`C = min(${b}, ${c}) = ${money(v)}\nLISA gross = 1.25 × ${v} = ${money(lisaContribution(v))}\nPension gross = ${v}/(1 − 0.20) = ${money(pensionContribution(v))}`,takeaway:'Bonuses and relief change the amount invested; allowances restrict the payment. This is an illustrative capacity, not a new statutory limit.'};}
  },
  {
    title:'Sharing money between accounts',summary:'Use ratios, weights and budget constraints.',
    intuition:'A budget of £80 shared in a ratio of 1 to 3 gives £20 and £60. The weights need not sum to 100; their relative sizes determine the shares.',question:'Change either weight. When both are zero, no budget is allocated.',controls:[control('Budget',0,200,10,80,'£'),control('Account A weight',0,10,1,1),control('Account B weight',0,10,1,3)],equation:'Cⱼ = Cwⱼ / Σw (if Σw > 0); otherwise Cⱼ = 0',variables:'C = budget; wⱼ = account weight; Cⱼ = allocated payment. All weights are non-negative.',derivation:'Divide each weight by their sum to obtain a fraction of the total; multiplying by the budget distributes it proportionally. The shares sum to the budget if the weight sum is positive.',functions:['weightedAllocation'],reference:wiki('Proportionality','Proportionality_(mathematics)'),application:'Weighted allocation is the starting proposal in the shared-budget simulator; wrapper limits can then redistribute or leave money unused.',tab:'simulator',axis:'Budget (£)',currency:true,
    given: ([b,a,w]) => `C = ${money(b)}; w_A = ${a}; w_B = ${w}; Σw = ${a+w}`,
    example:([b,a,w])=>{const weights=amounts(id=>id==='gia'?a:id==='isa'?w:0);const v=weightedAllocation(b,weights);return {curves:[curve('Account A',sequence(11,k=>weightedAllocation(k*20,weights).gia)),curve('Account B',sequence(11,k=>weightedAllocation(k*20,weights).isa))],calculation:`C_A = ${a+w===0?'0 (no positive weights)':`${b} × ${a}/(${a} + ${w}) ≈ ${money(v.gia)}`}\nC_B = ${a+w===0?'0 (no positive weights)':`${b} × ${w}/(${a} + ${w}) ≈ ${money(v.isa)}`}\nUnallocated = ${money(b-v.gia-v.isa)}`,takeaway:'Relative weights control proportions; they are not additional money.',steps:[`A: ${money(v.gia)}`,`B: ${money(v.isa)}`]};}
  },
  {
    title:'Withdrawals and drawdown',summary:'Subtract regular amounts from a growing balance.',
    intuition:'Start with £100 and withdraw £10 each year. With no growth the balance falls in equal steps. With growth, the result depends on whether earnings exceed withdrawals.',question:'Try a small or large withdrawal. The account cannot fall below zero.',controls:[control('Opening money',100,1000,100,100,'£'),control('Annual return',0,15,1,5,'%'),control('Annual withdrawal',0,200,10,10,'£')],equation:'Bₙ₊₁ = max(0, Bₙ(1+r) − W)',variables:'Bₙ = current balance; r = annual rate; W = requested year-end withdrawal.',derivation:'First grow the balance, then subtract the withdrawal. The max function prevents negative capital: once depleted, unpaid withdrawals are shortfalls.',functions:['remainingBalance','futureValue'],reference:wiki('Recurrence relation','Recurrence_relation'),application:'The Drawdown tab applies growth monthly and withdrawals annually, including account access and estimated taxes.',tab:'drawdown',axis:'Years',currency:true,
    given: ([p,r,w]) => `B₀ = ${money(p)}; r = ${r/100} (${r}% per year); W = ${money(w)} each year; horizon = 10 years`,
    example:([p,r,w])=>{let b=p;const values=sequence(11,k=>k?(b=remainingBalance(futureValue(b,0,r/100,1),w)):b);return {curves:[curve('No withdrawals',sequence(11,k=>futureValue(p,0,r/100,k))),curve('Remaining money',values)],calculation:`B₁ = max(0, ${p} × (1 + ${r/100}) − ${w}) ≈ ${money(values[1])}\nB₁₀ = ${money(b)} (after 10 annual withdrawals)`,takeaway:'The balance falls if the withdrawal exceeds the growth for that period.'};}
  },
  {
    title:'Annuities and fixed-duration drawdown',summary:'Calculate a withdrawal intended to exhaust a pot.',
    intuition:'If you have £100 and want it to last ten years with no growth, withdraw £10 a year. If the remaining pot earns a return, you can withdraw more under that assumed constant rate.',question:'Change the duration or rate, then compare the balance as it approaches zero.',controls:[control('Opening money',100,1000,100,100,'£'),control('Annual return',0,10,1,5,'%'),control('Years',1,30,1,10)],equation:'W = Pr/[1 − (1+r)⁻ⁿ]    If r = 0: W = P/n',variables:'P = initial principal; r = annual rate; n = number of annual end-of-year withdrawals; W = annual withdrawal.',derivation:'Set the final balance P(1+r)ⁿ − W[(1+r)ⁿ − 1]/r to zero and solve for W. This is the ordinary annuity payment formula from the same geometric series used in accumulation.',functions:['fixedDurationWithdrawal','remainingBalance'],reference:wiki('Annuity (finance theory)','Annuity_(finance_theory)'),application:'Fixed duration in Drawdown uses this formula. Mixed account returns, restrictions, taxes and uncertain markets mean real outcomes may differ.',tab:'drawdown',axis:'Years',currency:true,
    given: ([p,r,n]) => `P = ${money(p)}; r = ${r/100} (${r}% per year); n = ${n} annual withdrawals`,
    example:([p,r,n])=>{const w=fixedDurationWithdrawal(p,r/100,n);let b=p;const values=sequence(n+1,k=>k?(b=remainingBalance(futureValue(b,0,r/100,1),w)):b);return {curves:[curve('Remaining money',values),curve('No withdrawals',sequence(n+1,k=>futureValue(p,0,r/100,k)))],calculation:`W = ${r===0?`${p}/${n}`:`${p} × ${r/100}/[1 − (1 + ${r/100})^(−${n})]`} ≈ ${money(w)} per year\nRemaining capital = ${money(b)}`,takeaway:'The series formula links accumulation and drawdown. You have reached the mathematics underlying the simulator.'};}
  }
];
