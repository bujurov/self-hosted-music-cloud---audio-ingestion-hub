import { checkHealth } from './health.ts';
import { handleIngest } from './ingest.ts';
import { getYandexToken } from './providers/yandex.ts';

// Listen to ingestion requests and auth commands from Content Script or Popup
export function registerMessageHandlers(): void {
  chrome.runtime.onMessage.addListener((message: any, sender: any, sendResponse: (response: any) => void) => {
    if (message.type === 'INGEST_TRACK') {
      handleIngest(message.payload)
        .then((data) => sendResponse({ success: true, data }))
        .catch((err: any) => sendResponse({ success: false, error: err.message }));
      return true; // Keep channel open for async response
    }

    if (message.type === 'CHECK_SERVER_STATUS') {
      checkHealth()
        .then((data) => sendResponse({ success: true, data }))
        .catch((err: any) => sendResponse({ success: false, error: err.message }));
      return true;
    }

    if (message.type === 'CHECK_YANDEX_AUTH') {
      chrome.storage.local.get(['yandex_token'], (res: any) => {
        const isAuth = Boolean(res.yandex_token);
        sendResponse({
          isAuthorized: isAuth,
          tokenPreview: isAuth ? (res.yandex_token.substring(0, 10) + '...') : null,
        });
      });
      return true;
    }

    if (message.type === 'AUTH_YANDEX_1CLICK') {
      getYandexToken(true)
        .then((token) => {
          if (token) {
            sendResponse({ success: true, token });
          } else {
            sendResponse({
              success: false,
              error: 'Could not get a token. Make sure you are signed in to Yandex in this browser.',
            });
          }
        })
        .catch((err: any) => {
          sendResponse({ success: false, error: err.message });
        });
      return true;
    }

    if (message.type === 'SET_YANDEX_TOKEN') {
      const raw = (message.token || '').trim();
      if (raw) {
        chrome.storage.local.set({ yandex_token: raw }, () => {
          sendResponse({ success: true });
        });
      } else {
        chrome.storage.local.remove(['yandex_token'], () => {
          sendResponse({ success: true, cleared: true });
        });
      }
      return true;
    }
  });
}
