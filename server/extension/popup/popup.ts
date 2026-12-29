import { normalizePreferredSource } from '../shared/preferences.ts';

document.addEventListener('DOMContentLoaded', () => {
  const serverInput = document.getElementById('serverUrl') as HTMLInputElement;
  const keyInput = document.getElementById('apiKey') as HTMLInputElement;
  const preferredSourceSelect = document.getElementById('preferredSource') as HTMLSelectElement;
  const statusBadge = document.getElementById('server-status') as HTMLElement;
  const statusMsg = document.getElementById('status-msg') as HTMLElement;
  const yandexStatus = document.getElementById('yandex-status') as HTMLElement;
  const yandexMsg = document.getElementById('yandex-msg') as HTMLElement;
  const authYandexBtn = document.getElementById('auth-yandex-btn') as HTMLButtonElement;
  const saveBtn = document.getElementById('save-btn') as HTMLButtonElement;
  const captureBtn = document.getElementById('capture-btn') as HTMLButtonElement;

  chrome.storage.local.get(['serverUrl', 'apiKey', 'preferredSource'], (res: any) => {
    if (res.serverUrl) serverInput.value = res.serverUrl;
    if (res.apiKey) keyInput.value = res.apiKey;
    preferredSourceSelect.value = normalizePreferredSource(res.preferredSource);
    testConnection();
    checkYandexAuth();
  });

  function checkYandexAuth() {
    chrome.runtime.sendMessage({ type: 'CHECK_YANDEX_AUTH' }, (res: any) => {
      if (res && res.isAuthorized) {
        yandexStatus.textContent = 'Full tracks · 320 kbps';
        yandexStatus.className = 'badge badge-ok';
        authYandexBtn.textContent = '🔄 Refresh Yandex sign-in';
        authYandexBtn.style.background = '#059669';
      } else {
        yandexStatus.textContent = 'Sign-in required';
        yandexStatus.className = 'badge badge-err';
        authYandexBtn.textContent = '🔑 Sign in to Yandex';
        authYandexBtn.style.background = '#e11d48';
      }
    });
  }

  authYandexBtn.addEventListener('click', () => {
    yandexMsg.textContent = 'Connecting to Yandex...';
    yandexMsg.style.color = '#38bdf8';
    authYandexBtn.disabled = true;

    chrome.runtime.sendMessage({ type: 'AUTH_YANDEX_1CLICK' }, (res: any) => {
      authYandexBtn.disabled = false;
      if (res && res.success) {
        yandexMsg.textContent = '✅ Signed in. Full tracks at 320 kbps are available.';
        yandexMsg.style.color = '#34d399';
        checkYandexAuth();
        setTimeout(() => { yandexMsg.textContent = ''; }, 4000);
      } else {
        yandexMsg.textContent = '❌ ' + ((res && res.error) || 'Sign in to Yandex in your browser.');
        yandexMsg.style.color = '#f87171';
      }
    });
  });

  saveBtn.addEventListener('click', () => {
    const serverUrl = serverInput.value.trim();
    const apiKey = keyInput.value.trim();
    const preferredSource = normalizePreferredSource(preferredSourceSelect.value);
    chrome.storage.local.set({ serverUrl, apiKey, preferredSource }, () => {
      statusMsg.textContent = 'Settings saved.';
      statusMsg.style.color = '#34d399';
      testConnection();
      setTimeout(() => statusMsg.textContent = '', 2500);
    });
  });

  function testConnection() {
    chrome.runtime.sendMessage({ type: 'CHECK_SERVER_STATUS' }, (res: any) => {
      if (res && res.success) {
        statusBadge.textContent = 'Connected';
        statusBadge.className = 'badge badge-ok';
      } else {
        statusBadge.textContent = 'Unavailable';
        statusBadge.className = 'badge badge-err';
      }
    });
  }

  captureBtn.addEventListener('click', () => {
    statusMsg.textContent = 'Checking active tab...';
    statusMsg.style.color = '#38bdf8';
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs: any[]) => {
      if (!tabs[0]?.id) return;
      chrome.tabs.sendMessage(tabs[0].id, { action: 'TRIGGER_CAPTURE' }, (res: any) => {
        if (chrome.runtime.lastError) {
          statusMsg.textContent = 'Use the “Save to AuraCloud” button on the page.';
          statusMsg.style.color = '#f87171';
        } else {
          statusMsg.textContent = 'Track capture started...';
          statusMsg.style.color = '#34d399';
        }
      });
    });
  });
});
