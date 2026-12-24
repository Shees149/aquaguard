import test from 'node:test';
import assert from 'node:assert/strict';
import { assessZone, DEMO_STORM } from '../src/utils/riskRules.js';

const zone = { id: 'z', lat: 24.85, lng: 67, radius_m: 500, susceptibility: 'high' };
const dry = { intensity: 0, past24: 0, next6: 0 };

test('dry day is low even on a susceptible street', () => {
  assert.equal(assessZone(zone, dry).level, 'low');
});
test('heavy storm is high', () => {
  assert.equal(assessZone(zone, DEMO_STORM).level, 'high');
});
test('two verified reports raise risk, far reports do not', () => {
  const near = { status: 'verified', lat: 24.8501, lng: 67 };
  assert.equal(assessZone(zone, dry, [near, near]).level, 'medium');
  assert.equal(assessZone(zone, dry, [{ ...near, lat: 25 }]).score, 0);
});
test('missing weather is never reported as normal', () => {
  assert.equal(assessZone(zone, null).level, 'unknown');
});
