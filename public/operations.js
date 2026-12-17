import { resetRegression } from './regression.js';
import { signedFetch } from './device.js';

let generation = 0;

export function hideOperations() {
  resetRegression();
  generation++;

  const panel = document.querySelector('#operations-panel');
  const results = document.querySelector('#operations-results');

  panel.hidden = true;
  results.replaceChildren();
  document.querySelector('#operations-status').textContent = '';
}

export function showOperations() {
  document.querySelector('#operations-panel').hidden = false;
}

function display(value) {
  return value === null || value === undefined
    ? '미확인'
    : String(value);
}

function addRow(table, label, value, source) {
  const row = document.createElement('tr');

  for (const item of [label, display(value), source]) {
    const cell = document.createElement('td');
    cell.textContent = item;
    row.append(cell);
  }

  table.append(row);
}

export async function refreshOperations() {
  const current = ++generation;
  const panel = document.querySelector('#operations-panel');
  const table = document.querySelector('#operations-results');
  const status = document.querySelector('#operations-status');

  table.replaceChildren();
  status.textContent = '서버 기록을 확인하고 있습니다.';

  try {
    const response = await signedFetch('GET', '/api/operations');
    const data = await response.json();

    if (current !== generation || panel.hidden || !navigator.onLine) {
      return;
    }

    if (!response.ok ||
        data.schema !== 'aleph.student.operations.v1') {
      throw new Error('Verification failed');
    }

    addRow(table, 'API 응답', response.status, '실제 서명된 HTTP 응답');
    addRow(table, '요청 ID', data.requestId, '서버');
    addRow(table, '확인 시각', data.checkedAt, '서버 UTC');
    addRow(table, '배포 단계', data.step, '서버 설정');
    addRow(table, '배포 커밋', data.deploymentCommit, 'Vercel');

    addRow(table, '판정기 규칙',
      data.policy.ruleIds.join(', '), '학생 판정기');

    addRow(table, '운영 엔진 판정',
      data.policy.engineDecisions, 'ALEPH SDP 엔진');

    addRow(table, '탐지 규칙',
      data.detection.rule, '학생 탐지 정책');

    addRow(table, '탐지 기준',
      '600초 이내 GET 120건 초과', '설정 기준');

    addRow(table, '실제 탐지 사건 수',
      data.detection.observedEvents, '엔진 사건 기록 미확인');

    addRow(table, '승인 대기 기기',
      data.revocation.pendingDevices, '본인 DB 기록');

    addRow(table, '승인 기기',
      data.revocation.approvedDevices, '본인 DB 기록');

    addRow(table, '회수된 기기',
      data.revocation.revokedDevices, '본인 DB 기록');

    addRow(table, '운영 엔진 신원 회수',
      data.revocation.engineIdentityRevocations, '엔진 기록 미확인');

    addRow(table, '비공개 백업 수',
      data.recovery.backupCount, '본인 DB 기록');

    addRow(table, '백업 버전',
      data.recovery.backupVersion, '백업 생성 시각');

    addRow(table, '검증된 복구 기록',
      data.recovery.verifiedRecoveryCount, '복구 감사 기록');

    addRow(table, '최근 검증 복구',
      data.recovery.lastRecoveryAt, '복구 감사 기록');

    addRow(table, '현재 백업 무결성',
      '미실행', '별도 해시 검증 필요');

    addRow(table, '공식 41종 공격',
      '미확인', '심판 결과 미연결');

    status.textContent = '서버 응답 확인 완료';

  } catch {
    if (current !== generation) return;

    table.replaceChildren();
    status.textContent = '조회 실패 또는 기기 검증 실패';
  }
}

document.querySelector('#operations-refresh')
  .addEventListener('click', refreshOperations);

window.addEventListener('offline', hideOperations);
window.addEventListener('pagehide', hideOperations);
