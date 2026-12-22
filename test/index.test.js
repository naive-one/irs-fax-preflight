import test from 'node:test';
import assert from 'node:assert/strict';
import {
  IRS_ROUTES,
  normalizeUsCanadaFaxNumber,
  lookupIrsFaxRoute,
  evaluateFaxPreflight,
  estimateRetailCosts,
} from '../src/index.js';

const ALL_51_US_CODES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL',
  'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME',
  'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH',
  'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI',
  'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI',
  'WY',
];

test('Form 2553 routes partition all 50 US states + DC cleanly with no overlap', () => {
  const kc = IRS_ROUTES.find((r) => r.id === '2553-kc');
  const ogden = IRS_ROUTES.find((r) => r.id === '2553-ogden');
  const union = new Set([...kc.states, ...ogden.states]);
  assert.equal(kc.states.length + ogden.states.length, 51);
  assert.equal(union.size, 51);
  for (const st of ALL_51_US_CODES) {
    assert.ok(lookupIrsFaxRoute('2553', st), `Missing 2553 route for ${st}`);
  }
  assert.equal(lookupIrsFaxRoute('2553', 'NY').faxHyphen, '855-887-7734');
  assert.equal(lookupIrsFaxRoute('2553', 'CA').faxHyphen, '855-214-7520');
  assert.equal(lookupIrsFaxRoute('2553', 'FL').faxHyphen, '855-214-7520');
});

test('Form 2848 / 8821 routes partition all 50 US states + DC cleanly', () => {
  const memphis = IRS_ROUTES.find((r) => r.id === '2848-memphis');
  const ogden = IRS_ROUTES.find((r) => r.id === '2848-ogden');
  const union = new Set([...memphis.states, ...ogden.states]);
  assert.equal(memphis.states.length + ogden.states.length, 51);
  assert.equal(union.size, 51);
  assert.equal(lookupIrsFaxRoute('8821', 'TX').faxHyphen, '855-214-7522');
  assert.equal(lookupIrsFaxRoute('2848', 'MA').faxHyphen, '855-214-7519');
});

test('Form SS-4 routes handle domestic US and international applicants', () => {
  assert.equal(lookupIrsFaxRoute('ss4', 'DE').faxHyphen, '855-641-6935');
  assert.equal(lookupIrsFaxRoute('ss-4', 'INTL').faxHyphen, '855-215-1627');
});

test('normalizeUsCanadaFaxNumber validates NANP formatting and rejects invalid prefixes', () => {
  const ok = normalizeUsCanadaFaxNumber('1 (855) 887-7734');
  assert.equal(ok.valid, true);
  assert.equal(ok.e164, '+18558877734');
  assert.equal(ok.isTollFree, true);

  assert.equal(normalizeUsCanadaFaxNumber('911-555-0199').valid, false);
  assert.equal(normalizeUsCanadaFaxNumber('011-855-8877').valid, false);
  assert.equal(normalizeUsCanadaFaxNumber('900-555-1234').valid, false);
  assert.equal(normalizeUsCanadaFaxNumber('12345').valid, false);
});

test('evaluateFaxPreflight flags oversized files and color/faint signature hazards', () => {
  const ok = evaluateFaxPreflight({
    pages: 4,
    fileSizeBytes: 1_500_000,
    fileExt: 'pdf',
    colorScan: true,
    faintInkOrPencil: true,
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.warnings.length, 2);
  assert.deepEqual(ok.estimatedPstnWindowMinutes, [3, 5]);

  const tooBig = evaluateFaxPreflight({
    pages: 105,
    fileSizeBytes: 25 * 1024 * 1024,
    fileExt: 'docx',
  });
  assert.equal(tooBig.ok, false);
  assert.equal(tooBig.errors.length, 3);
});

test('estimateRetailCosts matches typical FedEx/UPS/Staples 4-page totals', () => {
  const costs = estimateRetailCosts(4);
  assert.equal(costs.find((c) => c.id === 'fedex').estimatedUsd, 8.76);
  assert.equal(costs.find((c) => c.id === 'ups').estimatedUsd, 6.5);
  assert.equal(costs.find((c) => c.id === 'staples').estimatedUsd, 7.66);
});
