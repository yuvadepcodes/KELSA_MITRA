import fs from 'node:fs';

interface ApiRequest {
  method?: string;
  on?: (event: string, listener: () => void) => void;
}

interface ApiResponse {
  setHeader: (name: string, value: string | string[]) => void;
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
  write: (chunk: string) => boolean;
  end: () => void;
  flushHeaders?: () => void;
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

const ACTIVE_WINDOW_MS = 120_000;
const TMP_STORE_PATH = '/tmp/kelsa-telemetry.json';
const BOOT_MS = Date.now();

function readSnapshot() {
  let events: TelemetryEventRecord[] = [];
  let devices: ActiveDeviceRecord[] = [];
  const now = Date.now();

  try {
    if (fs.existsSync(TMP_STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(TMP_STORE_PATH, 'utf8')) as {
        events?: TelemetryEventRecord[];
        devices?: ActiveDeviceRecord[];
      };
      events = Array.isArray(parsed.events) ? parsed.events.slice(-500) : [];
      devices = Array.isArray(parsed.devices)
        ? parsed.devices.filter((d) => d?.deviceId && now - d.lastSeen <= ACTIVE_WINDOW_MS)
        : [];
    }
  } catch {
    // Ignore read error
  }

  const recentWindowEvents = events.filter((e) => e.timestamp >= now - 60_000);
  const totalRequests = events.length;
  const failedRequests = events.filter((e) => !e.ok || e.statusCode >= 400).length;
  const errorRatePct =
    totalRequests > 0 ? Number(((failedRequests / totalRequests) * 100).toFixed(1)) : 0;
  const durations = events.map((e) => e.durationMs).sort((a, b) => a - b);
  const avgLatencyMs =
    durations.length > 0
      ? Number((durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(1))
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
    const bucket = events.filter((e) => e.timestamp >= start && e.timestamp < end);
    timeline.push({
      label: new Date(start).toLocaleTimeString('en-IN', {
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
      }),
      minuteTs: start,
      requests: bucket.length,
      errors: bucket.filter((e) => !e.ok || e.statusCode >= 400).length,
      avgLatencyMs:
        bucket.length > 0
          ? Number((bucket.reduce((s, e) => s + e.durationMs, 0) / bucket.length).toFixed(1))
          : 0,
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
    recentLogs: [...events].slice(-45).reverse(),
    generatedAt: new Date(now).toISOString(),
  };
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method && req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(`data: ${JSON.stringify(readSnapshot())}\n\n`);

  const interval = setInterval(() => {
    try {
      res.write(`data: ${JSON.stringify(readSnapshot())}\n\n`);
    } catch {
      clearInterval(interval);
    }
  }, 5000);

  req.on?.('close', () => {
    clearInterval(interval);
    try {
      res.end();
    } catch {
      // Ignore
    }
  });
}
