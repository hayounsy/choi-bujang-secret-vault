const installButton = document.querySelector('#install-btn');
const networkStatus = document.querySelector('#network-status');
const deviceStatus = document.querySelector('#device-status');

let installPrompt = null;

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
  installButton.hidden = false;
});

installButton.addEventListener('click', async () => {
  if (!installPrompt) return;

  try {
    await installPrompt.prompt();
  } finally {
    installPrompt = null;
    installButton.hidden = true;
  }
});

window.addEventListener('appinstalled', () => {
  installButton.hidden = true;
});

function updateNetworkStatus() {
  if (navigator.onLine) {
    networkStatus.textContent =
      '온라인 · 서버 연결 가능';
  } else {
    networkStatus.textContent =
      '오프라인 · 보호 자료 접근 불가';

    document.querySelector('#notes').replaceChildren();
    document.querySelector('#notes').hidden = true;
    document.querySelector('#note-editor').hidden = true;
    document.querySelector('#note-form').reset();

    deviceStatus.textContent =
      '오프라인 · 기기 검증 불가';
  }
}

window.addEventListener('online', updateNetworkStatus);
window.addEventListener('offline', updateNetworkStatus);

updateNetworkStatus();
