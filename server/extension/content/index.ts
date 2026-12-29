import { createFloatingButton } from './floatingButton.ts';
import { injectSpotifyRowButtons } from './spotify.ts';
import { injectVkRowButtons } from './vk.ts';

// Listen to message from popup
chrome.runtime.onMessage.addListener(function (request: any, sender: any, sendResponse: (response: any) => void) {
  if (request.action === 'TRIGGER_CAPTURE') {
    var pill = document.getElementById('auracloud-quick-pill');
    if (pill) pill.click();
    sendResponse({ status: 'triggered' });
  }
});

setInterval(injectSpotifyRowButtons, 2000);
setTimeout(injectSpotifyRowButtons, 1500);
setInterval(injectVkRowButtons, 2000);
setTimeout(injectVkRowButtons, 1500);
setTimeout(createFloatingButton, 1500);
