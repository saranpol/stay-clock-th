import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StayRules } from '../js/stay-rules.js';

test('permission section carries a ready-made overstay fine table with the 20,000 THB cap', () => {
  const s = StayRules.permission({ permittedUntil: '2027-02-08' }, 0, []);
  const byDays = Object.fromEntries(s.overstayFineTable.map((r) => [r.days, r.fineTHB]));
  assert.equal(byDays[3], 1500);
  assert.equal(byDays[40], 20000);
  assert.equal(byDays[60], 20000);
});
