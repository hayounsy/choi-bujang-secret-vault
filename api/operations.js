import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { createLoginVerifier } from '../src/verify-login.mjs';
import { verifyDeviceRequest } from '../src/verify-device.mjs';
import { RULE_IDS } from '../src/decider.mjs';

const config = JSON.parse(
  readFileSync(new URL('../aleph.config.json', import.meta.url), 'utf8')
);

let verifyLogin;

export default async function handler(req, res) {
  const requestId = randomUUID();

  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Request-Id', requestId);

  const reply = (status, result) => res.status(status).json({
    requestId,
    checkedAt: new Date().toISOString(),
    ...result
  });

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return reply(405, { error: 'Method not allowed' });
  }

  if (Object.keys(req.query ?? {}).length !== 0) {
    return reply(403, { error: 'Resource scope denied' });
  }

  try {
    const key = process.env.SUPABASE_SECRET_KEY;

    verifyLogin ??= createLoginVerifier({
      config,
      supabaseSecretKey: key
    });

    const identity = await verifyLogin(req.headers.authorization);

    if (!identity) {
      return reply(401, { error: 'Authentication required' });
    }

    const db = createClient(process.env.SUPABASE_URL, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });

    const device = await verifyDeviceRequest({
      req,
      identity,
      db,
      path: '/api/operations'
    });

    if (!device.ok) {
      return reply(403, { error: 'Device verification required' });
    }

    const countDevices = async status => {
      const { count, error } = await db
        .from('device_registrations')
        .select('device_id', { count: 'exact', head: true })
        .eq('owner_id', identity.userId)
        .eq('status', status);

      if (error || !Number.isInteger(count)) {
        throw new Error('Device query failed');
      }

      return count;
    };

    const [pending, approved, revoked] = await Promise.all([
      countDevices('pending'),
      countDevices('approved'),
      countDevices('revoked')
    ]);

    const { data: backups, error: backupError } = await db
      .from('note_recovery_backup')
      .select('id, backed_up_at')
      .eq('owner_id', identity.userId)
      .order('backed_up_at', { ascending: false });

    if (backupError) throw backupError;

    let recoveryCount = 0;
    let lastRecoveryAt = null;

    if (backups.length > 0) {
      const ids = backups.map(item => item.id);

      const { count, error } = await db
        .from('note_recovery_audit')
        .select('event_id', { count: 'exact', head: true })
        .in('note_id', ids)
        .eq('action', 'restore_verified');

      if (error || !Number.isInteger(count)) {
        throw new Error('Recovery audit query failed');
      }

      recoveryCount = count;

      const latest = await db
        .from('note_recovery_audit')
        .select('occurred_at')
        .in('note_id', ids)
        .eq('action', 'restore_verified')
        .order('occurred_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (latest.error) throw latest.error;

      lastRecoveryAt = latest.data?.occurred_at ?? null;
    }

    return reply(200, {
      schema: 'aleph.student.operations.v1',
      scope: 'current_user',
      step: config.step,
      deploymentCommit: process.env.VERCEL_GIT_COMMIT_SHA ?? null,
      policy: {
        ruleIds: [...RULE_IDS],
        source: 'student_decider',
        engineDecisions: null
      },
      detection: {
        rule: 'burst_read',
        threshold: 120,
        windowSeconds: 600,
        observedEvents: null,
        status: 'unverified'
      },
      revocation: {
        pendingDevices: pending,
        approvedDevices: approved,
        revokedDevices: revoked,
        engineIdentityRevocations: null
      },
      recovery: {
        backupCount: backups.length,
        backupVersion: backups[0]?.backed_up_at ?? null,
        verifiedRecoveryCount: recoveryCount,
        lastRecoveryAt,
        currentIntegrity: 'not_checked'
      },
      officialJudge: {
        totalAttackTypes: 41,
        passed: null,
        status: 'unverified'
      }
    });

  } catch {
    return reply(500, { error: 'Operations data unavailable' });
  }
}
