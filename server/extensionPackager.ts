import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import JSZip from 'jszip';

export function generateExtensionFiles(serverUrl: string = '', defaultApiKey: string = '') {
  const iconsDir = join(process.cwd(), process.env.NODE_ENV === 'production' ? 'dist' : 'public', 'icons');
  const icon = { 128: 'AuraCloud-128.png' };
  const hostPermissions = [
    '*://*.music.yandex.ru/*',
    '*://*.music.yandex.net/*',
    '*://*.api.music.yandex.net/*',
    '*://*.api.music.yandex.ru/*',
    '*://*.yandex.ru/*',
    '*://*.yandex.net/*',
    '*://oauth.yandex.ru/*',
    '*://passport.yandex.ru/*',
    '*://*.mds.yandex.net/*',
    '*://*.storage.yandex.net/*',
    '*://*.storage.mds.yandex.net/*',
    '*://*.vk.com/*',
    '*://*.vk.ru/*',
    '*://*.userapi.com/*',
    '*://*.vk-cdn.net/*',
    '*://*.vkuseraudio.net/*',
    '*://*.vkuseraudio.com/*',
    '*://*.spotify.com/*',
    '*://*.scdn.co/*',
    '*://*.spotifydown.com/*',
    '*://*.spotidownloader.com/*',
    '*://*.fabdl.com/*',
    '*://music.youtube.com/*',
    '*://*.youtube.com/*',
    '*://*.googlevideo.com/*',
    '*://*.ytimg.com/*',
    '*://soundcloud.com/*',
    '*://*.soundcloud.com/*',
    '*://*.soundcloud.cloud/*',
    '*://*.sndcdn.com/*',
  ];
  if (serverUrl) {
    try {
      const parsedServerUrl = new URL(serverUrl);
      const serverOriginPattern = `${parsedServerUrl.protocol}//${parsedServerUrl.hostname}/*`;
      if (!hostPermissions.includes(serverOriginPattern)) {
        hostPermissions.push(serverOriginPattern);
      }
    } catch (err) {
      // Ignore malformed server URLs; the default site permissions still apply.
    }
  }
  const manifest = {
    icons: icon,
    web_accessible_resources: [{
      resources: ['AuraCloud.svg'],
      matches: ['<all_urls>'],
    }],
    manifest_version: 3,
    name: 'AuraCloud Music Ingestion Hub',
    version: '1.4.0',
    description: 'Direct lossless & 320kbps MP3 audio capture from Yandex Music, VK, Spotify Web, and YouTube Music directly into your self-hosted AuraCloud library.',
    permissions: [
      'activeTab',
      'storage',
      'scripting',
      'cookies',
      'tabs',
      'declarativeNetRequestWithHostAccess',
    ],
    host_permissions: hostPermissions,
    action: {
      default_icon: icon,
      default_popup: 'popup.html',
      default_title: 'AuraCloud Music Ingester',
    },
    background: {
      service_worker: 'background.js',
    },
    content_scripts: [
      {
        matches: [
          '*://*.music.yandex.ru/*',
          '*://*.yandex.ru/music/*',
          '*://*.vk.com/*',
          '*://*.vk.ru/*',
          '*://*.spotify.com/*',
          '*://music.youtube.com/*',
        ],
        js: ['bridge.js'],
        world: 'MAIN',
        run_at: 'document_start',
      },
      {
        matches: [
          '*://*.music.yandex.ru/*',
          '*://*.yandex.ru/music/*',
          '*://*.vk.com/*',
          '*://*.vk.ru/*',
          '*://*.spotify.com/*',
          '*://music.youtube.com/*',
        ],
        js: ['content.js'],
        css: ['content.css'],
        run_at: 'document_idle',
      },
    ],
  };

  const bridgeJs = `// AuraCloud Page World Bridge (Runs in MAIN world with direct access to window.externalAPI & window.ap)
(function() {
  var hostname = window.location.hostname;
  var canInspectAudioElement = hostname.includes('yandex.') || hostname.includes('vk.');

  // Hook HTMLAudioElement.prototype.play to capture direct streams
  try {
    if (canInspectAudioElement) {
      var origPlay = HTMLAudioElement.prototype.play;
      HTMLAudioElement.prototype.play = function() {
        var s = this.currentSrc || this.src;
        if (s && s.startsWith('http')) {
          window.__auracloud_last_audio_src = s;
          if (this.duration && !isNaN(this.duration)) {
            window.__auracloud_last_audio_duration = Math.round(this.duration);
          }
        }
        setTimeout(syncVkTrack, 80);
        return origPlay.apply(this, arguments);
      };
    }
  } catch (e) {}

  function syncYandexTrack() {
    try {
      if (typeof window.externalAPI !== 'undefined' && typeof window.externalAPI.getCurrentTrack === 'function') {
        var cur = window.externalAPI.getCurrentTrack();
        if (cur && (cur.id || cur.title)) {
          var payload = {
            id: cur.id ? String(cur.id) : '',
            title: cur.title || '',
            artist: (cur.artists && cur.artists.length) ? cur.artists.map(function(a) { return a.name; }).join(', ') : '',
            album: cur.album ? cur.album.title : '',
            coverUrl: (cur.album && cur.album.cover) ? 'https://' + cur.album.cover.replace('%%', '400x400') : '',
            duration: cur.duration ? Math.round(cur.duration) : 0,
          };
          document.documentElement.setAttribute('data-auracloud-yandex-track', JSON.stringify(payload));
        }
      }
    } catch (e) {}
  }

  function syncVkTrack() {
    try {
      if (!window.location.hostname.includes('vk.')) return;
      var vkData = null;

      // 1. Inspect window.ap (VK Audio Player)
      if (typeof window.ap !== 'undefined') {
        var a = null;
        if (typeof window.ap.getCurrentAudio === 'function') {
          a = window.ap.getCurrentAudio();
        } else if (window.ap._currentAudio) {
          a = window.ap._currentAudio;
        }

        if (a) {
          if (Array.isArray(a)) {
            var isSnip = (a[2] || '').includes('snippet') || (a[2] || '').includes('preview');
            vkData = {
              id: a[0] ? String(a[0]) : '',
              ownerId: a[1] ? String(a[1]) : '',
              url: isSnip ? '' : (a[2] || ''),
              title: a[3] || '',
              artist: a[4] || '',
              duration: a[5] ? Number(a[5]) : 0,
              coverUrl: a[14] || '',
              isSnippet: isSnip
            };
          } else if (typeof a === 'object') {
            var isObjSnip = (a.url || '').includes('snippet') || (a.url || '').includes('preview');
            vkData = {
              id: a.id ? String(a.id) : '',
              ownerId: a.ownerId ? String(a.ownerId) : '',
              url: isObjSnip ? '' : (a.url || ''),
              title: a.title || '',
              artist: a.performer || a.artist || '',
              duration: a.duration ? Number(a.duration) : 0,
              coverUrl: a.coverUrl_p || a.coverUrl_s || a.coverUrl || '',
              isSnippet: isObjSnip
            };
          }

          // If current stream is a snippet or missing, try reloading full audio via native VK AJAX
          if (window.ajax && vkData && vkData.id && vkData.ownerId && (!vkData.url || vkData.isSnippet)) {
            try {
              window.ajax.post('al_audio.php', {
                act: 'reload_audio',
                ids: vkData.ownerId + '_' + vkData.id
              }, {
                onDone: function(data) {
                  if (data && Array.isArray(data) && data[0]) {
                    var rTrk = Array.isArray(data[0]) ? data[0] : (data[0][0] || null);
                    if (rTrk && rTrk[2] && rTrk[2].startsWith('http') && !rTrk[2].includes('snippet')) {
                      vkData.url = rTrk[2];
                      vkData.streamUrl = rTrk[2];
                      if (rTrk[5] && Number(rTrk[5]) > 35) vkData.duration = Number(rTrk[5]);
                      document.documentElement.setAttribute('data-auracloud-vk-track', JSON.stringify(vkData));
                    }
                  }
                }
              });
            } catch(e) {}
          }
        }

        if (window.ap._impl && window.ap._impl._currentAudioEl) {
          var aEl = window.ap._impl._currentAudioEl;
          var aSrc = aEl.currentSrc || aEl.src;
          if (aSrc && aSrc.startsWith('http')) {
            var isElSnippet = aSrc.includes('snippet') || aSrc.includes('preview') || (aEl.duration && aEl.duration <= 35);
            if (!vkData) vkData = {};
            if (!isElSnippet && aEl.duration && aEl.duration > 35) {
              vkData.streamUrl = aSrc;
              if (!vkData.duration || vkData.duration <= 30) {
                vkData.duration = Math.round(aEl.duration);
              }
            }
          }
        }
      }

      // 2. Intercepted audio stream
      if (window.__auracloud_last_audio_src) {
        var isLastSnippet = window.__auracloud_last_audio_src.includes('snippet') ||
                            window.__auracloud_last_audio_src.includes('preview') ||
                            (window.__auracloud_last_audio_duration && window.__auracloud_last_audio_duration <= 35);
        if (!isLastSnippet && window.__auracloud_last_audio_duration && window.__auracloud_last_audio_duration > 35) {
          if (!vkData) vkData = {};
          if (!vkData.streamUrl || !vkData.streamUrl.startsWith('http')) {
            vkData.streamUrl = window.__auracloud_last_audio_src;
          }
          if (!vkData.duration || vkData.duration <= 30) {
            vkData.duration = window.__auracloud_last_audio_duration;
          }
        }
      }

      if (vkData && (vkData.title || vkData.streamUrl || vkData.url)) {
        document.documentElement.setAttribute('data-auracloud-vk-track', JSON.stringify(vkData));
      }
    } catch (e) {}
  }

  try {
    if (typeof window.externalAPI !== 'undefined') {
      window.externalAPI.on(window.externalAPI.EVENT_TRACK, syncYandexTrack);
      window.externalAPI.on(window.externalAPI.EVENT_STATE, syncYandexTrack);
    }
  } catch (e) {}

  setInterval(function() {
    syncYandexTrack();
    syncVkTrack();
  }, 1000);

  syncYandexTrack();
  syncVkTrack();

  window.addEventListener('AURACLOUD_FORCE_SYNC', function() {
    syncYandexTrack();
    syncVkTrack();
  });
})();
`;

  const backgroundJs = `// AuraCloud Audio Hub Background Service Worker (Manifest V3)
// High-Quality Lossless & 320kbps MP3 Downloader Engine

let serverConfig = {
  serverUrl: '${serverUrl}',
  apiKey: '${defaultApiKey}'
};

chrome.storage.local.get(['serverUrl', 'apiKey'], (res) => {
  if (res.serverUrl) serverConfig.serverUrl = res.serverUrl;
  if (res.apiKey) serverConfig.apiKey = res.apiKey;
});

chrome.storage.onChanged.addListener((changes) => {
  if (changes.serverUrl) serverConfig.serverUrl = changes.serverUrl.newValue;
  if (changes.apiKey) serverConfig.apiKey = changes.apiKey.newValue;
});

// Standalone RFC 1321 MD5 hash algorithm implementation
function md5(str) {
  function rotateLeft(lValue, iShiftBits) {
    return (lValue << iShiftBits) | (lValue >>> (32 - iShiftBits));
  }
  function addUnsigned(lX, lY) {
    var lX4 = lX & 0x40000000, lY4 = lY & 0x40000000;
    var lX8 = lX & 0x80000000, lY8 = lY & 0x80000000;
    var lResult = (lX & 0x3FFFFFFF) + (lY & 0x3FFFFFFF);
    if (lX4 & lY4) return lResult ^ 0x80000000 ^ lX8 ^ lY8;
    if (lX4 | lY4) {
      if (lResult & 0x40000000) return lResult ^ 0xC0000000 ^ lX8 ^ lY8;
      else return lResult ^ 0x40000000 ^ lX8 ^ lY8;
    } else {
      return lResult ^ lX8 ^ lY8;
    }
  }
  function F(x, y, z) { return (x & y) | ((~x) & z); }
  function G(x, y, z) { return (x & z) | (y & (~z)); }
  function H(x, y, z) { return x ^ y ^ z; }
  function I(x, y, z) { return y ^ (x | (~z)); }
  function FF(a, b, c, d, x, s, ac) {
    a = addUnsigned(a, addUnsigned(addUnsigned(F(b, c, d), x), ac));
    return addUnsigned(rotateLeft(a, s), b);
  }
  function GG(a, b, c, d, x, s, ac) {
    a = addUnsigned(a, addUnsigned(addUnsigned(G(b, c, d), x), ac));
    return addUnsigned(rotateLeft(a, s), b);
  }
  function HH(a, b, c, d, x, s, ac) {
    a = addUnsigned(a, addUnsigned(addUnsigned(H(b, c, d), x), ac));
    return addUnsigned(rotateLeft(a, s), b);
  }
  function II(a, b, c, d, x, s, ac) {
    a = addUnsigned(a, addUnsigned(addUnsigned(I(b, c, d), x), ac));
    return addUnsigned(rotateLeft(a, s), b);
  }
  function convertToWordArray(string) {
    var lWordCount;
    var lMessageLength = string.length;
    var lNumberOfWords_temp1 = lMessageLength + 8;
    var lNumberOfWords_temp2 = (lNumberOfWords_temp1 - (lNumberOfWords_temp1 % 64)) / 64;
    var lNumberOfWords = (lNumberOfWords_temp2 + 1) * 16;
    var lWordArray = Array(lNumberOfWords - 1);
    var lBytePosition = 0;
    var lByteCount = 0;
    while (lByteCount < lMessageLength) {
      lWordCount = (lByteCount - (lByteCount % 4)) / 4;
      lBytePosition = (lByteCount % 4) * 8;
      lWordArray[lWordCount] = (lWordArray[lWordCount] | (string.charCodeAt(lByteCount) << lBytePosition));
      lByteCount++;
    }
    lWordCount = (lByteCount - (lByteCount % 4)) / 4;
    lBytePosition = (lByteCount % 4) * 8;
    lWordArray[lWordCount] = lWordArray[lWordCount] | (0x80 << lBytePosition);
    lWordArray[lNumberOfWords - 2] = lMessageLength << 3;
    lWordArray[lNumberOfWords - 1] = lMessageLength >>> 29;
    return lWordArray;
  }
  function wordToHex(lValue) {
    var WordToHexValue = '', WordToHexValue_temp = '', lByte, lCount;
    for (lCount = 0; lCount <= 3; lCount++) {
      lByte = (lValue >>> (lCount * 8)) & 255;
      WordToHexValue_temp = '0' + lByte.toString(16);
      WordToHexValue = WordToHexValue + WordToHexValue_temp.substr(WordToHexValue_temp.length - 2, 2);
    }
    return WordToHexValue;
  }
  var x = convertToWordArray(str);
  var a = 0x67452301, b = 0xEFCDAB89, c = 0x98BADCFE, d = 0x10325476;
  var S11 = 7, S12 = 12, S13 = 17, S14 = 22;
  var S21 = 5, S22 = 9, S23 = 14, S24 = 20;
  var S31 = 4, S32 = 11, S33 = 16, S34 = 23;
  var S41 = 6, S42 = 10, S43 = 15, S44 = 21;
  for (var k = 0; k < x.length; k += 16) {
    var AA = a, BB = b, CC = c, DD = d;
    a = FF(a, b, c, d, x[k + 0], S11, 0xD76AA478);
    d = FF(d, a, b, c, x[k + 1], S12, 0xE8C7B756);
    c = FF(c, d, a, b, x[k + 2], S13, 0x242070DB);
    b = FF(b, c, d, a, x[k + 3], S14, 0xC1BDCEEE);
    a = FF(a, b, c, d, x[k + 4], S11, 0xF57C0FAF);
    d = FF(d, a, b, c, x[k + 5], S12, 0x4787C62A);
    c = FF(c, d, a, b, x[k + 6], S13, 0xA8304613);
    b = FF(b, c, d, a, x[k + 7], S14, 0xFD469501);
    a = FF(a, b, c, d, x[k + 8], S11, 0x698098D8);
    d = FF(d, a, b, c, x[k + 9], S12, 0x8B44F7AF);
    c = FF(c, d, a, b, x[k + 10], S13, 0xFFFF5BB1);
    b = FF(b, c, d, a, x[k + 11], S14, 0x895CD7BE);
    a = FF(a, b, c, d, x[k + 12], S11, 0x6B901122);
    d = FF(d, a, b, c, x[k + 13], S12, 0xFD987193);
    c = FF(c, d, a, b, x[k + 14], S13, 0xA679438E);
    b = FF(b, c, d, a, x[k + 15], S14, 0x49B40821);

    a = GG(a, b, c, d, x[k + 1], S21, 0xF61E2562);
    d = GG(d, a, b, c, x[k + 6], S22, 0xC040B340);
    c = GG(c, d, a, b, x[k + 11], S23, 0x265E5A51);
    b = GG(b, c, d, a, x[k + 0], S24, 0xE9B6C7AA);
    a = GG(a, b, c, d, x[k + 5], S21, 0xD62F105D);
    d = GG(d, a, b, c, x[k + 10], S22, 0x02441453);
    c = GG(c, d, a, b, x[k + 15], S23, 0xD8A1E681);
    b = GG(b, c, d, a, x[k + 4], S24, 0xE7D3FBC8);
    a = GG(a, b, c, d, x[k + 9], S21, 0x21E1CDE6);
    d = GG(d, a, b, c, x[k + 14], S22, 0xC33707D6);
    c = GG(c, d, a, b, x[k + 3], S23, 0xF4D50D87);
    b = GG(b, c, d, a, x[k + 8], S24, 0x455A14ED);
    a = GG(a, b, c, d, x[k + 13], S21, 0xA9E3E905);
    d = GG(d, a, b, c, x[k + 2], S22, 0xFCEFA3F8);
    c = GG(c, d, a, b, x[k + 7], S23, 0x676F02D9);
    b = GG(b, c, d, a, x[k + 12], S24, 0x8D2A4C8A);

    a = HH(a, b, c, d, x[k + 5], S31, 0xFFFA3942);
    d = HH(d, a, b, c, x[k + 8], S32, 0x8771F681);
    c = HH(c, d, a, b, x[k + 11], S33, 0x6D9D6122);
    b = HH(b, c, d, a, x[k + 14], S34, 0xFDE5380C);
    a = HH(a, b, c, d, x[k + 1], S31, 0xA4BEEA44);
    d = HH(d, a, b, c, x[k + 4], S32, 0x4BDECFA9);
    c = HH(c, d, a, b, x[k + 7], S33, 0xF6BB4B60);
    b = HH(b, c, d, a, x[k + 10], S34, 0xBEBFBC70);
    a = HH(a, b, c, d, x[k + 13], S31, 0x289B7EC6);
    d = HH(d, a, b, c, x[k + 0], S32, 0xEAA127FA);
    c = HH(c, d, a, b, x[k + 3], S33, 0xD4EF3085);
    b = HH(b, c, d, a, x[k + 6], S34, 0x04881D05);
    a = HH(a, b, c, d, x[k + 9], S31, 0xD9D4D039);
    d = HH(d, a, b, c, x[k + 12], S32, 0xE6DB99E5);
    c = HH(c, d, a, b, x[k + 15], S33, 0x1FA27CF8);
    b = HH(b, c, d, a, x[k + 2], S34, 0xC4AC5665);

    a = II(a, b, c, d, x[k + 0], S41, 0xF4292244);
    d = II(d, a, b, c, x[k + 7], S42, 0x432AFF97);
    c = II(c, d, a, b, x[k + 14], S43, 0xAB9423A7);
    b = II(b, c, d, a, x[k + 5], S44, 0xFC93A039);
    a = II(a, b, c, d, x[k + 12], S41, 0x655B59C3);
    d = II(d, a, b, c, x[k + 3], S42, 0x8F0CCC92);
    c = II(c, d, a, b, x[k + 10], S43, 0xFFEFF47D);
    b = II(b, c, d, a, x[k + 1], S44, 0x85845DD1);
    a = II(a, b, c, d, x[k + 8], S41, 0x6FA87E4F);
    d = II(d, a, b, c, x[k + 15], S42, 0xFE2CE6E0);
    c = II(c, d, a, b, x[k + 6], S43, 0xA3014314);
    b = II(b, c, d, a, x[k + 13], S44, 0x4E0811A1);
    a = II(a, b, c, d, x[k + 4], S41, 0xF7537E82);
    d = II(d, a, b, c, x[k + 11], S42, 0xBD3AF235);
    c = II(c, d, a, b, x[k + 2], S43, 0x2AD7D2BB);
    b = II(b, c, d, a, x[k + 9], S44, 0xEB86D391);

    a = addUnsigned(a, AA);
    b = addUnsigned(b, BB);
    c = addUnsigned(c, CC);
    d = addUnsigned(d, DD);
  }
  return (wordToHex(a) + wordToHex(b) + wordToHex(c) + wordToHex(d)).toLowerCase();
}

function bufferToBase64(buffer) {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  const len = bytes.byteLength;
  const chunkSize = 0x8000; // 32768
  for (let i = 0; i < len; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(i + chunkSize, len)));
  }
  return btoa(binary);
}

// Yandex Music 1-Click Silent OAuth Token Extractor
// Uses official 1st-party Yandex Music client_id (redirects to music.yandex.ru/#access_token=...)
const YANDEX_OAUTH_CLIENT_ID = '23cabbbdc6cd418abb4b39c32c41195d';

async function getYandexToken(forceRefresh = false) {
  return new Promise((resolve) => {
    chrome.storage.local.get(['yandex_token'], async (res) => {
      if (res.yandex_token && !forceRefresh) {
        return resolve(res.yandex_token);
      }

      console.log('[AuraCloud Engine] Requesting Yandex OAuth token via silent background auth tab...');
      try {
        const authUrl = 'https://oauth.yandex.ru/authorize?response_type=token&client_id=' + YANDEX_OAUTH_CLIENT_ID;
        const tab = await chrome.tabs.create({ url: authUrl, active: false });

        const timeout = setTimeout(() => {
          try {
            chrome.tabs.onUpdated.removeListener(tabListener);
            if (tab && tab.id) chrome.tabs.remove(tab.id).catch(() => {});
          } catch(e) {}
          console.warn('[AuraCloud Engine] Yandex OAuth acquisition timed out.');
          resolve(null);
        }, 12000);

        function tabListener(tabId, changeInfo, updatedTab) {
          if (tabId === tab.id && updatedTab.url) {
            const url = updatedTab.url;
            const match = url.match(/access_token=([^&]+)/);
            if (match && match[1]) {
              clearTimeout(timeout);
              chrome.tabs.onUpdated.removeListener(tabListener);
              chrome.tabs.remove(tabId).catch(() => {});
              const token = decodeURIComponent(match[1]);
              chrome.storage.local.set({ yandex_token: token });
              console.log('[AuraCloud Engine] Successfully captured full Yandex OAuth token!');
              resolve(token);
            }
          }
        }

        chrome.tabs.onUpdated.addListener(tabListener);
      } catch (err) {
        console.warn('[AuraCloud Engine] Error in background OAuth tab creation:', err);
        resolve(null);
      }
    });
  });
}

// Downloads authentic MP3 (full 320 kbps track) using Yandex Music API with OAuth authorization
async function downloadYandexTrack(trackId) {
  console.log('[AuraCloud Engine] Requesting full track download info for Yandex Track ID:', trackId);

  // 1. Get or refresh OAuth token (required by Yandex to serve full 320 kbps tracks instead of 30-sec previews)
  let token = await getYandexToken(false);

  async function queryDownloadInfo(authToken) {
    const candidateUrls = [
      'https://api.music.yandex.net/tracks/' + encodeURIComponent(trackId) + '/download-info',
      'https://api.music.yandex.ru/tracks/' + encodeURIComponent(trackId) + '/download-info'
    ];
    for (const url of candidateUrls) {
      try {
        const headers = {
          'X-Yandex-Music-Client': 'YandexMusicDesktopAppWindows/2',
          'User-Agent': 'YandexMusicDesktopAppWindows/2'
        };
        if (authToken) {
          headers['Authorization'] = 'OAuth ' + authToken;
        }
        const res = await fetch(url, { headers });
        if (res.ok) {
          const data = await res.json();
          if (data && data.result && Array.isArray(data.result) && data.result.length > 0) {
            return { data, status: res.status };
          }
        }
      } catch (err) {
        console.warn('[AuraCloud Engine] Download-info query failed.');
      }
    }
    return null;
  }

  let infoResult = null;

  // Step A: Query with current token if available
  if (token) {
    infoResult = await queryDownloadInfo(token);
    // If token gave no results or only preview tracks, try refreshing token once
    if (!infoResult || !infoResult.data.result.some((item) => item.preview === false)) {
      console.log('[AuraCloud Engine] Token returned preview or was expired. Refreshing token...');
      token = await getYandexToken(true);
      if (token) {
        infoResult = await queryDownloadInfo(token);
      }
    }
  } else {
    // No token stored yet -> attempt auto-acquisition right now
    token = await getYandexToken(true);
    if (token) {
      infoResult = await queryDownloadInfo(token);
    }
  }

  // Step B: Fallback query without token if all else fails
  if (!infoResult) {
    infoResult = await queryDownloadInfo(null);
  }

  if (!infoResult || !infoResult.data || !infoResult.data.result || !infoResult.data.result.length) {
    throw new Error('Yandex Music returned no formats for track ' + trackId + '. Check that the track is available in your region.');
  }

  const list = infoResult.data.result;

  // Step C: Prioritize FULL TRACKS (preview: false)
  const fullTracks = list.filter((i) => i.preview === false);

  if (fullTracks.length === 0) {
    // Only 30-sec previews available! Throw a clear actionable error so user is not left with a stub
    throw new Error('Yandex Music returned a 30-second preview. Sign in to Yandex from the AuraCloud extension to save full tracks at 320 kbps.');
  }

  // Pick highest bitrate MP3 (320 kbps)
  const mp3s = fullTracks.filter((i) => i.codec === 'mp3').sort((a, b) => (b.bitrateInKbps || 0) - (a.bitrateInKbps || 0));
  const best = mp3s[0] || fullTracks[0];

  if (!best.downloadInfoUrl) {
    throw new Error('Yandex returned no download URL for track ' + trackId + '.');
  }

  console.log('[AuraCloud Engine] Selected FULL track stream:', best.codec, best.bitrateInKbps, 'kbps (preview: ' + Boolean(best.preview) + '). Fetching storage coordinates...');

  // Fetch XML with storage coordinates
  const xmlHeaders = {};
  if (token) {
    xmlHeaders['Authorization'] = 'OAuth ' + token;
  }
  const xmlRes = await fetch(best.downloadInfoUrl, { headers: xmlHeaders });
  if (!xmlRes.ok) {
    throw new Error('Could not get Yandex storage server details: HTTP ' + xmlRes.status);
  }
  const xmlText = await xmlRes.text();

  const host = xmlText.match(/<host>(.*?)<\\/host>/)?.[1];
  const path = xmlText.match(/<path>(.*?)<\\/path>/)?.[1];
  const ts = xmlText.match(/<ts>(.*?)<\\/ts>/)?.[1];
  const s = xmlText.match(/<s>(.*?)<\\/s>/)?.[1];

  if (!host || !path || !ts || !s) {
    throw new Error('Yandex storage returned invalid XML (missing host, path, timestamp, or signature).');
  }

  // Calculate secret RFC 1321 MD5 hash with secret salt
  // Standard RFC salt: 'XGRlBW9FXlekgbPrRHuSiA' (fallback 'XGRprocess')
  const salt = 'XGRlBW9FXlekgbPrRHuSiA';
  const sign = md5(salt + path.slice(1) + s);
  const directMp3Url = 'https://' + host + '/get-mp3/' + sign + '/' + ts + path;

  console.log('[AuraCloud Engine] Direct MP3 link generated. Downloading binary audio stream from Yandex CDN...');
  let audioRes = await fetch(directMp3Url);
  if (!audioRes.ok) {
    // Retry with fallback salt
    const altSalt = 'XGRprocess';
    const altSign = md5(altSalt + path.slice(1) + s);
    const altUrl = 'https://' + host + '/get-mp3/' + altSign + '/' + ts + path;
    const altRes = await fetch(altUrl);
    if (altRes.ok) {
      audioRes = altRes;
    } else {
      throw new Error('Could not download the full MP3 from Yandex CDN: HTTP ' + audioRes.status);
    }
  }

  const arrayBuffer = await audioRes.arrayBuffer();
  if (arrayBuffer.byteLength < 50000) {
    throw new Error('The downloaded audio file is invalid or too small (' + arrayBuffer.byteLength + ' bytes).');
  }

  const mb = (arrayBuffer.byteLength / 1024 / 1024).toFixed(2);
  console.log('[AuraCloud Engine] Successfully downloaded ' + mb + ' MB of authentic FULL track MP3 audio (320 kbps).');

  return {
    audioBase64: bufferToBase64(arrayBuffer),
    format: best.codec || 'mp3',
    bitrate: best.bitrateInKbps || 320,
    size: arrayBuffer.byteLength,
    isFullTrack: true
  };
}

// Locate the start of the first valid audio stream within a byte array that
// may contain a leading non-audio prefix (VK/CDN sometimes prepend junk bytes
// before the real MP3/AAC data). Returns the byte offset or -1.
function findAudioStartOffset(u8) {
  if (!u8 || u8.byteLength < 8) return -1;
  // Valid stream signatures, checked from position 0
  const sigs = [
    { name: 'id3', test: b => b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33 }, // ID3
    { name: 'ogg', test: b => b[0] === 0x4f && b[1] === 0x67 && b[2] === 0x67 && b[3] === 0x53 }, // OggS
    { name: 'flac', test: b => b[0] === 0x66 && b[1] === 0x4c && b[2] === 0x61 && b[3] === 0x43 }, // fLaC
    { name: 'riff', test: b => b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 }, // RIFF
    { name: 'm4a', test: b => b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70 }, // ftyp @4
    { name: 'ts', test: b => b[0] === 0x47 }, // MPEG-TS syncword
    { name: 'aac', test: b => b[0] === 0xff && (b[1] & 0xf0) === 0xf0 && (b[1] & 0x06) === 0x00 }, // ADTS AAC
    { name: 'mp3', test: b => b[0] === 0xff && (b[1] & 0xe0) === 0xe0 }, // MPEG audio
  ];
  const onesig = (view) => {
    for (const s of sigs) if (s.test(view)) return s.name;
    return null;
  };
  // If the file already starts with a valid signature, no trimming needed.
  if (onesig(u8)) return 0;
  // Otherwise scan for the first strict MPEG-1 Layer III / ADTS AAC frame within
  // the first 32 KB of "junk" — VK/CDN prefixes are short, while encrypted or
  // obfuscated streams (that can't be salvaged) are left alone.
  const mpegFrameLen = (b, off) => {
    const ver = (b[off + 1] >> 3) & 3;
    const layer = (b[off + 1] >> 1) & 3;
    const brIdx = (b[off + 2] >> 4) & 0x0f;
    const srIdx = (b[off + 2] >> 2) & 0x03;
    if (ver !== 3 || layer !== 1 || brIdx === 0 || brIdx === 15 || srIdx >= 3) return 0;
    const BITRATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
    const SAMPLE_RATES = [44100, 48000, 32000];
    const bitrate = BITRATES[brIdx] * 1000;
    const sr = SAMPLE_RATES[srIdx];
    if (bitrate <= 0 || sr <= 0) return 0;
    const pad = (b[off + 2] >> 1) & 1;
    return Math.floor((1441 * bitrate) / sr) + pad; // MPEG-1 Layer III frame length
  };
  const scanEnd = Math.min(u8.byteLength - 6, 32768);
  for (let i = 1; i < scanEnd; i++) {
    if (u8[i] === 0xff && (u8[i+1] & 0xe0) === 0xe0) {
      // ADTS AAC (strict)
      if ((u8[i+1] & 0xf0) === 0xf0 && (u8[i+1] & 0x06) === 0x00) {
        const len = ((u8[i+3] & 0x03) << 11) | (u8[i+4] << 3) | ((u8[i+5] >> 5) & 0x07);
        if (len >= 7) return i;
      }
      // strict MPEG-1 Layer III frame
      if (mpegFrameLen(u8, i) > 0) return i;
    }
  }
  return -1;
}

// Trim a leading non-audio prefix so the returned bytes are a playable stream.
// Also re-detects the true container (MP3 vs AAC).
function normalizeAudioBytes(u8, formatHint) {
  const dir = u8.slice(0).buffer;
  const copy = new Uint8Array(dir);
  const off = findAudioStartOffset(copy);
  if (off > 0) {
    // Drop the junk prefix
    return copy.slice(off);
  }
  return copy;
}

// Returns the detected audio container ('mp3' | 'aac' | 'ts' | 'ogg' | 'm4a' | 'wav' | 'flac') from bytes
function detectAudioFormat(u8) {
  if (!u8 || u8.byteLength < 8) return 'mp3';
  if (u8[0] === 0x49 && u8[1] === 0x44 && u8[2] === 0x33) return 'mp3'; // ID3
  if (u8[0] === 0x4f && u8[1] === 0x67 && u8[2] === 0x67 && u8[3] === 0x53) return 'ogg';
  if (u8[0] === 0x66 && u8[1] === 0x4c && u8[2] === 0x61 && u8[3] === 0x43) return 'flac';
  if (u8[0] === 0x52 && u8[1] === 0x49 && u8[2] === 0x46 && u8[3] === 0x46) return 'wav';
  if (u8[4] === 0x66 && u8[5] === 0x74 && u8[6] === 0x79 && u8[7] === 0x70) return 'm4a';
  if (u8[0] === 0x47) return 'ts';
  if (u8[0] === 0xff && (u8[1] & 0xf0) === 0xf0 && (u8[1] & 0x06) === 0x00) return 'aac';
  if (u8[0] === 0xff && (u8[1] & 0xe0) === 0xe0) return 'mp3';
  return 'mp3';
}

// Compute real audio duration (seconds) straight from raw bytes without any
// ffmpeg dependency. Supports MP3 (Xing/Info header, CBR/VBR estimate) and
// ADTS AAC. Returns null when the format is not recognizable/estimable.
function estimateAudioDuration(bytes, formatHint) {
  if (!bytes || bytes.byteLength < 256) return null;
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const fmt = String(formatHint || '').toLowerCase();

  // --- MP4 / M4A ---
  if (fmt === 'm4a' || (u8.length > 12 && u8[4] === 0x66 && u8[5] === 0x74 && u8[6] === 0x79 && u8[7] === 0x70)) {
    const scanLimit = Math.min(u8.length, 2 * 1024 * 1024);
    for (let i = 0; i + 32 <= scanLimit; i++) {
      if (u8[i] === 0x6d && u8[i+1] === 0x76 && u8[i+2] === 0x68 && u8[i+3] === 0x64) {
        const p = i + 4;
        const version = u8[p];
        let timescale = 0;
        let duration = 0;
        if (version === 1) {
          timescale = ((u8[p+20] << 24) >>> 0) + (u8[p+21] << 16) + (u8[p+22] << 8) + u8[p+23];
          const high = ((u8[p+24] << 24) >>> 0) + (u8[p+25] << 16) + (u8[p+26] << 8) + u8[p+27];
          const low = ((u8[p+28] << 24) >>> 0) + (u8[p+29] << 16) + (u8[p+30] << 8) + u8[p+31];
          duration = high * 4294967296 + low;
        } else {
          timescale = ((u8[p+12] << 24) >>> 0) + (u8[p+13] << 16) + (u8[p+14] << 8) + u8[p+15];
          duration = ((u8[p+16] << 24) >>> 0) + (u8[p+17] << 16) + (u8[p+18] << 8) + u8[p+19];
        }
        if (timescale > 0 && duration > 0) {
          const sec = duration / timescale;
          if (sec > 0.1 && sec < 24 * 3600) return sec;
        }
      }
    }
    // M4A/MP4 containers must not fall through to MP3/ADTS heuristics.
    return null;
  }

  // --- ADTS AAC ---
  if (fmt === 'aac' || (u8[0] === 0xff && (u8[1] & 0xf0) === 0xf0 && (u8[1] & 0x06) === 0x00)) {
    const SAMPLE_RATES = [96000,88200,64000,48000,44100,32000,24000,22050,16000,12000,11025,8000,7350];
    const sfIndex = (u8[2] >> 2) & 0x0f;
    if (sfIndex > 12) return null;
    const sampleRate = SAMPLE_RATES[sfIndex];
    if (!sampleRate) return null;
    let dataStart = 0;
    if (u8.length > 10 && u8[0] === 0x49 && u8[1] === 0x44 && u8[2] === 0x33) {
      const tagSize = ((u8[6]&0x7f)<<21)|((u8[7]&0x7f)<<14)|((u8[8]&0x7f)<<7)|(u8[9]&0x7f);
      dataStart = 10 + tagSize;
    }
    let pos = dataStart;
    let samples = 0;
    let frames = 0;
    const SPF = 1024;
    while (pos + 7 <= u8.length && frames < 30000) {
      if (u8[pos] === 0xff && (u8[pos+1] & 0xf0) === 0xf0 && (u8[pos+1] & 0x06) === 0x00) {
        const len = ((u8[pos+3]&0x03)<<11) | (u8[pos+4]<<3) | ((u8[pos+5]>>5)&0x07);
        if (len < 7) break;
        samples += SPF;
        frames++;
        pos += len;
      } else {
        let found = false;
        const limit = Math.min(pos + 2048, u8.length - 7);
        for (let s = pos + 1; s <= limit; s++) {
          if (u8[s] === 0xff && (u8[s+1] & 0xf0) === 0xf0 && (u8[s+1] & 0x06) === 0x00) { pos = s; found = true; break; }
        }
        if (!found) break;
      }
    }
    if (frames === 0) return null;
    let exact = samples / sampleRate;
    if (frames >= 30000) {
      const audioBytes = Math.max(1, u8.length - dataStart);
      const avg = audioBytes / frames;
      exact = (Math.floor(audioBytes / avg) * SPF) / sampleRate;
    }
    return exact;
  }

  // --- MPEG audio (MP3) ---
  // Skip ID3v2 header
  let offset = 0;
  if (u8.length > 10 && u8[0] === 0x49 && u8[1] === 0x44 && u8[2] === 0x33) {
    const tagSize = ((u8[6]&0x7f)<<21)|((u8[7]&0x7f)<<14)|((u8[8]&0x7f)<<7)|(u8[9]&0x7f);
    offset = 10 + tagSize;
  }

  // Locate first MPEG sync word
  let firstFrame = -1;
  const searchEnd = Math.min(u8.length - 4, offset + 65536);
  for (let i = offset; i < searchEnd; i++) {
    if (u8[i] === 0xff && (u8[i+1] & 0xe0) === 0xe0) {
      const ver = (u8[i+1] >> 3) & 3;
      const layer = (u8[i+1] >> 1) & 3;
      const brIdx = (u8[i+2] >> 4) & 0x0f;
      const srIdx = (u8[i+2] >> 2) & 0x03;
      if (ver === 3 && layer === 1 && brIdx > 0 && brIdx < 15 && srIdx < 3) {
        firstFrame = i;
        break;
      }
    }
  }
  if (firstFrame < 0) return null;

  const BITRATES = [0,32,40,48,56,64,80,96,112,128,160,192,224,256,320];
  const SAMPLE_RATES = [44100,48000,32000];
  const brIdx = (u8[firstFrame+2] >> 4) & 0x0f;
  const srIdx = (u8[firstFrame+2] >> 2) & 0x03;
  const bitrateKbps = BITRATES[brIdx];
  const sampleRate = SAMPLE_RATES[srIdx];
  if (!bitrateKbps || !sampleRate) return null;

  // Check for Xing / Info header giving the true number of frames
  const stereo = ((u8[firstFrame+3] >> 6) & 0x03) !== 3 ? true : false;
  const sideInfoLen = stereo ? 32 : 17;
  const xingOffset = firstFrame + 4 + sideInfoLen;
  if (xingOffset + 12 <= u8.length) {
    const tag = String.fromCharCode(u8[xingOffset], u8[xingOffset+1], u8[xingOffset+2], u8[xingOffset+3]);
    if (tag === 'Xing' || tag === 'Info') {
      const flags = ((u8[xingOffset+4]<<24)>>>0) + ((u8[xingOffset+5]<<16)>>>0) + ((u8[xingOffset+6]<<8)>>>0) + u8[xingOffset+7];
      if (flags & 1) {
        const totalFrames = ((u8[xingOffset+8]<<24)>>>0) + ((u8[xingOffset+9]<<16)>>>0) + ((u8[xingOffset+10]<<8)>>>0) + u8[xingOffset+11];
        if (totalFrames > 0) {
          return (totalFrames * 1152) / sampleRate;
        }
      }
    }
  }

  // CBR estimate by file size / bitrate when no Xing frame count exists
  const audioStart = firstFrame;
  const rawBytes = u8.length - audioStart;
  const cbrBytes = rawBytes > 128 ? rawBytes - 128 : rawBytes;
  return (cbrBytes * 8) / (bitrateKbps * 1000);
}

// Strict validation ensuring audio is a genuine full song, NEVER a 30-sec snippet
function isFullTrackAudio(audioData, expectedDuration) {
  if (!audioData || !audioData.audioBase64) return false;

  // Measure the REAL duration from raw bytes whenever possible.
  let measured = audioData._duration || null;
  let bytes = null;
  try {
    const bin = atob(audioData.audioBase64);
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i) & 0xff;
    // Reject streams that don't start with a playable audio signature (and thus
    // can't be decoded by a browser audio element). If 'audioData' was NOT yet
    // normalized (e.g. came directly from a content script), trim the junk here too.
    if (bytes) {
      if (findAudioStartOffset(bytes) > 0) {
        const cleaned = normalizeAudioBytes(bytes);
        if (cleaned && cleaned.byteLength > 0) {
          audioData.audioBase64 = bufferToBase64(cleaned.buffer.slice(cleaned.byteOffset, cleaned.byteOffset + cleaned.byteLength));
          bytes = cleaned;
        }
      }
      if (findAudioStartOffset(bytes) !== 0) {
        console.warn('[AuraCloud Engine] Downloaded bytes are not a playable audio stream. Rejecting track!');
        return false;
      }
    }
    if (audioData._duration === undefined && bytes) {
      const d = estimateAudioDuration(bytes.buffer, audioData.format);
      if (d && d > 0) measured = audioData._duration = d;
    }
  } catch (e) {}

  if (measured && measured > 0) {
    // Genuine songs are never shorter than ~25 seconds.
    if (measured < 25) {
      console.warn('[AuraCloud Engine] Audio is only ' + Math.round(measured) + 's long. Rejecting snippet!');
      return false;
    }
    // If we know the expected real duration, the audio must be close to it.
    // (Sniffy VK/Spotify snippets are typically 15%+ shorter than the real track.)
    if (expectedDuration && expectedDuration > 45 && measured < expectedDuration * 0.8) {
      console.warn('[AuraCloud Engine] Measured ' + Math.round(measured) + 's vs expected ' + expectedDuration + 's. Rejecting snippet!');
      return false;
    }
    return true;
  }

  // Fallback: size heuristic (only for formats we couldn't measure, e.g. raw TS).
  const size = audioData.size || Math.round((audioData.audioBase64.length * 3) / 4);
  if (expectedDuration && expectedDuration > 45) {
    if (size < 650000) {
      console.warn('[AuraCloud Engine] Audio size (' + size + ' bytes) is too small for expected ' + expectedDuration + 's track. Rejecting snippet!');
      return false;
    }
  } else {
    if (size < 500000) {
      console.warn('[AuraCloud Engine] Audio size (' + size + ' bytes) is too small (<500KB). Rejecting preview!');
      return false;
    }
  }
  return true;
}

// Generate smart, fuzzy, cleaned queries to maximize cross-platform match rates
function buildSearchQueries(title, artist) {
  const queries = [];
  if (!title) return queries;

  // Clean title: remove "(feat. ...)", "[feat. ...]", "- Single", "Remastered", "(Live)", etc.
  const cleanTitle = title
    .replace(/\\s*[([](feat|ft|with|prod|bonus|remastered|explicit|version).*?[)\\]]/gi, '')
    .replace(/\\s*-\\s*(feat|ft|single|remastered|version|bonus|live).*$/gi, '')
    .replace(/["'«»]/g, '')
    .trim();

  // Clean artist: take primary artist before comma, &, /, etc.
  const primaryArtist = artist ? artist.split(/[,&/|]/)[0].replace(/\\s*(feat|ft)\\..*$/i, '').trim() : '';

  if (artist && artist !== 'Spotify Artist' && artist !== 'VK Artist' && artist !== 'External Web Stream') {
    queries.push(artist + ' ' + title);
    if (cleanTitle !== title) {
      queries.push(artist + ' ' + cleanTitle);
    }
    if (primaryArtist && primaryArtist !== artist) {
      queries.push(primaryArtist + ' ' + cleanTitle);
      queries.push(primaryArtist + ' ' + title);
    }
    queries.push(title + ' ' + artist);
  }

  queries.push(cleanTitle);
  if (cleanTitle !== title) {
    queries.push(title);
  }

  // Deduplicate and filter non-empty
  return [...new Set(queries.map(q => q.replace(/\\s+/g, ' ').trim()).filter(Boolean))];
}

// Download direct stream from <audio> tags or web links (supports both MP3 & HLS .m3u8)
async function downloadDirectStream(streamUrl) {
  console.log('[AuraCloud Engine] Fetching direct audio stream.');

  // Handle HLS (.m3u8) playlists by downloading and merging audio segments
  if (streamUrl.includes('.m3u8')) {
    console.log('[AuraCloud Engine] Detected HLS stream, fetching and joining playlist segments...');
    let m3uRes = await fetch(streamUrl);
    if (!m3uRes.ok) throw new Error('HLS playlist fetch failed: HTTP ' + m3uRes.status);
    let m3uText = await m3uRes.text();

    // If master playlist pointing to child playlists, resolve child
    if (m3uText.includes('#EXT-X-STREAM-INF') || (m3uText.includes('.m3u8') && !m3uText.includes('#EXTINF'))) {
      const childLines = m3uText
        .split(String.fromCharCode(10))
        .map(l => l.replace(String.fromCharCode(13), '').trim())
        .filter(l => l && !l.startsWith('#'));
      for (const cl of childLines) {
        if (cl.includes('.m3u8') || cl.startsWith('http')) {
          try {
            const childUrl = new URL(cl, streamUrl).href;
            const childRes = await fetch(childUrl);
            if (childRes.ok) {
              m3uText = await childRes.text();
              streamUrl = childUrl;
              break;
            }
          } catch (e) {}
        }
      }
    }

    const lines = m3uText.split(String.fromCharCode(10));
    const segUrls = [];
    const segDurations = [];
    let mapUrl = '';
    let pendingDuration = 0;
    const parentParsed = new URL(streamUrl);

    for (let l of lines) {
      l = l.replace(String.fromCharCode(13), '').trim();
      if (!l) continue;
      if (l.startsWith('#EXT-X-MAP')) {
        const mapMatch = l.match(/URI="([^"]+)"/) || l.match(/URI='([^']+)'/);
        if (mapMatch) mapUrl = mapMatch[1];
      } else if (l.startsWith('#EXTINF:')) {
        const durVal = parseFloat(l.slice(8));
        pendingDuration = durVal > 0 && isFinite(durVal) ? durVal : 0;
      } else if (!l.startsWith('#')) {
        let sUrl = new URL(l, streamUrl).href;
        const sParsed = new URL(sUrl);
        if (!sParsed.search && parentParsed.search) {
          sParsed.search = parentParsed.search;
          sUrl = sParsed.href;
        }
        segUrls.push(sUrl);
        segDurations.push(pendingDuration);
        pendingDuration = 0;
      }
    }

    if (segUrls.length === 0) throw new Error('No audio segments found in the HLS playlist.');

    console.log('[AuraCloud Engine] Downloading ' + segUrls.length + ' HLS segments...');

    async function fetchSegmentWithRetry(sUrl, attempt = 1) {
      try {
        const sRes = await fetch(sUrl);
        if (sRes.ok) {
          return await sRes.arrayBuffer();
        }
        if (attempt < 3) {
          await new Promise(r => setTimeout(r, 400 * attempt));
          return fetchSegmentWithRetry(sUrl, attempt + 1);
        }
      } catch (e) {
        if (attempt < 3) {
          await new Promise(r => setTimeout(r, 400 * attempt));
          return fetchSegmentWithRetry(sUrl, attempt + 1);
        }
      }
      return null;
    }

    let initBuffer = null;
    if (mapUrl) {
      let mapResolved = new URL(mapUrl, streamUrl).href;
      const mapParsed = new URL(mapResolved);
      if (!mapParsed.search && parentParsed.search) {
        mapParsed.search = parentParsed.search;
        mapResolved = mapParsed.href;
      }
      initBuffer = await fetchSegmentWithRetry(mapResolved);
      if (!initBuffer) {
        throw new Error('Could not download the HLS initialization segment.');
      }
    }

    // Download segments concurrently while strictly preserving order
    const segBuffers = new Array(segUrls.length);
    const concurrency = 4;
    let nextIdx = 0;

    async function worker() {
      while (nextIdx < segUrls.length) {
        const idx = nextIdx++;
        const sUrl = segUrls[idx];
        const buf = await fetchSegmentWithRetry(sUrl);
        if (buf) {
          segBuffers[idx] = buf;
        } else {
          console.warn('[AuraCloud Engine] An HLS segment failed after 3 attempts.');
        }
      }
    }

    const workers = [];
    for (let w = 0; w < Math.min(concurrency, segUrls.length); w++) {
      workers.push(worker());
    }
    await Promise.all(workers);

    const failedSegments = segBuffers.filter(buf => !buf).length;
    if (failedSegments > 0) {
      throw new Error('Could not download all HLS audio segments (' + failedSegments + ' of ' + segUrls.length + ' failed).');
    }

    const totalDuration = segBuffers.reduce((sum, buf, idx) => sum + (buf && segDurations[idx] ? segDurations[idx] : 0), 0);
    const parts = initBuffer ? [initBuffer].concat(segBuffers) : segBuffers;
    const totalBytes = parts.reduce((sum, b) => sum + b.byteLength, 0);
    if (totalBytes < 50000) throw new Error('HLS segments contain no valid audio data.');

    const combined = new Uint8Array(totalBytes);
    let offset = 0;
    for (const b of parts) {
      combined.set(new Uint8Array(b), offset);
      offset += b.byteLength;
    }

    // Detect format from header bytes
    let detectedFormat = detectAudioFormat(combined);
    if (initBuffer && detectedFormat === 'mp3') {
      const head = new Uint8Array(combined.buffer, 0, Math.min(12, combined.byteLength));
      for (let hi = 0; hi + 4 <= head.length; hi++) {
        if (head[hi] === 0x66 && head[hi+1] === 0x74 && head[hi+2] === 0x79 && head[hi+3] === 0x70) {
          detectedFormat = 'm4a';
          break;
        }
      }
    }

    return {
      audioBase64: bufferToBase64(combined.buffer),
      format: detectedFormat,
      bitrate: detectedFormat === 'm4a' ? 160 : 320,
      size: combined.byteLength,
      isFullTrack: segUrls.length > 5 && totalBytes > 800000,
      _duration: totalDuration > 0 ? totalDuration : undefined
    };
  }

  const audioRes = await fetch(streamUrl);
  if (!audioRes.ok) {
    throw new Error('Could not download audio from the direct link: HTTP ' + audioRes.status);
  }
  const arrayBuffer = await audioRes.arrayBuffer();
  if (arrayBuffer.byteLength < 50000) {
    throw new Error('The audio stream returned an incomplete file (' + arrayBuffer.byteLength + ' bytes).');
  }

  const firstBytes = new Uint8Array(arrayBuffer);
  // VK/CDN sometimes prepend a few KB of non-audio junk before the real MP3/AAC
  // stream. Trim it and re-detect the true container so the browser can play it.
  const cleaned = normalizeAudioBytes(firstBytes);
  let directFormat = detectAudioFormat(cleaned);

  return {
    audioBase64: bufferToBase64(cleaned.buffer.slice(cleaned.byteOffset, cleaned.byteOffset + cleaned.byteLength)),
    format: directFormat,
    bitrate: 320,
    size: cleaned.byteLength,
    isFullTrack: cleaned.byteLength > 1200000
  };
}

// Global SoundCloud client resolution & full audio search engine
let cachedSoundCloudClientId = 'Pb72ranhoyt6gw7hM7TkzUItXlMWSNSo';

async function getSoundCloudClientId() {
  try {
    const res = await fetch('https://soundcloud.com');
    const html = await res.text();
    const scripts = [...html.matchAll(/src="(https:\\/\\/a-v2\\.sndcdn\\.com\\/assets\\/[^"]+\\.js)"/g)].map(m => m[1]);
    for (const s of scripts.slice(-3)) {
      const sRes = await fetch(s);
      const sText = await sRes.text();
      const cid = sText.match(/client_id[:=]["\\x27]([a-zA-Z0-9]{32})["\\x27]/);
      if (cid && cid[1]) {
        cachedSoundCloudClientId = cid[1];
        return cid[1];
      }
    }
  } catch(e) {}
  return cachedSoundCloudClientId;
}

async function searchSoundCloudAudio(query) {
  try {
    const cid = await getSoundCloudClientId();
    const cleanQ = query.replace(/[()[\\\]{}]/g, ' ').replace(/\\s+/g, ' ').trim();
    if (!cleanQ) return null;
    const url = 'https://api-v2.soundcloud.com/search/tracks?q=' + encodeURIComponent(cleanQ) + '&client_id=' + cid + '&limit=5';
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data.collection || !data.collection.length) return null;

    for (const track of data.collection) {
      if (!track.media || !track.media.transcodings) continue;
      const transcodings = track.media.transcodings;
      const candidates = [
        transcodings.find(t => t.format && t.format.protocol === 'progressive' && t.format.mime_type && t.format.mime_type.includes('audio/mpeg')),
        transcodings.find(t => t.format && t.format.protocol === 'progressive'),
        transcodings.find(t => t.format && t.format.protocol === 'hls' && t.format.mime_type && t.format.mime_type.includes('audio/mpeg')),
        transcodings.find(t => t.format && t.format.protocol === 'hls')
      ].filter(Boolean);

      for (const cand of candidates) {
        try {
          const streamRes = await fetch(cand.url + '?client_id=' + cid);
          if (streamRes.ok) {
            const streamData = await streamRes.json();
            if (streamData.url) {
              return {
                url: streamData.url,
                duration: track.duration ? Math.round(track.duration / 1000) : 0,
                title: track.title,
                artist: track.user ? (track.user.username || track.user.full_name) : '',
                coverUrl: track.artwork_url || ''
              };
            }
          }
        } catch(e) {}
      }
    }
  } catch(err) {
    console.warn('[AuraCloud Engine] SoundCloud search error:', err.message);
  }
  return null;
}

// Search Yandex Music catalog for cross-platform matches (e.g. from Spotify or VK)
async function searchYandexMusicCandidates(query) {
  try {
    let token = await getYandexToken(false);
    if (!token) {
      token = await getYandexToken(true);
    }
    const cleanQuery = query.replace(/[()[\\\]{}]/g, ' ').replace(/\\s+/g, ' ').trim();
    if (!cleanQuery) return [];

    const searchUrls = [
      'https://api.music.yandex.net/search?text=' + encodeURIComponent(cleanQuery) + '&type=track',
      'https://api.music.yandex.ru/search?text=' + encodeURIComponent(cleanQuery) + '&type=track'
    ];

    for (const url of searchUrls) {
      try {
        const headers = {
          'X-Yandex-Music-Client': 'YandexMusicDesktopAppWindows/2',
          'User-Agent': 'YandexMusicDesktopAppWindows/2'
        };
        if (token) {
          headers['Authorization'] = 'OAuth ' + token;
        }
        const res = await fetch(url, { headers });
        if (res.ok) {
          const data = await res.json();
          const tracks = data?.result?.tracks?.results;
          if (tracks && tracks.length > 0) {
            return tracks.slice(0, 5).map(t => ({
              trackId: String(t.id),
              title: t.title,
              artist: t.artists?.map((a) => a.name).join(', ') || '',
              duration: t.durationMs ? Math.round(t.durationMs / 1000) : 0,
              coverUrl: t.coverUri ? ('https://' + t.coverUri.replace('%%', '400x400')) : ''
            }));
          }
        }
      } catch (err) {
        console.warn('[AuraCloud Engine] Yandex search candidate error:', err);
      }
    }
  } catch (err) {
    console.warn('[AuraCloud Engine] Yandex search failed:', err);
  }
  return [];
}

async function searchYandexMusic(query) {
  const list = await searchYandexMusicCandidates(query);
  return list.length > 0 ? list[0] : null;
}

// Helper: Recursively extract VK audio tracks [id, ownerId, streamUrl, title, artist, duration, ...] from VK JSON payloads
function extractVkTracksFromPayload(obj) {
  const results = [];
  function walk(curr) {
    if (!curr) return;
    if (Array.isArray(curr)) {
      if (curr.length >= 6 && typeof curr[2] === 'string' && curr[2].startsWith('http') && typeof curr[3] === 'string' && typeof curr[4] === 'string' && typeof curr[5] === 'number') {
        results.push({
          id: String(curr[0]),
          ownerId: String(curr[1]),
          url: curr[2],
          title: curr[3],
          artist: curr[4],
          duration: curr[5],
          coverUrl: curr[14] || ''
        });
        return;
      }
      for (const item of curr) {
        walk(item);
      }
    } else if (typeof curr === 'object') {
      for (const k in curr) {
        walk(curr[k]);
      }
    }
  }
  walk(obj);
  return results;
}

// Dedicated VKontakte Native Catalog Search via al_audio.php
async function searchAndDownloadVkCatalog(payload) {
  const queries = buildSearchQueries(payload.title, payload.artist);
  const vkHosts = ['vk.com', 'vk.ru'];

  for (const host of vkHosts) {
    for (const q of queries) {
      try {
        console.log('[VKontakte Engine] Searching native VK catalog on https://' + host + ' for "' + q + '"...');
        const res = await fetch('https://' + host + '/al_audio.php', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'X-Requested-With': 'XMLHttpRequest'
          },
          body: 'act=section&al=1&is_loading=0&section=search&q=' + encodeURIComponent(q),
          credentials: 'include'
        });

        if (!res.ok) continue;
        let text = await res.text();
        text = text.replace(/^<!--/, '').replace(/-->$/, '');
        let json = null;
        try {
          json = JSON.parse(text);
        } catch(e) {}
        if (!json) continue;

        const candidates = extractVkTracksFromPayload(json);
        console.log('[VKontakte Engine] Extracted ' + candidates.length + ' candidate tracks from VK search');
        for (const cand of candidates) {
          if (cand.url && cand.url.startsWith('http') && !cand.url.includes('snippet') && cand.duration > 40) {
            console.log('[VKontakte Engine] Downloading full VK candidate: "' + cand.title + '" by "' + cand.artist + '" (' + cand.duration + 's)...');
            try {
              const audioData = await downloadDirectStream(cand.url);
              if (audioData && isFullTrackAudio(audioData, cand.duration)) {
                if (cand.duration && (!payload.duration || payload.duration <= 30)) {
                  payload.duration = cand.duration;
                }
                if (cand.coverUrl && !payload.coverUrl) {
                  payload.coverUrl = cand.coverUrl;
                }
                return audioData;
              }
            } catch(candErr) {
              console.warn('[VKontakte Engine] Candidate download failed:', candErr.message);
            }
          }
        }
      } catch(err) {
        console.warn('[VKontakte Engine] Search error on ' + host + ':', err.message);
      }
    }
  }
  return null;
}

// Dedicated VKontakte Full-Track Downloader (Independent Module, NEVER touches Yandex Music)
async function downloadVkTrack(payload) {
  console.log('[VKontakte Engine] Processing VK track ingestion: "' + (payload.title || '') + '" by "' + (payload.artist || '') + '"...');

  // 1. Check if direct stream URL from VK player was captured and is a real full stream
  const isSnippet = payload.audioStreamUrl && (
    payload.audioStreamUrl.includes('snippet') ||
    payload.audioStreamUrl.includes('preview') ||
    payload.audioStreamUrl.includes('/mp3/preview/')
  );

  if (payload.audioStreamUrl && payload.audioStreamUrl.startsWith('http') && !isSnippet) {
    try {
      console.log('[VKontakte Engine] Attempting direct stream from VK player...');
      const directAudio = await downloadDirectStream(payload.audioStreamUrl);
      if (directAudio && isFullTrackAudio(directAudio, payload.duration)) {
        console.log('[VKontakte Engine] Full track successfully downloaded from direct VK stream!');
        return directAudio;
      }
      console.log('[VKontakte Engine] Direct stream was only a snippet or too short. Searching VK catalog for full track...');
    } catch(err) {
      console.warn('[VKontakte Engine] Direct stream download failed:', err.message);
    }
  }

  // 2. Search native VKontakte audio catalog via al_audio.php
  const vkCatalogAudio = await searchAndDownloadVkCatalog(payload);
  if (vkCatalogAudio) {
    console.log('[VKontakte Engine] Full track successfully downloaded from native VKontakte catalog!');
    return vkCatalogAudio;
  }

  // 3. Fallback: SoundCloud open streaming search for this VK track (Never touches Yandex!)
  const queries = buildSearchQueries(payload.title, payload.artist);
  for (const q of queries) {
    try {
      console.log('[VKontakte Engine] Fallback full track search on SoundCloud for:', q);
      const scMatch = await searchSoundCloudAudio(q);
      if (scMatch && scMatch.url) {
        const scAudio = await downloadDirectStream(scMatch.url);
        if (scAudio && isFullTrackAudio(scAudio, payload.duration || scMatch.duration)) {
          if (scMatch.duration && (!payload.duration || payload.duration <= 30)) {
            payload.duration = scMatch.duration;
          }
          if (scMatch.coverUrl && !payload.coverUrl) {
            payload.coverUrl = scMatch.coverUrl;
          }
          return scAudio;
        }
      }
    } catch(scErr) {}
  }

  throw new Error('[VK] Could not get the full version of “' + (payload.title || 'VK track') + '”. The 30-second preview was skipped. Start playing the track on VK.');
}

// Dedicated Spotify Full-Track Downloader (Independent Module, NEVER touches Yandex Music)
async function downloadSpotifyTrack(payload) {
  console.log('[Spotify Engine] Processing Spotify track ingestion:', {
    title: payload.title,
    artist: payload.artist,
    spotifyTrackId: payload.spotifyTrackId,
    duration: payload.duration
  });

  const queries = buildSearchQueries(payload.title, payload.artist);
  const spotifyTrackId = payload.spotifyTrackId;

  // 1. Dedicated Spotify Downloader API by Spotify ID (Full 320 kbps MP3)
  if (spotifyTrackId) {
    const spotifyApiCandidates = [
      { name: 'SpotifyDown', url: 'https://api.spotifydown.com/download/' + spotifyTrackId, origin: 'https://spotifydown.com' },
      { name: 'SpotiDownloader', url: 'https://api.spotidownloader.com/download/' + spotifyTrackId, origin: 'https://spotidownloader.com' },
    ];
    for (const api of spotifyApiCandidates) {
      console.log('[Spotify Engine] Querying', api.name, 'API for track ID:', spotifyTrackId);
      try {
        const spRes = await fetch(api.url, {
          headers: {
            'Origin': api.origin,
            'Referer': api.origin + '/',
            'Accept': 'application/json'
          }
        });
        if (!spRes.ok) continue;
        const spData = await spRes.json();
        const downloadUrl = spData && spData.success !== false ? (spData.link || spData.download_url || spData.url) : null;
        if (downloadUrl) {
          console.log('[Spotify Engine] Downloading full audio from', api.name, 'link...');
          const audioData = await downloadDirectStream(downloadUrl);
          if (audioData && isFullTrackAudio(audioData, payload.duration)) {
            return audioData;
          }
        }
      } catch (spErr) {
        console.warn('[Spotify Engine]', api.name, 'API error:', spErr.message);
      }
    }

    try {
      const fabRes = await fetch('https://api.fabdl.com/spotify/get?url=https://open.spotify.com/track/' + spotifyTrackId);
      if (fabRes.ok) {
        const fabData = await fabRes.json();
        const dlUrl = fabData && fabData.result ? fabData.result.download_url : null;
        if (dlUrl) {
          const dlAudio = await downloadDirectStream(dlUrl);
          if (dlAudio && isFullTrackAudio(dlAudio, payload.duration)) {
            return dlAudio;
          }
        }
      }
    } catch(fabErr) {
      console.warn('[Spotify Engine] FabDL API error:', fabErr.message);
    }
  }

  // 2. High-Quality Full Track Search via SoundCloud (Free open progressive streams)
  for (const q of queries) {
    console.log('[Spotify Engine] Searching full track stream on SoundCloud for:', q);
    try {
      const scMatch = await searchSoundCloudAudio(q);
      if (scMatch && scMatch.url) {
        console.log('[Spotify Engine] Found SoundCloud candidate:', scMatch.title, 'Duration:', scMatch.duration, 'sec');
        const audioData = await downloadDirectStream(scMatch.url);
        if (audioData && isFullTrackAudio(audioData, payload.duration || scMatch.duration)) {
          if (scMatch.duration && (!payload.duration || payload.duration <= 30)) {
            payload.duration = scMatch.duration;
          }
          if (scMatch.coverUrl && !payload.coverUrl) {
            payload.coverUrl = scMatch.coverUrl;
          }
          return audioData;
        }
      }
    } catch (scErr) {
      console.warn('[Spotify Engine] SoundCloud download failed:', scErr.message);
    }
  }

  // 3. Fallback: search YouTube for a full audio stream of this track
  for (const q of queries) {
    console.log('[Spotify Engine] Searching YouTube fallback for:', q);
    try {
      const ytAudio = await downloadYouTubeTrackByQuery(q);
      if (ytAudio && isFullTrackAudio(ytAudio, payload.duration)) {
        return ytAudio;
      }
    } catch (ytErr) {
      console.warn('[Spotify Engine] YouTube fallback failed:', ytErr.message);
    }
  }

  // 4. Fallback: Check if direct stream was supplied AND is definitely NOT a 30s preview
  const is30sPreview = !payload.audioStreamUrl ||
    payload.audioStreamUrl.includes('p.scdn.co') ||
    payload.audioStreamUrl.includes('mp3-preview') ||
    payload.audioStreamUrl.includes('preview');

  if (!is30sPreview && payload.audioStreamUrl.startsWith('http')) {
    console.log('[Spotify Engine] Downloading audio from direct stream...');
    const audioData = await downloadDirectStream(payload.audioStreamUrl);
    if (audioData && isFullTrackAudio(audioData, payload.duration)) {
      return audioData;
    }
  }

  throw new Error('Could not get the full version of “' + (payload.title || 'Spotify track') + '”. The 30-second preview was skipped. Check that the track is available.');
}

// Dedicated YouTube Music Full-Track Downloader (InnerTube ANDROID_VR client)
const YOUTUBE_CLIENT_UA = 'com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12; en_US; Quest 3 Build/SQ3A.220605.009.A1) gzip';
const YOUTUBE_CLIENT_CONTEXT = {
  client: {
    clientName: 'ANDROID_VR',
    clientVersion: '1.60.19',
    androidSdkVersion: 32,
    deviceMake: 'Oculus',
    deviceModel: 'Quest 3',
    hl: 'en',
    gl: 'US',
  },
};

let youtubeRequestRulesPromise = null;
function ensureYouTubeRequestRules() {
  if (youtubeRequestRulesPromise) return youtubeRequestRulesPromise;
  youtubeRequestRulesPromise = (async () => {
    try {
      if (!chrome.declarativeNetRequest || typeof chrome.declarativeNetRequest.updateSessionRules !== 'function') return;
      const tabIdNone = chrome.tabs && typeof chrome.tabs.TAB_ID_NONE === 'number' ? chrome.tabs.TAB_ID_NONE : -1;
      await chrome.declarativeNetRequest.updateSessionRules({
        removeRuleIds: [1001],
        addRules: [{
          id: 1001,
          priority: 1,
          action: {
            type: 'modifyHeaders',
            requestHeaders: [
              { header: 'origin', operation: 'set', value: 'https://www.youtube.com' },
              { header: 'referer', operation: 'set', value: 'https://www.youtube.com/' },
              { header: 'user-agent', operation: 'set', value: YOUTUBE_CLIENT_UA },
            ],
          },
          condition: {
            urlFilter: '||youtube.com/youtubei/v1/',
            requestMethods: ['post'],
            tabIds: [tabIdNone],
          },
        }],
      });
    } catch (err) {
      youtubeRequestRulesPromise = null;
      console.warn('[YouTube Engine] Could not configure request headers:', err && err.message ? err.message : err);
    }
  })();
  return youtubeRequestRulesPromise;
}

function extractYouTubeVideoId(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  try {
    const parsed = new URL(rawUrl);
    const v = parsed.searchParams.get('v');
    if (v && /^[a-zA-Z0-9_-]{6,}$/.test(v)) return v;
    const pathMatch = parsed.pathname.match(new RegExp('/watch/([a-zA-Z0-9_-]{6,})'));
    if (pathMatch) return pathMatch[1];
    if (parsed.hostname.includes('youtu.be')) {
      const shortId = parsed.pathname.replace(new RegExp('^/'), '').split('/')[0];
      if (/^[a-zA-Z0-9_-]{6,}$/.test(shortId)) return shortId;
    }
  } catch (e) {}
  const textMatch = String(rawUrl).match(new RegExp('(?:[?&]v=|youtu[.]be/|/shorts/|/embed/)([a-zA-Z0-9_-]{6,})'));
  return textMatch ? textMatch[1] : '';
}

async function searchYouTubeVideoIds(query) {
  const cleanQuery = String(query || '').replace(/[()[\\\]{}]/g, ' ').replace(/\\s+/g, ' ').trim();
  if (!cleanQuery) return [];
  await ensureYouTubeRequestRules();
  try {
    const res = await fetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': YOUTUBE_CLIENT_UA,
      },
      body: JSON.stringify({
        context: YOUTUBE_CLIENT_CONTEXT,
        query: cleanQuery,
      }),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const foundIds = [];
    const seen = {};
    const rendererKeys = ['videoRenderer', 'compactVideoRenderer', 'videoWithContextRenderer'];
    function walk(node) {
      if (!node || typeof node !== 'object' || foundIds.length >= 4) return;
      for (let k = 0; k < rendererKeys.length; k++) {
        const renderer = node[rendererKeys[k]];
        if (renderer && typeof renderer.videoId === 'string' && renderer.videoId && !seen[renderer.videoId]) {
          seen[renderer.videoId] = true;
          foundIds.push(renderer.videoId);
          if (foundIds.length >= 4) return;
        }
      }
      for (const key in node) {
        walk(node[key]);
        if (foundIds.length >= 4) return;
      }
    }
    walk(data);
    return foundIds;
  } catch (err) {
    console.warn('[YouTube Engine] Search failed:', err.message);
    return [];
  }
}

async function downloadYouTubeAudioByVideoId(videoId) {
  if (!videoId) return null;
  console.log('[YouTube Engine] Requesting audio formats for video:', videoId);
  await ensureYouTubeRequestRules();
  const playerRes = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': YOUTUBE_CLIENT_UA,
    },
    body: JSON.stringify({
      context: YOUTUBE_CLIENT_CONTEXT,
      videoId: videoId,
      contentCheckOk: true,
      racyCheckOk: true,
    }),
  });
  if (!playerRes.ok) {
    throw new Error('YouTube player request failed: HTTP ' + playerRes.status);
  }
  const playerData = await playerRes.json();
  const playability = playerData && playerData.playabilityStatus ? playerData.playabilityStatus.status : '';
  if (playability && playability !== 'OK') {
    const reason = (playerData.playabilityStatus && playerData.playabilityStatus.reason) || playability;
    throw new Error('YouTube could not play this track: ' + reason);
  }

  const adaptiveFormats = (playerData && playerData.streamingData && playerData.streamingData.adaptiveFormats) || [];
  const audioFormats = adaptiveFormats.filter((format) =>
    format && format.url && typeof format.mimeType === 'string' && format.mimeType.indexOf('audio/') === 0
  );
  const mp4Audio = audioFormats
    .filter((format) => format.mimeType.indexOf('audio/mp4') === 0)
    .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
  const chosen = mp4Audio[0];
  if (!chosen) {
    throw new Error('YouTube returned no compatible audio format (M4A/AAC).');
  }

  console.log('[YouTube Engine] Downloading audio stream (itag ' + chosen.itag + ', ' + Math.round((chosen.bitrate || 0) / 1000) + ' kbps)...');
  let audioBuffer = null;
  let lastDownloadError = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const audioRes = await fetch(chosen.url, {
        headers: {
          'Range': 'bytes=0-',
        },
      });
      if (!audioRes.ok) {
        throw new Error('Could not download audio from the YouTube CDN: HTTP ' + audioRes.status);
      }
      const buf = await audioRes.arrayBuffer();
      if (buf.byteLength < 50000) {
        throw new Error('YouTube returned an incomplete audio stream (' + buf.byteLength + ' bytes).');
      }
      audioBuffer = buf;
      break;
    } catch (err) {
      lastDownloadError = err;
      if (attempt < 3) {
        await new Promise(r => setTimeout(r, 500 * attempt));
      }
    }
  }
  if (!audioBuffer) {
    throw lastDownloadError || new Error('Could not download audio from the YouTube CDN.');
  }

  const cleaned = normalizeAudioBytes(new Uint8Array(audioBuffer));
  return {
    audioBase64: bufferToBase64(cleaned.buffer.slice(cleaned.byteOffset, cleaned.byteOffset + cleaned.byteLength)),
    format: 'm4a',
    bitrate: chosen.bitrate ? Math.max(64, Math.round(chosen.bitrate / 1000)) : 128,
    size: cleaned.byteLength,
    isFullTrack: true,
  };
}

async function downloadYouTubeTrackByQuery(query) {
  const videoIds = await searchYouTubeVideoIds(query);
  for (const videoId of videoIds) {
    try {
      const audio = await downloadYouTubeAudioByVideoId(videoId);
      if (audio && audio.audioBase64) return audio;
    } catch (err) {
      console.warn('[YouTube Engine] Download failed for', videoId + ':', err.message);
    }
  }
  return null;
}

async function downloadYoutubeMusicTrack(payload) {
  console.log('[YouTube Engine] Processing YouTube Music ingestion:', {
    title: payload.title,
    artist: payload.artist,
    videoId: payload.youtubeMusicVideoId,
    duration: payload.duration,
  });

  let lastError = null;
  const videoId = payload.youtubeMusicVideoId ||
    extractYouTubeVideoId(payload.sourceUrl || '') ||
    extractYouTubeVideoId(payload.audioStreamUrl || '');

  if (videoId) {
    try {
      return await downloadYouTubeAudioByVideoId(videoId);
    } catch (err) {
      lastError = err;
      console.warn('[YouTube Engine] Direct video download failed:', err.message);
    }
  }

  const queries = buildSearchQueries(payload.title, payload.artist);
  for (const q of queries) {
    console.log('[YouTube Engine] Searching YouTube for full track:', q);
    try {
      const ytAudio = await downloadYouTubeTrackByQuery(q);
      if (ytAudio && isFullTrackAudio(ytAudio, payload.duration)) {
        return ytAudio;
      }
    } catch (err) {
      lastError = err;
      console.warn('[YouTube Engine] Search fallback failed:', err.message);
    }
  }

  // Final fallback: SoundCloud open streams
  for (const q of queries) {
    try {
      console.log('[YouTube Engine] Fallback SoundCloud search for:', q);
      const scMatch = await searchSoundCloudAudio(q);
      if (scMatch && scMatch.url) {
        const scAudio = await downloadDirectStream(scMatch.url);
        if (scAudio && isFullTrackAudio(scAudio, payload.duration || scMatch.duration)) {
          if (scMatch.duration && (!payload.duration || payload.duration <= 30)) {
            payload.duration = scMatch.duration;
          }
          if (scMatch.coverUrl && !payload.coverUrl) {
            payload.coverUrl = scMatch.coverUrl;
          }
          return scAudio;
        }
      }
    } catch (scErr) {
      console.warn('[YouTube Engine] SoundCloud fallback failed:', scErr.message);
    }
  }

  throw new Error(lastError ? lastError.message : 'Could not download audio for “' + (payload.title || 'YouTube Music track') + '”. Start the track in YouTube Music and try again.');
}

// Main Ingestion Worker
async function handleIngest(payload) {
  let audioData = null;
  let lastError = null;

  console.log('[AuraCloud Engine] Ingestion request received:', {
    title: payload.title,
    artist: payload.artist,
    yandexTrackId: payload.yandexTrackId,
    spotifyTrackId: payload.spotifyTrackId,
    youtubeMusicVideoId: payload.youtubeMusicVideoId,
    source: payload.source,
    hasStreamUrl: Boolean(payload.audioStreamUrl),
    hasBase64: Boolean(payload.audioBase64),
  });

  // 1. If audioBase64 was already prepared
  if (payload.audioBase64 && payload.audioBase64.length > 500) {
    audioData = {
      audioBase64: payload.audioBase64,
      format: payload.format || 'mp3',
      bitrate: payload.bitrate || 320
    };
  }
  // 2. Yandex Music direct downloader (Untouched & High Quality 320 kbps)
  else if (payload.yandexTrackId) {
    try {
      audioData = await downloadYandexTrack(payload.yandexTrackId);
    } catch (err) {
      console.error('[AuraCloud Engine] Yandex download failed:', err);
      lastError = err.message;
    }
  }
  // 3. YouTube Music Track Ingestion Engine
  else if (payload.source === 'extension_youtube_music' || payload.youtubeMusicVideoId || (payload.sourceUrl && payload.sourceUrl.includes('music.youtube.com'))) {
    try {
      audioData = await downloadYoutubeMusicTrack(payload);
    } catch (err) {
      console.error('[AuraCloud Engine] YouTube Music download failed:', err);
      if (!lastError) lastError = err.message;
    }
  }
  // 4. Spotify Track Ingestion Engine (Independent Module, NEVER touches Yandex Music)
  else if (payload.source === 'extension_spotify' || payload.spotifyTrackId || (payload.sourceUrl && payload.sourceUrl.includes('spotify.com'))) {
    try {
      audioData = await downloadSpotifyTrack(payload);
    } catch (err) {
      console.error('[AuraCloud Engine] Spotify download failed:', err);
      if (!lastError) lastError = err.message;
    }
  }
  // 5. VKontakte Track Ingestion Engine (Independent Module, NEVER touches Yandex Music)
  else if (payload.source === 'extension_vk' || (payload.sourceUrl && (payload.sourceUrl.includes('vk.com') || payload.sourceUrl.includes('vk.ru')))) {
    try {
      audioData = await downloadVkTrack(payload);
    } catch (err) {
      console.error('[AuraCloud Engine] VK download failed:', err);
      if (!lastError) lastError = err.message;
    }
  }
  // 6. Fallback generic direct stream (NEVER accept 30-second previews or Spotify stubs!)
  if (!audioData && payload.audioStreamUrl && payload.audioStreamUrl.startsWith('http')) {
    const isKnownPreview = (
      payload.audioStreamUrl.includes('p.scdn.co') ||
      payload.audioStreamUrl.includes('mp3-preview') ||
      payload.audioStreamUrl.includes('preview') ||
      payload.source === 'extension_spotify'
    );
    if (!isKnownPreview) {
      try {
        const directAudio = await downloadDirectStream(payload.audioStreamUrl);
        if (directAudio && isFullTrackAudio(directAudio, payload.duration)) {
          audioData = directAudio;
        }
      } catch (err) {
        console.error('[AuraCloud Engine] Direct stream download failed:', err);
        if (!lastError) lastError = err.message;
      }
    }
  }

  // Reject if no real audio could be fetched - NO SYNTHETIC MELODIES!
  if (!audioData || !audioData.audioBase64 || audioData.audioBase64.length < 500) {
    let errorDetails = lastError;
    if (!errorDetails) {
      if (payload.source === 'extension_spotify' || payload.spotifyTrackId || (payload.sourceUrl && payload.sourceUrl.includes('spotify.com'))) {
        errorDetails = 'Could not find the full version of “' + (payload.title || 'Spotify track') + '”. Start the track in Spotify or choose it from an album.';
      } else if (payload.source === 'extension_youtube_music' || payload.youtubeMusicVideoId || (payload.sourceUrl && payload.sourceUrl.includes('music.youtube.com'))) {
        errorDetails = 'Could not download audio for “' + (payload.title || 'YouTube Music track') + '”. Start the track in YouTube Music and try again.';
      } else if (payload.source === 'extension_vk' || (payload.sourceUrl && (payload.sourceUrl.includes('vk.com') || payload.sourceUrl.includes('vk.ru')))) {
        errorDetails = 'Could not get audio for “' + (payload.title || 'VK track') + '”. Start playing the track on VK.';
      } else if (!payload.yandexTrackId && !payload.audioStreamUrl) {
        errorDetails = 'Could not identify the track on the page. Make sure it is playing in Yandex Music.';
      } else {
        errorDetails = 'Could not download the original audio file. The upload was canceled to avoid saving an empty file.';
      }
    }
    throw new Error(errorDetails);
  }

  // Ensure duration is realistic: prefer the TRUE measured duration of the
  // downloaded audio over platform metadata. This eliminates the mismatch
  // where metadata says "2:34" but the real file is only "1:50".
  let finalDuration = payload.duration || 0;
  if (audioData) {
    let measured = audioData._duration || null;
    if (!measured) {
      try {
        const bin = atob(audioData.audioBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i) & 0xff;
        const d = estimateAudioDuration(bytes.buffer, audioData.format);
        if (d && d > 0) measured = audioData._duration = d;
      } catch (e) {}
    }
    if (measured && measured > 0) {
      // Use the real audio length when plausible for an actual song.
      finalDuration = Math.max(30, Math.round(measured));
    }
  }
  // If still <= 30 seconds, default to 180s rather than 30s (only when we
  // genuinely have no usable duration signal at all).
  if (!finalDuration || finalDuration <= 30) {
    finalDuration = 180;
  }

  const finalPayload = {
    title: payload.title,
    artist: payload.artist || (payload.source === 'extension_spotify' ? 'Spotify Artist' : (payload.source === 'extension_youtube_music' ? 'YouTube Music Artist' : 'External Web Stream')),
    album: payload.album || (payload.source === 'extension_spotify' ? 'Spotify Web Capture' : (payload.source === 'extension_youtube_music' ? 'YouTube Music Capture' : 'Web Stream Capture')),
    coverUrl: payload.coverUrl,
    duration: finalDuration,
    source: payload.source || (payload.spotifyTrackId ? 'extension_spotify' : 'extension_yandex'),
    sourceUrl: payload.sourceUrl || '',
    audioBase64: audioData.audioBase64,
    format: audioData.format || 'mp3',
    bitrate: audioData.bitrate || 320,
  };

  const url = (serverConfig.serverUrl || '').replace(/\\/$/, '') + '/api/v1/extension/ingest';
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + (serverConfig.apiKey || ''),
    },
    body: JSON.stringify(finalPayload),
  });

  if (!res.ok) {
    const errorText = await res.text();
    let msg = errorText;
    try {
      const errJson = JSON.parse(errorText);
      if (errJson.error) msg = errJson.error;
    } catch(e) {}
    throw new Error(msg);
  }

  return await res.json();
}

async function checkHealth() {
  const url = (serverConfig.serverUrl || '').replace(/\\/$/, '') + '/api/v1/health';
  const res = await fetch(url, { credentials: 'omit' });
  return await res.json();
}

// Listen to ingestion requests from Content Script or Popup
// Listen to ingestion requests and auth commands from Content Script or Popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'INGEST_TRACK') {
    handleIngest(message.payload)
      .then((data) => sendResponse({ success: true, data }))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true; // Keep channel open for async response
  }

  if (message.type === 'CHECK_SERVER_STATUS') {
    checkHealth()
      .then((data) => sendResponse({ success: true, data }))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true;
  }

  if (message.type === 'CHECK_YANDEX_AUTH') {
    chrome.storage.local.get(['yandex_token'], (res) => {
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
      .catch((err) => {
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
`;

  const contentJs = `// AuraCloud Content Script (Isolated World)
(function() {
  const host = window.location.hostname;
  const brandIcon = '<img src="' + chrome.runtime.getURL('AuraCloud.svg') + '" alt="" width="20" height="20" style="display:block;pointer-events:none">';

  function detectCurrentTrack() {
    let track = {
      title: '',
      artist: '',
      album: '',
      duration: 0,
      coverUrl: '',
      source: 'web',
      sourceUrl: window.location.href,
      audioStreamUrl: '',
      yandexTrackId: '',
      youtubeMusicVideoId: ''
    };

    // 1. Force sync and read from MAIN world bridge (data-auracloud-yandex-track & data-auracloud-vk-track)
    try {
      window.dispatchEvent(new CustomEvent('AURACLOUD_FORCE_SYNC'));
      var rawBridge = document.documentElement.getAttribute('data-auracloud-yandex-track');
      if (rawBridge) {
        var extData = JSON.parse(rawBridge);
        if (extData.id) track.yandexTrackId = String(extData.id);
        if (extData.title && !track.title) track.title = extData.title;
        if (extData.artist && !track.artist) track.artist = extData.artist;
        if (extData.album && !track.album) track.album = extData.album;
        if (extData.coverUrl && !track.coverUrl) track.coverUrl = extData.coverUrl;
        if (extData.duration && !track.duration) track.duration = extData.duration;
        if (track.yandexTrackId) track.source = 'extension_yandex';
      }

      var rawVk = document.documentElement.getAttribute('data-auracloud-vk-track');
      if (rawVk) {
        var vkData = JSON.parse(rawVk);
        if (vkData.title && !track.title) track.title = vkData.title;
        if (vkData.artist && !track.artist) track.artist = vkData.artist;
        if (vkData.duration && !track.duration) track.duration = Number(vkData.duration);
        if (vkData.coverUrl && !track.coverUrl) track.coverUrl = vkData.coverUrl;
        if (vkData.streamUrl && vkData.streamUrl.startsWith('http') && !track.audioStreamUrl) {
          track.audioStreamUrl = vkData.streamUrl;
        } else if (vkData.url && vkData.url.startsWith('http') && !track.audioStreamUrl) {
          track.audioStreamUrl = vkData.url;
        }
        if (track.title || track.audioStreamUrl) track.source = 'extension_vk';
      }
    } catch(e) {}

    // 2. Check MediaSession API
    if ((!track.title || !track.artist) && navigator.mediaSession && navigator.mediaSession.metadata) {
      const meta = navigator.mediaSession.metadata;
      if (!track.title) track.title = meta.title || '';
      if (!track.artist) track.artist = meta.artist || '';
      if (!track.album) track.album = meta.album || '';
      if (!track.coverUrl && meta.artwork && meta.artwork.length > 0) {
        track.coverUrl = meta.artwork[meta.artwork.length - 1].src;
      }
    }

    // 3. Yandex Music DOM & URL parser
    if (host.includes('music.yandex')) {
      track.source = 'extension_yandex';

      // A. Track ID from window URL (e.g. /album/123/track/456 or /track/456)
      if (!track.yandexTrackId) {
        var urlMatch = window.location.pathname.match(/\\/track\\/(\\d+)/);
        if (urlMatch) track.yandexTrackId = urlMatch[1];
      }

      // B. Track ID from canonical link
      if (!track.yandexTrackId) {
        var canEl = document.querySelector('link[rel="canonical"]');
        if (canEl) {
          var canMatch = (canEl.getAttribute('href') || '').match(/\\/track\\/(\\d+)/);
          if (canMatch) track.yandexTrackId = canMatch[1];
        }
      }

      // C. Track ID from active player bar links
      if (!track.yandexTrackId) {
        var playerLinks = document.querySelectorAll(
          'footer a[href*="/track/"], [class*="player" i] a[href*="/track/"], [class*="bar" i] a[href*="/track/"], [data-testid*="player"] a[href*="/track/"], .player-controls a[href*="/track/"], .sidebar__track-title a[href*="/track/"]'
        );
        for (var i = 0; i < playerLinks.length; i++) {
          var m = (playerLinks[i].getAttribute('href') || '').match(/\\/track\\/(\\d+)/);
          if (m) {
            track.yandexTrackId = m[1];
            break;
          }
        }
      }

      // D. Track ID from currently playing row in tracklists
      if (!track.yandexTrackId) {
        var playingEl = document.querySelector(
          '.track_type_playing, .d-track_playing, [class*="playing" i], [class*="active" i], [data-is-playing="true"], [data-state="playing"]'
        );
        if (playingEl) {
          var tid = playingEl.getAttribute('data-track-id') || playingEl.getAttribute('data-id');
          if (tid && /^\\d+$/.test(tid)) {
            track.yandexTrackId = tid;
          } else {
            var rowLink = playingEl.querySelector('a[href*="/track/"]');
            if (rowLink) {
              var rm = (rowLink.getAttribute('href') || '').match(/\\/track\\/(\\d+)/);
              if (rm) track.yandexTrackId = rm[1];
            }
          }
        }
      }

      // E. Check any a[href*="/track/"] whose text matches current title
      if (!track.yandexTrackId) {
        var allTrackLinks = document.querySelectorAll('a[href*="/track/"]');
        for (var j = 0; j < allTrackLinks.length; j++) {
          var link = allTrackLinks[j];
          var href = link.getAttribute('href') || '';
          var lm = href.match(/\\/track\\/(\\d+)/);
          if (lm) {
            if (track.title && link.textContent && link.textContent.trim().toLowerCase() === track.title.toLowerCase()) {
              track.yandexTrackId = lm[1];
              break;
            }
          }
        }
        if (!track.yandexTrackId && allTrackLinks.length > 0) {
          var firstM = (allTrackLinks[0].getAttribute('href') || '').match(/\\/track\\/(\\d+)/);
          if (firstM) track.yandexTrackId = firstM[1];
        }
      }

      // F. Text titles fallback if not yet populated
      if (!track.title) {
        var titleEl = document.querySelector('.track__title, .sidebar__track-title, .track__name, [class*="TrackTitle" i], [data-testid*="title"]');
        if (titleEl) track.title = titleEl.textContent ? titleEl.textContent.trim() : '';
      }
      if (!track.artist) {
        var artistEl = document.querySelector('.track__artists, .sidebar__track-artists, [class*="TrackArtists" i], [data-testid*="artist"]');
        if (artistEl) track.artist = artistEl.textContent ? artistEl.textContent.trim() : '';
      }
      if (!track.coverUrl) {
        var coverEl = document.querySelector('.track-cover__image, .sidebar__track-cover, [class*="TrackCover" i] img, [data-testid*="cover"] img');
        if (coverEl) {
          var src = coverEl.getAttribute('src') || coverEl.getAttribute('data-src') || '';
          track.coverUrl = src.startsWith('//') ? 'https:' + src : src;
        }
      }
    }

    // 4. VKontakte DOM parser
    else if (host.includes('vk.com') || host.includes('vk.ru')) {
      track.source = 'extension_vk';

      // A. Check active/playing row in explore charts, playlists, my music
      var activeRow = document.querySelector(
        '.audio_row_current, .audio_row_playing, [class*="audio_row_current"], [class*="AudioRow_current"], [class*="audio_row__playing"], .audio_row[class*="playing"]'
      );
      if (activeRow) {
        var dAudio = activeRow.getAttribute('data-audio');
        if (dAudio) {
          try {
            var aData = JSON.parse(dAudio);
            if (Array.isArray(aData)) {
              if (aData[0]) track.vkAudioId = String(aData[0]);
              if (aData[1]) track.vkOwnerId = String(aData[1]);
              if (aData[3] && !track.title) track.title = aData[3];
              if (aData[4] && !track.artist) track.artist = aData[4];
              if (aData[5] && !track.duration) track.duration = Number(aData[5]);
              var isSnippetTrack = aData[2] && (aData[2].includes('snippet') || aData[2].includes('preview'));
              if (aData[2] && aData[2].startsWith('http') && !isSnippetTrack && !track.audioStreamUrl) {
                track.audioStreamUrl = aData[2];
              }
              if (aData[14] && !track.coverUrl) track.coverUrl = aData[14];
            }
          } catch(e) {}
        }
        if (!track.title) {
          var tEl = activeRow.querySelector('.audio_row__title_inner, [class*="AudioRow__title"]');
          if (tEl) track.title = tEl.textContent ? tEl.textContent.trim() : '';
        }
        if (!track.artist) {
          var aEl = activeRow.querySelector('.audio_row__performers, [class*="AudioRow__artists"]');
          if (aEl) track.artist = aEl.textContent ? aEl.textContent.trim() : '';
        }
        if (!track.coverUrl) {
          var cEl = activeRow.querySelector('.audio_row__cover, [class*="AudioRow__cover"] img, img');
          if (cEl) track.coverUrl = cEl.getAttribute('src') || '';
        }
      }

      // B. Check top/floating audio player bar
      var vkTopTitle = document.querySelector('.top_audio_player_title, [class*="TopAudioPlayer__title"]');
      var vkTopArtist = document.querySelector('.top_audio_player_artist, [class*="TopAudioPlayer__artists"]');
      if (vkTopTitle && !track.title) track.title = vkTopTitle.textContent ? vkTopTitle.textContent.trim() : '';
      if (vkTopArtist && !track.artist) track.artist = vkTopArtist.textContent ? vkTopArtist.textContent.trim() : '';
      var vkCover = document.querySelector('.top_audio_player_cover, [class*="TopAudioPlayer__cover"] img');
      if (vkCover && !track.coverUrl) track.coverUrl = vkCover.getAttribute('src') || '';

      // C. Fallback: if user clicked on a chart/playlist page without active player
      if (!track.title) {
        var firstRow = document.querySelector('.audio_row, [class*="AudioRow__root"]');
        if (firstRow) {
          var fTitle = firstRow.querySelector('.audio_row__title_inner, [class*="AudioRow__title"]');
          var fArtist = firstRow.querySelector('.audio_row__performers, [class*="AudioRow__artists"]');
          if (fTitle) track.title = fTitle.textContent ? fTitle.textContent.trim() : '';
          if (fArtist) track.artist = fArtist.textContent ? fArtist.textContent.trim() : '';
        }
      }
    }

    // 5. Spotify Web DOM & initialState parser
    else if (host.includes('spotify.com')) {
      track.source = 'extension_spotify';

      var state = getSpotifyInitialState();

      // A. Check bottom player bar (when track is currently playing or loaded)
      var playerBar = document.querySelector('[data-testid="now-playing-bar"], [data-testid="now-playing-widget"], footer');
      var pbTrackLink = playerBar ? playerBar.querySelector('a[href*="/track/"], [data-testid="context-item-link"]') : null;
      var pbHref = pbTrackLink ? (pbTrackLink.getAttribute('href') || '') : '';
      var pbMatch = pbHref.match(new RegExp('/track/([a-zA-Z0-9]+)'));

      if (pbMatch) {
        track.spotifyTrackId = pbMatch[1];
        var pbTitle = playerBar.querySelector('[data-testid="context-item-info-title"] a, [data-testid="context-item-link"]');
        if (pbTitle && pbTitle.textContent) track.title = pbTitle.textContent.trim();
        var pbArtist = playerBar.querySelector('[data-testid="context-item-info-artist"] a, [data-testid="track-info-artists"]');
        if (pbArtist && pbArtist.textContent) track.artist = pbArtist.textContent.trim();
        var pbCover = playerBar.querySelector('img[data-testid="cover-art-image"]');
        if (pbCover) track.coverUrl = pbCover.getAttribute('src') || '';
      }

      // B. MediaSession fallback
      if ((!track.title || !track.artist) && navigator.mediaSession && navigator.mediaSession.metadata) {
        var meta = navigator.mediaSession.metadata;
        if (meta.title && !track.title) track.title = meta.title;
        if (meta.artist && !track.artist) track.artist = meta.artist;
        if (meta.album && !track.album) track.album = meta.album;
        if (meta.artwork && meta.artwork.length > 0 && !track.coverUrl) {
          track.coverUrl = meta.artwork[meta.artwork.length - 1].src;
        }
      }

      // C. Look up details in initialState for active track
      if (track.spotifyTrackId && state) {
        var sData = getSpotifyDataFromEntities(state, track.spotifyTrackId);
        if (sData) {
          if (!track.title) track.title = sData.title;
          if (!track.artist) track.artist = sData.artist;
          if (!track.album) track.album = sData.album;
          if (!track.coverUrl) track.coverUrl = sData.coverUrl;
          if (!track.duration) track.duration = sData.duration;
        }
      }

      // D. If not playing, check if on a track, album, or playlist page
      if (!track.title || !track.spotifyTrackId) {
        var path = window.location.pathname;

        // Single track page: /track/4ANiXNtcLEPQao9t02qEJy
        var tm = path.match(new RegExp('/track/([a-zA-Z0-9]+)'));
        if (tm) {
          track.spotifyTrackId = tm[1];
          if (state) {
            var stData = getSpotifyDataFromEntities(state, track.spotifyTrackId);
            if (stData) {
              track.title = stData.title;
              track.artist = stData.artist;
              track.album = stData.album;
              track.coverUrl = stData.coverUrl;
              track.duration = stData.duration;
            }
          }
        }
        // Album or Playlist page: /album/0XcZTfFIXZOCdYoiqESnCJ
        else if (path.includes('/album/') || path.includes('/playlist/')) {
          // Check selected row or first row
          var selRow = document.querySelector('[data-testid="tracklist-row"][aria-selected="true"]') || document.querySelector('[data-testid="tracklist-row"]');
          if (selRow) {
            var rLink = selRow.querySelector('a[href*="/track/"]');
            var rm = rLink ? (rLink.getAttribute('href') || '').match(new RegExp('/track/([a-zA-Z0-9]+)')) : null;
            if (rm) track.spotifyTrackId = rm[1];
          }

          // Fetch from initialState
          if (state) {
            var albData = getSpotifyDataFromEntities(state, track.spotifyTrackId);
            if (albData) {
              if (!track.title) track.title = albData.title;
              if (!track.artist) track.artist = albData.artist;
              if (!track.album) track.album = albData.album;
              if (!track.coverUrl) track.coverUrl = albData.coverUrl;
              if (!track.duration) track.duration = albData.duration;
              if (!track.spotifyTrackId) track.spotifyTrackId = albData.id;
            }
          }

          // Fallback to DOM elements on the page
          if (!track.title && selRow) {
            var rTitle = selRow.querySelector('a[href*="/track/"] div, [data-testid="internal-track-link"] div, div[dir="auto"]');
            if (rTitle && rTitle.textContent) track.title = rTitle.textContent.trim();
          }
          if (!track.album) {
            var h1 = document.querySelector('h1[data-encore-id="text"], [data-testid="entityTitle"] h1, h1');
            if (h1 && h1.textContent) track.album = h1.textContent.trim();
          }
          if (!track.artist) {
            var art = document.querySelector('a[data-testid="creator-link"], header a[href*="/artist/"]');
            if (art && art.textContent) track.artist = art.textContent.trim();
          }
          if (!track.coverUrl) {
            var img = document.querySelector('img[data-testid="entity-image"], header img');
            if (img) track.coverUrl = img.getAttribute('src') || '';
          }
        }
      }
    }

    // 6. YouTube Music metadata parser. It never reads the media element URL.
    else if (host === 'music.youtube.com') {
      track.source = 'extension_youtube_music';
      try {
        var ytPageUrl = new URL(window.location.href);
        track.youtubeMusicVideoId = ytPageUrl.searchParams.get('v') || '';
        if (!track.youtubeMusicVideoId) {
          var ytPathMatch = ytPageUrl.pathname.match(new RegExp('/watch/([a-zA-Z0-9_-]+)'));
          if (ytPathMatch) track.youtubeMusicVideoId = ytPathMatch[1];
        }
      } catch(e) {}
      if (!track.youtubeMusicVideoId) {
        var ytCanonical = document.querySelector('link[rel="canonical"], meta[property="og:url"]');
        if (ytCanonical) {
          var ytCanonicalUrl = ytCanonical.getAttribute('href') || ytCanonical.getAttribute('content') || '';
          var ytCanonicalMatch = ytCanonicalUrl.match(new RegExp('[?&]v=([a-zA-Z0-9_-]+)'));
          if (ytCanonicalMatch) track.youtubeMusicVideoId = ytCanonicalMatch[1];
        }
      }
      if (!track.youtubeMusicVideoId) {
        var ytVideoEl = document.querySelector('ytmusic-player-bar[video-id], ytmusic-player[video-id]');
        if (ytVideoEl) track.youtubeMusicVideoId = ytVideoEl.getAttribute('video-id') || '';
      }

      var ytPlayerBar = document.querySelector('ytmusic-player-bar');
      var ytTitle = ytPlayerBar && ytPlayerBar.querySelector('.title');
      if (ytTitle && ytTitle.textContent) track.title = ytTitle.textContent.trim();

      var ytByline = ytPlayerBar && ytPlayerBar.querySelector('.byline');
      if (ytByline) {
        var ytCredits = Array.from(ytByline.querySelectorAll('a'))
          .map(function(link) { return (link.textContent || '').trim(); })
          .filter(Boolean);
        if (ytCredits.length > 0) track.artist = ytCredits[0];
        if (ytCredits.length > 1) track.album = ytCredits[ytCredits.length - 1];
      }

      var ytCover = ytPlayerBar && ytPlayerBar.querySelector('img.image, img');
      if (ytCover) track.coverUrl = ytCover.currentSrc || ytCover.getAttribute('src') || '';

      var ytTimeInfo = ytPlayerBar && ytPlayerBar.querySelector('.time-info');
      var ytTimeText = ytTimeInfo && ytTimeInfo.textContent ? ytTimeInfo.textContent : '';
      var ytTotalTime = ytTimeText.split('/').pop().trim();
      var ytTimeMatch = ytTotalTime.match(/^(?:(\\d+):)?(\\d{1,2}):(\\d{2})$/);
      if (ytTimeMatch) {
        track.duration = Number(ytTimeMatch[1] || 0) * 3600 + Number(ytTimeMatch[2]) * 60 + Number(ytTimeMatch[3]);
      }

      if ((!track.title || !track.artist) && navigator.mediaSession && navigator.mediaSession.metadata) {
        var ytMeta = navigator.mediaSession.metadata;
        if (!track.title) track.title = ytMeta.title || '';
        if (!track.artist) track.artist = ytMeta.artist || '';
        if (!track.album) track.album = ytMeta.album || '';
        if (!track.coverUrl && ytMeta.artwork && ytMeta.artwork.length > 0) {
          track.coverUrl = ytMeta.artwork[ytMeta.artwork.length - 1].src;
        }
      }

      if (!track.title) {
        var ytMetaTitle = document.querySelector('meta[property="og:title"]');
        if (ytMetaTitle) track.title = ytMetaTitle.getAttribute('content') || '';
      }
    }

    // 7. Inspect direct audio elements only on Yandex and VK pages.
    if (host.includes('yandex.') || host.includes('vk.')) {
      var audioTags = document.querySelectorAll('audio');
      for (var k = 0; k < audioTags.length; k++) {
        var a = audioTags[k];
        if (!a.paused || a.currentTime > 0) {
          if (a.duration && !isNaN(a.duration) && track.duration === 0) {
            if (a.duration > 35) track.duration = Math.round(a.duration);
          }
          if (a.currentSrc && a.currentSrc.startsWith('http') && !track.audioStreamUrl) {
            var isSnippet = a.currentSrc.includes('p.scdn.co') ||
                            a.currentSrc.includes('mp3-preview') ||
                            a.currentSrc.includes('snippet') ||
                            a.currentSrc.includes('preview') ||
                            (a.duration && a.duration <= 35);
            if (!isSnippet) {
              track.audioStreamUrl = a.currentSrc;
            }
          }
          break;
        }
      }
    }

    return track;
  }

  // Parse Spotify initialState script tag
  function getSpotifyInitialState() {
    try {
      var el = document.getElementById('initialState');
      if (!el || !el.textContent) return null;
      var raw = el.textContent.trim();
      var jsonStr = atob(raw);
      return JSON.parse(jsonStr);
    } catch(e) {
      return null;
    }
  }

  // Extract track, album, artist, preview data from Spotify initialState
  function getSpotifyDataFromEntities(state, targetId) {
    if (!state || !state.entities || !state.entities.items) return null;
    var items = state.entities.items;

    // 1. Direct track lookup by ID
    if (targetId) {
      var trackKey = 'spotify:track:' + targetId;
      var trk = items[trackKey];
      if (trk) {
        var artistName = '';
        if (trk.firstArtist && trk.firstArtist.profile) {
          artistName = trk.firstArtist.profile.name;
          if (trk.otherArtists && trk.otherArtists.length) {
            artistName += ', ' + trk.otherArtists.map(function(a) { return a.profile ? a.profile.name : a.name; }).join(', ');
          }
        } else if (trk.artists && trk.artists.items) {
          artistName = trk.artists.items.map(function(a) { return a.profile ? a.profile.name : a.name; }).join(', ');
        }
        var cov = '';
        if (trk.albumOfTrack && trk.albumOfTrack.coverArt && trk.albumOfTrack.coverArt.sources) {
          var srcArr = trk.albumOfTrack.coverArt.sources;
          cov = srcArr[srcArr.length - 1] ? srcArr[srcArr.length - 1].url : '';
        }
        return {
          id: targetId,
          title: trk.name || '',
          artist: artistName,
          album: (trk.albumOfTrack && trk.albumOfTrack.name) ? trk.albumOfTrack.name : '',
          coverUrl: cov,
          duration: trk.duration && trk.duration.totalMilliseconds ? Math.round(trk.duration.totalMilliseconds / 1000) : 0,
          audioStreamUrl: '' // Do not propagate 30s preview URL as audio stream
        };
      }
    }

    // 2. Lookup by album
    for (var k in items) {
      if (k.startsWith('spotify:album:')) {
        var alb = items[k];
        var albName = alb.name || '';
        var albArtist = (alb.artists && alb.artists.items) ? alb.artists.items.map(function(a) { return a.profile ? a.profile.name : a.name; }).join(', ') : '';
        var albCover = '';
        if (alb.coverArt && alb.coverArt.sources) {
          var sArr = alb.coverArt.sources;
          albCover = sArr[sArr.length - 1] ? sArr[sArr.length - 1].url : '';
        }

        var trkList = (alb.tracksV2 && alb.tracksV2.items) ? alb.tracksV2.items : ((alb.tracks && alb.tracks.items) ? alb.tracks.items : []);
        if (trkList.length > 0) {
          if (targetId) {
            for (var ti = 0; ti < trkList.length; ti++) {
              var itemTrk = trkList[ti].track || trkList[ti];
              var tid = itemTrk.id || (itemTrk.uri ? itemTrk.uri.replace('spotify:track:', '') : '');
              if (tid === targetId) {
                var art = (itemTrk.artists && itemTrk.artists.items) ? itemTrk.artists.items.map(function(a) { return a.profile ? a.profile.name : a.name; }).join(', ') : albArtist;
                return {
                  id: tid,
                  title: itemTrk.name || '',
                  artist: art,
                  album: albName,
                  coverUrl: albCover,
                  duration: (itemTrk.duration && itemTrk.duration.totalMilliseconds) ? Math.round(itemTrk.duration.totalMilliseconds / 1000) : 0,
                  audioStreamUrl: '' // Do not propagate 30s preview URL as audio stream
                };
              }
            }
          } else {
            var fTrk = trkList[0].track || trkList[0];
            var fId = fTrk.id || (fTrk.uri ? fTrk.uri.replace('spotify:track:', '') : '');
            var fArt = (fTrk.artists && fTrk.artists.items) ? fTrk.artists.items.map(function(a) { return a.profile ? a.profile.name : a.name; }).join(', ') : albArtist;
            return {
              id: fId,
              title: fTrk.name || '',
              artist: fArt,
              album: albName,
              coverUrl: albCover,
              duration: (fTrk.duration && fTrk.duration.totalMilliseconds) ? Math.round(fTrk.duration.totalMilliseconds / 1000) : 0,
              audioStreamUrl: '' // Do not propagate 30s preview URL as audio stream
            };
          }
        }
      }
    }
    return null;
  }

  // In-row direct download button for Spotify album and playlist rows
  function injectSpotifyRowButtons() {
    if (!window.location.hostname.includes('spotify.com')) return;
    var rows = document.querySelectorAll('[data-testid="tracklist-row"]');
    if (!rows || rows.length === 0) return;

    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (row.querySelector('.auracloud-row-dl-btn')) continue;

      var rowLink = row.querySelector('a[href*="/track/"]');
      var href = rowLink ? (rowLink.getAttribute('href') || '') : '';
      var m = href.match(new RegExp('/track/([a-zA-Z0-9]+)'));
      var trackId = m ? m[1] : '';

      var rowTitleEl = row.querySelector('a[href*="/track/"] div, [data-testid="internal-track-link"] div, div[dir="auto"]');
      var rowTitle = rowTitleEl && rowTitleEl.textContent ? rowTitleEl.textContent.trim() : ('Track ' + (i + 1));

      var btn = document.createElement('button');
      btn.className = 'auracloud-row-dl-btn';
      btn.setAttribute('title', 'Save “' + rowTitle + '” to AuraCloud');
      btn.innerHTML = brandIcon;
      btn.setAttribute('data-track-id', trackId);

      var targetCell = row.querySelector('div[data-encore-id="text"]:last-child') || row.lastElementChild;
      if (targetCell) {
        targetCell.style.display = 'inline-flex';
        targetCell.style.alignItems = 'center';
        targetCell.appendChild(btn);
      } else {
        row.appendChild(btn);
      }

      btn.addEventListener('click', (function(r, b, tid, title) {
        return function(e) {
          e.stopPropagation();
          e.preventDefault();
          captureSpotifyRow(r, b, tid, title);
        };
      })(row, btn, trackId, rowTitle));
    }
  }

  function captureSpotifyRow(row, btn, trackId, title) {
    var state = getSpotifyInitialState();
    var entityData = trackId ? getSpotifyDataFromEntities(state, trackId) : null;

    var artist = (entityData && entityData.artist) ? entityData.artist : '';
    if (!artist) {
      var artEl = row.querySelector('a[href*="/artist/"], span a');
      if (artEl && artEl.textContent) artist = artEl.textContent.trim();
      if (!artist) {
        var hdrArt = document.querySelector('a[data-testid="creator-link"], header a[href*="/artist/"]');
        if (hdrArt && hdrArt.textContent) artist = hdrArt.textContent.trim();
      }
    }

    var album = (entityData && entityData.album) ? entityData.album : '';
    if (!album) {
      var hdrAlb = document.querySelector('h1[data-encore-id="text"], [data-testid="entityTitle"] h1, h1');
      if (hdrAlb && hdrAlb.textContent) album = hdrAlb.textContent.trim();
    }

    var coverUrl = (entityData && entityData.coverUrl) ? entityData.coverUrl : '';
    if (!coverUrl) {
      var hdrImg = document.querySelector('img[data-testid="entity-image"], header img');
      if (hdrImg) coverUrl = hdrImg.getAttribute('src') || '';
    }

    var duration = (entityData && entityData.duration) ? entityData.duration : 0;

    btn.classList.remove('success', 'error');
    btn.classList.add('loading');
    btn.innerHTML = '⏳';

    var pill = document.getElementById('auracloud-quick-pill');
    var label = pill ? pill.querySelector('.auracloud-label') : null;
    if (pill && label) {
      pill.classList.add('loading');
      label.textContent = '⬇️ Downloading: ' + title + '...';
    }

    chrome.runtime.sendMessage({
      type: 'INGEST_TRACK',
      payload: {
        title: title,
        artist: artist || 'Spotify Artist',
        album: album || 'Spotify Web Capture',
        coverUrl: coverUrl,
        duration: duration || 180,
        source: 'extension_spotify',
        sourceUrl: window.location.href,
        spotifyTrackId: trackId,
      }
    }, function(res) {
      btn.classList.remove('loading');
      if (pill) pill.classList.remove('loading');

      if (res && res.success) {
        btn.classList.add('success');
        btn.innerHTML = '✅';
        if (pill && label) {
          pill.classList.add('success');
          label.textContent = '✅ Saved to AuraCloud!';
          setTimeout(function() {
            pill.classList.remove('success');
            label.textContent = 'Save to AuraCloud';
          }, 3500);
        }
        setTimeout(function() {
          btn.classList.remove('success');
          btn.innerHTML = brandIcon;
        }, 5000);
      } else {
        btn.classList.add('error');
        btn.innerHTML = '❌';
        var errMsg = (res && res.error) ? res.error : 'Upload failed';
        console.error('[AuraCloud Ingester Error]', errMsg);
        if (pill && label) {
          pill.classList.add('error');
          label.textContent = '❌ ' + errMsg;
          setTimeout(function() {
            pill.classList.remove('error');
            label.textContent = 'Save to AuraCloud';
          }, 3500);
        }
        setTimeout(function() {
          btn.classList.remove('error');
          btn.innerHTML = brandIcon;
        }, 4000);
      }
    });
  }

  // In-row direct download button for VKontakte tracks (chart, explore, playlists)
  function injectVkRowButtons() {
    if (!window.location.hostname.includes('vk.')) return;
    var rows = document.querySelectorAll('.audio_row, [class*="AudioRow__root"], [class*="audio_row"]');
    if (!rows || rows.length === 0) return;

    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (row.querySelector('.auracloud-row-dl-btn')) continue;

      var titleEl = row.querySelector('.audio_row__title_inner, [class*="AudioRow__title"]');
      var title = titleEl && titleEl.textContent ? titleEl.textContent.trim() : '';
      var artistEl = row.querySelector('.audio_row__performers, [class*="AudioRow__artists"]');
      var artist = artistEl && artistEl.textContent ? artistEl.textContent.trim() : '';

      var btn = document.createElement('button');
      btn.className = 'auracloud-row-dl-btn';
      btn.setAttribute('title', 'Save “' + (title || 'track') + '” to AuraCloud');
      btn.innerHTML = brandIcon;

      var actions = row.querySelector('.audio_row__actions, [class*="AudioRow__actions"]');
      if (actions) {
        actions.appendChild(btn);
      } else {
        row.appendChild(btn);
      }

      btn.addEventListener('click', (function(r, b, t, a) {
        return function(e) {
          e.stopPropagation();
          e.preventDefault();
          captureVkRow(r, b, t, a);
        };
      })(row, btn, title, artist));
    }
  }

  function captureVkRow(row, btn, title, artist) {
    btn.classList.remove('success', 'error');
    btn.classList.add('loading');
    btn.innerHTML = '⏳';

    var streamUrl = '';
    var duration = 0;
    var coverUrl = '';

    var dAudio = row.getAttribute('data-audio');
    if (dAudio) {
      try {
        var aData = JSON.parse(dAudio);
        if (Array.isArray(aData)) {
          if (aData[3] && !title) title = aData[3];
          if (aData[4] && !artist) artist = aData[4];
          if (aData[5]) duration = Number(aData[5]);
          if (aData[2] && aData[2].startsWith('http')) streamUrl = aData[2];
          if (aData[14]) coverUrl = aData[14];
        }
      } catch(e) {}
    }

    var coverEl = row.querySelector('.audio_row__cover, [class*="AudioRow__cover"] img, img');
    if (coverEl && !coverUrl) coverUrl = coverEl.getAttribute('src') || '';

    var pill = document.getElementById('auracloud-quick-pill');
    var label = pill ? pill.querySelector('.auracloud-label') : null;
    if (pill && label) {
      pill.classList.add('loading');
      label.textContent = '⬇️ Downloading: ' + (title || 'VK') + '...';
    }

    chrome.runtime.sendMessage({
      type: 'INGEST_TRACK',
      payload: {
        title: title || 'VK Track',
        artist: artist || 'VK Artist',
        album: 'VK Music',
        coverUrl: coverUrl,
        duration: duration || 180,
        source: 'extension_vk',
        sourceUrl: window.location.href,
        audioStreamUrl: streamUrl
      }
    }, function(res) {
      btn.classList.remove('loading');
      if (pill) pill.classList.remove('loading');

      if (res && res.success) {
        btn.classList.add('success');
        btn.innerHTML = '✅';
        if (pill && label) {
          pill.classList.add('success');
          label.textContent = '✅ Saved to AuraCloud!';
          setTimeout(function() {
            pill.classList.remove('success');
            label.textContent = 'Save to AuraCloud';
          }, 3500);
        }
        setTimeout(function() {
          btn.classList.remove('success');
          btn.innerHTML = brandIcon;
        }, 5000);
      } else {
        btn.classList.add('error');
        btn.innerHTML = '❌';
        var errMsg = (res && res.error) ? res.error : 'Upload failed';
        console.error('[AuraCloud Ingester Error]', errMsg);
        if (pill && label) {
          pill.classList.add('error');
          label.textContent = '❌ Error';
          setTimeout(function() {
            pill.classList.remove('error');
            label.textContent = 'Save to AuraCloud';
          }, 3500);
        }
        setTimeout(function() {
          btn.classList.remove('error');
          btn.innerHTML = brandIcon;
        }, 4000);
      }
    });
  }

  function showCaptureNotice(pill, message) {
    pill.classList.remove('loading', 'success');
    pill.classList.add('error');
    var label = pill.querySelector('.auracloud-label');
    if (label) label.textContent = message;
    setTimeout(function() {
      pill.classList.remove('error');
      if (label) label.textContent = 'Save to AuraCloud';
    }, 3500);
  }

  // Create floating quick-capture button
  function createFloatingButton() {
    if (document.getElementById('auracloud-quick-pill')) return;

    const pill = document.createElement('div');
    pill.id = 'auracloud-quick-pill';
    pill.innerHTML = \`
      <div class="auracloud-pill-inner">
        <span class="auracloud-icon">\${brandIcon}</span>
        <span class="auracloud-label">Save to AuraCloud</span>
      </div>
    \`;
    document.body.appendChild(pill);

    pill.addEventListener('click', function() {
      window.dispatchEvent(new CustomEvent('AURACLOUD_FORCE_SYNC'));

      setTimeout(function() {
        var track = detectCurrentTrack();
        if (!track.title && !track.yandexTrackId && !track.spotifyTrackId && !track.youtubeMusicVideoId) {
          if (host.includes('spotify.com')) {
            showCaptureNotice(pill, 'Select a track or start playback in Spotify.');
          } else if (host === 'music.youtube.com') {
            showCaptureNotice(pill, 'Select a track or start playback in YouTube Music.');
          } else if (host.includes('vk.com') || host.includes('vk.ru')) {
            showCaptureNotice(pill, 'Start playing a track on VK.');
          } else {
            showCaptureNotice(pill, 'Start playing a track on Yandex Music.');
          }
          return;
        }

        pill.classList.remove('success', 'error');
        pill.classList.add('loading');

        var label = pill.querySelector('.auracloud-label');
        if (track.source === 'extension_yandex' || track.yandexTrackId) {
          label.textContent = '⬇️ Downloading MP3 (320 kbps)...';
        } else if (track.source === 'extension_spotify' || track.spotifyTrackId) {
          label.textContent = '⬇️ Downloading from Spotify...';
        } else if (track.source === 'extension_youtube_music' || track.youtubeMusicVideoId) {
          label.textContent = '⬇️ Downloading from YouTube Music...';
        } else if (track.source === 'extension_vk') {
          label.textContent = '⬇️ Downloading from VK Music...';
        } else {
          label.textContent = '⚡ Capturing audio stream...';
        }

        console.log('[AuraCloud Ingester] Sending track capture payload:', track);

        chrome.runtime.sendMessage({
          type: 'INGEST_TRACK',
          payload: {
            title: track.title || 'Track #' + (track.spotifyTrackId || track.youtubeMusicVideoId || track.yandexTrackId || 'Unknown'),
            artist: track.artist || (track.source === 'extension_spotify' ? 'Spotify Artist' : (track.source === 'extension_youtube_music' ? 'YouTube Music Artist' : (track.source === 'extension_vk' ? 'VK Artist' : 'Yandex Music Artist'))),
            album: track.album || (track.source === 'extension_spotify' ? 'Spotify Web Capture' : (track.source === 'extension_youtube_music' ? 'YouTube Music Capture' : (track.source === 'extension_vk' ? 'VK Music Capture' : 'Yandex Web Capture'))),
            coverUrl: track.coverUrl,
            duration: track.duration || 180,
            source: track.source || (track.spotifyTrackId ? 'extension_spotify' : (track.youtubeMusicVideoId ? 'extension_youtube_music' : 'extension_yandex')),
            sourceUrl: track.sourceUrl,
            audioStreamUrl: track.audioStreamUrl,
            yandexTrackId: track.yandexTrackId,
            spotifyTrackId: track.spotifyTrackId,
            youtubeMusicVideoId: track.youtubeMusicVideoId,
          }
        }, function(response) {
          pill.classList.remove('loading');

          if (response && response.success) {
            pill.classList.add('success');
            label.textContent = '✅ Saved to AuraCloud!';
            setTimeout(function() {
              pill.classList.remove('success');
              label.textContent = 'Save to AuraCloud';
            }, 3500);
          } else {
            pill.classList.add('error');
            var errMsg = (response && response.error) ? response.error : 'Upload failed';
            console.error('[AuraCloud Ingester Error]', errMsg);
            label.textContent = '❌ ' + errMsg;
            setTimeout(function() {
              pill.classList.remove('error');
              label.textContent = 'Save to AuraCloud';
            }, 4000);
          }
        });
      }, 100);
    });
  }

  // Listen to message from popup
  chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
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
})();
`;

  const contentCss = `/* Floating Ingestion Pill Styles */
#auracloud-quick-pill {
  position: fixed;
  bottom: 24px;
  right: 24px;
  z-index: 999999;
  background: #090d16;
  color: #f8fafc;
  border: 1px solid #334155;
  border-radius: 9999px;
  padding: 8px 18px;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  font-size: 13px;
  font-weight: 600;
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.6), 0 8px 10px -6px rgba(0, 0, 0, 0.4);
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  display: flex;
  align-items: center;
  user-select: none;
}
#auracloud-quick-pill:hover {
  transform: translateY(-2px);
  background: #1e293b;
  border-color: #64748b;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.7);
}
.auracloud-pill-inner {
  display: flex;
  align-items: center;
  gap: 8px;
}
#auracloud-quick-pill.loading {
  opacity: 0.85;
  background: #1e1b4b;
  border-color: #6366f1;
  cursor: wait;
}
#auracloud-quick-pill.success {
  background: #064e3b;
  border-color: #10b981;
}
#auracloud-quick-pill.error {
  background: #881337;
  border-color: #f43f5e;
}
.auracloud-row-dl-btn {
  background: transparent;
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: #a7a7a7;
  border-radius: 9999px;
  width: 26px;
  height: 26px;
  margin-left: 8px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  transition: all 0.2s ease;
  user-select: none;
  padding: 0;
  box-sizing: border-box;
}
.auracloud-row-dl-btn:hover {
  background: #1db954;
  color: #000;
  border-color: #1db954;
  transform: scale(1.1);
}
.auracloud-row-dl-btn.loading {
  background: #1e1b4b;
  border-color: #6366f1;
  cursor: wait;
}
.auracloud-row-dl-btn.success {
  background: #064e3b;
  color: #10b981;
  border-color: #10b981;
}
.auracloud-row-dl-btn.error {
  background: #881337;
  color: #f43f5e;
  border-color: #f43f5e;
}
`;

  const popupHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>AuraCloud Ingestion</title>
  <style>
    body {
      width: 330px;
      margin: 0;
      padding: 16px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #090d16;
      color: #e2e8f0;
      font-size: 13px;
    }
    h2 {
      margin: 0 0 12px;
      font-size: 15px;
      display: flex;
      align-items: center;
      gap: 8px;
      color: #38bdf8;
    }
    .badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 9999px;
      font-size: 11px;
      font-weight: 600;
    }
    .badge-ok { background: #064e3b; color: #34d399; }
    .badge-err { background: #7f1d1d; color: #f87171; }
    .quality-badge {
      display: inline-block;
      padding: 3px 8px;
      background: rgba(242, 125, 38, 0.15);
      color: #f27d26;
      border: 1px solid rgba(242, 125, 38, 0.3);
      border-radius: 6px;
      font-size: 11px;
      margin-bottom: 12px;
      font-weight: 500;
    }
    label {
      display: block;
      margin-top: 10px;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #94a3b8;
    }
    input {
      width: 100%;
      box-sizing: border-box;
      padding: 8px 10px;
      margin-top: 4px;
      border-radius: 6px;
      border: 1px solid #334155;
      background: #1e293b;
      color: #f8fafc;
      font-size: 12px;
    }
    button {
      width: 100%;
      margin-top: 12px;
      padding: 10px;
      border-radius: 6px;
      border: none;
      background: #0284c7;
      color: white;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s;
    }
    button:hover { background: #0369a1; }
    .secondary-btn {
      background: #1e293b;
      border: 1px solid #334155;
      margin-top: 8px;
    }
    .secondary-btn:hover { background: #334155; }
    #status-msg {
      margin-top: 10px;
      font-size: 12px;
      text-align: center;
    }
  </style>
</head>
<body>
  <h2><img src="AuraCloud.svg" alt="" width="28" height="28" style="vertical-align:middle"> AuraCloud Ingester</h2>
  <div class="quality-badge">⚡ Full tracks at 320 kbps</div>

  <div style="background: #1e293b; padding: 12px; border-radius: 8px; margin-bottom: 12px; border: 1px solid #334155;">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
      <span style="font-weight: 600; font-size: 12px; color: #f8fafc;">Yandex Music:</span>
      <span id="yandex-status" class="badge badge-err">Checking...</span>
    </div>
    <div style="font-size: 11px; color: #94a3b8; line-height: 1.4; margin-bottom: 8px;">
      Sign in to Yandex to save full tracks at 320 kbps. Without sign-in, only 30-second previews are available.
    </div>
    <button id="auth-yandex-btn" style="margin-top: 0; background: #e11d48; padding: 8px; font-size: 12px;">🔑 Sign in to Yandex</button>
    <div id="yandex-msg" style="margin-top: 6px; font-size: 11px; text-align: center;"></div>
  </div>

  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
    <span>Server status:</span>
    <span id="server-status" class="badge badge-err">Checking...</span>
  </div>

  <label>Server URL</label>
  <input type="text" id="serverUrl" placeholder="https://..." value="${serverUrl}">

  <label>API Key (Bearer)</label>
  <input type="password" id="apiKey" placeholder="mc_live_..." value="${defaultApiKey}">

  <button id="save-btn">Save settings</button>
  <button id="capture-btn" class="secondary-btn">⚡ Save current track</button>
  <div id="status-msg"></div>

  <script src="popup.js"></script>
</body>
</html>
`;

  const popupJs = `document.addEventListener('DOMContentLoaded', () => {
  const serverInput = document.getElementById('serverUrl');
  const keyInput = document.getElementById('apiKey');
  const statusBadge = document.getElementById('server-status');
  const statusMsg = document.getElementById('status-msg');
  const yandexStatus = document.getElementById('yandex-status');
  const yandexMsg = document.getElementById('yandex-msg');
  const authYandexBtn = document.getElementById('auth-yandex-btn');

  chrome.storage.local.get(['serverUrl', 'apiKey'], (res) => {
    if (res.serverUrl) serverInput.value = res.serverUrl;
    if (res.apiKey) keyInput.value = res.apiKey;
    testConnection();
    checkYandexAuth();
  });

  function checkYandexAuth() {
    chrome.runtime.sendMessage({ type: 'CHECK_YANDEX_AUTH' }, (res) => {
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

    chrome.runtime.sendMessage({ type: 'AUTH_YANDEX_1CLICK' }, (res) => {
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

  document.getElementById('save-btn').addEventListener('click', () => {
    const serverUrl = serverInput.value.trim();
    const apiKey = keyInput.value.trim();
    chrome.storage.local.set({ serverUrl, apiKey }, () => {
      statusMsg.textContent = 'Settings saved.';
      statusMsg.style.color = '#34d399';
      testConnection();
      setTimeout(() => statusMsg.textContent = '', 2500);
    });
  });

  function testConnection() {
    chrome.runtime.sendMessage({ type: 'CHECK_SERVER_STATUS' }, (res) => {
      if (res && res.success) {
        statusBadge.textContent = 'Connected';
        statusBadge.className = 'badge badge-ok';
      } else {
        statusBadge.textContent = 'Unavailable';
        statusBadge.className = 'badge badge-err';
      }
    });
  }

  document.getElementById('capture-btn').addEventListener('click', () => {
    statusMsg.textContent = 'Checking active tab...';
    statusMsg.style.color = '#38bdf8';
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs[0]?.id) return;
      chrome.tabs.sendMessage(tabs[0].id, { action: 'TRIGGER_CAPTURE' }, (res) => {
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
`;

  const readme = `# AuraCloud Ingestion Extension (Manifest V3)
Save tracks from Yandex Music, VK, Spotify Web, and YouTube Music to your AuraCloud library.

## Install in Chrome, Brave, Edge, or another Chromium browser
1. Open \`chrome://extensions/\` and turn on Developer mode.
2. Select **Load unpacked** and choose the extracted extension folder.
3. Open the AuraCloud extension and save the server URL and API key.
4. Play a track on a supported site and select **Save to AuraCloud**.
`;

  return {
    'manifest.json': JSON.stringify(manifest, null, 2),
    'bridge.js': bridgeJs,
    'background.js': backgroundJs,
    'content.js': contentJs,
    'content.css': contentCss,
    'popup.html': popupHtml,
    'popup.js': popupJs,
    'README.md': readme,
    'AuraCloud.svg': readFileSync(join(iconsDir, 'AuraCloud.svg'), 'utf8'),
    'AuraCloud-128.png': readFileSync(join(iconsDir, 'AuraCloud-128.png'), 'base64'),
  };
}

export async function createExtensionZip(serverUrl: string = '', defaultApiKey: string = ''): Promise<Buffer> {
  const files = generateExtensionFiles(serverUrl, defaultApiKey);
  const zip = new JSZip();
  const now = new Date();

  for (const [filename, content] of Object.entries(files)) {
    zip.file(filename, content, {
      base64: filename.endsWith('.png'),
      date: now,
      createFolders: true,
      unixPermissions: 0o644,
      dosPermissions: 0x20,
    });
  }

  return await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
    platform: 'DOS',
  });
}
