// tests/step-check.mjs, the checker of worked report steps: it must accept right lines and refuse wrong ones.
import assert from 'node:assert/strict';
import { checkStep, evalTeX, unit } from '../step-check.mjs';
import { test } from './harness.mjs';

const T = '\\,\\text';
test('step-check: right lines agree', () => {
  for (const s of [
    { sub: `\\frac{(0.3333)(120${T}{pcf})(10.000${T}{ft})^{2}}{2}`, value: 2000, unit: 'lb/ft', d: 0 }, { sub: '\\tan^{2}(45^{\\circ} \\minus \\frac{30.0^{\\circ}}{2})', value: 1 / 3, d: 4 }, { sub: '\\tan^{-1}\\frac{0.100}{1 \\minus 0.050}', value: 6.009, unit: 'degrees', d: 3 },
    { sub: `(4176${T}{lb/ft})|\\frac{4.000${T}{ft}}{2} \\minus (-1.505${T}{ft})|(12${T}{in/ft})`, value: 175631, unit: 'lb-in/ft', d: 0 }, { sub: `(0.60)(5)(1.0)\\sqrt{4000${T}{psi}}`, value: 189.7, unit: 'psi', d: 1 }, { sub: `\\max(\\frac{3${T}{ft}}{6${T}{ft}},\\,0.2)`, value: 0.5, d: 2 },
    { sub: `\\frac{0.60(4000${T}{psi})(576${T}{in}^{2}\\text{/ft})}{1000${T}{lb/kip}}`, value: 1382.4, unit: 'kip/ft', d: 1 }, { value: 3 }, { sub: 'x', value: 'n/a' }]) assert.equal(checkStep(s), '', JSON.stringify(s));
  assert.equal(unit('kip-ft/ft').v, 1000); assert.equal(evalTeX('2(3 + 4)').v, 14);
});
test('step-check: a missing unit, a wrong unit, a wrong number and a wrong conversion are refused', () => {
  assert.match(checkStep({ sub: `\\frac{(0.3333)(120)(10.000${T}{ft})^{2}}{2}`, value: 2000, unit: 'lb/ft', d: 0 }), /value is in/);
  assert.match(checkStep({ sub: `5.500${T}{ft} \\minus 2(1.616)`, value: 2.268, unit: 'ft', d: 3 }), /units differ/);
  assert.match(checkStep({ sub: `(100${T}{lb/ft})(5.000${T}{ft})`, value: 500, unit: 'lb/ft', d: 0 }), /value is in/);
  assert.match(checkStep({ sub: `(100${T}{lb/ft})(5.000${T}{ft})`, value: 500, unit: 'lb-in/ft', d: 0 }), /gives 6000/);
  assert.match(checkStep({ sub: `18.0${T}{in} \\minus 2${T}{in}`, value: 15, unit: 'in', d: 1 }), /gives 16/);
  assert.match(checkStep({ sub: `3${T}{furlong}`, value: 3, unit: 'ft' }), /unknown unit/);
});
test('step-check: a limit beside the value, angles, a fourth root and parentheses in units', () => {
  for (const q of [
    { sub: `\\frac{(12${T}{in/ft})(0.31${T}{in}^{2})}{6${T}{in}} \\ge 0.5858${T}{in}^{2}\\text{/ft}`, value: 0.62, unit: 'in\u00b2/ft', d: 4 }, { sub: '\\arctan\\left(\\frac{0.200}{1 \\minus 0.100}\\right)', value: 12.529, unit: 'deg', d: 2 },
    { sub: `0.17(0.625${T}{in})\\left(\\frac{60.0${T}{ksi}}{1.97(1.0)(4.00${T}{ksi})^{0.25}}\\right)^{2}`, value: 49.29, unit: 'in', d: 1 }, { sub: `\\frac{1.30${T}{kip/(in-ft)}(144${T}{in})(18.0${T}{in})}{2(162${T}{in})(60${T}{ksi})}`, value: 0.1733, unit: 'in\u00b2/ft', d: 4 }]) assert.equal(checkStep(q), '', JSON.stringify(q));
  assert.match(checkStep({ sub: `0.62${T}{in}^{2}\\text{/ft} \\ge 0.5858`, value: 0.62, unit: 'in\u00b2/ft', d: 2 }), /two sides/);
});
