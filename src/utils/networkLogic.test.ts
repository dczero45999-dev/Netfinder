import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAreaKey,
  getSignalQuality,
  normalizeOperatorName,
  calculateOperatorScore,
  rankOperatorsFromSummary,
  aggregateDetectedCellsIntoSummary,
  DetectedCell,
  AreaSummaryDocument,
} from './networkLogic';
import { parseUserAgentDevice } from './deviceDetector';
import { formatAreaKey, findNearestPresetLocation } from './locationService';

test('computeAreaKey and formatAreaKey correctly round coordinates to 2 decimal places', () => {
  assert.equal(computeAreaKey(12.9348, 77.6212), '12.93_77.62');
  assert.equal(computeAreaKey(19.0657, 72.8712), '19.07_72.87');
  assert.equal(formatAreaKey(28.5355, 77.2015), '28.54_77.20');
});

test('getSignalQuality maps dBm to Excellent, Good, Fair, Poor badges', () => {
  assert.equal(getSignalQuality(-65).label, 'Excellent');
  assert.equal(getSignalQuality(-82).label, 'Good');
  assert.equal(getSignalQuality(-92).label, 'Fair');
  assert.equal(getSignalQuality(-105).label, 'Poor');
});

test('normalizeOperatorName maps carrier strings to Jio, Airtel, Vi, BSNL', () => {
  assert.equal(normalizeOperatorName('Jio 5G True'), 'Jio');
  assert.equal(normalizeOperatorName('Airtel 5G Plus'), 'Airtel');
  assert.equal(normalizeOperatorName('Vodafone Idea Vi'), 'Vi');
  assert.equal(normalizeOperatorName('BSNL Mobile 4G'), 'BSNL');
});

test('parseUserAgentDevice detects phone manufacturer and model from UA', () => {
  const pixelUa = 'Mozilla/5.0 (Linux; Android 14; Pixel 8 Pro Build/UD1A.230803.041) AppleWebKit/537.36';
  const detected = parseUserAgentDevice(pixelUa);
  assert.equal(detected.manufacturer, 'Google');
  assert.equal(detected.model, 'Pixel 8 Pro');
  assert.equal(detected.isAndroid, true);

  const samsungUa = 'Mozilla/5.0 (Linux; Android 14; SM-S928B Build/UP1A.231005.007)';
  const detectedSamsung = parseUserAgentDevice(samsungUa);
  assert.equal(detectedSamsung.manufacturer, 'Samsung');
  assert.equal(detectedSamsung.model, 'Galaxy S24 Ultra');
});

test('findNearestPresetLocation matches nearby GPS coordinates', () => {
  const match = findNearestPresetLocation(12.935, 77.620);
  assert.ok(match);
  assert.equal(match?.name, 'Koramangala 4th Block');
  assert.equal(match?.areaKey, '12.93_77.62');
});

test('aggregateDetectedCellsIntoSummary aggregates dBm, download, upload, and ping stats across 5G/4G/2G', () => {
  const batch: DetectedCell[] = [
    {
      operator: 'Jio',
      networkType: '5G',
      signalDbm: -68,
      speedMbps: 290,
      downloadMbps: 290,
      uploadMbps: 68,
      pingMs: 16,
    },
    {
      operator: 'Jio',
      networkType: '4G',
      signalDbm: -76,
      speedMbps: 48,
      downloadMbps: 48,
      uploadMbps: 14,
      pingMs: 30,
    },
    {
      operator: 'Airtel',
      networkType: '5G',
      signalDbm: -70,
      speedMbps: 260,
      downloadMbps: 260,
      uploadMbps: 55,
      pingMs: 20,
    },
    {
      operator: 'Vi',
      networkType: '4G',
      signalDbm: -88,
      speedMbps: 38,
      downloadMbps: 38,
      uploadMbps: 10,
      pingMs: 42,
    },
    {
      operator: 'Vi',
      networkType: '2G',
      signalDbm: -92,
      speedMbps: 0.2,
      downloadMbps: 0.2,
      uploadMbps: 0.08,
      pingMs: 140,
    },
    {
      operator: 'BSNL',
      networkType: '2G',
      signalDbm: -105,
      speedMbps: 0.12,
      downloadMbps: 0.12,
      uploadMbps: 0.04,
      pingMs: 190,
    },
  ];

  const summary = aggregateDetectedCellsIntoSummary(null, '12.93_77.62', batch, 'Koramangala, Bengaluru');

  assert.equal(summary.areaKey, '12.93_77.62');
  assert.equal(summary.locationName, 'Koramangala, Bengaluru');
  assert.equal(summary.totalReportCount, 6);
  assert.equal(summary.has5G, true);
  assert.equal(summary.has4G, true);
  assert.equal(summary.has2G, true);

  // Check Jio overall and per-generation aggregations
  const jio = summary.operators['Jio'];
  assert.ok(jio);
  assert.equal(jio.has5G, true);
  assert.equal(jio.has4G, true);
  assert.equal(jio.has2G, false);
  assert.equal(jio.reportCount, 2);
  assert.equal(jio.overallAvgDbm, -72); // (-68 + -76) / 2
  assert.equal(jio.avgDownloadMbps, 169); // (290 + 48) / 2
  assert.equal(jio.networkTypes['5G']?.avgDownloadMbps, 290);
  assert.equal(jio.networkTypes['5G']?.avgUploadMbps, 68);
  assert.equal(jio.networkTypes['5G']?.avgPingMs, 16);
  assert.equal(jio.networkTypes['4G']?.avgDownloadMbps, 48);

  // Check operator rankings: Airtel is #1 with higher average speed (260 Mbps vs 169 Mbps), Jio is #2
  const ranked = rankOperatorsFromSummary(summary);
  assert.equal(ranked.length, 4);
  assert.equal(ranked[0].operator, 'Airtel');
  assert.equal(ranked[0].rank, 1);
  assert.equal(ranked[1].operator, 'Jio');
  assert.equal(ranked[1].rank, 2);
});
