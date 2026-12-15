import { verifyDeviceRequest } from '../src/verify-device.mjs';
import { createClient } from '@supabase/supabase-js';
import { createLoginVerifier } from '../src/verify-login.mjs';
import { readFileSync } from 'node:fs';

const config = JSON.parse(
  readFileSync(new URL('../aleph.config.json', import.meta.url), 'utf8')
);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

    const identity = await verifyLogin(req.headers.authorization);

    if (!identity) {
      return res.status(401).json({
        error: 'Authentication required'
      });
    }

    const db = createClient(process.env.SUPABASE_URL, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });

    const { data: member, error: memberError } = await db
      .from('instructor_members')
      .select('user_id')
      .eq('user_id', identity.userId)
      .maybeSingle();

    if (memberError) throw memberError;

    if (!member || identity.kind !== 'student') {
      return res.status(403).json({
        error: 'Instructor permission required'
      });
    }

    if (req.method !== 'PUT') {
      return res.status(405).json({
        error: 'Method not allowed'
      });
    }

    const id = req.query?.id;
    const input = typeof req.body === 'string'
      ? JSON.parse(req.body)
      : req.body;

    if (Object.keys(req.query ?? {}).some(k => k !== 'id') ||
        typeof id !== 'string' || !UUID.test(id) ||
        !input ||
        typeof input.title !== 'string' ||
        typeof input.content !== 'string' ||
        !input.title.trim() ||
        input.title.length > 200 ||
        input.content.length > 10000) {
      return res.status(400).json({
        error: 'Invalid notice data'
      });
    }

    const device = await verifyDeviceRequest({
      req,
      identity,
      db,
      path: '/api/manage-notices/' + id
    });

    if (!device.ok) {
      return res.status(403).json({
        error: 'Device verification required'
      });
    }

    const { data, error } = await db
      .from('class_notices')
      .update({
        title: input.title,
        content: input.content
      })
      .eq('id', id)
      .select('id')
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return res.status(404).json({
        error: 'Notice not found'
      });
    }

    return res.status(200).json(data);

  } catch {
    return res.status(500).json({
      error: 'Server unavailable'
    });
  }
}
