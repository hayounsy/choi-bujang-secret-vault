export async function runAttackChecks(config) {
  if (config.step !== 2) {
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

  const options = {
    redirect: 'error',
    signal: AbortSignal.timeout(10000)
  };

  await check(
    'public_static_notes',
    'HTTP 404 or zero public notes',
    async () => {
      const response = await fetch(new URL('/data.json', app), options);

      if (response.status === 404) {
        return 'PASS: HTTP 404';
      }

      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data.notes) && data.notes.length === 0) {
          return 'PASS: zero public notes';
        }
      }

      return `FAIL: unexpected HTTP ${response.status}`;
    }
  );

  await check(
    'deployment_identity',
    'Deployment identity available with step 2',
    async () => {
      const response = await fetch(new URL('/aleph.json', app), options);

      if (!response.ok) {
        return `FAIL: HTTP ${response.status}`;
      }

      const data = await response.json();

      return data.step === config.step
        ? 'PASS: deployment identity step 2'
        : 'FAIL: deployment step mismatch';
    }
  );

  await check(
    'security_header',
    'X-Content-Type-Options: nosniff',
    async () => {
      const response = await fetch(app, options);

      return response.ok &&
        response.headers.get('x-content-type-options') === 'nosniff'
        ? 'PASS: nosniff header present'
        : 'FAIL: header missing or page unavailable';
    }
  );

  await check(
    'anonymous_api_read',
    'Four fictional notes remain accessible until step 3',
    async () => {
      const response = await fetch(new URL('/api/notes', app), options);

      if (!response.ok) {
        return `HTTP ${response.status}: API unavailable`;
      }

      const data = await response.json();

      return Array.isArray(data.notes) && data.notes.length === 4
        ? 'KNOWN WEAKNESS: anonymous API returns four fictional notes'
        : 'FAIL: unexpected note count';
    }
  );

  return attempts;
}
