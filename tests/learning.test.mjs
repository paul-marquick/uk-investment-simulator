import test from 'node:test';
import assert from 'node:assert/strict';
import { arithmeticProgression, geometricProgression, arithmeticSeries, geometricSeries, percentageOf, simpleInterest } from '../.test-build/learning.js';
import * as learning from '../.test-build/learning.js';
import { foundationExamples } from '../.test-build/examples.js';
import { concepts, variables } from '../.test-build/mathematics.js';
import { lessons } from '../.test-build/lessons.js';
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
