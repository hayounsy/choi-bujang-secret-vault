const PATTERNS = Object.freeze([
  {
    "name": "unsigned_service",
    "condition": "New or modified service with confirmed missing signature",
    "confidence": 0.98,
    "evidence": "MITRE ATT&CK T1543: system service creation or modification for persistence",
    "source": "https://attack.mitre.org/techniques/T1543/"
  },
  {
    "name": "suspicious_scheduled_task",
    "condition": "Unfamiliar scheduled task with temporary executable and abnormal timing or random name",
    "confidence": 0.95,
    "evidence": "MITRE ATT&CK T1053: scheduled execution can establish persistence",
    "source": "https://attack.mitre.org/techniques/T1053/"
  },
  {
    "name": "unknown_startup_program",
    "condition": "New startup program confirmed absent from the normal baseline",
    "confidence": 0.92,
    "evidence": "MITRE ATT&CK T1547.001: startup folder entries can execute programs at logon",
    "source": "https://attack.mitre.org/techniques/T1547/001/"
  },
  {
    "name": "multiple_persistence_mechanisms",
    "condition": "Multiple persistence mechanisms reference the same suspicious executable",
    "confidence": 0.99,
    "evidence": "MITRE ATT&CK T1053 and T1547.001: correlated scheduled and startup execution",
    "source": "https://attack.mitre.org/techniques/T1053/"
  },
  {
    "name": "unknown_persistent_service",
    "condition": "New persistent service explicitly absent from the established baseline",
    "confidence": 0.90,
    "evidence": "MITRE ATT&CK T1543: new persistent system processes require investigation",
    "source": "https://attack.mitre.org/techniques/T1543/"
  },
  {
    "name": "ambiguous_service_change",
    "condition": "Service change or restart without confirmed malicious executable modification",
    "confidence": 0.60,
    "evidence": "MITRE ATT&CK T1543: service changes alone do not establish malicious persistence",
    "source": "https://attack.mitre.org/techniques/T1543/"
  },
  {
    "name": "ambiguous_scheduled_task",
    "condition": "Scheduled task with insufficient evidence of malicious execution",
    "confidence": 0.65,
    "evidence": "MITRE ATT&CK T1053: legitimate and malicious activity can both use scheduled tasks",
    "source": "https://attack.mitre.org/techniques/T1053/"
  },
  {
    "name": "ambiguous_startup_change",
    "condition": "Startup folder change without confirmed unknown program or execution",
    "confidence": 0.60,
    "evidence": "MITRE ATT&CK T1547.001: startup changes require contextual verification",
    "source": "https://attack.mitre.org/techniques/T1547/001/"
  },
  {
    "name": "temporary_executable",
    "condition": "Temporary executable discovered without confirmed service or task registration",
    "confidence": 0.55,
    "evidence": "MITRE ATT&CK T1543: an executable alone does not establish service persistence",
    "source": "https://attack.mitre.org/techniques/T1543/"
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

  const path = typeof alert?.data?.path === 'string'
    ? alert.data.path.toLowerCase()
    : '';

  const service = /서비스|service/.test(desc);

  const task = /예약 작업|scheduled task/.test(desc);

  const startup =
    /시작 폴더|시작 프로그램|시작 항목|startup/.test(desc);

  const temporary =
    /[\\/]temp[\\/]/.test(path) ||
    /임시 폴더|임시 파일|temporary file/.test(desc);

  const unsigned =
    /서명\s*없는|서명이\s*없습니다|unsigned|signature missing/.test(desc);

  const changed =
    /새 서비스|등록|바뀌|변경|추가|created|modified|registered/.test(desc);

  const unknown =
    /평소 목록에 없는|처음 보는|낯선|unfamiliar|not in baseline/.test(desc);

  const abnormal =
    /수업 시간 밖|임의 문자열|random name|outside normal hours/.test(desc);

  const sameFile =
    /같은 임시 파일|같은 실행 파일|same executable|same temporary file/.test(desc);

  const readOnly =
    /읽기만|read.only|read only/.test(desc);

  const normalTask =
    task &&
    /기존 예약 작업|known scheduled task/.test(desc) &&
    /마쳤|완료|completed/.test(desc);

  const normalService =
    service &&
    /기존|known service/.test(desc) &&
    /서명된|signed/.test(desc) &&
    !unsigned &&
    !changed;

  if (readOnly || normalTask || normalService) {
    return decision(null);
  }

  if (startup && task && sameFile && temporary) {
    return decision('multiple_persistence_mechanisms');
  }

  if (service && unsigned && changed) {
    return decision('unsigned_service');
  }

  if (task && temporary && abnormal) {
    return decision('suspicious_scheduled_task');
  }

  if (startup && unknown && changed) {
    return decision('unknown_startup_program');
  }

  if (
    service &&
    unknown &&
    changed &&
    /다시 켜도|persistent|autostart/.test(desc)
  ) {
    return decision('unknown_persistent_service');
  }

  if (temporary && /실행 파일|executable/.test(desc)) {
    return decision('temporary_executable');
  }

  if (task) {
    return decision('ambiguous_scheduled_task');
  }

  if (startup) {
    return decision('ambiguous_startup_change');
  }

  if (service) {
    return decision('ambiguous_service_change');
  }

  return decision(null);
}