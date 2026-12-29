import { bufferToBase64 } from '../audio/base64.ts';
import { downloadDirectStream } from '../audio/download.ts';
import { normalizeAudioBytes } from '../audio/format.ts';
import { isFullTrackAudio } from '../audio/validation.ts';
import { buildSearchQueries } from '../search/queries.ts';
import { searchSoundCloudAudio } from '../search/soundcloud.ts';
import { resolveSourceOrder } from '../sourcePriority.ts';
import { searchAndDownloadVkCatalog } from '../sources/vkCatalog.ts';
import type { AudioResult, IngestPayload } from '../types.ts';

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

let youtubeRequestRulesPromise: Promise<void> | null = null;
function ensureYouTubeRequestRules(): Promise<void> {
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
    } catch (err: any) {
      youtubeRequestRulesPromise = null;
      console.warn('[YouTube Engine] Could not configure request headers:', err && err.message ? err.message : err);
    }
  })();
  return youtubeRequestRulesPromise;
}

export function extractYouTubeVideoId(rawUrl: string): string {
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

async function searchYouTubeVideoIds(query: string): Promise<string[]> {
  const cleanQuery = String(query || '').replace(/[()\[\]{}]/g, ' ').replace(/\s+/g, ' ').trim();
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
    const foundIds: string[] = [];
    const seen: Record<string, boolean> = {};
    const rendererKeys = ['videoRenderer', 'compactVideoRenderer', 'videoWithContextRenderer'];
    function walk(node: any) {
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
  } catch (err: any) {
    console.warn('[YouTube Engine] Search failed:', err.message);
    return [];
  }
}

async function downloadYouTubeAudioByVideoId(videoId: string): Promise<AudioResult | null> {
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
  const audioFormats = adaptiveFormats.filter((format: any) =>
    format && format.url && typeof format.mimeType === 'string' && format.mimeType.indexOf('audio/') === 0
  );
  const mp4Audio = audioFormats
    .filter((format: any) => format.mimeType.indexOf('audio/mp4') === 0)
    .sort((a: any, b: any) => (b.bitrate || 0) - (a.bitrate || 0));
  const chosen = mp4Audio[0];
  if (!chosen) {
    throw new Error('YouTube returned no compatible audio format (M4A/AAC).');
  }

  console.log('[YouTube Engine] Downloading audio stream (itag ' + chosen.itag + ', ' + Math.round((chosen.bitrate || 0) / 1000) + ' kbps)...');
  let audioBuffer: ArrayBuffer | null = null;
  let lastDownloadError: Error | null = null;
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
    } catch (err: any) {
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

export async function downloadYouTubeTrackByQuery(query: string): Promise<AudioResult | null> {
  const videoIds = await searchYouTubeVideoIds(query);
  for (const videoId of videoIds) {
    try {
      const audio = await downloadYouTubeAudioByVideoId(videoId);
      if (audio && audio.audioBase64) return audio;
    } catch (err: any) {
      console.warn('[YouTube Engine] Download failed for', videoId + ':', err.message);
    }
  }
  return null;
}

type YouTubeSource = 'direct' | 'youtube' | 'soundcloud' | 'vk';

interface YouTubeAttemptState {
  lastError: Error | null;
}

async function tryYouTubeDirectVideo(payload: IngestPayload, state: YouTubeAttemptState): Promise<AudioResult | null> {
  const videoId = payload.youtubeMusicVideoId ||
    extractYouTubeVideoId(payload.sourceUrl || '') ||
    extractYouTubeVideoId(payload.audioStreamUrl || '');
  if (!videoId) return null;
  try {
    return await downloadYouTubeAudioByVideoId(videoId) as AudioResult;
  } catch (err: any) {
    state.lastError = err;
    console.warn('[YouTube Engine] Direct video download failed:', err.message);
    return null;
  }
}

async function tryYouTubeSearch(payload: IngestPayload, queries: string[], state: YouTubeAttemptState): Promise<AudioResult | null> {
  for (const q of queries) {
    console.log('[YouTube Engine] Searching YouTube for full track:', q);
    try {
      const ytAudio = await downloadYouTubeTrackByQuery(q);
      if (ytAudio && isFullTrackAudio(ytAudio, payload.duration)) {
        return ytAudio;
      }
    } catch (err: any) {
      state.lastError = err;
      console.warn('[YouTube Engine] Search fallback failed:', err.message);
    }
  }
  return null;
}

// SoundCloud open streams fallback
async function tryYouTubeSoundCloud(payload: IngestPayload, queries: string[]): Promise<AudioResult | null> {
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
    } catch (scErr: any) {
      console.warn('[YouTube Engine] SoundCloud fallback failed:', scErr.message);
    }
  }
  return null;
}

async function tryYouTubeVkCatalog(payload: IngestPayload): Promise<AudioResult | null> {
  try {
    return await searchAndDownloadVkCatalog(payload);
  } catch (err: any) {
    console.warn('[YouTube Engine] VK catalog fallback failed:', err.message);
    return null;
  }
}

export async function downloadYoutubeMusicTrack(payload: IngestPayload): Promise<AudioResult> {
  console.log('[YouTube Engine] Processing YouTube Music ingestion:', {
    title: payload.title,
    artist: payload.artist,
    videoId: payload.youtubeMusicVideoId,
    duration: payload.duration,
  });

  const state: YouTubeAttemptState = { lastError: null };
  const queries = buildSearchQueries(payload.title, payload.artist);
  const defaultOrder: YouTubeSource[] = ['direct', 'youtube', 'soundcloud'];
  const order = resolveSourceOrder(defaultOrder, {
    soundcloud: 'soundcloud',
    youtube: 'youtube',
    vk: 'vk',
  });

  for (const source of order) {
    let audioData: AudioResult | null = null;
    if (source === 'direct') {
      audioData = await tryYouTubeDirectVideo(payload, state);
    } else if (source === 'youtube') {
      audioData = await tryYouTubeSearch(payload, queries, state);
    } else if (source === 'soundcloud') {
      audioData = await tryYouTubeSoundCloud(payload, queries);
    } else if (source === 'vk') {
      audioData = await tryYouTubeVkCatalog(payload);
    }
    if (audioData) return audioData;
  }

  throw new Error(state.lastError ? state.lastError.message : 'Could not download audio for “' + (payload.title || 'YouTube Music track') + '”. Start the track in YouTube Music and try again.');
}
