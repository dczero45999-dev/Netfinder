import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getSpeedRating,
  calculateSpeedometerAngle,
  formatSpeed,
} from './speedTestEngine';

test('getSpeedRating correctly categorizes bandwidth and latency into tiers', () => {
  const ultra5g = getSpeedRating(280, 18);
  assert.equal(ultra5g.title, 'Ultra 5G Gigabit');
  assert.equal(ultra5g.badge, 'Tier 1 - Ultra');

  const fast5g = getSpeedRating(140, 40);
  assert.equal(fast5g.title, 'Blazing Fast 5G');

  const lte4g = getSpeedRating(45, 55);
  assert.equal(lte4g.title, 'Reliable 4G LTE');

  const moderate = getSpeedRating(18, 80);
  assert.equal(moderate.title, 'Moderate Mobile Web');

  const edge2g = getSpeedRating(0.8, 250);
  assert.equal(edge2g.title, 'Cell Edge / 2G GSM');
});

test('calculateSpeedometerAngle maps 0 to -110 deg and 500 to +110 deg', () => {
  assert.equal(calculateSpeedometerAngle(0, 500), -110);
  assert.equal(calculateSpeedometerAngle(250, 500), 0);
  assert.equal(calculateSpeedometerAngle(500, 500), 110);
  assert.equal(calculateSpeedometerAngle(600, 500), 110); // Clamped
  assert.equal(calculateSpeedometerAngle(-10, 500), -110); // Clamped
});

test('formatSpeed correctly outputs clean numbers', () => {
  assert.equal(formatSpeed(245.8), '246');
  assert.equal(formatSpeed(42.34), '42.3');
  assert.equal(formatSpeed(0.18), '0.2');
});
