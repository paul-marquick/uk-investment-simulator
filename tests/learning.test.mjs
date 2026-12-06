import test from 'node:test';
import assert from 'node:assert/strict';
import { arithmeticProgression, geometricProgression, arithmeticSeries, geometricSeries, percentageOf, simpleInterest } from '../.test-build/learning.js';
import * as learning from '../.test-build/learning.js';
import { foundationExamples } from '../.test-build/examples.js';
import { concepts, variables } from '../.test-build/mathematics.js';
import { lessons, lessonChartTicks } from '../.test-build/lessons.js';
import { futureValue, monthlyRate } from '../.test-build/simulator.js';
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-8, `${a} ≠ ${b}`);
test('constant, arithmetic and geometric sequences',()=>{
  assert.deepEqual(Array.from({length:6},(_,i)=>arithmeticProgression(1,0,i+1)),[1,1,1,1,1,1]);
  assert.deepEqual(Array.from({length:6},(_,i)=>arithmeticProgression(1,1,i+1)),[1,2,3,4,5,6]);
  assert.deepEqual(Array.from({length:6},(_,i)=>geometricProgression(1,2,i+1)),[1,2,4,8,16,32]);
});
test('finite sums, including empty and constant series',()=>{
  assert.equal(arithmeticSeries(1,1,6),21); assert.equal(arithmeticSeries(1,0,6),6);
  assert.equal(geometricSeries(1,2,6),63); assert.equal(geometricSeries(1,1,6),6);
  assert.equal(arithmeticSeries(1,1,0),0); assert.equal(geometricSeries(1,2,0),0);
  near(geometricSeries(2,1.05,10),Array.from({length:10},(_,i)=>geometricProgression(2,1.05,i+1)).reduce((a,b)=>a+b,0));
});
test('percentage, simple interest and compound interest',()=>{
  const examples=foundationExamples(); assert.equal(Object.keys(examples).length,6);
  for(const [name,ex] of Object.entries(examples)){assert.equal(typeof learning[name],'function');assert.ok(ex.equation&&ex.url&&ex.calculation&&ex.given&&concepts[name]?.every(Boolean)&&variables[name]);}
  assert.equal(percentageOf(80,25),20); assert.equal(simpleInterest(100,.1,10),200);
  near(futureValue(100,0,.1,10),259.37424601); near(futureValue(100,0,monthlyRate(.12),12),112);
});
test('all 14 lessons have finite examples at default and boundary controls',()=>{
  assert.equal(lessons.length,14);
  for(const lesson of lessons) for(const kind of ['value','min','max']) {
    const example=lesson.example(lesson.controls.map(c=>c[kind]));
    assert.ok(example.calculation && example.takeaway && lesson.functions.length);
    assert.ok(lesson.given(lesson.controls.map(c=>c[kind])).includes(' = '),lesson.title);
    for(const curve of example.curves) assert.ok(curve.values.length>1 && curve.values.every(v=>Number.isFinite(v)&&v>=-1e-9),lesson.title);
  }
});
test('contributions agree with closed form, and annuity approaches zero',()=>{
  for(const r of [0,5,20]) {
    const e=lessons[7].example([100,10,r,120]);
    near(e.curves[1].values.at(-1),futureValue(100,10,monthlyRate(r/100),120));
  }
  for(const r of [0,5,10]) near(lessons[13].example([1000,r,30]).curves[0].values.at(-1),0);
});

test('sequence term numbers start at one',()=>{
  assert.equal(arithmeticProgression(7,3,1),7);
  assert.equal(arithmeticProgression(1,1,6),6);
  assert.equal(geometricProgression(7,2,1),7);
  assert.equal(geometricProgression(1,2,6),32);
  assert.equal(simpleInterest(100,.1,0),100);
  assert.match(lessons[1].given([1,1,2]),/n = 6/);
  assert.deepEqual(lessons[1].example([1,1,2]).curves[1].values,[1,2,4,8,16,32]);
});

test('every lesson function has a named mathematics reference',()=>{
  for(const lesson of lessons) for(const name of lesson.functions) {
    assert.ok(concepts[name]?.[0] && variables[name], `${lesson.title}: ${name}`);
  }
});

