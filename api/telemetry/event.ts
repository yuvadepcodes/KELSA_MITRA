import type { Request, Response } from 'express';
import { handleTelemetryEvent } from '../telemetry';

export default async function handler(req: Request, res: Response) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
  }
  return handleTelemetryEvent(req, res);
}
