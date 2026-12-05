import test from 'node:test';
import assert from 'node:assert/strict';
import { workedExamples } from '../.test-build/examples.js';
import { defaults } from '../.test-build/simulator.js';
import * as simulator from '../.test-build/simulator.js';
import * as allocation from '../.test-build/allocation.js';

test('all worked examples have a real function and a reference', () => {
  const examples = workedExamples(defaults, 10);
  assert.equal(Object.keys(examples).length, 22);
  for (const [name, example] of Object.entries(examples)) {
    assert.equal(typeof (simulator[name] ?? allocation[name]), 'function');
    assert.match(example.url, /^https:\/\//);
    assert.ok(example.calculation.length > 0);
    assert.doesNotMatch(example.calculation, /NaN|undefined|Infinity/);
  }
});

test('examples handle zero growth and update when assumptions change', () => {
  const examples = workedExamples({...defaults, annualReturn: 0, fee: 0, monthly: 100}, 1);
  assert.match(examples.futureValue.calculation, /£1,200\.00/);
  assert.match(examples.pensionContribution.calculation, /£125\.00/);
  assert.match(examples.weightedAllocation.calculation, /GIA £25\.00, ISA £75\.00/);
  assert.match(examples.redistribute.calculation, /GIA £10\.00, ISA £70\.00/);
});
