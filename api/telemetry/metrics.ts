import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';

interface ApiRequest {
  method?: string;
}

interface ApiResponse {
  setHeader: (name: string, value: string | string[]) => void;
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
}

interface TelemetryEventRecord {
  id: string;
  timestamp: number;
  isoTime: string;
  source: 'api' | 'client' | 'hardware';
  method: string;
  action: string;
  statusCode: number;
  ok: boolean;
  durationMs: number;
  deviceId: string;
  detail?: string;
}

interface ActiveDeviceRecord {
  deviceId: string;
  label: string;
  type: 'browser' | 'hardware' | 'api';
  lastSeen: number;
  lastAction: string;
}

const MAX_EVENTS = 500;
const ACTIVE_WINDOW_MS = 120_000;
const TMP_STORE_PATH = '/tmp/kelsa-telemetry.json';
const BOOT_MS = Date.now();

function loadStore(): { events: TelemetryEventRecord[]; devices: ActiveDeviceRecord[] } {
  try {
    if (!fs.existsSync(TMP_STORE_PATH)) return { events: [], devices: [] };
    const parsed = JSON.parse(fs.readFileSync(TMP_STORE_PATH, 'utf8')) as {
      events?: TelemetryEventRecord[];
      devices?: ActiveDeviceRecord[];
    };
    const now = Date.now();
    return {
      events: Array.isArray(parsed.events) ? parsed.events.slice(-MAX_EVENTS) : [],
      devices: Array.isArray(parsed.devices)
        ? parsed.devices.filter((d) => d?.deviceId && now - d.lastSeen <= ACTIVE_WINDOW_MS)
        : [],
    };
  } catch {
    return { events: [], devices: [] };
  }
}

function getSupabaseServerClient() {
  const url = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  ).trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

function computeSnapshot(sourceEvents: TelemetryEventRecord[], devices: ActiveDeviceRecord[]) {
  const now = Date.now();
  const oneMinAgo = now - 60_000;
  const recentWindowEvents = sourceEvents.filter((e) => e.timestamp >= oneMinAgo);
  const totalRequests = sourceEvents.length;
  const failedRequests = sourceEvents.filter((e) => !e.ok || e.statusCode >= 400).length;
  const errorRatePct =
    totalRequests > 0 ? Number(((failedRequests / totalRequests) * 100).toFixed(1)) : 0;

  const durations = sourceEvents.map((e) => e.durationMs).sort((a, b) => a - b);
  const avgLatencyMs =
    durations.length > 0
      ? Number((durations.reduce((acc, v) => acc + v, 0) / durations.length).toFixed(1))
      : 0;
  const p95LatencyMs =
    durations.length > 0
      ? Number(
          durations[Math.min(durations.length - 1, Math.ceil(durations.length * 0.95) - 1)].toFixed(
            1
          )
        )
      : 0;

  const currentMinFloor = Math.floor(now / 60_000) * 60_000;
  const timeline = [];
  for (let i = 9; i >= 0; i--) {
    const start = currentMinFloor - i * 60_000;
    const end = start + 60_000;
    const bucketEvents = sourceEvents.filter((e) => e.timestamp >= start && e.timestamp < end);
    const label = new Date(start).toLocaleTimeString('en-IN', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
    });
    const bucketErrors = bucketEvents.filter((e) => !e.ok || e.statusCode >= 400).length;
    const bucketLatency =
      bucketEvents.length > 0
        ? Number(
            (
              bucketEvents.reduce((sum, e) => sum + e.durationMs, 0) / bucketEvents.length
            ).toFixed(1)
          )
        : 0;
    timeline.push({
      label,
      minuteTs: start,
      requests: bucketEvents.length,
      errors: bucketErrors,
      avgLatencyMs: bucketLatency,
    });
  }

  return {
    uptimeSec: Math.max(1, Math.floor((now - BOOT_MS) / 1000)),
    requestsLastMinute: recentWindowEvents.length,
    totalRequests,
    failedRequests,
    errorRatePct,
    avgLatencyMs,
    p95LatencyMs,
    activeDevicesCount: devices.length,
    activeDevices: [...devices].sort((a, b) => b.lastSeen - a.lastSeen),
    timeline,
    recentLogs: [...sourceEvents].slice(-45).reverse(),
    generatedAt: new Date(now).toISOString(),
  };
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method && req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
  }

  const store = loadStore();
  let merged = store.events;

  const supa = getSupabaseServerClient();
  if (supa) {
    try {
      const { data, error } = await supa
        .from('telemetry_events')
        .select('id, timestamp_ms, source, method, action, status_code, ok, duration_ms, device_id, detail')
        .order('timestamp_ms', { ascending: false })
        .limit(250);

      if (!error && Array.isArray(data) && data.length > 0) {
        const dbEvents: TelemetryEventRecord[] = data
          .map((row: Record<string, unknown>) => ({
            id: String(row.id),
            timestamp: Number(row.timestamp_ms),
            isoTime: new Date(Number(row.timestamp_ms)).toISOString(),
            source: (row.source as TelemetryEventRecord['source']) || 'client',
            method: String(row.method || 'ACTION'),
            action: String(row.action || 'Action'),
            statusCode: Number(row.status_code ?? 200),
            ok: Boolean(row.ok ?? true),
            durationMs: Number(row.duration_ms ?? 1),
            deviceId: String(row.device_id || 'Web-Client'),
            detail: row.detail ? String(row.detail) : undefined,
          }))
          .reverse();

        const seen = new Set(dbEvents.map((e) => e.id));
        merged = [...dbEvents, ...store.events.filter((e) => !seen.has(e.id))]
          .sort((a, b) => a.timestamp - b.timestamp)
          .slice(-MAX_EVENTS);
      }
    } catch {
      // Fallback to /tmp store
    }
  }

  return res.status(200).json(computeSnapshot(merged, store.devices));
}
