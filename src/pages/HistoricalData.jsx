import React, { useState, useMemo } from 'react';
import {
  Calendar,
  BarChart2,
  Search,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Brush,
  Legend,
  AreaChart,
  Area,
} from 'recharts';
import { historyRange, historyStats, presetRange, selectRecords } from '../utils/historyRecords';
import { useHistorySource } from './useHistorySource';
import { Badge } from '../components/common/Badge';
import { useAuth } from '../context/AuthContext';
import { createHistoryCsvUrl } from '../utils/historyCsv';
import {
  formatADC,
  formatDateTime,
} from '../utils/formatters';

export const HistoricalData = () => {
  const { firebaseUser } = useAuth();
  const [choice, setChoice] = useState(null);
  const source = choice ?? (firebaseUser ? 'firebase' : 'local');
  const [refresh, setRefresh] = useState(0);
  const [selectedDevice, setSelectedDevice] = useState('');
  const [testData, setTestData] = useState(false);
  const simulated = source === 'demo' || testData;
  const { rows, loading, error } = useHistorySource(source, firebaseUser, refresh);
  const devices = useMemo(() => [...new Set(rows.filter(r => r.simulated === simulated).map(r => r.device))], [rows, simulated]);
  const device = selectedDevice || devices[0];

  // Date range presets
  const [preset, setPreset] = useState('24h'); // '1h' | '6h' | '24h' | '7d' | 'custom'
  const [{ start: startDate, end: endDate }, setDates] = useState(() => presetRange('24h'));

  const [activeMetric, setActiveMetric] = useState('gas'); // 'gas' | 'accel' | 'gyro' | 'temp'
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const rowsPerPage = 10;

  // Handle Preset Change
  const handlePresetSelect = (p) => {
    setPreset(p);
    setPage(1);
    if (p !== 'custom') setDates(presetRange(p));
  };

  const range = useMemo(() => historyRange(startDate, endDate), [startDate, endDate]);
  const logs = useMemo(() => selectRecords(rows, range, simulated, device), [rows, range, simulated, device]);
  const stats = useMemo(() => historyStats(logs), [logs]);
  const empty = !range ? 'Choose a valid date range with the start before the end.'
    : loading ? 'Loading history…' : error || 'No matching records for this source, device and time range.';

  function changeSource(next) {
    setChoice(next);
    setSelectedDevice('');
    setTestData(false);
    setSearchQuery('');
    handlePresetSelect('24h');
  }

  // Chart data
  const chartData = useMemo(() => {
    return logs.map((log) => ({
      time: formatDateTime(log.timestamp),
      gasAdc: log.mq2?.rawAdc ?? null,
      ppm: log.mq2?.ppm ?? null,
      accelX: log.mpu6050?.accel?.x ?? null,
      accelY: log.mpu6050?.accel?.y ?? null,
      accelZ: log.mpu6050?.accel?.z ?? null,
      gForce: log.mpu6050?.gForce ?? null,
      gyroX: log.mpu6050?.gyro?.x ?? null,
      gyroY: log.mpu6050?.gyro?.y ?? null,
      gyroZ: log.mpu6050?.gyro?.z ?? null,
      temp: log.mpu6050?.tempC ?? null,
    }));
  }, [logs]);

  // Table filtering and pagination
  const filteredRows = useMemo(() => {
    if (!searchQuery) return logs;
    const q = searchQuery.toLowerCase();
    return logs.filter(
      (l) =>
        String(l.timestamp).toLowerCase().includes(q) ||
        [l.alert?.message, l.alert?.type].some(value => String(value ?? '').toLowerCase().includes(q))
    );
  }, [logs, searchQuery]);

  const totalPages = Math.ceil(filteredRows.length / rowsPerPage) || 1;
  const currentPage = Math.min(page, totalPages);
  const pagedRows = filteredRows.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  // CSV Export
  const exportToCSV = () => {
    const link = document.createElement('a');
    const url = createHistoryCsvUrl(logs);
    try {
      link.href = url;
      link.download = `ANVESHAK_${simulated ? 'SIMULATED' : source}_${device}_${startDate}_to_${endDate}.csv`.replace(/[^a-zA-Z0-9._-]/g, '_');
      document.body.appendChild(link);
      link.click();
    } finally {
      link.remove();
      // Let the browser start the download before releasing its URL.
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-xl lg:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-3">
            <span>History</span>
            <Badge variant={simulated ? 'simulated' : 'cyan'} size="sm">
              {simulated ? 'SIMULATED' : 'DATA ARCHIVE'}
            </Badge>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Export includes all {logs.length} records in the selected range. Search filters the table only.
          </p>
        </div>

        <button
          onClick={exportToCSV}
          disabled={!logs.length}
          className="disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold transition-colors shadow-sm"
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>{simulated ? 'Export simulated CSV' : 'Export CSV Dataset'}</span>
        </button>
      </div>

      <section aria-label="History source" className="space-y-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div role="group" aria-label="Data source" className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
            {[['local', 'Local server'], ['firebase', 'Firebase'], ['demo', 'Try sample']].map(([id, label]) => (
              <button key={id} aria-pressed={source === id} onClick={() => changeSource(id)}
                className={`rounded-lg px-3 py-2 font-bold ${source === id ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-white'}`}>
                {label}
              </button>
            ))}
          </div>
          {source !== 'demo' && (
            <label className="flex items-center gap-2 font-semibold">
              <input type="checkbox" checked={testData} onChange={e => {
                setTestData(e.target.checked);
                setSelectedDevice('');
                setPage(1);
              }} />
              Test packets only
            </label>
          )}
          {devices.length > 0 && (
            <label className="flex items-center gap-2 font-semibold">Device
              <select aria-label="Device" value={device} onChange={e => { setSelectedDevice(e.target.value); setPage(1); }}
                className="max-w-44 rounded-lg border border-slate-300 bg-white p-2 font-mono">
                {devices.map(id => <option key={id} value={id}>{id}</option>)}
                {selectedDevice && !devices.includes(selectedDevice) && <option value={selectedDevice}>{selectedDevice} (absent)</option>}
              </select>
            </label>
          )}
          {source !== 'demo' && <button className="font-bold text-cyan-800 underline" onClick={() => {
            setRefresh(r => r + 1);
            if (preset !== 'custom') handlePresetSelect(preset);
          }}>Refresh</button>}
        </div>
        {source === 'demo' ? (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-indigo-950 leading-relaxed">
            <strong>Simulated gateway packets.</strong> Look for the missing motion reading in row 6 and the combined SOS and fall in row 10.
            {' '}These 16 samples stay in this view.{' '}
            <a className="underline font-bold" href="https://github.com/Nishchhal007/ANVESHAK/issues/new?template=demo-feedback.md" target="_blank" rel="noreferrer">Give feedback</a>
          </div>
        ) : (
          <p className="text-slate-600">
            {source === 'local' ? 'Snapshot of the latest 100 packets across all devices. Refresh to update.' : 'Cloud history for ANVESHAK-ESP32-01.'}
            {' '}{simulated ? 'Showing simulated packets only.' : 'Marked test packets are excluded.'}
          </p>
        )}
        {!logs.length && <p role="status" className="font-semibold text-slate-700">{empty}</p>}
      </section>

      {/* Date Filtering Bar */}
      <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <Calendar className="w-4 h-4 text-cyan-600" />
            <span className="font-bold text-slate-800">Date range · local time</span>
          </div>

          {/* Quick presets */}
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
            {[
              { id: '1h', label: 'Last 1 Hour' },
              { id: '6h', label: 'Last 6 Hours' },
              { id: '24h', label: 'Last 24 Hours' },
              { id: '7d', label: 'Last 7 Days' },
              { id: 'custom', label: 'Custom' },
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => handlePresetSelect(p.id)}
                className={`px-2.5 py-1 rounded transition-colors ${
                  preset === p.id
                    ? 'bg-cyan-50 text-cyan-700 border border-cyan-300 font-bold shadow-sm'
                    : 'bg-slate-50 text-slate-600 border border-slate-200 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Custom Date Pickers */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 font-mono text-xs">
          <div className="flex min-w-0 items-center gap-2">
            <span className="text-slate-500 shrink-0">Start</span>
            <input
              type="datetime-local"
              aria-label="Start date" value={startDate}
              onChange={(e) => {
                setDates({ start: e.target.value, end: endDate });
                setPreset('custom');
                setPage(1);
              }}
              className="min-w-0 w-full px-3 py-1.5 rounded-lg bg-slate-50 text-slate-800 border border-slate-300 focus:outline-none focus:border-cyan-500 focus:bg-white"
            />
          </div>
          <div className="flex min-w-0 items-center gap-2">
            <span className="text-slate-500 shrink-0">End</span>
            <input
              type="datetime-local"
              aria-label="End date" value={endDate}
              onChange={(e) => {
                setDates({ start: startDate, end: e.target.value });
                setPreset('custom');
                setPage(1);
              }}
              className="min-w-0 w-full px-3 py-1.5 rounded-lg bg-slate-50 text-slate-800 border border-slate-300 focus:outline-none focus:border-cyan-500 focus:bg-white"
            />
          </div>
        </div>
      </div>

      {/* Aggregate Statistics Summary Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 font-mono">
        <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-sm">
          <span className="text-[10px] text-slate-500 block uppercase font-medium">Peak Gas (ADC)</span>
          <span className="text-xl font-bold text-amber-600">{formatADC(stats.maxGas)}</span>
          <span className="text-[10px] text-slate-500 block mt-0.5">MQ-2 raw</span>
        </div>
        <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-sm">
          <span className="text-[10px] text-slate-500 block uppercase font-medium">Avg Gas (ADC)</span>
          <span className="text-xl font-bold text-slate-800">{formatADC(stats.avgGas)}</span>
          <span className="text-[10px] text-slate-500 block mt-0.5">Valid samples</span>
        </div>
        <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-sm">
          <span className="text-[10px] text-slate-500 block uppercase font-medium">Peak G-Force</span>
          <span className="text-xl font-bold text-red-600">{stats.peakG} g</span>
          <span className="text-[10px] text-slate-500 block mt-0.5">Acceleration</span>
        </div>
        <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-sm">
          <span className="text-[10px] text-slate-500 block uppercase font-medium">Max Temp (°C)</span>
          <span className="text-xl font-bold text-cyan-700">{stats.maxTemp} °C</span>
          <span className="text-[10px] text-slate-500 block mt-0.5">Sensor chip</span>
        </div>
        <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-sm col-span-2 sm:col-span-1">
          <span className="text-[10px] text-slate-500 block uppercase font-medium">Alert rows</span>
          <span className="text-xl font-bold text-purple-700">{stats.alertCount}</span>
          <span className="text-[10px] text-slate-500 block mt-0.5">Reported events</span>
        </div>
      </div>

      {/* Metric Selector & Large Time-Series Graph */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-cyan-600" />
            <h2 className="text-sm font-bold text-slate-900">Sensor trends</h2>
          </div>

          {/* Metric Selector Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
            <button
              onClick={() => setActiveMetric('gas')}
              className={`px-3 py-1 rounded transition-colors ${
                activeMetric === 'gas'
                  ? 'bg-cyan-50 text-cyan-700 border border-cyan-300 font-bold shadow-sm'
                  : 'bg-slate-50 text-slate-600 border border-slate-200 hover:text-slate-900'
              }`}
            >
              MQ-2 gas
            </button>
            <button
              onClick={() => setActiveMetric('accel')}
              className={`px-3 py-1 rounded transition-colors ${
                activeMetric === 'accel'
                  ? 'bg-cyan-50 text-cyan-700 border border-cyan-300 font-bold shadow-sm'
                  : 'bg-slate-50 text-slate-600 border border-slate-200 hover:text-slate-900'
              }`}
            >
              Acceleration
            </button>
            <button
              onClick={() => setActiveMetric('gyro')}
              className={`px-3 py-1 rounded transition-colors ${
                activeMetric === 'gyro'
                  ? 'bg-cyan-50 text-cyan-700 border border-cyan-300 font-bold shadow-sm'
                  : 'bg-slate-50 text-slate-600 border border-slate-200 hover:text-slate-900'
              }`}
            >
              Gyroscope
            </button>
            <button
              onClick={() => setActiveMetric('temp')}
              className={`px-3 py-1 rounded transition-colors ${
                activeMetric === 'temp'
                  ? 'bg-cyan-50 text-cyan-700 border border-cyan-300 font-bold shadow-sm'
                  : 'bg-slate-50 text-slate-600 border border-slate-200 hover:text-slate-900'
              }`}
            >
              Temperature
            </button>
          </div>
        </div>

        {/* Chart View with Brush Range Slider */}
        <div className="h-80 w-full pt-2">
          {logs.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              {activeMetric === 'gas' ? (
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="histGas" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#06B6D4" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.8} />
                  <XAxis dataKey="time" stroke="#64748B" fontSize={10} tickLine={false} />
                  <YAxis domain={[0, 'auto']} stroke="#64748B" fontSize={10} tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#CBD5E1', borderRadius: '8px', color: '#0F172A', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }} />
                  <Area isAnimationActive={false} type="linear" dataKey="gasAdc" stroke="#06B6D4" strokeWidth={2} fill="url(#histGas)" name="MQ-2 ADC" />
                  <Brush dataKey="time" height={24} stroke="#06B6D4" fill="#F8FAFC" />
                </AreaChart>
              ) : activeMetric === 'accel' ? (
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.8} />
                  <XAxis dataKey="time" stroke="#64748B" fontSize={10} tickLine={false} />
                  <YAxis domain={[-3, 4]} stroke="#64748B" fontSize={10} tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#CBD5E1', borderRadius: '8px', color: '#0F172A', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }} />
                  <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'monospace' }} />
                  <Line isAnimationActive={false} type="linear" dataKey="accelX" stroke="#EF4444" strokeWidth={1.5} dot={false} name="Accel X (g)" />
                  <Line isAnimationActive={false} type="linear" dataKey="accelY" stroke="#10B981" strokeWidth={1.5} dot={false} name="Accel Y (g)" />
                  <Line isAnimationActive={false} type="linear" dataKey="accelZ" stroke="#0284C7" strokeWidth={1.5} dot={false} name="Accel Z (g)" />
                  <Line isAnimationActive={false} type="linear" dataKey="gForce" stroke="#D97706" strokeWidth={2} dot={false} name="Resultant G-Force" />
                  <Brush dataKey="time" height={24} stroke="#06B6D4" fill="#F8FAFC" />
                </LineChart>
              ) : activeMetric === 'gyro' ? (
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.8} />
                  <XAxis dataKey="time" stroke="#64748B" fontSize={10} tickLine={false} />
                  <YAxis domain={[-150, 150]} stroke="#64748B" fontSize={10} tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#CBD5E1', borderRadius: '8px', color: '#0F172A', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }} />
                  <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'monospace' }} />
                  <Line isAnimationActive={false} type="linear" dataKey="gyroX" stroke="#D97706" strokeWidth={1.5} dot={false} name="Gyro X (°/s)" />
                  <Line isAnimationActive={false} type="linear" dataKey="gyroY" stroke="#9333EA" strokeWidth={1.5} dot={false} name="Gyro Y (°/s)" />
                  <Line isAnimationActive={false} type="linear" dataKey="gyroZ" stroke="#06B6D4" strokeWidth={1.5} dot={false} name="Gyro Z (°/s)" />
                  <Brush dataKey="time" height={24} stroke="#06B6D4" fill="#F8FAFC" />
                </LineChart>
              ) : (
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="histTemp" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.8} />
                  <XAxis dataKey="time" stroke="#64748B" fontSize={10} tickLine={false} />
                  <YAxis domain={[20, 50]} stroke="#64748B" fontSize={10} tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#CBD5E1', borderRadius: '8px', color: '#0F172A', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }} />
                  <Area isAnimationActive={false} type="linear" dataKey="temp" stroke="#10B981" strokeWidth={2} fill="url(#histTemp)" name="Temperature (°C)" />
                  <Brush dataKey="time" height={24} stroke="#06B6D4" fill="#F8FAFC" />
                </AreaChart>
              )}
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-xs text-slate-500 font-mono space-y-1 bg-slate-50 rounded-xl border border-slate-200">
              <span>No plot data</span>
            </div>
          )}
        </div>
      </div>

      {/* Paginated Historical Log Records Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-900">Telemetry records</h2>
            <span className="text-xs font-mono text-slate-500">({filteredRows.length} entries)</span>
          </div>

          {/* Search query box */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              aria-label="Search timestamp or alert" placeholder="Search timestamp / alert..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 text-xs text-slate-800 border border-slate-300 focus:outline-none focus:border-cyan-500 focus:bg-white font-mono w-56"
            />
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-[11px] bg-slate-50/50">
                <th className="py-2.5 px-2">TIMESTAMP</th>
                <th className="py-2.5 px-2">GAS & SMOKE (ADC)</th>
                <th className="py-2.5 px-2">EST. PPM</th>
                <th className="py-2.5 px-2">MOTION ACCEL (g)</th>
                <th className="py-2.5 px-2">G-FORCE</th>
                <th className="py-2.5 px-2">TEMP</th>
                <th className="py-2.5 px-2">SAFETY STATUS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pagedRows.length > 0 ? (
                pagedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-2.5 px-2 text-slate-700">{formatDateTime(row.timestamp)}</td>
                    <td className="py-2.5 px-2 font-bold text-cyan-700">{row.mq2?.rawAdc !== null && row.mq2?.rawAdc !== undefined ? row.mq2.rawAdc : '--'}</td>
                    <td className="py-2.5 px-2 text-slate-600">{row.mq2?.ppm !== null && row.mq2?.ppm !== undefined ? row.mq2.ppm : '--'}</td>
                    <td className="py-2.5 px-2 text-slate-500">
                      {['x', 'y', 'z'].map(axis => row.mpu6050.accel[axis] ?? '--').join(', ')}
                    </td>
                    <td className="py-2.5 px-2 text-slate-800 font-bold">{row.mpu6050?.gForce !== null && row.mpu6050?.gForce !== undefined ? `${row.mpu6050.gForce} g` : '--'}</td>
                    <td className="py-2.5 px-2 text-slate-700">{row.mpu6050?.tempC !== null && row.mpu6050?.tempC !== undefined ? `${row.mpu6050.tempC}°C` : '--'}</td>
                    <td className="py-2.5 px-2">
                      {row.alert ? (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                          {row.alert.type}
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-600 font-semibold">{row.status === 'NORMAL' ? 'NORMAL' : 'NO ALERT REPORTED'}</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500 font-mono text-xs">
                    {logs.length ? 'No rows match the search.' : empty}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-200 text-xs font-mono">
          <span className="text-slate-500">
            Page {currentPage} of {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              aria-label="Previous page" onClick={() => setPage(currentPage - 1)}
              disabled={currentPage === 1}
              className="p-1 rounded bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 shadow-sm disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              aria-label="Next page" onClick={() => setPage(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="p-1 rounded bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 shadow-sm disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

    </div>
  );
};
