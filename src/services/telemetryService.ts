const DEVICE_ID_KEY = 'kelsa_mitra_device_id_v1';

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
}

export function reportTelemetryAction(input: TelemetryActionInput): void {
  const deviceId = getClientDeviceId();
  try {
    void fetch('/api/telemetry/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'action',
        action: input.action,
        method: input.method || 'ACTION',
        durationMs: Math.max(0.2, Number(input.durationMs.toFixed(1))),
        statusCode: input.statusCode ?? (input.ok === false ? 500 : 200),
        ok: input.ok ?? true,
        deviceId,
        deviceLabel: deviceId,
        detail: input.detail,
      }),
      keepalive: true,
    });
  } catch {
    // Never interrupt user workflows if telemetry network call fails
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
