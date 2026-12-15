import { verifyDeviceRequest } from '../src/verify-device.mjs';
import { createClient } from '@supabase/supabase-js';
import { createLoginVerifier } from '../src/verify-login.mjs';
import { readFileSync } from 'node:fs';

const config = JSON.parse(
  readFileSync(
    new URL('../aleph.config.json', import.meta.url),
    'utf8'
  )
);

const NOTE_ID = '8f96ac25-dc2b-4d53-9626-9baaf7605a52';
const OWNER_ID = '8a9e5e48-f9d9-4829-ab85-a848da1f1489';

let verifyLogin;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({
      error: 'Method not allowed'
    });
  }

  try {
    const key = process.env.SUPABASE_SECRET_KEY;

    verifyLogin ??= createLoginVerifier({
      config,
      supabaseSecretKey: key
    });

    const identity = await verifyLogin(
      req.headers.authorization
    );

    if (!identity) {
      return res.status(401).json({
        error: 'Authentication required'
      });
    }

    if (identity.userId !== OWNER_ID ||
        (identity.kind === 'judge' &&
         identity.identity !== 'b')) {
      return res.status(403).json({
        error: 'Recovery permission denied'
      });
    }

    if (Object.keys(req.query ?? {}).length !== 0) {
      return res.status(400).json({
        error: 'Invalid recovery request'
      });
    }

    let input;

    try {
      input = typeof req.body === 'string'
        ? JSON.parse(req.body)
        : req.body;
    } catch {
      return res.status(400).json({
        error: 'Invalid JSON'
      });
    }

    input ??= {};

    if (typeof input !== 'object' ||
        Array.isArray(input) ||
        Object.keys(input).some(k => k !== 'id') ||
        (input.id !== undefined && input.id !== NOTE_ID)) {
      return res.status(403).json({
        error: 'Recovery scope denied'
      });
    }

    const db = createClient(
      process.env.SUPABASE_URL,
      key,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false
        }
      }
    );

    const device = await verifyDeviceRequest({
      req,
      identity,
      db,
      path: '/api/restore'
    });

    if (!device.ok) {
      return res.status(403).json({
        error: 'Device verification required'
      });
    }

    const { data, error } = await db.rpc(
      'restore_stage10_note',
      {
        p_owner: identity.userId,
        p_note: NOTE_ID
      }
    );

    if (error || data?.restored !== true) {
      return res.status(409).json({
        error: 'Recovery verification failed'
      });
    }

    return res.status(200).json(data);

  } catch {
    return res.status(500).json({
      error: 'Server unavailable'
    });
  }
}
