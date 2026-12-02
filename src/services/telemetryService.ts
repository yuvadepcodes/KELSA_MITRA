const DEVICE_ID_KEY = 'kelsa_mitra_device_id_v1';
const LOCAL_EVENTS_KEY = 'kelsa_real_telemetry_events_v1';
const BC_CHANNEL_NAME = 'kelsa_telemetry_bc_v1';

export interface ClientTelemetryRecord {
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

export function getClientDeviceId(): string {
  try {
    const existing = sessionStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const isMobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
    const prefix = isMobile ? 'Phone' : 'Desktop';
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    const id = `${prefix}-${rand}`;
    sessionStorage.setItem(DEVICE_ID_KEY, id);
    return id;
  } catch {
    return 'Web-Client';
  }
}

export function getLocalTelemetryEvents(): ClientTelemetryRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_EVENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ClientTelemetryRecord[]) : [];
  } catch {
    return [];
  }
}

function saveLocalTelemetryEvent(record: ClientTelemetryRecord): void {
  try {
    const existing = getLocalTelemetryEvents();
    const next = [...existing.filter((e) => e.id !== record.id), record].slice(-200);
    localStorage.setItem(LOCAL_EVENTS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }

  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(BC_CHANNEL_NAME);
      bc.postMessage({ type: 'telemetry_event', event: record });
      bc.close();
    }
  } catch {
    // Ignore BroadcastChannel errors
  }
}

export async function sendDeviceHeartbeat(): Promise<void> {
  const deviceId = getClientDeviceId();
  try {
    await fetch('/api/telemetry/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'heartbeat',
        deviceId,
        deviceLabel: deviceId,
      }),
      keepalive: true,
    });
  } catch {
    // Non-blocking telemetry heartbeat
  }
}

export function startDeviceHeartbeat(intervalMs = 25000): () => void {
  void sendDeviceHeartbeat();
  const id = window.setInterval(() => {
    if (document.visibilityState !== 'hidden') {
      void sendDeviceHeartbeat();
    }
  }, intervalMs);
  return () => window.clearInterval(id);
}

export interface TelemetryActionInput {
  action: string;
  method?: string;
  durationMs: number;
  statusCode?: number;
  ok?: boolean;
  detail?: string;
  source?: 'api' | 'client' | 'hardware';
}

export function reportTelemetryAction(input: TelemetryActionInput): void {
  const deviceId = getClientDeviceId();
  const now = Date.now();
  const record: ClientTelemetryRecord = {
    id: `evt-${now}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: now,
    isoTime: new Date(now).toISOString(),
    source: input.source || 'client',
    method: input.method || 'ACTION',
    action: input.action,
    statusCode: input.statusCode ?? (input.ok === false ? 500 : 200),
    ok: input.ok ?? true,
    durationMs: Math.max(0.2, Number(input.durationMs.toFixed(1))),
    deviceId,
    detail: input.detail,
  };

  // Persist real action locally for instant cross-tab / serverless sync
  saveLocalTelemetryEvent(record);

  try {
    void fetch('/api/telemetry/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: record.id,
        type: 'action',
        action: record.action,
        method: record.method,
        durationMs: record.durationMs,
        statusCode: record.statusCode,
        ok: record.ok,
        deviceId,
        deviceLabel: deviceId,
        detail: record.detail,
      }),
      keepalive: true,
    });
  } catch {
    // Never interrupt user workflows
  }
}

export async function measureTelemetryAction<T>(
  action: string,
  fn: () => Promise<T>,
  detail?: string
): Promise<T> {
  const start = performance.now();
  try {
    const result = await fn();
    reportTelemetryAction({
      action,
      method: 'ASYNC',
      durationMs: performance.now() - start,
      statusCode: 200,
      ok: true,
      detail,
    });
    return result;
  } catch (err) {
    reportTelemetryAction({
      action,
      method: 'ASYNC',
      durationMs: performance.now() - start,
      statusCode: 500,
      ok: false,
      detail: err instanceof Error ? err.message : detail,
    });
    throw err;
  }
}
