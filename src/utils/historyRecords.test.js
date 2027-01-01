import test from 'node:test';
import assert from 'node:assert/strict';
import { historyRange, historyStats, localMinute, normalizeHistoryItem, presetRange, selectRecords } from './historyRecords.js';
import { demoHistory } from './demoHistory.js';
import { createHistoryCsvUrl } from './historyCsv.js';

const timestamp = '2026-12-01T11:15:37.789Z';
const row = (data = {}, key = 'a') => normalizeHistoryItem({ timestamp, ...data }, key);

test('partial acceleration stays missing, while measured zero and legacy magnitudes survive', () => {
  const sample = row({ ax: '0', ay: ' ', az: 1, gasAdc: ' ', ppm: -1, tempC: false });
  assert.deepEqual(sample.mpu6050.accel, { x: 0, y: null, z: 1 });
  assert.equal(sample.mpu6050.gForce, null);
  assert.deepEqual(sample.mq2, { rawAdc: null, ppm: null });
  assert.equal(sample.mpu6050.tempC, null);
  assert.equal(row({ accelX: 0, accelY: 0, accelZ: 0 }).mpu6050.gForce, 0);
  assert.equal(row({ ax: 3, ay: 4, az: 0 }).mpu6050.gForce, 5);
  assert.equal(row({ gForce: '1.256' }).mpu6050.gForce, 1.26);
  assert.equal(row({ mpu6050: { gForce: ' ' }, gForce: 0 }).mpu6050.gForce, 0);
});

test('summary omits missing values from averages and keeps valid zero peaks and negative temperatures', () => {
  assert.deepEqual(historyStats([row()]), { maxGas: null, avgGas: null, peakG: '--', maxTemp: '--', alertCount: 0 });
  const rows = [row(), row({ adc: 0, gForce: 0, tempC: -3, status: 'SOS', fallDetected: true }), row({ gas: 40 })];
  assert.deepEqual(historyStats(rows), { maxGas: 40, avgGas: 20, peakG: '0.00', maxTemp: '-3.0', alertCount: 1 });
});

test('datetime-local presets round-trip in the current timezone and include the entire final minute', () => {
  const date = new Date(2026, 11, 22, 8, 15, 40);
  assert.equal(localMinute(date), '2026-12-22T08:15');
  const { start, end } = presetRange('1h', date.getTime());
  assert.equal(start, '2026-12-22T07:15');
  const range = historyRange(start, end);
  assert.equal(range.from, new Date(2026, 11, 22, 7, 15).getTime());
  const rows = [range.until, range.until - 1, range.from - 1, range.from].map(time => row({ timestamp: time, device: 'A' }));
  assert.deepEqual(selectRecords(rows, range, false, 'A').map(r => r.timestamp), [range.from, range.until - 1]);
  assert.equal(historyRange('', end), null);
  assert.equal(historyRange(end, start), null);
  assert.deepEqual(selectRecords(rows, null, false, 'A'), []);
});

test('invalid timestamps cannot appear as new readings', () => {
  for (const value of [undefined, null, false, [], 'bad date']) assert.equal(row({ timestamp: value }), null);
  assert.equal(row({ timestamp: 0 }).timestamp, 0);
});

test('marked test traffic and other devices never leak into a live selection', () => {
  const rows = [{}, { source: 'test-packet' }, { isTestPacket: true }, { isSimulated: true }, { device: 'B' }]
    .map((fields, id) => row({ device: 'A', ...fields }, id));
  const range = { from: 0, until: Infinity };
  assert.deepEqual(selectRecords(rows, range, false, 'A').map(r => r.id), [0]);
  assert.deepEqual(selectRecords(rows, range, true, 'A').map(r => r.id), [1, 2, 3]);
  assert.deepEqual(selectRecords(rows, range, false, 'B').map(r => r.id), [4]);
});

test('gateway sample reaches all CSV pages with missing fields and combined incidents intact', async () => {
  const rows = demoHistory(Date.parse(timestamp));
  assert.equal(rows.length, 16);
  assert.ok(rows.every(r => r.simulated && r.device === 'DEMO'));
  assert.equal(historyStats(rows).maxGas, 1120);
  assert.equal(historyStats(rows).alertCount, 5);
  assert.equal(rows[9].alert.type, 'SOS_TRIGGER + FALL_DETECTED');
  const url = createHistoryCsvUrl(rows);
  try {
    const lines = (await (await fetch(url)).text()).split('\n');
    assert.equal(lines.length, 17);
    assert.deepEqual(lines[6].split(',').slice(1, 7), ['720', '', '0', '0', '', '']);
    assert.match(lines[10], /SOS engaged \| Fall detected/);
    assert.equal(lines[16].split(',')[0], timestamp);
  } finally {
    URL.revokeObjectURL(url);
  }
});
