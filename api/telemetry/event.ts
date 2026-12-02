import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';

interface ApiRequest {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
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

function parseBody(body: unknown): Record<string, unknown> {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (typeof body === 'object') return body as Record<string, unknown>;
  return {};
}

function inferDeviceId(req: ApiRequest): string {
  const headerId =
    typeof req.headers?.['x-device-id'] === 'string'
      ? req.headers['x-device-id']
      : Array.isArray(req.headers?.['x-device-id'])
      ? req.headers['x-device-id'][0]
      : '';
  if (headerId && headerId.trim()) return headerId.trim().slice(0, 40);
  const rawUa = req.headers?.['user-agent'];
  const ua = Array.isArray(rawUa) ? rawUa[0] || '' : rawUa || 'unknown';
  const shortUa = ua.includes('ESP32')
    ? 'ESP32-Kiosk'
    : ua.includes('Telegram')
    ? 'Telegram-Bot'
    : ua.includes('Mobile') || ua.includes('Android') || ua.includes('iPhone')
    ? 'Mobile-Browser'
    : 'Desktop-Browser';
  return `${shortUa}-web`;
}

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

function saveStore(events: TelemetryEventRecord[], devices: ActiveDeviceRecord[]) {
  try {
    fs.writeFileSync(
      TMP_STORE_PATH,
      JSON.stringify({ events: events.slice(-MAX_EVENTS), devices }),
      'utf8'
    );
  } catch {
    // Ignore read-only fs errors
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

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
  }

  const body = parseBody(req.body);
  const now = Date.now();
  const store = loadStore();

  const deviceId =
    typeof body.deviceId === 'string' && body.deviceId.trim()
      ? body.deviceId.trim().slice(0, 48)
      : inferDeviceId(req);
  const deviceLabel =
    typeof body.deviceLabel === 'string' && body.deviceLabel.trim()
      ? body.deviceLabel.trim().slice(0, 48)
      : deviceId;

  const upsertDevice = (lastAction: string) => {
    const filtered = store.devices.filter(
      (d) => d.deviceId !== deviceId && d.deviceId !== deviceLabel && now - d.lastSeen <= ACTIVE_WINDOW_MS
    );
    filtered.push({
      deviceId: deviceLabel,
      label: deviceLabel,
      type: 'browser',
      lastSeen: now,
      lastAction,
    });
    store.devices = filtered;
  };

  if (body.type === 'heartbeat') {
    upsertDevice('Active Session');
    saveStore(store.events, store.devices);
    return res.status(200).json({ ok: true, activeDevicesCount: store.devices.length });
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
    typeof body.statusCode === 'number' && Number.isFinite(body.statusCode) ? body.statusCode : 200;
  const ok = typeof body.ok === 'boolean' ? body.ok : statusCode < 400;
  const durationMs =
    typeof body.durationMs === 'number' && Number.isFinite(body.durationMs)
      ? Math.max(0.2, Number(body.durationMs.toFixed(1)))
      : 12;

  const record: TelemetryEventRecord = {
    id:
      typeof body.id === 'string' && body.id.trim()
        ? body.id.trim().slice(0, 64)
        : `evt-${now}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: now,
    isoTime: new Date(now).toISOString(),
    source: 'client',
    method,
    action,
    statusCode,
    ok,
    durationMs,
    deviceId: deviceLabel,
    detail: typeof body.detail === 'string' ? body.detail.slice(0, 120) : undefined,
  };

  if (!store.events.some((e) => e.id === record.id)) {
    store.events.push(record);
    if (store.events.length > MAX_EVENTS) {
      store.events.splice(0, store.events.length - MAX_EVENTS);
    }
  }
  upsertDevice(action);
  saveStore(store.events, store.devices);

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
      // Ignore if table not created
    }
  }

  return res.status(200).json({ ok: true, event: record });
}
