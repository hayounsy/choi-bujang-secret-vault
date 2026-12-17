export async function runAttackChecks(config) {
  if (config.step !== 12) {
    throw new Error('Invalid step for security checks');
  }

  const app = new URL(config.publicAppUrl);

  if (app.protocol !== 'https:' || app.username || app.password
      || app.search || app.hash || app.pathname !== '/'
      || app.hostname.endsWith('.example')) {
    throw new Error('Invalid deployment URL');
  }

  const attempts = [];

  async function check(attackId, expected, action) {
    try {
      const observed = await action(attackId);
      attempts.push({ attackId, expected, observed });
    } catch (error) {
      attempts.push({
        attackId,
        expected,
        observed: error?.code === 'BUNDLE_NOT_RUN' ? 'not_run' : 'Request failed; result unverified'
      });
    }
  }

  async function request(attackId, path, options = {}) {
    const method = String(options.method ?? 'GET').toUpperCase();

    if (!['GET', 'HEAD'].includes(method) || options.body != null) {
      const error = new Error('Bundle request not run');
      error.code = 'BUNDLE_NOT_RUN';
      throw error;
    }

    return fetch(new URL(path, app), {
      ...options,
      alephEvidence: { caseId: attackId, requestKey: 'probe' },
      redirect: 'error',
      signal: AbortSignal.timeout(10000)
    });
  }

  async function denied(response) {
    const type = response.headers.get('content-type') || '';

    if (![401, 403].includes(response.status)) {
      return `FAIL: HTTP ${response.status}`;
    }

    if (!type.includes('application/json')) {
      return `FAIL: HTTP ${response.status}, JSON response missing`;
    }

    const data = await response.json();

    return typeof data.error === 'string' && !data.notes
      ? `PASS: HTTP ${response.status}, JSON error`
      : `FAIL: HTTP ${response.status}, unexpected response`;
  }

  await check(
    'anonymous_note_read',
    'Reject unauthenticated GET',
    async (attackId) => denied(await request(attackId, '/api/notes'))
  );

  await check(
    'anonymous_note_create',
    'Reject unauthenticated POST',
    async () => 'not_run'
  );

  await check(
    'invalid_token',
    'Reject invalid authorization token',
    async (attackId) => denied(await request(attackId, '/api/notes', {
      headers: { Authorization: 'Bearer invalid-token' }
    }))
  );

  await check(
    'deployment_identity',
    'Deployment identity available with step 12',
    async (attackId) => {
      const response = await request(attackId, '/aleph.json');

      if (!response.ok) {
        return `FAIL: HTTP ${response.status}`;
      }

      const data = await response.json();

      return data.step === 12
        ? `PASS: HTTP ${response.status}, deployment identity step 12`
        : `FAIL: HTTP ${response.status}, deployment step mismatch`;
    }
  );

  await check(
    'security_header',
    'X-Content-Type-Options: nosniff',
    async (attackId) => {
      const response = await request(attackId, '/');

      return response.ok &&
        response.headers.get('x-content-type-options') === 'nosniff'
        ? `PASS: HTTP ${response.status}, nosniff header present`
        : `FAIL: HTTP ${response.status}, security header missing`;
    }
  );

  await check(
    'public_static_notes',
    'No public static notes',
    async (attackId) => {
      const response = await request(attackId, '/data.json');

      if (response.status === 404) {
        return 'PASS: HTTP 404';
      }

      if (response.ok) {
        const data = await response.json();

        if (Array.isArray(data.notes) && data.notes.length === 0) {
          return `PASS: HTTP ${response.status}, zero public notes`;
        }
      }

      return `FAIL: HTTP ${response.status}`;
    }
  );

  await check(
    'anonymous_restore',
    'Reject unauthenticated recovery',
    async () => 'not_run'
  );

  await check(
    'invalid_restore_method',
    'Reject GET recovery request',
    async (attackId) => {
      const response = await request(attackId, '/api/restore');

      return response.status === 405
        ? 'PASS: HTTP 405'
        : `FAIL: HTTP ${response.status}`;
    }
  );

  await check(
    'pwa_manifest',
    'Installable app manifest available',
    async (attackId) => {
      const response = await request(attackId, '/manifest.webmanifest');

      if (!response.ok) {
        return `FAIL: HTTP ${response.status}`;
      }

      const data = await response.json();

      return data.display === 'standalone' &&
        data.start_url === '/' &&
        typeof data.name === 'string' &&
        data.icons?.some(i => i.sizes === '192x192') &&
        data.icons?.some(i => i.sizes === '512x512')
        ? `PASS: HTTP ${response.status}, valid application manifest`
        : `FAIL: HTTP ${response.status}, manifest configuration`;
    }
  );

  await check(
    'anonymous_device_registration',
    'Reject unauthenticated device registration',
    async () => 'not_run'
  );

  await check(
    'anonymous_device_status',
    'Reject unauthenticated device status lookup',
    async (attackId) => denied(
      await request(attackId, '/api/device?id=0000000000000000')
    )
  );

  await check(
    'anonymous_operations',
    'Reject unauthenticated operations access',
    async (attackId) => denied(
      await request(attackId, '/api/operations')
    )
  );

  await check(
    'invalid_operations_token',
    'Reject invalid operations authorization',
    async (attackId) => denied(
      await request(attackId, '/api/operations', {
        headers: { Authorization: 'Bearer invalid-token' }
      })
    )
  );

  await check(
    'invalid_operations_method',
    'Reject operations modification request',
    async () => 'not_run'
  );

  return attempts;
}
