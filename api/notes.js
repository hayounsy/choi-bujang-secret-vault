import { verifyDeviceRequest } from '../src/verify-device.mjs';
import { createClient } from '@supabase/supabase-js';
import { createLoginVerifier } from '../src/verify-login.mjs';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const config = JSON.parse(
  readFileSync(new URL('../aleph.config.json', import.meta.url), 'utf8')
);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let verifyLogin;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  try {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;

    if (!verifyLogin) {
      verifyLogin = createLoginVerifier({
        config,
        supabaseSecretKey: key
      });
    }

    const identity = await verifyLogin(req.headers.authorization);

    if (!identity) {
      return res.status(401).json({
        error: 'Authentication required or invalid token'
      });
    }

    const supabase = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });

    const allowedQueryKeys = new Set(['id']);

    if (Object.keys(req.query ?? {}).some(
      key => !allowedQueryKeys.has(key)
    )) {
      return res.status(403).json({
        error: 'Resource scope denied'
      });
    }

    const id = req.query?.id;

    if (id !== undefined &&
        (typeof id !== 'string' || !UUID.test(id))) {
      return res.status(400).json({ error: 'Invalid note ID' });
    }

    const signedPath = id
      ? '/api/notes/' + id
      : '/api/notes';

    const device = await verifyDeviceRequest({
      req,
      identity,
      db: supabase,
      path: signedPath
    });

    if (!device.ok) {
      return res.status(403).json({
        error: 'Device verification required'
      });
    }

    if (req.method === 'GET') {
      if (id) {
        const { data, error } = await supabase
          .from('notes')
          .select('id, title, content')
          .eq('id', id)
          .eq('owner_id', identity.userId)
          .maybeSingle();

        if (error) throw error;
        if (!data) {
          return res.status(404).json({ error: 'Note not found' });
        }

        return res.status(200).json({
          id: data.id,
          title: data.title,
          body: data.content
        });
      }

      const { data, error } = await supabase
        .from('notes')
        .select('id, title, content')
        .eq('owner_id', identity.userId)
        .order('created_at', { ascending: true });

      if (error) throw error;

      return res.status(200).json({
        notes: data.map(note => ({
          id: note.id,
          title: note.title,
          body: note.content
        }))
      });
    }

    if (req.method === 'POST' || req.method === 'PUT') {
      const input = typeof req.body === 'string'
        ? JSON.parse(req.body)
        : req.body;

      if (!input ||
          typeof input.title !== 'string' ||
          typeof input.body !== 'string' ||
          !input.title.trim() ||
          input.title.length > 200 ||
          input.body.length > 10000) {
        return res.status(400).json({ error: 'Invalid note data' });
      }

      if (req.method === 'POST' && !id) {
        const noteId = input.id ?? randomUUID();

        if (typeof noteId !== 'string' || !UUID.test(noteId)) {
          return res.status(400).json({ error: 'Invalid note ID' });
        }

        const { error } = await supabase
          .from('notes')
          .insert({
            id: noteId,
            owner_id: identity.userId,
            title: input.title,
            content: input.body
          });

        if (error?.code === '23505') {
          return res.status(409).json({ error: 'Note already exists' });
        }

        if (error) throw error;

        return res.status(201).json({ id: noteId });
      }

      if (req.method === 'PUT' && id) {
        const { data, error } = await supabase
          .from('notes')
          .update({
            title: input.title,
            content: input.body
          })
          .eq('id', id)
          .eq('owner_id', identity.userId)
          .select('id')
          .maybeSingle();

        if (error) throw error;
        if (!data) {
          return res.status(404).json({ error: 'Note not found' });
        }

        return res.status(200).json({ id });
      }
    }

    if (req.method === 'DELETE' && id) {
      const { data, error } = await supabase
        .from('notes')
        .delete()
        .eq('id', id)
          .eq('owner_id', identity.userId)
        .select('id')
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        return res.status(404).json({ error: 'Note not found' });
      }

      return res.status(200).json({ id });
    }

    res.setHeader('Allow', id ? 'GET, PUT, DELETE' : 'GET, POST');

    return res.status(405).json({
      error: 'Method not allowed'
    });

  } catch {
    return res.status(500).json({
      error: 'Server unavailable'
    });
  }
}
