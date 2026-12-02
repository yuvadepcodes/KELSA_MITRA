import fs from 'node:fs';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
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
const TMP_STORE_PATH = '/tmp/kelsa-telemetry.json';

let events: TelemetryEventRecord[] = [];
const activeDevices = new Map<string, ActiveDeviceRecord>();
const sseClients = new Set<Response>();
let loadedFromDisk = false;

function getSupabaseServerClient(): SupabaseClient | null {
  const url = (
    process.env.VITE_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    ''
  ).trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  ).trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

function loadPersistedDiskStore() {
  if (loadedFromDisk) return;
  loadedFromDisk = true;
  try {
    if (!fs.existsSync(TMP_STORE_PATH)) return;
    const raw = fs.readFileSync(TMP_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as {
      events?: TelemetryEventRecord[];
      devices?: ActiveDeviceRecord[];
    };
    if (Array.isArray(parsed.events)) {
      events = parsed.events.slice(-MAX_EVENTS);
    }
    if (Array.isArray(parsed.devices)) {
      const now = Date.now();
      for (const dev of parsed.devices) {
        if (dev?.deviceId && now - dev.lastSeen <= ACTIVE_WINDOW_MS) {
          activeDevices.set(dev.deviceId, dev);
        }
      }
    }
  } catch {
    // Ignore disk restore errors
  }
}

function persistDiskStore() {
  try {
    const payload = JSON.stringify({
      events: events.slice(-MAX_EVENTS),
      devices: Array.from(activeDevices.values()),
    });
    fs.writeFileSync(TMP_STORE_PATH, payload, 'utf8');
  } catch {
    // Ignore read-only filesystem errors
  }
}

loadPersistedDiskStore();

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
  loadPersistedDiskStore();
  const now = Date.now();
  activeDevices.set(deviceId, {
    deviceId,
    label,
    type,
    lastSeen: now,
    lastAction,
  });
  pruneInactiveDevices(now);
  persistDiskStore();
}

export function computeSnapshotFromEvents(
  sourceEvents: TelemetryEventRecord[]
): TelemetrySnapshot {
  const now = Date.now();
  pruneInactiveDevices(now);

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
  const timeline: TimelineBucket[] = [];
  for (let i = 9; i >= 0; i--) {
    const start = currentMinFloor - i * 60_000;
    const end = start + 60_000;
    const bucketEvents = sourceEvents.filter((e) => e.timestamp >= start && e.timestamp < end);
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
    recentLogs: [...sourceEvents].slice(-45).reverse(),
    generatedAt: new Date(now).toISOString(),
  };
}

export function buildTelemetrySnapshot(): TelemetrySnapshot {
  loadPersistedDiskStore();
  return computeSnapshotFromEvents(events);
}

export async function buildTelemetrySnapshotWithDb(): Promise<TelemetrySnapshot> {
  loadPersistedDiskStore();
  const supa = getSupabaseServerClient();
  if (!supa) {
    return computeSnapshotFromEvents(events);
  }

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
      const merged = [...dbEvents, ...events.filter((e) => !seen.has(e.id))]
        .sort((a, b) => a.timestamp - b.timestamp)
        .slice(-MAX_EVENTS);
      return computeSnapshotFromEvents(merged);
    }
  } catch {
    // Table may not exist yet; gracefully use memory/disk store
  }

  return computeSnapshotFromEvents(events);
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

