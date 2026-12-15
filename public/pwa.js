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
      'Online - server verification required.';
  } else {
    networkStatus.textContent =
      'Offline - protected data is unavailable.';

    document.querySelector('#notes').replaceChildren();
    document.querySelector('#notes').hidden = true;
    document.querySelector('#note-editor').hidden = true;
    document.querySelector('#note-form').reset();

    deviceStatus.textContent =
      'Offline - device verification unavailable.';
  }
}

window.addEventListener('online', updateNetworkStatus);
window.addEventListener('offline', updateNetworkStatus);

updateNetworkStatus();
