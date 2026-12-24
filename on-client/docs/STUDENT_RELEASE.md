# saver 최종 릴리스 기록

## 1. 버전 및 실행 환경

- Agent: saver
- 시작 틀 버전: 0.2.22
- 릴리스 상태: 검증 중
- 저장소: https://github.com/hayounsy/choi-bujang-secret-vault
- 브랜치: main
- 재현 기준 커밋: 63ce06504a9b25a213d21ebffb883dc0c00f037b
- 환경: Windows, VS Code, PowerShell
- Node.js: 24.19.0
- Git: 2.56.1.windows.2
- 복제 및 검사 시각: 2026-12-24 21:01:28 +09:00

## 2. 새 환경 재현 절차

원본 프로젝트를 보존하고 별도 폴더에서 실행한다.

    git clone https://github.com/hayounsy/choi-bujang-secret-vault.git saver-reproduce
    cd saver-reproduce
    git checkout --detach 63ce06504a9b25a213d21ebffb883dc0c00f037b
    git rev-parse HEAD
    cd on-client
    node -v
    npm.cmd run check
    powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-alekov.ps1 -Demo -Port 5190

브라우저 주소: http://127.0.0.1:5190/

on-client는 외부 npm 의존성이 없어 별도 설치가 필요하지 않다.
종료는 Ctrl+C를 사용하고 재실행은 동일한 명령을 사용한다.
실행 절차는 STUDENT_RUNBOOK.md와 함께 확인한다.

## 3. 재현 결과

| 항목 | 결과 | 근거 |
|---|---|---|
| GitHub 복제 | 확인 | Git clone 완료 |
| 동일 커밋 | 확인 | PASS: Exact commit checkout |
| Node.js | 확인 | v24.19.0 |
| 학생 코드 문법 | 확인 | npm.cmd run check |
| 학생 구현 파일 | 확인 | Test-Path True |
| 실행 설명서 | 확인 | Test-Path True |
| 실행 스크립트 | 확인 | Test-Path True |
| 복제 직후 변경 사항 | 없음 | git status --short |
| 새 환경 브라우저 실행 | 미확인 | 추가 실행 결과 필요 |
| 종료 및 재실행 | 미확인 | 추가 실행 결과 필요 |

## 4. 단계별 확인 범위

| 단계 | 구현 | 현재 커밋 확인 | 미확인 사항 |
|---|---|---|---|
| 13 | renderIdentity | 함수 존재 및 문법 | 실제 사용자 정보 |
| 14 | renderDecision | 함수 존재 및 문법 | 운영 정책 판정 |
| 15 | renderEvents | 함수 존재 및 문법 | 실제 보안 기록 |
| 16 | renderStatus | 함수 존재 및 문법 | 실제 장애 복구 |
| 17 | renderAiConnection | 함수 존재 및 문법 | 실제 AI 모델 호출 |
| 18 | renderExplanation | 함수 존재 및 문법 | 실제 AI 사건 설명 |
| 19 | renderAction | 함수 존재 및 문법 | 실제 집행 효과 UNV |
| 20 | renderVulnerabilities | 함수 존재 및 문법 | 실제 OSV 조회 |
| 21 | STUDENT_RUNBOOK.md | 파일 존재 | 실행 절차 전체 재현 |

앞 단계의 모의 시험과 예제 화면은 개발 이력으로 구분한다.
현재 커밋의 전체 기능 실행 검증으로 합산하지 않는다.

## 5. 시스템 구성 및 이동

- 학생 구현: on-client/student/extension.mjs
- 제공 UI: on-client/public/app.js
- 실행 서버: on-client/src/server.mjs
- 실행 도구: on-client/tools/start-alekov.ps1
- 런타임 계약: on-client/package.json
- 실행 설명서: on-client/docs/STUDENT_RUNBOOK.md

상위 프로젝트의 기존 package-lock.json과 학생 코드를 보존한다.
실행 경로는 상대경로를 사용한다.
비밀 없는 설정 견본 및 제공 문서를 활용한다.
실제 연동 설정과 이용 권한은 담당자 안내에 따른다.
기존 인증 파일을 새 환경에 무작정 복사하지 않는다.

## 6. 데이터 보존 및 복원 계획

1. Git 상태와 변경 내용을 확인한다.
2. 학생 코드와 문서를 커밋한다.
3. Git 기록을 별도 위치에 백업한다.
4. 커밋되지 않은 학생 데이터 및 XDR 결과는 별도로 백업한다.
5. 인증 정보와 비밀 설정은 공개 저장소에 포함하지 않는다.
6. 복원은 원본이 아닌 별도 폴더에서 수행한다.
7. 복원 후 커밋 일치와 실행 상태를 확인한다.

Git 기록 백업 예시:

    git bundle create ../saver-history.bundle --all
    git bundle verify ../saver-history.bundle

복원 예시:

    git clone ../saver-history.bundle ../saver-restored

Git bundle은 커밋되지 않은 파일 및 외부 DB를 보존하지 않는다.
외부 DB 자료는 담당자의 백업 및 복원 정책에 따른다.
이 내용은 보존 계획이며 실제 복원 수행 결과는 미확인이다.

## 7. 지원 범위와 미해결 사항

- 예제 모드는 실제 운영 연결이 아니다.
- AI 연결 점검과 실제 모델 호출을 구분한다.
- ACK와 실제 보안 조치 효과를 구분한다.
- 실제 보안 조치 집행 연동은 준비되지 않았다.
- OSV 조회는 전체 시스템의 안전을 보장하지 않는다.
- 다른 물리적 PC와 운영체제에서의 실행은 미확인이다.
- AI 원문 검토는 실제 실행 성공의 증명이 아니다.
- 정식 운영 인증이나 v1.0 인증을 주장하지 않는다.

## 8. 최종 제출본 일관성

재현 기준 커밋 이후 README와 릴리스 기록만 변경한다.
최종 커밋에서 실행 코드, 설정 및 의존성 변경 여부를 확인한다.
실행 코드가 변경되면 새로운 커밋으로 재현 검증을 다시 수행한다.