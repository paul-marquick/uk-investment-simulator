import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaults, forecast } from '../.test-build/simulator.js';
import { amounts, ids, forecastPortfolio, independentAllocation, equalAllocation, weightedAllocation } from '../.test-build/allocation.js';
const close = (a,b) => assert.ok(Math.abs(a-b)<1e-5, `${a} != ${b}`);
const config = (mode, selected, extra={}) => ({ mode, selected: new Set(selected), weights: amounts(()=>1), priorities: amounts(id=>ids.indexOf(id)+1), custom: amounts(), ...extra });
const flat = { ...defaults, endAge:19, annualReturn:0, fee:0, cashReturn:0, dividendYield:0 };
const last = p => p.total.at(-1);
test('independent is full budget; equal divides one budget', () => {
  const selected = new Set(['gia','isa','sipp']);
  close(independentAllocation(80,selected).gia,80);
  close(equalAllocation(80,selected).gia,80/3);
  close(weightedAllocation(80,amounts(id=>id==='gia'?1:id==='isa'?3:0)).isa,60);
});
test('equal selection redistributes real contributions and balances', () => {
  const before=forecastPortfolio(flat,config('equal',['gia','isa','sipp']));
  const after=forecastPortfolio(flat,config('equal',['gia','sipp']));
  close(before.firstMonth.gia,80/3); close(after.firstMonth.gia,40);
  close(after.series.gia.at(-1).balance,480);
  close(after.series.sipp.at(-1).balance,600);
  close(last(before).paid,960); close(last(after).paid,960);
  close(last(after).unused,0);
});
test('weighted allocation redistributes after LISA limit', () => {
  const p=forecastPortfolio({...flat,monthly:1000},config('weighted',['lisa','gia'],{weights:amounts(id=>id==='lisa'?3:1)}));
  close(p.firstMonth.lisa,750); close(p.series.lisa.at(-1).paid,4000);
  close(p.series.gia.at(-1).paid,8000); close(last(p).unused,0);
});
test('adult ISA group cap excludes separate child allowance', () => {
  const p=forecastPortfolio({...flat,monthly:5000},config('equal',['isa','cash','lisa','jisa','gia']));
  close(['isa','cash','lisa'].reduce((s,id)=>s+p.series[id].at(-1).paid,0),20000);
  close(p.series.jisa.at(-1).paid,9000);
  close(last(p).paid,60000);
});
test('priority fills LISA then ISA then GIA', () => {
  const p=forecastPortfolio({...flat,monthly:2000},config('priority',['gia','isa','lisa'],{priorities:amounts(id=>id==='lisa'?1:id==='isa'?2:3)}));
  close(p.series.lisa.at(-1).paid,4000); close(p.series.isa.at(-1).paid,16000); close(p.series.gia.at(-1).paid,4000);
});
test('custom scales excessive requests and leaves shortfall uninvested', () => {
  const p=forecastPortfolio(flat,config('custom',['gia','isa'],{custom:amounts(id=>id==='gia'?100:id==='isa'?100:0)}));
  close(p.firstMonth.gia,40); close(p.firstMonth.isa,40); close(last(p).paid,960);
  const q=forecastPortfolio(flat,config('custom',['gia','isa'],{custom:amounts(id=>id==='gia'?20:0)}));
  close(last(q).paid,240); close(last(q).unused,720);
});
test('age eligibility and pension gross cap redistribute in shared mode', () => {
  const p=forecastPortfolio({...flat,startAge:49,endAge:51,monthly:1000},config('equal',['lisa','gia']));
  // new LISA cannot open at 49
  close(p.series.lisa.at(-1).paid,0); close(last(p).paid,24000);
  const q=forecastPortfolio({...flat,monthly:1000,earnings:0},config('equal',['sipp','gia']));
  close(q.series.sipp.at(-1).balance,3600); close(q.series.gia.at(-1).paid,9120);
});
test('LISA contributions stop at age 50 and flow to GIA', () => {
  const p=forecastPortfolio({...flat,startAge:39,endAge:51},config('equal',['gia','lisa']));
  close(p.series.lisa[11].paid,p.series.lisa[12].paid);
  close(p.series.gia[12].paid-p.series.gia[11].paid,960);
});
test('no selection and zero weights leave budget and opening pot unallocated', () => {
  for(const c of [config('equal',[]),config('weighted',['gia'],{weights:amounts()})]) {
    const p=forecastPortfolio({...flat,initial:100},c); close(p.openingUnused,100); close(last(p).paid,0); close(last(p).unused,960);
  }
});
test('single selected wrapper agrees with independent simulation', () => {
  const p=forecastPortfolio({...defaults,initial:200},config('equal',['isa']));
  const expected=forecast('isa',{...defaults,initial:200});
  for(let i=0;i<expected.length;i++) close(p.series.isa[i].balance,expected[i].balance);
});
