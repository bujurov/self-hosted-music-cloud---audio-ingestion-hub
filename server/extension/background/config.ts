import { normalizePreferredSource, type PreferredSource } from '../shared/preferences.ts';

export const serverConfig: {
  serverUrl: string;
  apiKey: string;
  preferredSource: PreferredSource;
} = {
  serverUrl: __AURACLOUD_SERVER_URL__,
  apiKey: __AURACLOUD_DEFAULT_API_KEY__,
  preferredSource: 'auto',
};

export function initServerConfig(): void {
  chrome.storage.local.get(['serverUrl', 'apiKey', 'preferredSource'], (res: any) => {
    if (res.serverUrl) serverConfig.serverUrl = res.serverUrl;
    if (res.apiKey) serverConfig.apiKey = res.apiKey;
    serverConfig.preferredSource = normalizePreferredSource(res.preferredSource);
  });

  chrome.storage.onChanged.addListener((changes: any) => {
    if (changes.serverUrl) serverConfig.serverUrl = changes.serverUrl.newValue;
    if (changes.apiKey) serverConfig.apiKey = changes.apiKey.newValue;
    if (changes.preferredSource) {
      serverConfig.preferredSource = normalizePreferredSource(changes.preferredSource.newValue);
    }
  });
}
