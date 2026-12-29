import { bufferToBase64 } from '../audio/base64.ts';
import { md5 } from '../audio/md5.ts';
import type { AudioResult } from '../types.ts';

// Yandex Music 1-Click Silent OAuth Token Extractor
// Uses official 1st-party Yandex Music client_id (redirects to music.yandex.ru/#access_token=...)
const YANDEX_OAUTH_CLIENT_ID = '23cabbbdc6cd418abb4b39c32c41195d';

export async function getYandexToken(forceRefresh = false): Promise<string | null> {
  return new Promise<string | null>((resolve) => {
    chrome.storage.local.get(['yandex_token'], async (res: any) => {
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
          } catch (e) {}
          console.warn('[AuraCloud Engine] Yandex OAuth acquisition timed out.');
          resolve(null);
        }, 12000);

        function tabListener(tabId: number, changeInfo: any, updatedTab: any) {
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
export async function downloadYandexTrack(trackId: string): Promise<AudioResult> {
  console.log('[AuraCloud Engine] Requesting full track download info for Yandex Track ID:', trackId);

  // 1. Get or refresh OAuth token (required by Yandex to serve full 320 kbps tracks instead of 30-sec previews)
  let token = await getYandexToken(false);

  async function queryDownloadInfo(authToken: string | null): Promise<{ data: any; status: number } | null> {
    const candidateUrls = [
      'https://api.music.yandex.net/tracks/' + encodeURIComponent(trackId) + '/download-info',
      'https://api.music.yandex.ru/tracks/' + encodeURIComponent(trackId) + '/download-info'
    ];
    for (const url of candidateUrls) {
      try {
        const headers: Record<string, string> = {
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

  let infoResult: { data: any; status: number } | null = null;

  // Step A: Query with current token if available
  if (token) {
    infoResult = await queryDownloadInfo(token);
    // If token gave no results or only preview tracks, try refreshing token once
    if (!infoResult || !infoResult.data.result.some((item: any) => item.preview === false)) {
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
  const fullTracks = list.filter((i: any) => i.preview === false);

  if (fullTracks.length === 0) {
    // Only 30-sec previews available! Throw a clear actionable error so user is not left with a stub
    throw new Error('Yandex Music returned a 30-second preview. Sign in to Yandex from the AuraCloud extension to save full tracks at 320 kbps.');
  }

  // Pick highest bitrate MP3 (320 kbps)
  const mp3s = fullTracks.filter((i: any) => i.codec === 'mp3').sort((a: any, b: any) => (b.bitrateInKbps || 0) - (a.bitrateInKbps || 0));
  const best = mp3s[0] || fullTracks[0];

  if (!best.downloadInfoUrl) {
    throw new Error('Yandex returned no download URL for track ' + trackId + '.');
  }

  console.log('[AuraCloud Engine] Selected FULL track stream:', best.codec, best.bitrateInKbps, 'kbps (preview: ' + Boolean(best.preview) + '). Fetching storage coordinates...');

  // Fetch XML with storage coordinates
  const xmlHeaders: Record<string, string> = {};
  if (token) {
    xmlHeaders['Authorization'] = 'OAuth ' + token;
  }
  const xmlRes = await fetch(best.downloadInfoUrl, { headers: xmlHeaders });
  if (!xmlRes.ok) {
    throw new Error('Could not get Yandex storage server details: HTTP ' + xmlRes.status);
  }
  const xmlText = await xmlRes.text();

  const host = xmlText.match(/<host>(.*?)<\/host>/)?.[1];
  const path = xmlText.match(/<path>(.*?)<\/path>/)?.[1];
  const ts = xmlText.match(/<ts>(.*?)<\/ts>/)?.[1];
  const s = xmlText.match(/<s>(.*?)<\/s>/)?.[1];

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

// Search Yandex Music catalog for cross-platform matches (e.g. from Spotify or VK)
export async function searchYandexMusicCandidates(query: string): Promise<any[]> {
  try {
    let token = await getYandexToken(false);
    if (!token) {
      token = await getYandexToken(true);
    }
    const cleanQuery = query.replace(/[()\[\]{}]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleanQuery) return [];

    const searchUrls = [
      'https://api.music.yandex.net/search?text=' + encodeURIComponent(cleanQuery) + '&type=track',
      'https://api.music.yandex.ru/search?text=' + encodeURIComponent(cleanQuery) + '&type=track'
    ];

    for (const url of searchUrls) {
      try {
        const headers: Record<string, string> = {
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
            return tracks.slice(0, 5).map((t: any) => ({
              trackId: String(t.id),
              title: t.title,
              artist: t.artists?.map((a: any) => a.name).join(', ') || '',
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

export async function searchYandexMusic(query: string): Promise<any | null> {
  const list = await searchYandexMusicCandidates(query);
  return list.length > 0 ? list[0] : null;
}
