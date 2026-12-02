import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Clock,
  Cpu,
  ExternalLink,
  Laptop,
  Radio,
  Server,
  Smartphone,
  Users,
} from 'lucide-react';
import {
  ClientTelemetryRecord,
  getClientDeviceId,
  getLocalTelemetryEvents,
} from '../services/telemetryService';

interface ActiveDeviceRecord {
  deviceId: string;
  label: string;
  type: 'browser' | 'hardware' | 'api';
  lastSeen: number;
  lastAction: string;
}

interface TimelineBucket {
  label: string;
  minuteTs: number;
  requests: number;
  errors: number;
  avgLatencyMs: number;
}

interface TelemetrySnapshot {
  uptimeSec: number;
  requestsLastMinute: number;
  totalRequests: number;
  failedRequests: number;
  errorRatePct: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  activeDevicesCount: number;
  activeDevices: ActiveDeviceRecord[];
  timeline: TimelineBucket[];
  recentLogs: ClientTelemetryRecord[];
  generatedAt: string;
}

interface ObservabilityDashboardProps {
  onBackToApp: () => void;
}

function formatUptime(sec: number): string {
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const rem = sec % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ${rem}s`;
  if (mins > 0) return `${mins}m ${rem}s`;
  return `${rem}s`;
}

function mergeServerAndLocalSnapshot(
  serverSnap: TelemetrySnapshot | null,
  localEvents: ClientTelemetryRecord[]
): TelemetrySnapshot {
  const now = Date.now();
  const serverLogs = serverSnap?.recentLogs || [];
  const mergedMap = new Map<string, ClientTelemetryRecord>();

  for (const ev of localEvents) {
    mergedMap.set(ev.id, ev);
  }
  for (const ev of serverLogs) {
    mergedMap.set(ev.id, ev);
  }

  const allEvents = Array.from(mergedMap.values()).sort((a, b) => a.timestamp - b.timestamp);
  const oneMinAgo = now - 60_000;

  const totalRequests = Math.max(serverSnap?.totalRequests || 0, allEvents.length);
  const localRecentCount = allEvents.filter((e) => e.timestamp >= oneMinAgo).length;
  const requestsLastMinute = Math.max(serverSnap?.requestsLastMinute || 0, localRecentCount);

  const failedRequests = Math.max(
    serverSnap?.failedRequests || 0,
    allEvents.filter((e) => !e.ok || e.statusCode >= 400).length
  );
  const errorRatePct =
    totalRequests > 0 ? Number(((failedRequests / totalRequests) * 100).toFixed(1)) : 0;

  const durations = allEvents.map((e) => e.durationMs).sort((a, b) => a - b);
  const avgLatencyMs =
    durations.length > 0
      ? Number((durations.reduce((acc, v) => acc + v, 0) / durations.length).toFixed(1))
      : serverSnap?.avgLatencyMs || 0;
  const p95LatencyMs =
    durations.length > 0
      ? Number(
          durations[Math.min(durations.length - 1, Math.ceil(durations.length * 0.95) - 1)].toFixed(
            1
          )
        )
      : serverSnap?.p95LatencyMs || 0;

  // Build 10-minute timeline from merged real events
  const currentMinFloor = Math.floor(now / 60_000) * 60_000;
  const timeline: TimelineBucket[] = [];
  for (let i = 9; i >= 0; i--) {
    const start = currentMinFloor - i * 60_000;
    const end = start + 60_000;
    const bucketEvents = allEvents.filter((e) => e.timestamp >= start && e.timestamp < end);
    const serverBucket = serverSnap?.timeline?.find((b) => b.minuteTs === start);
    const reqCount = Math.max(bucketEvents.length, serverBucket?.requests || 0);
    const errCount = Math.max(
      bucketEvents.filter((e) => !e.ok || e.statusCode >= 400).length,
      serverBucket?.errors || 0
    );
    const d = new Date(start);
    const label = d.toLocaleTimeString('en-IN', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
    });
    const avgLat =
      bucketEvents.length > 0
        ? Number(
            (
              bucketEvents.reduce((sum, e) => sum + e.durationMs, 0) / bucketEvents.length
            ).toFixed(1)
          )
        : serverBucket?.avgLatencyMs || 0;

    timeline.push({
      label,
      minuteTs: start,
      requests: reqCount,
      errors: errCount,
      avgLatencyMs: avgLat,
    });
  }

  // Merge active devices (server + current browser + recent local devices in 2m window)
  const devMap = new Map<string, ActiveDeviceRecord>();
  for (const d of serverSnap?.activeDevices || []) {
    devMap.set(d.deviceId, d);
  }
  const currentId = getClientDeviceId();
  if (!devMap.has(currentId)) {
    devMap.set(currentId, {
      deviceId: currentId,
      label: currentId,
      type: 'browser',
      lastSeen: now,
      lastAction: 'Viewing Monitor',
    });
  }
  for (const ev of allEvents) {
    if (now - ev.timestamp <= 120_000 && !devMap.has(ev.deviceId)) {
      devMap.set(ev.deviceId, {
        deviceId: ev.deviceId,
        label: ev.deviceId,
        type: ev.source === 'hardware' ? 'hardware' : 'browser',
        lastSeen: ev.timestamp,
        lastAction: ev.action,
      });
    }
  }

  const activeDevices = Array.from(devMap.values()).sort((a, b) => b.lastSeen - a.lastSeen);

  return {
    uptimeSec: serverSnap?.uptimeSec ?? 1,
    requestsLastMinute,
    totalRequests,
    failedRequests,
    errorRatePct,
    avgLatencyMs,
    p95LatencyMs,
    activeDevicesCount: Math.max(serverSnap?.activeDevicesCount || 0, activeDevices.length),
    activeDevices,
    timeline,
    recentLogs: [...allEvents].slice(-45).reverse(),
    generatedAt: new Date(now).toISOString(),
  };
}

export default function ObservabilityDashboard({ onBackToApp }: ObservabilityDashboardProps) {
  const [serverSnapshot, setServerSnapshot] = useState<TelemetrySnapshot | null>(null);
  const [localEvents, setLocalEvents] = useState<ClientTelemetryRecord[]>(() =>
    getLocalTelemetryEvents()
  );
  const [streamConnected, setStreamConnected] = useState(false);

  useEffect(() => {
    let active = true;

    const loadInitial = async () => {
      try {
        const res = await fetch('/api/telemetry/metrics');
        if (!res.ok) return;
        const data = (await res.json()) as TelemetrySnapshot;
        if (active) setServerSnapshot(data);
      } catch {
        // Retry via SSE / fallback poll
      }
      if (active) {
        setLocalEvents(getLocalTelemetryEvents());
      }
    };

    void loadInitial();

    let es: EventSource | null = null;
    try {
      es = new EventSource('/api/telemetry/stream');
      es.onopen = () => {
        if (active) setStreamConnected(true);
      };
      es.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as TelemetrySnapshot;
          if (active) {
            setServerSnapshot(data);
            setStreamConnected(true);
          }
        } catch {
          // Ignore malformed frame
        }
      };
      es.onerror = () => {
        if (active) setStreamConnected(false);
      };
    } catch {
      setStreamConnected(false);
    }

    // Listen to instant BroadcastChannel & storage events from other tabs
    let bc: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        bc = new BroadcastChannel('kelsa_telemetry_bc_v1');
        bc.onmessage = () => {
          if (active) setLocalEvents(getLocalTelemetryEvents());
        };
      }
    } catch {
      // Ignore BroadcastChannel errors
    }

    const onStorage = (ev: StorageEvent) => {
      if (ev.key === 'kelsa_real_telemetry_events_v1' && active) {
        setLocalEvents(getLocalTelemetryEvents());
      }
    };
    window.addEventListener('storage', onStorage);

    const fallbackPoll = window.setInterval(() => {
      void loadInitial();
    }, 2000);

    return () => {
      active = false;
      window.clearInterval(fallbackPoll);
      window.removeEventListener('storage', onStorage);
      if (bc) bc.close();
      if (es) es.close();
    };
  }, []);

  const snapshot = mergeServerAndLocalSnapshot(serverSnapshot, localEvents);
  const maxBucketReq = Math.max(1, ...snapshot.timeline.map((b) => b.requests));

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="bg-[#14171A] text-white rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-stone-800 shadow-sm">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              <Radio className={`w-3 h-3 ${streamConnected ? 'animate-pulse' : ''}`} />
              {streamConnected ? 'LIVE SSE STREAM' : 'REAL-TIME SYNC'}
            </span>
            <span className="text-[11px] text-stone-400 font-mono">
              Uptime: {formatUptime(snapshot.uptimeSec)}
            </span>
          </div>
          <h1 className="text-lg sm:text-xl font-extrabold tracking-tight flex items-center gap-2">
            <Activity className="w-5 h-5 text-amber-400" />
            <span>KELSA Mitra — Application Observability</span>
          </h1>
          <p className="text-xs text-stone-400">
            Real-time request traffic, error rate, response latency (Avg & P95), and active connected devices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open App Tab</span>
          </a>
          <button
            type="button"
            onClick={onBackToApp}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F59E0B] hover:bg-[#EA580C] hover:text-white text-[#14171A] text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to App</span>
          </button>
        </div>
      </div>

      {/* 4 Core Observability KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* 1. Request Traffic */}
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-stone-500">
            <span>Request Traffic</span>
            <Server className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-[#14171A] tabular-nums">
            {snapshot.requestsLastMinute}
            <span className="text-xs font-bold text-stone-500 ml-1">req/min</span>
          </div>
          <p className="text-[11px] text-stone-500 font-medium tabular-nums">
            {snapshot.totalRequests} total recorded requests & actions
          </p>
        </div>

        {/* 2. Error Monitoring */}
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-stone-500">
            <span>Error Monitoring</span>
            <AlertTriangle
              className={`w-4 h-4 ${
                snapshot.failedRequests > 0 ? 'text-red-500' : 'text-emerald-600'
              }`}
            />
          </div>
          <div
            className={`text-2xl sm:text-3xl font-extrabold tabular-nums ${
              snapshot.failedRequests > 0 ? 'text-red-600' : 'text-[#059669]'
            }`}
          >
            {snapshot.errorRatePct}%
            <span className="text-xs font-bold text-stone-500 ml-1.5">error rate</span>
          </div>
          <p className="text-[11px] text-stone-500 font-medium tabular-nums">
            {snapshot.failedRequests} failed requests (4xx / 5xx / exceptions)
          </p>
        </div>

        {/* 3. Latency (Avg + P95) */}
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-stone-500">
            <span>Response Latency</span>
            <Clock className="w-4 h-4 text-[#EA580C]" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-[#14171A] tabular-nums">
            {snapshot.avgLatencyMs}
            <span className="text-xs font-bold text-stone-500 ml-1">ms avg</span>
          </div>
          <p className="text-[11px] font-bold text-[#EA580C] tabular-nums">
            P95 Latency: {snapshot.p95LatencyMs} ms
          </p>
        </div>

        {/* 4. Active Users / Devices */}
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-stone-500">
            <span>Active Users / Devices</span>
            <Users className="w-4 h-4 text-[#059669]" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-[#14171A] tabular-nums">
            {snapshot.activeDevicesCount}
            <span className="text-xs font-bold text-stone-500 ml-1.5">online</span>
          </div>
          <p className="text-[11px] text-stone-500 font-medium">
            Browsers, phones & ESP32 kiosks (2m window)
          </p>
        </div>
      </div>

      {/* Middle Row: 10-Min Traffic Timeline + Active Devices */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Traffic & Error Bar Chart */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-[#14171A]">
                Live Traffic & Error Timeline (Last 10 Minutes)
              </h2>
              <p className="text-[11px] text-stone-500">
                Real per-minute request volume (amber) and failed requests (red)
              </p>
            </div>
            <span className="text-[11px] font-mono text-stone-500">
              Updated {new Date(snapshot.generatedAt).toLocaleTimeString()}
            </span>
          </div>

          <div className="h-44 flex items-end gap-2 pt-4 border-b border-stone-200 pb-2">
            {snapshot.timeline.map((bucket) => {
              const totalH = Math.max(4, Math.round((bucket.requests / maxBucketReq) * 100));
              const errRatio =
                bucket.requests > 0 ? Math.round((bucket.errors / bucket.requests) * 100) : 0;

              return (
                <div
                  key={bucket.minuteTs}
                  className="flex-1 flex flex-col items-center justify-end h-full gap-1.5 group"
                  title={`${bucket.label}: ${bucket.requests} reqs, ${bucket.errors} errors, ${bucket.avgLatencyMs} ms avg`}
                >
                  <span className="text-[10px] font-bold text-stone-500 tabular-nums opacity-80">
                    {bucket.requests > 0 ? bucket.requests : ''}
                  </span>
                  <div className="w-full max-w-[36px] flex flex-col justify-end h-full">
                    <div
                      style={{ height: `${bucket.requests === 0 ? 4 : totalH}%` }}
                      className={`w-full rounded-t-lg transition-all duration-300 relative overflow-hidden ${
                        bucket.requests === 0 ? 'bg-stone-100' : 'bg-[#F59E0B]'
                      }`}
                    >
                      {bucket.errors > 0 && (
                        <div
                          style={{ height: `${Math.max(20, errRatio)}%` }}
                          className="w-full bg-red-500 absolute top-0 left-0 right-0"
                        />
                      )}
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-stone-500 truncate w-full text-center">
                    {bucket.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Active Devices Panel */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 shadow-xs space-y-3">
          <h2 className="text-sm font-extrabold text-[#14171A]">Connected Devices</h2>
          <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
            {snapshot.activeDevices.length === 0 ? (
              <p className="text-xs text-stone-400 py-6 text-center">
                Waiting for device activity...
              </p>
            ) : (
              snapshot.activeDevices.map((dev) => (
                <div
                  key={dev.deviceId}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAF8F5] border border-stone-200/80 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {dev.type === 'hardware' ? (
                      <Cpu className="w-4 h-4 text-[#EA580C] shrink-0" />
                    ) : dev.label.startsWith('Phone') ? (
                      <Smartphone className="w-4 h-4 text-[#2563EB] shrink-0" />
                    ) : (
                      <Laptop className="w-4 h-4 text-[#059669] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="font-bold text-[#14171A] truncate">{dev.label}</p>
                      <p className="text-[11px] text-stone-500 truncate">{dev.lastAction}</p>
                    </div>
                  </div>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Live Request & Action Logs Table */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-stone-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-[#14171A]">
              Live Application Activity & Error Trace Log
            </h2>
            <p className="text-[11px] text-stone-500">
              Showing real backend API requests, hardware NFC taps, and user actions in real time
            </p>
          </div>
          <span className="text-[11px] font-mono font-bold text-stone-500">
            Latest {snapshot.recentLogs.length} events
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF8F5] border-b border-stone-200 text-stone-500 font-bold">
                <th className="py-2.5 px-4">Time</th>
                <th className="py-2.5 px-3">Source</th>
                <th className="py-2.5 px-3">Action / Endpoint</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Latency</th>
                <th className="py-2.5 px-4">Device</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {snapshot.recentLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-stone-400">
                    Interact with the app (search jobs, open job details, accept a shift, post a job, or open Telegram bot) to see live telemetry events appear here.
                  </td>
                </tr>
              ) : (
                snapshot.recentLogs.map((log) => (
                  <tr
                    key={log.id}
                    className={log.ok ? 'hover:bg-stone-50/80' : 'bg-red-50/60 hover:bg-red-50'}
                  >
                    <td className="py-2.5 px-4 font-mono text-[11px] text-stone-500 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleTimeString('en-IN', { hour12: false })}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                          log.source === 'hardware'
                            ? 'bg-amber-100 text-amber-800'
                            : log.source === 'api'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-stone-100 text-stone-700'
                        }`}
                      >
                        {log.source}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-medium text-[#14171A]">
                      <span className="font-mono text-[11px] font-bold text-stone-500 mr-1.5">
                        {log.method}
                      </span>
                      <span>{log.action}</span>
                      {log.detail && (
                        <span className="text-[11px] text-stone-500 ml-2">({log.detail})</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[11px] font-bold ${
                          log.ok
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-red-100 text-red-700 border border-red-200'
                        }`}
                      >
                        {log.statusCode}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] font-semibold text-stone-700 whitespace-nowrap tabular-nums">
                      {log.durationMs} ms
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-stone-500 whitespace-nowrap">
                      {log.deviceId}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