test('worked substitutions show the result symbol on the left',()=>{
  const ex = foundationExamples();
  for(const [name, symbol] of Object.entries({arithmeticProgression:'a₆',geometricProgression:'a₆',arithmeticSeries:'S₆',geometricSeries:'S₆',percentageOf:'Part',simpleInterest:'B'})) {
    assert.ok(ex[name].calculation.startsWith(symbol + ' = '),name);
  }
  for(const lesson of lessons) for(const kind of ['value','min','max']) {
    const calculation=lesson.example(lesson.controls.map(c=>c[kind])).calculation;
    assert.ok(calculation.includes(' = '),lesson.title);
    assert.ok(!/NaN|Infinity/.test(calculation),lesson.title);
  }
});

// Exercise the same tick generator used by the SVG renderer, with real lesson data.
function chart(lessonIndex, values) {
  const lesson = lessons[lessonIndex];
  const {curves} = lesson.example(values);
  const count = Math.max(...curves.map(c => c.values.length));
  return {curves, ticks: lessonChartTicks(lesson.axis, count)};
}
const labels = ticks => ticks.map(t => t.label);

test('progression charts label the first through sixth terms', () => {
  for (const [lessonIndex, values] of [[0, [1,6]], [1, [1,1,2]]]) {
    const {curves, ticks} = chart(lessonIndex, values);
    assert.deepEqual(labels(ticks), [1,2,3,4,5,6]);
    assert.deepEqual(ticks.map(t => t.index), [0,1,2,3,4,5]);
    assert.deepEqual(ticks.map(t => curves.at(-1).values[t.index]), [1,2,4,8,16,32]);
    assert.deepEqual(ticks.map(t => curves.at(-2).values[t.index]), [1,2,3,4,5,6]);
  }
  assert.deepEqual(labels(chart(0, [1,3]).ticks), [1,2,3]);
  assert.deepEqual(labels(chart(0, [1,10]).ticks), [1,3,5,6,8,10]);
});

test('six-term running sums label zero through six, including the empty sum', () => {
  const {curves, ticks} = chart(2, [6,1,2]);
  assert.deepEqual(labels(ticks), [0,1,2,3,4,5,6]);
  assert.deepEqual(ticks.map(t => t.index), [0,1,2,3,4,5,6]);
  assert.deepEqual(ticks.map(t => curves[0].values[t.index]), [0,1,3,6,10,15,21]);
  assert.deepEqual(ticks.map(t => curves[1].values[t.index]), [0,1,3,7,15,31,63]);
  assert.deepEqual(labels(chart(2, [1,1,2]).ticks), [0,1]);
});

test('powers label exponent zero at one, not term number one', () => {
  const {curves, ticks} = chart(4, [2,0]);
  assert.deepEqual(labels(ticks), [0,2,3,5,6,8]);
  assert.deepEqual(ticks.map(t => curves[0].values[t.index]), labels(ticks).map(n => 2 ** n));
  assert.deepEqual(ticks[0], {index: 0, label: 0});
  assert.equal(curves[0].values[0], 1);
});

test('financial charts label elapsed periods starting at the opening balance', () => {
  const yearly = chart(5, [100,10,6]);
  assert.deepEqual(labels(yearly.ticks), [0,1,2,3,4,5,6]);
  for (const curve of yearly.curves) {
    assert.equal(curve.values[yearly.ticks[0].index], 100);
  }
  near(yearly.curves[0].values.at(-1), 160);
  near(yearly.curves[1].values.at(-1), 177.1561);

  const monthly = chart(7, [100,10,0,12]);
  assert.deepEqual(labels(monthly.ticks), [0,2,5,7,10,12]);
  for (const curve of monthly.curves) {
    assert.deepEqual(monthly.ticks.map(t => curve.values[t.index]), labels(monthly.ticks).map(n => 100 + 10*n));
  }

  for (const i of [6,8,9,12,13]) {
    const lesson = lessons[i];
    const {curves, ticks} = chart(i, lesson.controls.map(c => c.value));
    assert.deepEqual(ticks[0], {index: 0, label: 0});
    const last = Math.max(...curves.map(c => c.values.length)) - 1;
    assert.deepEqual(ticks.at(-1), {index: last, label: last});
  }
});

test('sample-input charts retain percentage and pound scaling', () => {
  assert.deepEqual(labels(chart(3, [100,10]).ticks), [0,20,40,60,80,100]);
  assert.deepEqual(labels(chart(10, [80,100]).ticks), [0,40,80,120,160,200]);
  assert.deepEqual(labels(chart(11, [80,1,3]).ticks), [0,40,80,120,160,200]);
});
