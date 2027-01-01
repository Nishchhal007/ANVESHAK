import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { normalizeHistoryItem } from '../../src/utils/historyRecords.js';
import { createHistoryCsvUrl } from '../../src/utils/historyCsv.js';

test('HTTP ingestion, history and CSV preserve missing motion, zero and SOS', { timeout: 15000 }, async t => {
  // Use the real server on an ephemeral loopback port. Never use a developer's
  // serial device, service account or already running backend for these tests.
  const child = spawn(process.execPath, [fileURLToPath(new URL('../anveshak-server.js', import.meta.url))], {
    env: {
      ...process.env, PORT: '0', HOST: '127.0.0.1', SERIAL_ENABLED: 'false',
      FIREBASE_DATABASE_URL: '', FIREBASE_SERVICE_ACCOUNT_KEY: '', DEVICE_KEY: 'local-test',
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  t.after(() => child.kill());
  const output = createInterface({ input: child.stdout });
  let url;
  for await (const line of output) {
    const match = line.match(/Running on http:\/\/localhost:(\d+)/);
    if (match) {
      url = 'http://127.0.0.1:' + match[1];
      break;
    }
  }
  assert.ok(url, 'server exited before listening');
  const get = async path => (await fetch(url + path)).json();
  const send = (packet, key = 'local-test') => fetch(url + '/api/ingest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Device-Key': key },
    body: JSON.stringify(packet),
  });
  const health = await get('/health');
  assert.equal(health.firebaseEnabled, false);
  assert.equal(health.serialPort, null);
  assert.equal((await send({ device: 'TEST' }, 'wrong')).status, 401);
  for (const invalid of [{}, []]) assert.equal((await send(invalid)).status, 400);
  assert.deepEqual(await get('/api/history'), []);

  const packet = { device: 'TEST', isSimulated: true, ax: 0, ay: 0, gas: 0 };
  assert.equal((await send({ ...packet, az: ' ' })).status, 200);
  assert.equal((await send({ ...packet, az: 0, sosActive: true, fallDetected: true })).status, 200);
  const latest = await get('/api/latest');
  assert.equal(latest.ai.riskScore, 100);
  const history = await get('/api/history');
  assert.equal(history.length, 2);
  assert.deepEqual(history.map(r => r.gForce), [null, 0]);
  const rows = history.map(normalizeHistoryItem);
  assert.ok(rows.every(r => r.simulated && r.device === 'TEST'));
  const csvUrl = createHistoryCsvUrl(rows);
  t.after(() => URL.revokeObjectURL(csvUrl));
  const lines = (await (await fetch(csvUrl)).text()).split('\n');
  assert.deepEqual(lines[1].split(',').slice(1, 7), ['0', '', '0', '0', '', '']);
  assert.deepEqual(lines[2].split(',').slice(1, 7), ['0', '', '0', '0', '0', '0']);
  assert.match(lines[2], /SOS engaged \| Fall detected/);
});
