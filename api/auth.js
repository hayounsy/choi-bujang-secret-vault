import { createClient } from '@supabase/supabase-js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const input = typeof req.body === 'string'
      ? JSON.parse(req.body)
      : req.body;

    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_PUBLISHABLE_KEY,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );

    if (input?.action === 'login') {
      if (typeof input.email !== 'string' ||
          typeof input.password !== 'string') {
        return res.status(400).json({ error: 'Invalid credentials' });
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: input.email,
        password: input.password
      });

      if (error || !data.session) {
        return res.status(401).json({ error: 'Login failed' });
      }

      return res.status(200).json({
        session: {
          access_token: data.session.access_token,
          expires_at: data.session.expires_at
        }
      });
    }

    if (input?.action === 'logout') {
      const token = req.headers.authorization?.replace(/^Bearer /i, '');

      if (!token) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
      const { error } = await admin.auth.admin.signOut(token, 'local');

      if (error) {
        return res.status(400).json({ error: 'Logout failed' });
      }

      return res.status(200).json({ success: true });
    }

    return res.status(400).json({ error: 'Invalid action' });

  } catch {
    return res.status(500).json({ error: 'Authentication unavailable' });
  }
}
