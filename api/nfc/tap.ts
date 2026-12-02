import type { Request, Response } from 'express';
import { recordTelemetryEventAsync } from '../telemetry';

export interface NfcWorkerProfile {
  id: string;
  name: string;
  nameKannada: string;
  skill: string;
  skillKannada: string;
  phone: string;
  rating: number;
  gigsCompleted: number;
}

export interface NfcTapEvent {
  tapId: string;
  uid: string;
  kioskId: string;
  timestamp: string;
  worker: NfcWorkerProfile;
}

// Mapped NFC Card / Keyfob UIDs to Worker profiles (includes live demo card 74:EF:FE:06)
export const NFC_UID_MAP: Record<string, NfcWorkerProfile> = {
  '74:EF:FE:06': {
    id: 'w1',
    name: 'Ramesh Kumar',
    nameKannada: 'ರಮೇಶ್ ಕುಮಾರ್',
    skill: 'Mason & Plastering',
    skillKannada: 'ಗೌಂಡಿ ಮತ್ತು ಕಟ್ಟಡ ಕೆಲಸ',
    phone: '+91 94480 11223',
    rating: 4.9,
    gigsCompleted: 142,
  },
  '04:A2:3B:C2': {
    id: 'w1',
    name: 'Ramesh Kumar',
    nameKannada: 'ರಮೇಶ್ ಕುಮಾರ್',
    skill: 'Mason & Plastering',
    skillKannada: 'ಗೌಂಡಿ ಮತ್ತು ಕಟ್ಟಡ ಕೆಲಸ',
    phone: '+91 94480 11223',
    rating: 4.9,
    gigsCompleted: 142,
  },
  'DE:4F:88:12': {
    id: 'w2',
    name: 'Lakshmiamma',
    nameKannada: 'ಲಕ್ಷ್ಮಮ್ಮ',
    skill: 'Cook & Catering Helper',
    skillKannada: 'ಅಡುಗೆ ಮತ್ತು ಕಲ್ಯಾಣ ಮಂಟಪ ಸಹಾಯಕಿ',
    phone: '+91 98860 33445',
    rating: 4.8,
    gigsCompleted: 215,
  },
  '1A:92:BC:44': {
    id: 'w3',
    name: 'Manjunath Swamy',
    nameKannada: 'ಮಂಜುನಾಥ ಸ್ವಾಮಿ',
    skill: 'Electrician & Motor Tech',
    skillKannada: 'ಎಲೆಕ್ಟ್ರಿಷಿಯನ್ ಮತ್ತು ಮೋಟಾರ್ ವೈಂಡಿಂಗ್',
    phone: '+91 97420 55667',
    rating: 4.9,
    gigsCompleted: 98,
  },
  '88:3B:11:9E': {
    id: 'w4',
    name: 'Rafiq Ahmed',
    nameKannada: 'ರಫೀಕ್ ಅಹ್ಮದ್',
    skill: 'Arc Welder & Fabricator',
    skillKannada: 'ಆರ್ಕ್ ವೆಲ್ಡರ್ ಮತ್ತು ಲೋಡಿಂಗ್',
    phone: '+91 98451 77889',
    rating: 4.7,
    gigsCompleted: 164,
  },
};

export function resolveNfcWorker(uid: string): NfcWorkerProfile {
  const cleanUid = uid.trim().toUpperCase();
  return (
    NFC_UID_MAP[cleanUid] || {
      id: `w-nfc-${cleanUid.replace(/[^A-Z0-9]/g, '').slice(0, 8)}`,
      name: `Worker (${cleanUid.slice(0, 8)})`,
      nameKannada: `ಕೆಲಸಗಾರ (${cleanUid.slice(0, 8)})`,
      skill: 'General Helper & Loader',
      skillKannada: 'ಸಾಮಾನ್ಯ ಸಹಾಯಕ ಮತ್ತು ಲೋಡರ್',
      phone: '+91 98450 55443',
      rating: 4.8,
      gigsCompleted: 24,
    }
  );
}

let latestTap: NfcTapEvent | null = null;

export default async function handler(req: Request, res: Response) {
  if (req.method === 'GET') {
    return res.status(200).json({
      success: true,
      latestTap,
    });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
  }

  try {
    const { uid, kioskId } = req.body as { uid?: string; kioskId?: string };

    if (!uid || typeof uid !== 'string') {
      return res.status(400).json({ error: 'NFC Card UID is required.' });
    }

    const cleanUid = uid.trim().toUpperCase();
    const worker = resolveNfcWorker(cleanUid);
    const tapTimestamp = new Date().toISOString();

    latestTap = {
      tapId: `tap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      uid: cleanUid,
      kioskId: kioskId || 'Tumakuru-BusStand-Kiosk-1',
      timestamp: tapTimestamp,
      worker,
    };

    const alreadyTracked = Boolean((req as unknown as { __telemetryTracked?: boolean }).__telemetryTracked);
    if (!alreadyTracked) {
      await recordTelemetryEventAsync({
        source: 'hardware',
        method: 'POST',
        action: '/api/nfc/tap',
        statusCode: 200,
        ok: true,
        durationMs: 8.5,
        deviceId: latestTap.kioskId,
        detail: `${worker.name} · ${cleanUid}`,
      });
    }

    return res.status(200).json({
      success: true,
      message: `NFC Tap Registered for ${worker.name}`,
      ...latestTap,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error processing NFC tap';
    return res.status(500).json({ error: message });
  }
}
