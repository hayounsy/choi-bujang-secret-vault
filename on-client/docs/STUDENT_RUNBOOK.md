# saver 보안 Agent 학생 실행 설명서

## 1. 프로젝트 목적

saver는 ZTNA와 XDR 기반 보안 Agent 학습 앱이다.
사용자가 자신의 로그인, 기기, 세션, 업무 앱 접근 판정,
접속 기록, 저장된 XDR 경보 및 보안 상태를 확인하도록 지원한다.

AI 사건 설명은 참고 정보이며 보안 조치를 자동 실행하지 않는다.

## 2. 지원 및 확인 환경

| 항목 | 버전 및 환경 |
|---|---|
| 운영체제 | Windows, PowerShell |
| Node.js | 24.19.0 |
| Git | 2.56.1.windows.2 |
| 제공 시작 틀 | alekov-client-starter 0.2.22 |
| 패키지 형식 | ES Module |
| 기본 실행 주소 | http://127.0.0.1:5189/ |

제공 실행 도구는 Node.js 22~24 범위를 지원하며,
이 프로젝트에서는 24.19.0으로 실제 기동을 확인했다.
Node.js 26은 실행 도구에서 지원하지 않는 버전으로 안내됐다.

on-client에는 외부 npm 의존성이 없으며 별도의 package-lock.json이 없다.
저장소 최상위 package-lock.json과 on-client 앱을 혼동하지 않는다.
다른 운영체제에서의 실행과 설치형 패키지 재현은 미확인이다.

## 3. 프로젝트 구조

```text
choi-bujang-secret-vault/
  README.md
  package-lock.json
  src/
  api/
  xdr/
  on-client/
    package.json
    README.md
    docs/
      STUDENT_RUNBOOK.md
      STUDENT_LAUNCH_GUIDE.md
      IMPLEMENTATION_CONTRACT.md
      AI_SETUP_GUIDE.md
      SDP_HOST_CONNECTION.md
      CONNECTION_TROUBLESHOOT.md
    public/
      index.html
      app.js
      style.css
      vulnerabilities-view.mjs
    student/
      extension.mjs
      engine-adapter.mjs
    src/
      server.mjs
      engine.mjs
      engine/
      connection/
      ai/
      actions/
      vulnerabilities/
    tools/
      start-alekov.ps1
      package-app.mjs
    vendor/
      clco-http.mjs
```

기존 1~12단계 자료실과 XDR 모듈은 보존한다.

## 4. 설치 및 실행

필요 프로그램은 Git, Node.js 24.19.0, PowerShell,
웹 브라우저이다. VS Code는 편집에 사용한다.

저장소를 새로 받는 경우:

```powershell
git clone https://github.com/hayounsy/choi-bujang-secret-vault.git
cd choi-bujang-secret-vault\on-client
node -v
```

기존 프로젝트에서는 VS Code로 저장소를 열고
PowerShell 터미널에서 on-client 폴더로 이동한다.

```powershell
Set-Location "$HOME\choi-bujang-secret-vault\on-client"
node -v
```

Node.js 24.19.0이 확인되면 다음을 실행한다.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-alekov.ps1
```

정상 기동 신호:
- 케셰브가 켜졌습니다.
- 서버가 응답한 것만 확인했습니다.

새 PowerShell 창에서 브라우저를 연다.

```powershell
Start-Process "http://127.0.0.1:5189/"
```

기본 실행은 원천 시스템 연결 성공을 보장하지 않는다.

### 예제 모드

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-alekov.ps1 -Demo
```

예제 데이터는 실제 운영 계정 및 보안 판정이 아니다.

### 문법 검사

on-client 폴더에서 실행한다.

```powershell
npm.cmd run check
```

또는 다음 명령으로 동일 파일의 문법을 검사한다.

```powershell
node --check student/extension.mjs
```

문법 검사만으로 실제 서비스 연결을 확인할 수 없다.

### 종료 및 재실행

서버를 실행한 터미널에서 Ctrl+C를 누른다.
종료 후 동일한 폴더에서 실행 명령을 다시 사용한다.
서버 종료를 위해 DB나 프로젝트 파일을 삭제하지 않는다.

## 5. 시스템 구성도

```mermaid
flowchart TD
    B["사용자 브라우저<br/>127.0.0.1:5189"]
    UI["제공 UI<br/>public/app.js"]
    ST["학생 구현<br/>student/extension.mjs"]
    S["로컬 앱 서버<br/>src/server.mjs"]
    E["서버 연결 계층<br/>src/engine.mjs · src/engine/"]
    O["기존 SDP 접근 제어 및 저장된 XDR 경보"]
    A["AI 연결 계층<br/>src/ai/service.mjs"]
    G["수업용 AI 게이트웨이"]
    V["패키지 조회<br/>src/vulnerabilities/"]
    OSV["OSV 공개 취약점 데이터베이스"]
    ACT["조치 서비스<br/>src/actions/service.mjs"]

    B --> UI
    UI -->|현재 자료의 스냅샷 전달| ST
    UI -->|로컬 API 요청| S
    S --> E
    E -. 연결 준비 및 권한 확인 필요 .-> O
    S --> A
    A -. 계정 및 앱 권한 확인 필요 .-> G
    S --> V
    V -. 승인된 공개 패키지만 조회 .-> OSV
    S --> ACT
    ACT -. 원천 집행 연결 미확인 .-> O
```

