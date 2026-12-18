const PATTERNS = Object.freeze([
  {
    "name": "large_unknown_destination",
    "condition": "Large outbound transfer to an unfamiliar destination",
    "confidence": 0.95,
    "evidence": "MITRE ATT&CK T1048: suspicious transfers to alternative network destinations",
    "source": "https://attack.mitre.org/techniques/T1048/"
  },
  {
    "name": "repeated_large_transfer",
    "condition": "Large outbound transfer repeated at least five times",
    "confidence": 0.96,
    "evidence": "MITRE ATT&CK T1048: unusual repeated outbound data transfers require investigation",
    "source": "https://attack.mitre.org/techniques/T1048/"
  },
  {
    "name": "suspicious_command_channel",
    "condition": "Large data transfer over a command and control channel",
    "confidence": 0.98,
    "evidence": "MITRE ATT&CK T1041: data exfiltration through an existing command channel",
    "source": "https://attack.mitre.org/techniques/T1041/"
  },
  {
    "name": "unusual_protocol_transfer",
    "condition": "Large outbound transfer over an unusual port or protocol",
    "confidence": 0.97,
    "evidence": "MITRE ATT&CK T1048: exfiltration over alternative communication protocols",
    "source": "https://attack.mitre.org/techniques/T1048/"
  },
  {
    "name": "bulk_external_copy",
    "condition": "Large-scale repository or file collection copied to an external destination",
    "confidence": 0.99,
    "evidence": "MITRE ATT&CK T1048: external transfer of collected data",
    "source": "https://attack.mitre.org/techniques/T1048/"
  },
  {
    "name": "ambiguous_destination",
    "condition": "Unfamiliar destination without sufficient evidence of large-scale exfiltration",
    "confidence": 0.60,
    "evidence": "MITRE ATT&CK T1048: destination anomalies require contextual verification",
    "source": "https://attack.mitre.org/techniques/T1048/"
  },
  {
    "name": "ambiguous_volume",
    "condition": "Unusual transfer volume or file count without corroborating attack indicators",
    "confidence": 0.65,
    "evidence": "MITRE ATT&CK T1048: unusual transfer volume alone is insufficient to confirm exfiltration",
    "source": "https://attack.mitre.org/techniques/T1048/"
  },
  {
    "name": "ambiguous_archive",
    "condition": "Archive creation or partial transfer without confirmed malicious exfiltration",
    "confidence": 0.55,
    "evidence": "MITRE ATT&CK T1048: data preparation alone does not establish completed exfiltration",
    "source": "https://attack.mitre.org/techniques/T1048/"
  },
  {
    "name": "ambiguous_channel",
    "condition": "Limited or unconfirmed command channel transfer",
    "confidence": 0.70,
    "evidence": "MITRE ATT&CK T1041: suspicious command channel traffic warrants further investigation",
    "source": "https://attack.mitre.org/techniques/T1041/"
  },
  {
    "name": "failed_transfer",
    "condition": "Failed outbound transfer to an unfamiliar destination",
    "confidence": 0.55,
    "evidence": "MITRE ATT&CK T1048: failed transfers do not establish successful exfiltration",
    "source": "https://attack.mitre.org/techniques/T1048/"
  }
]
);

const LARGE_BYTES = 50000000;

function number(value) {
  if (
    typeof value !== 'number' &&
    !(typeof value === 'string' && /^\d+$/.test(value))
  ) return 0;

  const parsed = Number(value);

  return Number.isSafeInteger(parsed) && parsed >= 0
    ? parsed
    : 0;
}

function decision(name) {
  const pattern = PATTERNS.find(p => p.name === name);
  const confidence = pattern?.confidence ?? 0.10;

  return {
    action: confidence >= 0.85 ? 'block' :
      confidence >= 0.5 ? 'alert' : 'record',
    confidence,
    reason: pattern?.name ?? 'no_matching_pattern'
  };
}

export function decide(alert) {
  const data = alert?.data ?? {};

  const desc = typeof alert?.rule?.description === 'string'
    ? alert.rule.description.slice(0, 16384).toLowerCase()
    : '';

  const bytes = number(data.bytes);
  const files = number(data.files);
  const count = number(data.count);

  const large = bytes >= LARGE_BYTES;

  const destination =
    typeof data.dstip === 'string' && data.dstip.length > 0;

  const unknown =
    /처음 보는|평소와 다른|다른 주소|처음 봅니다|unfamiliar destination|unknown destination/.test(desc);

  const outbound =
    /나갔|전송|올라갔|복사|반출|outbound|uploaded|transferred/.test(desc);

  const archive =
    /압축 파일|archive|compressed file/.test(desc);

  const channel =
    /명령 통로|command channel|c2 channel/.test(desc);

  const unusualProtocol =
    /쓰지 않던 포트|비정상 포트|unusual port|alternative protocol/.test(desc);

  const unusualTime =
    /수업 시간 밖|업무 시간 밖|outside normal hours/.test(desc);

  const failed =
    /실패|failed/.test(desc);

  const noTransfer =
    /외부 전송은 아직 없습니다|파일 전송은 없습니다|no outbound transfer/.test(desc);

  const bulkCopy =
    /자료실 전체|repository copy|bulk external copy/.test(desc);

  if (failed) {
    return decision('failed_transfer');
  }

  if (noTransfer) {
    return archive
      ? decision('ambiguous_archive')
      : decision(null);
  }

  if (large && destination && outbound) {
    if (channel) {
      return decision('suspicious_command_channel');
    }

    if (unusualProtocol) {
      return decision('unusual_protocol_transfer');
    }

    if (bulkCopy) {
      return decision('bulk_external_copy');
    }

    if (unknown) {
      return decision('large_unknown_destination');
    }

    if (count >= 5 || (unusualTime && count >= 3)) {
      return decision('repeated_large_transfer');
    }
  }

  if (channel) {
    return decision('ambiguous_channel');
  }

  if (unknown) {
    return decision('ambiguous_destination');
  }

  if (archive) {
    return decision('ambiguous_archive');
  }

  if (
    files >= 10 ||
    bytes >= 10000000 ||
    /평소보다.*높|파일 수.*늘|백업처럼|한 번에 읽힌/.test(desc)
  ) {
    return decision('ambiguous_volume');
  }

  return decision(null);
}