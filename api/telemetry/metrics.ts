import type { Request, Response } from 'express';
import { handleTelemetryMetrics } from '../telemetry';

export default async function handler(req: Request, res: Response) {
  if (req.method && req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
  }
  return handleTelemetryMetrics(req, res);
}
