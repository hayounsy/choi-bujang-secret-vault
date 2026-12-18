const PATTERNS = Object.freeze([
  {
    "name": "suspicious_admin_group_addition",
    "condition": "Administrative group addition associated with remote, unusual or bulk account changes",
    "confidence": 0.95,
    "evidence": "MITRE ATT&CK T1098.007: adding accounts to privileged groups can maintain elevated access",
    "source": "https://attack.mitre.org/techniques/T1098/007/"
  },
  {
    "name": "immediate_privileged_execution",
    "condition": "Newly elevated account immediately executes a privileged command",
    "confidence": 0.98,
    "evidence": "MITRE ATT&CK T1068 and T1078: elevated access may enable restricted operations",
    "source": "https://attack.mitre.org/techniques/T1068/"
  },
  {
    "name": "anomalous_privileged_use",
    "condition": "Privileged execution or session elevation combined with unusual time or unfamiliar source",
    "confidence": 0.92,
    "evidence": "MITRE ATT&CK T1078: abnormal valid account activity may indicate credential abuse",
    "source": "https://attack.mitre.org/techniques/T1078/"
  },
  {
    "name": "cross_account_privilege_use",
    "condition": "Administrative command executed using another account's privileges",
    "confidence": 0.98,
    "evidence": "MITRE ATT&CK T1078: abuse of valid accounts can grant unauthorized elevated access",
    "source": "https://attack.mitre.org/techniques/T1078/"
  },
  {
    "name": "rapid_admin_reassignment",
    "condition": "Rapid restoration of administrative privileges after removal",
    "confidence": 0.95,
    "evidence": "MITRE ATT&CK T1098.007: unauthorized group membership changes may preserve privileged access",
    "source": "https://attack.mitre.org/techniques/T1098/007/"
  },
  {
    "name": "ambiguous_group_change",
    "condition": "Group creation or modification without confirmed privileged membership abuse",
    "confidence": 0.55,
    "evidence": "MITRE ATT&CK T1098.007: group changes require authorization and context checks",
    "source": "https://attack.mitre.org/techniques/T1098/007/"
  },
  {
    "name": "ambiguous_admin_command",
    "condition": "Isolated or failed administrative command without sufficient corroborating evidence",
    "confidence": 0.60,
    "evidence": "MITRE ATT&CK T1078: administrative activity alone does not prove account compromise",
    "source": "https://attack.mitre.org/techniques/T1078/"
  },
  {
    "name": "ambiguous_privilege_change",
    "condition": "Incomplete, cancelled or unconfirmed privilege elevation or account change",
    "confidence": 0.65,
    "evidence": "MITRE ATT&CK T1068: elevation indicators require evidence of actual exploitation",
    "source": "https://attack.mitre.org/techniques/T1068/"
  }
]
);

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
  const desc = typeof alert?.rule?.description === 'string'
    ? alert.rule.description.slice(0, 16384).toLowerCase()
    : '';

  const group = typeof alert?.data?.group === 'string'
    ? alert.data.group.toLowerCase()
    : '';

  const adminGroup =
    /관리자 그룹|administrator[s]? group|admin group/.test(desc) ||
    /^(administrators|domain admins|sudo|wheel)$/.test(group);

  const adminCommand =
    /관리자 명령|권한 명령|privileged command|admin command/.test(desc);

  const elevation =
    /권한 상승|관리자 권한|관리자가 된|권한으로 바뀌|privilege elevation|elevated/.test(desc);

  const added =
    /추가|들어가|들어왔|added|joined|reassigned/.test(desc);

  const unusualSource =
    /원격 주소|처음 보는 주소|주소는 처음|unfamiliar source|remote address/.test(desc);

  const unusualTime =
    /수업 시간 밖|업무 시간 밖|업무처럼 보이지 않는 시각|outside normal hours/.test(desc);

  const rawCount = alert?.data?.count;

  const bulk =
    (
      typeof rawCount === 'number' ||
      (typeof rawCount === 'string' && /^\d+$/.test(rawCount))
    ) &&
    Number.isSafeInteger(Number(rawCount)) &&
    Number(rawCount) >= 3;

  const immediate =
    /방금|곧바로|직후|immediately|just elevated/.test(desc);

  const crossAccount =
    /다른 계정의 권한|another account/.test(desc);

  const cancelled =
    /취소|실패|cancelled|canceled|failed/.test(desc);

  const notAdminGroup =
    /관리자 그룹은 아닙니다|not an admin group/.test(desc);

  if (cancelled) {
    return decision('ambiguous_privilege_change');
  }

  if (
    adminGroup &&
    /빠진|제거|removed/.test(desc) &&
    /다시|restored|readded/.test(desc)
  ) {
    return decision('rapid_admin_reassignment');
  }

  if (crossAccount && adminCommand) {
    return decision('cross_account_privilege_use');
  }

  if (
    adminCommand &&
    immediate &&
    (elevation || (adminGroup && added))
  ) {
    return decision('immediate_privileged_execution');
  }

  if (
    adminGroup &&
    added &&
    !notAdminGroup &&
    (unusualSource || usualBulk(bulk) || unusualTime)
  ) {
    return decision('suspicious_admin_group_addition');
  }

  if (
    (adminCommand && unusualTime && unusualSource) ||
    (elevation && unusualSource)
  ) {
    return decision('anomalous_privileged_use');
  }

  if (adminCommand) {
    return decision('ambiguous_admin_command');
  }

  if (elevation || /계정 종류.*변경/.test(desc)) {
    return decision('ambiguous_privilege_change');
  }

  if (
    /그룹/.test(desc) &&
    /추가|만들어|변경|바뀌|created|modified/.test(desc)
  ) {
    return decision('ambiguous_group_change');
  }

  return decision(null);
}

function usualBulk(value) {
  return value === true;
}