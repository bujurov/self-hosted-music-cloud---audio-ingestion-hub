export function createManifest(serverUrl: string = '') {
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
  return manifest;
}
