const PATTERNS = Object.freeze([
  {
    name: 'SQL Injection',
    mitre: 'T1190',
    signal: /sql|database|\uB370\uC774\uD130\uBCA0\uC774\uC2A4/i,
    minimumCount: 5,
    minimumLevel: 10
  },
  {
    name: 'Cross-Site Scripting',
    mitre: 'T1190',
    signal: /script|xss|\uC2A4\uD06C\uB9BD\uD2B8/i,
    minimumCount: 5,
    minimumLevel: 10
  },
  {
    name: 'Path Traversal',
    mitre: 'T1190',
    signal: /traversal|\.\.\/|up-repeat|\uACBD\uB85C/i,
    minimumCount: 5,
    minimumLevel: 10
  },
  {
    name: 'Command Injection',
    mitre: 'T1190',
    signal: /command|separator|\uBA85\uB839/i,
    minimumCount: 5,
    minimumLevel: 10
  }
]);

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

  const text = String(rule.description ?? '') +
    ' ' + String(data.url ?? '');

  const hasSource = typeof data.srcip === 'string'
    && data.srcip.trim().length > 0;

  const matches = PATTERNS.filter(p => p.signal.test(text));
  const reason = matches.map(p => p.name).join(' + ');

  if (!hasSource) {
    return result(0.2, 'Insufficient source evidence');
  }

  if (/T1190/.test(mitre) && matches.length > 0) {
    const strong = matches.some(p =>
      level >= p.minimumLevel &&
      count >= p.minimumCount
    );

    if (strong) {
      return result(0.96, reason);
    }

    if (level >= 5) {
      return result(0.7, reason);
    }
  }

  if (level >= 5) {
    return result(0.6, reason || 'Suspicious web request');
  }

  return result(0.1, 'Normal activity');
}
