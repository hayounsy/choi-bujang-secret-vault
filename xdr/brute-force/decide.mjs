const PATTERNS = Object.freeze({
  guessing: {
    name: 'Password Guessing',
    mitre: 'T1110.001',
    windowSeconds: 300,
    minimumFailures: 10
  },
  spraying: {
    name: 'Password Spraying',
    mitre: 'T1110.003',
    windowSeconds: 300,
    minimumAccounts: 5
  }
});

function result(confidence, reason) {
  return {
    action: confidence >= 0.85 ? 'block'
      : confidence >= 0.5 ? 'alert'
      : 'record',
    confidence,
    reason
  };
}

export function decide(alert) {
  const rule = alert?.rule ?? {};
  const data = alert?.data ?? {};
  const level = Number(rule.level ?? 0);
  const count = Number(data.count ?? 0);
  const mitre = JSON.stringify(rule.mitre ?? []);
  const bruteForce = /T1110(?:\.\d+)?/.test(mitre);

  const accounts = new Set(
    (Array.isArray(data.accounts)
      ? data.accounts
      : String(data.accounts ?? '').split(',')
    ).map(v => String(v).trim()).filter(Boolean)
  ).size;

  const hasSource = typeof data.srcip === 'string'
    && data.srcip.trim().length > 0;

  if (!hasSource) {
    return result(0.2, 'Insufficient source evidence');
  }

  if (bruteForce && level >= 10) {
    if (accounts >= PATTERNS.spraying.minimumAccounts) {
      return result(0.96, PATTERNS.spraying.name);
    }

    if (count >= PATTERNS.guessing.minimumFailures) {
      return result(0.94, PATTERNS.guessing.name);
    }

    return result(0.75, 'T1110 suspected attack');
  }

  if (level >= 5 && (bruteForce || count >= 3)) {
    return result(0.65, 'Possible Password Guessing');
  }

  if (level >= 5) {
    return result(0.55, 'Suspicious authentication activity');
  }

  return result(0.1, 'Normal activity');
}
