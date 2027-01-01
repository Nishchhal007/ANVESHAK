import { accelerationMagnitude, reading, sensorReadings } from '../../shared/readings.js';
import { historyAlert } from './historyAlert.js';

// datetime-local uses the browser's wall clock, not the UTC time in toISOString().
export function localMinute(date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

export function historyRange(start, end) {
  const from = Date.parse(start);
  const through = Date.parse(end);
  if (!Number.isFinite(from) || !Number.isFinite(through) || from > through) return null;
  return { from, until: through + 60000 }; // include the whole last displayed minute
}

export function normalizeHistoryItem(item, id) {
  if (!item || typeof item !== 'object') return null;
  const timestamp = item.timestamp;
  if (!(typeof timestamp === 'number' || (typeof timestamp === 'string' && timestamp.trim())) ||
      !Number.isFinite(new Date(timestamp).getTime())) return null;

  // Older exports used flat field names. Preserve numeric zero on every path.
  const { rawAdc, ppm, ax, ay, az, gx, gy, gz, tempC } = sensorReadings({
    ...item,
    gas_adc: reading(item.gasAdc, item.adc, item.gas_adc),
    mq2: { ...item.mq2, ppm: reading(item.mq2?.ppm, item.ppm) },
    temp: reading(item.tempC, item.temp),
  });
  const magnitude = reading(item.mpu6050?.gForce, item.gForce) ?? accelerationMagnitude(ax, ay, az);
  return {
    id, timestamp,
    device: typeof item.device === 'string' && item.device.trim() ? item.device : 'ANVESHAK-ESP32-01',
    simulated: Boolean(item.isSimulated || item.isTestPacket || item.source === 'test-packet'),
    status: item.status,
    mq2: { rawAdc, ppm },
    mpu6050: {
      accel: { x: ax, y: ay, z: az },
      gyro: { x: gx, y: gy, z: gz },
      gForce: magnitude === null ? null : Number(magnitude.toFixed(2)),
      tempC,
    },
    alert: historyAlert(item),
  };
}

export function selectRecords(rows, range, simulated, device) {
  if (!range) return [];
  return rows.filter(row => {
    const time = new Date(row.timestamp).getTime();
    return row.simulated === simulated && row.device === device && time >= range.from && time < range.until;
  }).sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
}

export function historyStats(rows) {
  let maxGas = null, peakG = null, maxTemp = null;
  let totalGas = 0, gasCount = 0, alertCount = 0;
  for (const row of rows) {
    const gas = row.mq2.rawAdc;
    const { gForce, tempC } = row.mpu6050;
    if (gas !== null) {
      maxGas = Math.max(maxGas ?? gas, gas);
      totalGas += gas;
      gasCount++;
    }
    if (gForce !== null) peakG = Math.max(peakG ?? gForce, gForce);
    if (tempC !== null) maxTemp = Math.max(maxTemp ?? tempC, tempC);
    if (row.alert) alertCount++;
  }
  return {
    maxGas, avgGas: gasCount ? Math.round(totalGas / gasCount) : null,
    peakG: peakG?.toFixed(2) ?? '--', maxTemp: maxTemp?.toFixed(1) ?? '--', alertCount,
  };
}

// Presets use elapsed hours, including across daylight-saving transitions.
export function presetRange(preset, now = Date.now()) {
  const hours = { '1h': 1, '6h': 6, '24h': 24, '7d': 168 }[preset];
  return { start: localMinute(new Date(now - hours * 3600000)), end: localMinute(new Date(now)) };
}