브라우저는 로컬 앱 서버에 접근한다.
제공 UI가 API 응답을 확인하여 학생 함수에 전달한다.
학생 함수는 현재 자료를 화면에 표시하며 원천 시스템에 직접
인증 요청, AI 요청, 보안 조치를 보내지 않는다.

실선은 제공 코드의 구성 관계이며 점선은 외부 연결이나
운영 권한이 필요한 관계이다. 외부 연결 성공을 뜻하지 않는다.

## 6. 제공 코드와 학생 구현 범위

| 구분 | 파일 및 책임 |
|---|---|
| 학생 구현 | student/extension.mjs |
| 제공 UI | public/app.js, index.html, style.css |
| 로컬 API | src/server.mjs |
| 원천 연결 | src/engine.mjs, src/engine/ |
| 계정 및 AI 연결 | src/connection/, src/ai/ |
| 조치 요청 처리 | src/actions/ |
| 취약점 조회 | src/vulnerabilities/ |
| 실행 도구 | tools/start-alekov.ps1 |

| 단계 | 학생 함수 | 구현 목적 |
|---|---|---|
| 13 | renderIdentity | 사용자, 기기, 세션 상태 |
| 14 | renderDecision | 접근 판정, 이유, 시각 |
| 15 | renderEvents | 기록 최신순, 필터, 상세 |
| 16 | renderStatus | 알림, 오류, 진단 정보 복사 |
| 17 | renderAiConnection | AI 연결 점검과 오류 안내 |
| 18 | renderExplanation | 근거 기반 AI 사건 설명 |
| 19 | renderAction | 준비, 전달, ACK, 효과 확인 구분 |
| 20 | renderVulnerabilities | 정확한 설치 버전과 OSV 결과 |

## 7. 장애 대응

| 상황 | 확인 및 복구 방법 |
|---|---|
| Node.js 지원 버전 오류 | node -v 확인 후 Node.js 24.19.0 사용 |
| 포트 5189 사용 중 | 기존 프로그램을 강제 종료하지 않고 -Port 5190 옵션 사용 |
| QUERY_REJECTED | 브라우저 주소를 확인하고 루트 주소를 직접 연다 |
| 연결 없음 | 계정 연결과 제공 연결 어댑터 상태 확인 |
| ON_AI_LOGIN_REQUIRED | 포털 계정 연결 확인 |
| ON_AI_LOGIN_EXPIRED | 다시 로그인하고 계정 연결 |
| ON_AI_PROVISIONING_PENDING | 담당자에게 앱 권한 발급 상태 확인 |
| WB_CLCO_ACCESS_BLOCKED | 담당자에게 이용 제한 확인 |
| WB_CLCO_LIMIT_REACHED | 담당자에게 이용 한도 확인 |
| WB_CLCO_TIMEOUT | 잠시 뒤 사용자가 직접 다시 점검 |
| ON_AI_MODEL_LIST_EMPTY | 담당자에게 모델 허용 설정 확인 |
| OSV not_configured | 운영자의 조회 대상 프로젝트 설정 확인 |
| OSV partial | 이미 확인한 ID를 보존하고 일부 실패를 표시 |
| 조치 pending | ACK를 실제 효과 확인으로 해석하지 않음 |
| 조치 unknown | 제공 화면의 연동 시스템 결과만 재조회 |

자동 재요청, 인증 우회, 임의 모델 변경은 하지 않는다.
비밀 설정값은 문서와 Git에 넣지 않는다.

## 8. 확인 결과 및 제한

| 항목 | 현재 확인 범위 |
|---|---|
| Node.js 24.19.0 기동 | 실제 로컬 실행 확인 |
| 13단계 사용자·기기·세션 | 모의 시험 및 예제 화면 확인 |
| 13단계 연결 실패 안내 | 실제 연결 없음 화면 확인 |
| 14단계 접근 판정 | 모의 시험 및 예제 허용 화면 확인 |
| 15~20단계 구현 | 학생 함수의 존재 및 저장 이력 확인 |
| 실제 운영 사용자 정보 | 미확인 |
| 실제 AI 모델 호출과 사건 설명 | 미확인 |
| 실제 보안 조치 효과 | UNV(미확인) |
| 실제 OSV 조회 | 미확인 |
| 새 PC에서 설명서 전체 재현 | 미확인 |

최근 보안 기록은 본인의 최대 40건이다.
등록 기기는 최대 100개이며 세션은 현재 검증된 연결 한 개이다.
XDR 경보는 서버에 저장된 기록이며 화면에서 새로운 탐지를 하지 않는다.
OSV 조회 결과는 패키지나 앱 전체의 안전을 보장하지 않는다.
제공 코드의 학습용 판정과 실제 원천 시스템의 성공을 구분한다.

## 9. 참고 문서

- [제공 실행 안내](STUDENT_LAUNCH_GUIDE.md)
- [구현 계약](IMPLEMENTATION_CONTRACT.md)
- [계정 및 AI 연결](AI_SETUP_GUIDE.md)
- [SDP 연결 안내](SDP_HOST_CONNECTION.md)
- [연결 장애 대응](CONNECTION_TROUBLESHOOT.md)
- [설치형 앱 패키징](PACKAGE_APP.md)
- [OSV](https://osv.dev/)