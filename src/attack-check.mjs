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
      const observed = await action();
      attempts.push({ attackId, expected, observed });
    } catch {
      attempts.push({
        attackId,
        expected,
        observed: 'Request failed; result unverified'
      });
    }
  }

  async function request(path, options = {}) {
    return fetch(new URL(path, app), {
      ...options,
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
      return 'FAIL: JSON response missing';
    }

    const data = await response.json();

    return typeof data.error === 'string' && !data.notes
      ? `PASS: HTTP ${response.status}, JSON error`
      : 'FAIL: unexpected response';
  }

  await check(
    'anonymous_note_read',
    'Reject unauthenticated GET',
    async () => denied(await request('/api/notes'))
  );

  await check(
    'anonymous_note_create',
    'Reject unauthenticated POST',
    async () => denied(await request('/api/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({title: 'Test', body: 'Test note'})
    }))
  );

  await check(
    'invalid_token',
    'Reject invalid authorization token',
    async () => denied(await request('/api/notes', {
      headers: { Authorization: 'Bearer invalid-token' }
    }))
  );

  await check(
    'deployment_identity',
    'Deployment identity available with step 12',
    async () => {
      const response = await request('/aleph.json');

      if (!response.ok) {
        return `FAIL: HTTP ${response.status}`;
      }

      const data = await response.json();

      return data.step === 12
        ? 'PASS: deployment identity step 12'
        : 'FAIL: deployment step mismatch';
    }
  );

  await check(
    'security_header',
    'X-Content-Type-Options: nosniff',
    async () => {
      const response = await request('/');

      return response.ok &&
        response.headers.get('x-content-type-options') === 'nosniff'
        ? 'PASS: nosniff header present'
        : 'FAIL: security header missing';
    }
  );

  await check(
    'public_static_notes',
    'No public static notes',
    async () => {
      const response = await request('/data.json');

      if (response.status === 404) {
        return 'PASS: HTTP 404';
      }

      if (response.ok) {
        const data = await response.json();

        if (Array.isArray(data.notes) && data.notes.length === 0) {
          return 'PASS: zero public notes';
        }
      }

      return `FAIL: HTTP ${response.status}`;
    }
  );

  await check(
    'anonymous_restore',
    'Reject unauthenticated recovery',
    async () => denied(await request('/api/restore', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: '{}'
    }))
  );

  await check(
    'invalid_restore_method',
    'Reject GET recovery request',
    async () => {
      const response = await request('/api/restore');

      return response.status === 405
        ? 'PASS: HTTP 405'
        : `FAIL: HTTP ${response.status}`;
    }
  );

  await check(
    'pwa_manifest',
    'Installable app manifest available',
    async () => {
      const response = await request('/manifest.webmanifest');

      if (!response.ok) {
        return `FAIL: HTTP ${response.status}`;
      }

      const data = await response.json();

      return data.display === 'standalone' &&
        data.start_url === '/' &&
        typeof data.name === 'string' &&
        data.icons?.some(i => i.sizes === '192x192') &&
        data.icons?.some(i => i.sizes === '512x512')
        ? 'PASS: valid application manifest'
        : 'FAIL: manifest configuration';
    }
  );

  await check(
    'anonymous_device_registration',
    'Reject unauthenticated device registration',
    async () => denied(await request('/api/device', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: '{}'
    }))
  );

  await check(
    'anonymous_device_status',
    'Reject unauthenticated device status lookup',
    async () => denied(
      await request('/api/device?id=0000000000000000')
    )
  );

  await check(
    'anonymous_operations',
    'Reject unauthenticated operations access',
    async () => denied(
      await request('/api/operations')
    )
  );

  await check(
    'invalid_operations_token',
    'Reject invalid operations authorization',
    async () => denied(
      await request('/api/operations', {
        headers: { Authorization: 'Bearer invalid-token' }
      })
    )
  );

  await check(
    'invalid_operations_method',
    'Reject operations modification request',
    async () => {
      const response = await request('/api/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}'
      });

      return response.status === 405
        ? 'PASS: HTTP 405'
        : `FAIL: HTTP ${response.status}`;
    }
  );

  return attempts;
}
