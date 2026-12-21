// 이 파일은 학생이 같은 프로젝트에서 이어서 구현합니다.
// 제공 UI를 받은 것만으로 단계 완료를 인정하지 않습니다.
export function createStudentView() {
  return {
    renderIdentity({ me, devices, sessions }) {
      const root = document.createElement('section');

      const deviceStates = {
        compliant: '보안 기준 충족',
        noncompliant: '보안 기준 미충족',
        unknown: '확인 불가'
      };

      const sessionStates = {
        active: '활성',
        expired: '만료',
        revoked: '철회됨',
        unknown: '확인 불가'
      };

      const modeLabels = {
        demo: '예제 자료',
        disconnected: '연결 없음',
        unknown: '확인 불가'
      };

      function add(parent, tag, text) {
        const node = document.createElement(tag);
        node.textContent = text;
        parent.appendChild(node);
        return node;
      }

      function value(input) {
        return typeof input === 'string' && input.trim()
          ? input
          : '확인 불가';
      }

      function stateName(labels, status) {
        return Object.hasOwn(labels, status)
          ? labels[status]
          : '확인 불가';
      }

      function renderResource(title, resource, renderData) {
        const section = document.createElement('section');
        root.appendChild(section);

        add(section, 'h3', title);

        if (Object.hasOwn(modeLabels, resource?.mode)) {
          add(section, 'p', modeLabels[resource.mode]);
        }

        if (resource?.status === 'loading') {
          add(section, 'p', '불러오는 중');
          return;
        }

        if (resource?.status === 'error') {
          add(
            section,
            'p',
            '연결 실패: ' + value(resource.error?.message)
          );
          return;
        }

        if (resource?.status !== 'ok') {
          add(section, 'p', '확인 불가');
          return;
        }

        renderData(section, resource.data);
      }

      renderResource('현재 로그인 정보', me, (section, data) => {
        const user = data?.user;
        const device = data?.device;
        const session = data?.session;

        add(section, 'p', '사용자 이름: ' + value(user?.label));
        add(section, 'p', '사용자 ID: ' + value(user?.id));

        add(section, 'p', '현재 기기: ' + value(device?.label));
        add(section, 'p', '기기 ID: ' + value(device?.id));
        add(section, 'p', '기기 상태: ' +
          stateName(deviceStates, device?.status));

        add(section, 'p', '세션 ID: ' + value(session?.id));
        add(section, 'p', '세션 상태: ' +
          stateName(sessionStates, session?.status));
      });

      renderResource('등록된 기기', devices, (section, data) => {
        if (!Array.isArray(data)) {
          add(section, 'p', '기기 정보 확인 불가');
          return;
        }

        if (data.length === 0) {
          add(section, 'p', '등록된 기기 없음');
          return;
        }

        const list = document.createElement('ul');
        section.appendChild(list);

        for (const device of data) {
          add(list, 'li',
            value(device?.label) +
            ' / ID: ' + value(device?.id) +
            ' / 상태: ' + stateName(deviceStates, device?.status)
          );
        }
      });

      renderResource('로그인 세션', sessions, (section, data) => {
        if (!Array.isArray(data)) {
          add(section, 'p', '세션 정보 확인 불가');
          return;
        }

        if (data.length === 0) {
          add(section, 'p', '세션 없음');
          return;
        }

        const list = document.createElement('ul');
        section.appendChild(list);

        for (const session of data) {
          add(list, 'li',
            '세션 ID: ' + value(session?.id) +
            ' / 상태: ' + stateName(sessionStates, session?.status)
          );
        }
      });

      return root;
    },
    renderDecision({ status, mode, data, error, appId }) {
      const root = document.createElement('section');

      function add(text) {
        const p = document.createElement('p');
        p.textContent = text;
        root.appendChild(p);
      }

      function value(input) {
        return typeof input === 'string' && input.trim()
          ? input
          : '확인 불가';
      }

      const modeLabels = {
        demo: '예제 자료',
        disconnected: '연결 없음',
        unknown: '확인 불가'
      };

      if (Object.hasOwn(modeLabels, mode)) {
        add(modeLabels[mode]);
      }

      if (status === 'idle') {
        add('업무 앱을 골라 접속을 요청하세요.');
        return root;
      }

      if (status === 'loading') {
        add('업무 앱 ID: ' + value(appId));
        add('판정 확인 중');
        return root;
      }

      if (status === 'error') {
        add('업무 앱 ID: ' + value(appId));
        add('요청 실패: ' + value(error?.message));
        add('접근 거부 판정이 아닙니다. 판정 결과를 확인할 수 없습니다.');
        return root;
      }

      if (status !== 'ok') {
        add('판정 확인 불가(unknown)');
        return root;
      }

      const labels = {
        allow: '접근 허용(allow)',
        deny: '접근 거부(deny)',
        challenge: '추가 확인 필요(challenge)',
        unknown: '판정 확인 불가(unknown)'
      };

      const decision = Object.hasOwn(labels, data?.decision)
        ? data.decision
        : 'unknown';

      add('업무 앱 ID: ' + value(data?.appId ?? appId));
      add('접근 판정: ' + labels[decision]);
      add('판정 이유: ' + value(data?.reason));
      add('판정 시각: ' + value(data?.checkedAt));

      if (decision === 'allow') {
        add('정책상 접근 허용이며 실제 앱 접속 성공을 보장하지 않습니다.');
      }

      if (decision === 'challenge') {
        add('추가 인증 또는 확인이 필요합니다. 이 앱은 해당 절차를 대신 수행하지 않습니다.');
      }

      return root;
    },
    renderEvents() { return '학생 구현 대기: 본인 접속·XDR 기록을 연결하세요.'; },
    renderStatus() { return '학생 구현 대기: 기기·세션·알림과 연결 점검 상태를 구분하세요.'; },
    renderVulnerabilities() { return '학생 구현 대기: 정확한 설치 버전·OSV 출처·조회 시각·부분 결과·조회 실패를 구분하세요.'; },
    renderAiConnection() { return '학생 구현 대기: 모델 응답 점검과 실제 사건 설명을 구분하고 AI 오류·취소·수동 복구를 안내하세요.'; },
    renderExplanation() { return '학생 구현 대기: 선택한 사건의 근거·규칙·현재 상태와 AI 설명을 연결하세요. 제안은 자동 실행하지 않습니다.'; },
    renderAction() { return '학생 구현 대기: 현재 사건·조치·실제 대상·사람 확인·ACK와 원천 효과·unknown을 구분하세요.'; },
  };
}
