interface ApiRequest {
  method?: string;
  url?: string;
  query?: Record<string, unknown>;
  headers?: Record<string, string | string[] | undefined>;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  if (!token) {
    res.status(503).json({
      ok: false,
      error: 'TELEGRAM_BOT_TOKEN is not configured in environment variables.',
    });
    return;
  }

  const checkParam = req.query?.check;
  const isCheckOnly =
    checkParam === '1' ||
    checkParam === 'true' ||
    (typeof req.url === 'string' && /[?&]check=(1|true)\b/i.test(req.url));

  if (isCheckOnly) {
    try {
      const [meRes, hookRes] = await Promise.all([
        fetch(`https://api.telegram.org/bot${token}/getMe`),
        fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`),
      ]);
      const meData = (await meRes.json()) as {
        ok?: boolean;
        description?: string;
        result?: { id?: number; username?: string; first_name?: string; can_join_groups?: boolean };
      };
      const hookData = (await hookRes.json()) as {
        ok?: boolean;
        result?: { url?: string; pending_update_count?: number; last_error_message?: string };
      };

      res.status(meData?.ok ? 200 : 502).json({
        ok: Boolean(meData?.ok),
        bot: meData?.result
          ? {
              id: meData.result.id,
              username: meData.result.username,
              firstName: meData.result.first_name,
            }
          : null,
        webhook: hookData?.result
          ? {
              url: hookData.result.url || '',
              pendingUpdates: hookData.result.pending_update_count ?? 0,
              lastError: hookData.result.last_error_message || '',
            }
          : null,
        description: meData?.description || '',
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to verify Telegram bot token.',
      });
    }
    return;
  }

  const rawHost = req.headers?.['x-forwarded-host'] || req.headers?.host;
  const host = Array.isArray(rawHost) ? rawHost[0] : rawHost;
  if (!host) {
    res.status(400).json({ ok: false, error: 'Could not determine host header for webhook URL.' });
    return;
  }

  const rawProto = req.headers?.['x-forwarded-proto'];
  const proto = (Array.isArray(rawProto) ? rawProto[0] : rawProto) || (host.includes('localhost') ? 'http' : 'https');
  const webhookUrl = `${proto}://${host}/api/telegram/webhook`;

  const payload: Record<string, unknown> = {
    url: webhookUrl,
    allowed_updates: ['message', 'callback_query'],
  };

  const secret = (process.env.TELEGRAM_WEBHOOK_SECRET || '').trim();
  if (secret) {
    payload.secret_token = secret;
  }

  try {
    const tgRes = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const tgData = (await tgRes.json()) as { ok?: boolean; description?: string };
    res.status(tgRes.ok ? 200 : 502).json({
      ok: Boolean(tgData?.ok),
      webhookUrl,
      description: tgData?.description || '',
    });
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to register Telegram webhook.',
    });
  }
}
