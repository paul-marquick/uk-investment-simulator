import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaults, forecast, futureValue, monthlyRate, realValue } from '../.test-build/simulator.js';
const flat = { ...defaults, annualReturn: 0, cashReturn: 0, fee: 0, dividendYield: 0, endAge: 19 };
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.0001, `${actual} != ${expected}`);
const last = (wrapper, inputs = flat) => forecast(wrapper, inputs).at(-1);
test('£80/month with no growth gives £960 ISA and £1,200 SIPP/LISA', () => {
  close(last('isa').balance, 960);
  close(last('sipp').balance, 1200);
  close(last('lisa').balance, 1200);
  close(last('lisa').net, 900);
});
test('monthly recurrence agrees with the closed-form equation', () => {
  const input = { ...defaults, initial: 2000 };
  close(last('isa', input).balance, futureValue(2000, 80, monthlyRate(input.annualReturn, input.fee), 47 * 12));
  close(futureValue(200, 80, 0, 12), 1160);
});
test('LISA cap, new-account eligibility, and stop age', () => {
  const cap = last('lisa', { ...flat, monthly: 1000 });
  close(cap.paid, 4000); close(cap.boost, 1000); close(cap.unused, 8000);
  assert.equal(last('lisa', { ...flat, startAge: 40, endAge: 41 }).net, null);
  const points = forecast('lisa', { ...flat, startAge: 39, endAge: 60 });
  close(points[11].paid, points[12].paid); close(points.at(-1).net, points.at(-1).balance);
});
test('SIPP earnings cap and age boundaries', () => {
  const cap = last('sipp', { ...flat, monthly: 1000, earnings: 0 });
  close(cap.balance, 3600); close(cap.paid, 2880);
  const points = forecast('sipp', { ...flat, endAge: 76 });
  assert.equal(points[38].net, null); close(points[39].net, points[39].balance * 0.85);
  close(points[57].paid, points[58].paid);
});
test('JISA cap and rollover to an accessible adult ISA', () => {
  const points = forecast('jisa', { ...flat, childAge: 17, endAge: 20, monthly: 2000 });
  assert.equal(points[0].net, null); close(points[1].balance, 9000);
  close(points[1].net, 9000); close(points[2].balance, 29000);
});
test('GIA CGT applies only to gains above exemption', () => {
  const input = { ...flat, initial: 100000, monthly: 0, annualReturn: .1 };
  close(last('gia', input).net, 110000 - 7000 * .18);
});
test('GIA dividend tax is not double-counted as return', () => {
  const input = { ...flat, initial: 100000, monthly: 0, dividendYield: .02, capitalGainsTax: 0 };
  assert.ok(last('gia', input).balance < 100000);
  assert.ok(last('gia', input).balance > 99800);
});
test('ISA cap, unused budget, contribution escalation, inflation', () => {
  const cap = last('isa', { ...flat, monthly: 2000 });
  close(cap.paid, 20000); close(cap.unused, 4000);
  close(last('isa', { ...flat, endAge: 20, increase: .1 }).paid, 2016);
  close(realValue(102, .02, 1), 100);
});

test('displayed equation functions have independently verifiable results', async () => {
  const f = await import('../.test-build/simulator.js');
  close(f.monthlyRate(0.12, 0.01), (1.12 * 0.99) ** (1 / 12) - 1);
  close(f.monthlyBalance(100, 0.1, 20, 5), 125);
  close(f.monthlyBalance(100, 0, 20, 200), 20);
  close(f.contributionBudget(80, 0.1, 2), 96.8);
  close(f.monthlyContribution(80, 50), 50);
  close(f.monthlyContribution(80, 50, 1.25), 40);
  close(f.pensionContribution(80), 100);
  close(f.lisaContribution(80), 100);
  close(f.isaNet(100), 100);
  assert.equal(f.isaNet(100, false), null);
  assert.equal(f.pensionNet(100, 56, 0.2), null);
  close(f.pensionNet(100, 57, 0.2), 85);
  close(f.pensionNet(2_000_000, 57, 0.2), 2_000_000 - (2_000_000 - 268_275) * 0.2);
  close(f.lisaNet(100, 59), 75);
  close(f.lisaNet(100, 60), 100);
  close(f.dividendIncome(12000, 0.02), 20);
  close(f.dividendTax(490, 20, 0.1), 1);
  close(f.dividendTax(510, 20, 0.1), 2);
  close(f.costBasis(100, 20, 5, 1), 124);
  close(f.giaNet(10000, 6000, 0.18), 9820);
});
