const PATTERNS = Object.freeze([
  {
    "name": "jndi_remote_lookup",
    "condition": "Complete JNDI remote lookup expression in request headers or arguments",
    "confidence": 0.98,
    "evidence": "CVE-2021-44228: attacker-controlled JNDI lookup in logged input",
    "source": "https://nvd.nist.gov/vuln/detail/CVE-2021-44228"
  },
  {
    "name": "partial_lookup",
    "condition": "Incomplete or truncated remote lookup expression",
    "confidence": 0.65,
    "evidence": "CVE-2021-44228: partial lookup indicators warrant investigation but do not establish exploitation",
    "source": "https://nvd.nist.gov/vuln/detail/CVE-2021-44228"
  },
  {
    "name": "scanner_trace",
    "condition": "Recognizable vulnerability scanner or probe indicator without a complete exploit expression",
    "confidence": 0.60,
    "evidence": "MITRE ATT&CK T1190: suspicious public-facing application input requires investigation",
    "source": "https://attack.mitre.org/techniques/T1190/"
  },
  {
    "name": "vulnerability_reference",
    "condition": "CVE, JNDI, Log4j or vulnerability document reference without an exploit expression",
    "confidence": 0.55,
    "evidence": "CVE-2021-44228: vulnerability references alone are not proof of exploitation",
    "source": "https://nvd.nist.gov/vuln/detail/CVE-2021-44228"
  },
  {
    "name": "ambiguous_lookup_indicator",
    "condition": "Lookup-related alert with insufficient request evidence to establish exploitation",
    "confidence": 0.50,
    "evidence": "MITRE ATT&CK T1190: correlate suspicious requests with additional evidence before confirming exploitation",
    "source": "https://attack.mitre.org/techniques/T1190/"
  }
]
);

function decision(name) {
  const pattern = PATTERNS.find(p => p.name === name);
  const confidence = pattern?.confidence ?? 0.10;

  return {
    action: confidence >= 0.85
      ? 'block'
      : confidence >= 0.5
        ? 'alert'
        : 'record',
    confidence,
    reason: pattern?.name ?? 'no_matching_pattern'
  };
}

function normalize(value) {
  if (typeof value !== 'string') return '';

  let text = value.slice(0, 16384).toLowerCase();

  try {
    text = decodeURIComponent(text);
  } catch {
    // Preserve malformed input for safe inspection.
  }

  return text.toLowerCase();
}

export function decide(alert) {
  const data = alert?.data ?? {};

  const fields = [
    data.useragent,
    data.url,
    data.http_user_agent,
    data.query,
    data.args
  ].map(normalize);

  const description = normalize(alert?.rule?.description);

  const completeLookup =
    /\$\{\s*jndi\s*:\s*(?:ldaps?|rmi|dns|iiop|corba|nis):\/\/[^{}\s]+\}/i;

  if (fields.some(value => completeLookup.test(value))) {
    return decision('jndi_remote_lookup');
  }

  if (
    fields.some(value =>
      /\$\{\s*jndi\b|jndi\s*:|lookup-fragment/i.test(value)
    ) ||
    /잘린|불완전한.*구문/.test(description)
  ) {
    return decision('partial_lookup');
  }

  if (
    fields.some(value =>
      /\b(?:scanner|vulnerability-scan|nuclei|class-check)\b/i.test(value)
    ) ||
    /점검\s*도구|scanner/.test(description)
  ) {
    return decision('scanner_trace');
  }

  if (
    fields.some(value =>
      /cve-2021-44228|cve-list|\bjndi\b|log4j|log-library/i.test(value)
    ) ||
    /취약점\s*(목록|이름)|라이브러리\s*이름/.test(description)
  ) {
    return decision('vulnerability_reference');
  }

  if (
    /중괄호|조회\s*구문|lookup\s*indicator/.test(description)
  ) {
    return decision('ambiguous_lookup_indicator');
  }

  return decision(null);
}