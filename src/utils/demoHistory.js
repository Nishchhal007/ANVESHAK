import { parseLoraLine } from '../../backend/lora-parser.js';
import { normalizeHistoryItem } from './historyRecords.js';

// These synthetic gateway frames stay in the History view. Never send them
// through the live telemetry context, serial port or alert handlers.
export function demoHistory(now) {
  const readings = [420, 465, 490, 530, 590, 720, 875, 980, 1120, 1010, 900, 730, 610, 510, 450, 430];
  return readings.map((adc, i) => {
    const status = i === 9 ? 'SOS' : adc >= 1000 ? 'DANGER' : adc >= 800 ? 'WARNING' : 'NORMAL';
    const z = i === 5 ? '' : i === 9 ? 3.2 : 1;
    const line = '[ANVESHAK_LORA]ANV,DEMO,' + (i + 1) + ',' + status + ',' +
      (i === 9 ? '1,1' : '0,0') + ',' + adc + ',-1,320,-1,0,0,' + z +
      ',0,0,0,27.5,0,0,0,0,0,0,0,0|-71|8.2';
    const packet = parseLoraLine(line);
    return normalizeHistoryItem({
      ...packet, isSimulated: true,
      timestamp: new Date(now - (readings.length - 1 - i) * 10000).toISOString(),
    }, 'demo-' + i);
  });
}
