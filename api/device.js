import { createClient } from '@supabase/supabase-js';
import { createLoginVerifier } from '../src/verify-login.mjs';
import { readFileSync } from 'node:fs';
import { createPublicKey, createHash } from 'node:crypto';

const config = JSON.parse(
  readFileSync(new URL('../aleph.config.json', import.meta.url), 'utf8')
);

const DEVICE_ID = /^[0-9a-f]{16}$/;
const COORDINATE = /^[A-Za-z0-9_-]{43}$/;

let verifyLogin;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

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

    if (req.method === 'POST') {
      if (Object.keys(req.query ?? {}).length) {
        return res.status(400).json({
          error: 'Invalid query'
        });
      }

      const input = typeof req.body === 'string'
        ? JSON.parse(req.body)
        : req.body;

      if (
        !input ||
        Object.keys(input).length !== 1 ||
        !input.publicKey
      ) {
        return res.status(400).json({
          error: 'Invalid registration request'
        });
      }

      const jwk = input.publicKey;

      if (
        jwk.kty !== 'EC' ||
        jwk.crv !== 'P-256' ||
        !COORDINATE.test(jwk.x ?? '') ||
        !COORDINATE.test(jwk.y ?? '') ||
        Object.hasOwn(jwk, 'd')
      ) {
        return res.status(400).json({
          error: 'Invalid public key'
        });
      }

      const publicKey = {
        kty: 'EC',
        crv: 'P-256',
        x: jwk.x,
        y: jwk.y
      };

      let parsed;

      try {
        parsed = createPublicKey({
          key: publicKey,
          format: 'jwk'
        });
      } catch {
        return res.status(400).json({
          error: 'Invalid public key'
        });
      }

      const deviceId = createHash('sha256')
        .update(identity.userId + '\n')
        .update(parsed.export({
          type: 'spki',
          format: 'der'
        }))
        .digest('hex')
        .slice(0, 16);

      const { data: existing, error: lookupError } =
        await db.from('device_registrations')
          .select('device_id, owner_id, public_key, status')
          .eq('device_id', deviceId)
          .maybeSingle();

      if (lookupError) throw lookupError;

      if (existing) {
        if (
          existing.owner_id !== identity.userId ||
          existing.public_key.x !== publicKey.x ||
          existing.public_key.y !== publicKey.y
        ) {
          return res.status(409).json({
            error: 'Device conflict'
          });
        }

        return res.status(200).json({
          deviceId,
          status: existing.status
        });
      }

      const { error } = await db
        .from('device_registrations')
        .insert({
          device_id: deviceId,
          owner_id: identity.userId,
          public_key: publicKey,
          status: 'pending'
        });

      if (error?.code === '23505') {
        return res.status(409).json({
          error: 'Device registration conflict'
        });
      }

      if (error) throw error;

      return res.status(201).json({
        deviceId,
        status: 'pending'
      });
    }

    if (req.method === 'GET') {
      const deviceId = req.query?.id;

      if (
        Object.keys(req.query ?? {}).some(k => k !== 'id') ||
        typeof deviceId !== 'string' ||
        !DEVICE_ID.test(deviceId)
      ) {
        return res.status(400).json({
          error: 'Invalid device ID'
        });
      }

      const { data, error } = await db
        .from('device_registrations')
        .select('device_id,status')
        .eq('device_id', deviceId)
        .eq('owner_id', identity.userId)
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        return res.status(404).json({
          error: 'Device not found'
        });
      }

      return res.status(200).json({
        deviceId: data.device_id,
        status: data.status
      });
    }

    res.setHeader('Allow', 'GET, POST');

    return res.status(405).json({
      error: 'Method not allowed'
    });

  } catch {
    return res.status(500).json({
      error: 'Device service unavailable'
    });
  }
}