export function recordTelemetryEvent(
  input: Omit<TelemetryEventRecord, 'id' | 'timestamp' | 'isoTime'> & { id?: string; timestamp?: number }
) {
  loadPersistedDiskStore();
  const now = input.timestamp || Date.now();
  const record: TelemetryEventRecord = {
    id: input.id || `evt-${now}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: now,
    isoTime: new Date(now).toISOString(),
    source: input.source,
    method: input.method,
    action: input.action,
    statusCode: input.statusCode,
    ok: input.ok,
    durationMs: Math.max(0.1, Number(input.durationMs.toFixed(1))),
    deviceId: input.deviceId,
    detail: input.detail,
  };

  if (!events.some((e) => e.id === record.id)) {
    events.push(record);
    if (events.length > MAX_EVENTS) {
      events.splice(0, events.length - MAX_EVENTS);
    }
  }

  const deviceType: ActiveDeviceRecord['type'] =
    input.source === 'hardware' ? 'hardware' : input.source === 'client' ? 'browser' : 'api';
  touchActiveDevice(input.deviceId, input.deviceId, deviceType, input.action);
  persistDiskStore();
  broadcastTelemetrySnapshot();

  // Non-blocking write to Supabase if configured
  const supa = getSupabaseServerClient();
  if (supa) {
    void supa
      .from('telemetry_events')
      .upsert(
        {
          id: record.id,
          timestamp_ms: record.timestamp,
          source: record.source,
          method: record.method,
          action: record.action,
          status_code: record.statusCode,
          ok: record.ok,
          duration_ms: record.durationMs,
          device_id: record.deviceId,
          detail: record.detail ?? null,
        },
        { onConflict: 'id' }
      )
      .then(() => undefined, () => undefined);
  }

  return record;
}

export async function recordTelemetryEventAsync(
  input: Omit<TelemetryEventRecord, 'id' | 'timestamp' | 'isoTime'> & { id?: string; timestamp?: number }
) {
  const record = recordTelemetryEvent(input);
  const supa = getSupabaseServerClient();
  if (supa) {
    try {
      await supa.from('telemetry_events').upsert(
        {
          id: record.id,
          timestamp_ms: record.timestamp,
          source: record.source,
          method: record.method,
          action: record.action,
          status_code: record.statusCode,
          ok: record.ok,
          duration_ms: record.durationMs,
          device_id: record.deviceId,
          detail: record.detail ?? null,
        },
        { onConflict: 'id' }
      );
    } catch {
      // Ignore if table hasn't been created yet
    }
  }
  return record;
}

function inferDeviceId(req: Request): string {
  const headerId =
    typeof req.headers?.['x-device-id'] === 'string'
      ? req.headers['x-device-id']
      : Array.isArray(req.headers?.['x-device-id'])
      ? req.headers['x-device-id'][0]
      : '';
  if (headerId && headerId.trim()) return headerId.trim().slice(0, 40);
  const rawUa = req.headers?.['user-agent'];
  const ua = Array.isArray(rawUa) ? rawUa[0] || '' : rawUa || 'unknown';
  const ip = req.ip || req.socket?.remoteAddress || 'local';
  const shortUa = ua.includes('ESP32')
    ? 'ESP32-Kiosk'
    : ua.includes('Telegram')
    ? 'Telegram-Bot'
    : ua.includes('Mobile') || ua.includes('Android') || ua.includes('iPhone')
    ? 'Mobile-Browser'
    : 'Desktop-Browser';
  return `${shortUa}-${String(ip).replace(/[^a-zA-Z0-9]/g, '').slice(-6) || 'local'}`;
}

export function telemetryMiddleware(req: Request, res: Response, next: NextFunction) {
  const reqPath = req.path || req.originalUrl || '';

  // Only monitor real API endpoints (skip telemetry itself & static/Vite asset requests)
  if (!reqPath.startsWith('/api/') || reqPath.startsWith('/api/telemetry')) {
    return next();
  }

  (req as unknown as { __telemetryTracked?: boolean }).__telemetryTracked = true;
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

export async function handleTelemetryMetrics(_req: Request, res: Response) {
  const snapshot = await buildTelemetrySnapshotWithDb();
  res.status(200).json(snapshot);
}

export async function handleTelemetryEvent(req: Request, res: Response) {
  const body = (req.body || {}) as {
    id?: string;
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

  const recorded = await recordTelemetryEventAsync({
    id: typeof body.id === 'string' && body.id.trim() ? body.id.trim().slice(0, 64) : undefined,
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
