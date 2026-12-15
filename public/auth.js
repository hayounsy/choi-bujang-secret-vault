let activeSession = null;

try {
  sessionStorage.removeItem('aleph_session');
  localStorage.removeItem('aleph_session');
} catch {
  // Storage may be unavailable.
}

export async function login(email, password) {
  activeSession = null;

  try {
    const response = await fetch('/api/auth', {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        action: 'login',
        email,
        password
      })
    });

    const data = await response.json();

    if (!response.ok) {
      return { error: { message: data.error } };
    }

    if (
      typeof data.session?.access_token !== 'string' ||
      !Number.isFinite(data.session?.expires_at) ||
      data.session.expires_at <= Date.now() / 1000
    ) {
      return { error: { message: 'Invalid session' } };
    }

    activeSession = data.session;

    return {
      data: { session: activeSession },
      error: null
    };
  } catch {
    return { error: { message: 'Login unavailable' } };
  }
}

export async function getSession() {
  if (
    !activeSession?.access_token ||
    activeSession.expires_at <= Date.now() / 1000
  ) {
    activeSession = null;
    return null;
  }

  return activeSession;
}

export async function logout() {
  const session = await getSession();
  activeSession = null;

  try {
    if (session) {
      const response = await fetch('/api/auth', {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ action: 'logout' })
      });

      if (!response.ok) {
        return {
          error: { message: 'Server logout failed' }
        };
      }
    }

    return { error: null };
  } catch {
    return {
      error: { message: 'Server logout unavailable' }
    };
  }
}

window.addEventListener('pagehide', () => {
  activeSession = null;
});
