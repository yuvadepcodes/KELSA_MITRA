import type { NextFunction, Request, Response } from 'express';

export interface TelemetryEventRecord {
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

export interface ActiveDeviceRecord {
  deviceId: string;
  label: string;
  type: 'browser' | 'hardware' | 'api';
  lastSeen: number;
  lastAction: string;
}

export interface TimelineBucket {
  label: string;
  minuteTs: number;
  requests: number;
  errors: number;
  avgLatencyMs: number;
}

export interface TelemetrySnapshot {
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
  recentLogs: TelemetryEventRecord[];
  generatedAt: string;
}

const MAX_EVENTS = 500;
const ACTIVE_WINDOW_MS = 120_000; // 2 minutes
const SERVER_START_MS = Date.now();

const events: TelemetryEventRecord[] = [];
const activeDevices = new Map<string, ActiveDeviceRecord>();
const sseClients = new Set<Response>();

function pruneInactiveDevices(now: number) {
  for (const [key, dev] of activeDevices.entries()) {
    if (now - dev.lastSeen > ACTIVE_WINDOW_MS) {
      activeDevices.delete(key);
    }
  }
}

export function touchActiveDevice(
  deviceId: string,
  label: string,
  type: ActiveDeviceRecord['type'],
  lastAction: string
) {
  const now = Date.now();
  activeDevices.set(deviceId, {
    deviceId,
    label,
    type,
    lastSeen: now,
    lastAction,
  });
  pruneInactiveDevices(now);
}

export function buildTelemetrySnapshot(): TelemetrySnapshot {
  const now = Date.now();
  pruneInactiveDevices(now);

  const oneMinAgo = now - 60_000;
  const recentWindowEvents = events.filter((e) => e.timestamp >= oneMinAgo);
  const totalRequests = events.length;
  const failedRequests = events.filter((e) => !e.ok || e.statusCode >= 400).length;
  const errorRatePct =
    totalRequests > 0 ? Number(((failedRequests / totalRequests) * 100).toFixed(1)) : 0;

  const durations = events.map((e) => e.durationMs).sort((a, b) => a - b);
  const avgLatencyMs =
    durations.length > 0
      ? Number((durations.reduce((acc, v) => acc + v, 0) / durations.length).toFixed(1))
      : 0;
  const p95LatencyMs =
    durations.length > 0
      ? Number(durations[Math.min(durations.length - 1, Math.ceil(durations.length * 0.95) - 1)].toFixed(1))
      : 0;

  // Build 10 real 1-minute timeline buckets ending at current minute
  const currentMinFloor = Math.floor(now / 60_000) * 60_000;
  const timeline: TimelineBucket[] = [];
  for (let i = 9; i >= 0; i--) {
    const start = currentMinFloor - i * 60_000;
    const end = start + 60_000;
    const bucketEvents = events.filter((e) => e.timestamp >= start && e.timestamp < end);
    const d = new Date(start);
    const label = d.toLocaleTimeString('en-IN', {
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
    uptimeSec: Math.max(1, Math.floor((now - SERVER_START_MS) / 1000)),
    requestsLastMinute: recentWindowEvents.length,
    totalRequests,
    failedRequests,
    errorRatePct,
    avgLatencyMs,
    p95LatencyMs,
    activeDevicesCount: activeDevices.size,
    activeDevices: Array.from(activeDevices.values()).sort((a, b) => b.lastSeen - a.lastSeen),
    timeline,
    recentLogs: [...events].slice(-45).reverse(),
    generatedAt: new Date(now).toISOString(),
  };
}

export function broadcastTelemetrySnapshot() {
  if (sseClients.size === 0) return;
  const payload = `data: ${JSON.stringify(buildTelemetrySnapshot())}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(payload);
    } catch {
      sseClients.delete(client);
    }
  }
}

export function recordTelemetryEvent(input: Omit<TelemetryEventRecord, 'id' | 'timestamp' | 'isoTime'>) {
  const now = Date.now();
  const record: TelemetryEventRecord = {
    id: `evt-${now}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: now,
    isoTime: new Date(now).toISOString(),
    ...input,
    durationMs: Math.max(0.1, Number(input.durationMs.toFixed(1))),
  };

  events.push(record);
  if (events.length > MAX_EVENTS) {
    events.splice(0, events.length - MAX_EVENTS);
  }

  const deviceType: ActiveDeviceRecord['type'] =
    input.source === 'hardware' ? 'hardware' : input.source === 'client' ? 'browser' : 'api';
  touchActiveDevice(input.deviceId, input.deviceId, deviceType, input.action);

  broadcastTelemetrySnapshot();
  return record;
}

function inferDeviceId(req: Request): string {
  const headerId = req.header('x-device-id');
  if (headerId && headerId.trim()) return headerId.trim().slice(0, 40);
  const ua = req.header('user-agent') || 'unknown';
  const ip = req.ip || req.socket.remoteAddress || 'local';
  const shortUa = ua.includes('ESP32')
    ? 'ESP32-Kiosk'
    : ua.includes('Mobile') || ua.includes('Android') || ua.includes('iPhone')
    ? 'Mobile-Browser'
    : 'Desktop-Browser';
  return `${shortUa}-${ip.replace(/[^a-zA-Z0-9]/g, '').slice(-6) || 'local'}`;
}

export function telemetryMiddleware(req: Request, res: Response, next: NextFunction) {
  const reqPath = req.path || req.originalUrl || '';

  // Only monitor real API endpoints (skip telemetry itself & static/Vite asset requests)
  if (!reqPath.startsWith('/api/') || reqPath.startsWith('/api/telemetry')) {
    return next();
  }

  const startTime = performance.now();

  res.on('finish', () => {
    const durationMs = performance.now() - startTime;
    const statusCode = res.statusCode || 200;
    const isHardware = reqPath.startsWith('/api/nfc/');
    const deviceId =
      (isHardware && typeof req.body?.kioskId === 'string' && req.body.kioskId) ||
      inferDeviceId(req);

    recordTelemetryEvent({
      source: isHardware ? 'hardware' : 'api',
      method: req.method,
      action: reqPath,
      statusCode,
      ok: statusCode < 400,
      durationMs,
      deviceId,
    });
  });

  next();
}

export function handleTelemetryMetrics(_req: Request, res: Response) {
  res.json(buildTelemetrySnapshot());
}

export function handleTelemetryEvent(req: Request, res: Response) {
  const body = (req.body || {}) as {
    type?: 'heartbeat' | 'action';
    action?: string;
    method?: string;
    statusCode?: number;
    ok?: boolean;
    durationMs?: number;
    deviceId?: string;
    deviceLabel?: string;
    detail?: string;
  };

  const deviceId =
    typeof body.deviceId === 'string' && body.deviceId.trim()
      ? body.deviceId.trim().slice(0, 48)
      : inferDeviceId(req);
  const deviceLabel =
    typeof body.deviceLabel === 'string' && body.deviceLabel.trim()
      ? body.deviceLabel.trim().slice(0, 48)
      : deviceId;

  // Heartbeat ONLY updates active devices without inflating RPM / request counts
  if (body.type === 'heartbeat') {
    touchActiveDevice(deviceId, deviceLabel, 'browser', 'Active Session');
    broadcastTelemetrySnapshot();
    return res.status(200).json({ ok: true, activeDevicesCount: activeDevices.size });
  }

  const action =
    typeof body.action === 'string' && body.action.trim()
      ? body.action.trim().slice(0, 80)
      : 'UI Action';
  const method =
    typeof body.method === 'string' && body.method.trim()
      ? body.method.trim().toUpperCase().slice(0, 12)
      : 'ACTION';
  const statusCode =
    typeof body.statusCode === 'number' && Number.isFinite(body.statusCode)
      ? body.statusCode
      : 200;
  const ok = typeof body.ok === 'boolean' ? body.ok : statusCode < 400;
  const durationMs =
    typeof body.durationMs === 'number' && Number.isFinite(body.durationMs)
      ? Math.max(0.2, body.durationMs)
      : 12;

  const recorded = recordTelemetryEvent({
    source: 'client',
    method,
    action,
    statusCode,
    ok,
    durationMs,
    deviceId: deviceLabel,
    detail: typeof body.detail === 'string' ? body.detail.slice(0, 120) : undefined,
  });

  return res.status(200).json({ ok: true, event: recorded });
}

export function handleTelemetryStream(req: Request, res: Response) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  sseClients.add(res);
  res.write(`data: ${JSON.stringify(buildTelemetrySnapshot())}\n\n`);

  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAlive);
      sseClients.delete(res);
    }
  }, 15000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(res);
  });
}
