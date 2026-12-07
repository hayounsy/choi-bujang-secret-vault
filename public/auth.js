const SESSION_KEY = 'aleph_session';

export async function login(email, password) {
  try {
    const response = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'login', email, password })
    });

    const data = await response.json();

    if (!response.ok) {
      return { error: { message: data.error } };
    }

    sessionStorage.setItem(SESSION_KEY, JSON.stringify(data.session));

    return { data: { session: data.session }, error: null };
  } catch {
    return { error: { message: 'Login unavailable' } };
  }
}

export async function getSession() {
  const raw = sessionStorage.getItem(SESSION_KEY);

  if (!raw) return null;

  try {
    const session = JSON.parse(raw);

    if (!session.access_token ||
        session.expires_at <= Math.floor(Date.now() / 1000)) {
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }

    return session;
  } catch {
    sessionStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export async function logout() {
  const session = await getSession();

  try {
    if (session) {
      const response = await fetch('/api/auth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ action: 'logout' })
      });

      if (!response.ok) {
        return { error: { message: 'Server logout failed' } };
      }
    }

    return { error: null };
  } catch {
    return { error: { message: 'Server logout unavailable' } };
  } finally {
    sessionStorage.removeItem(SESSION_KEY);
  }
}
