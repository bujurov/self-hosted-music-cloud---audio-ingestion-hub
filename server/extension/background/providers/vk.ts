import { downloadDirectStream } from '../audio/download.ts';
import { isFullTrackAudio } from '../audio/validation.ts';
import { buildSearchQueries } from '../search/queries.ts';
import { searchSoundCloudAudio } from '../search/soundcloud.ts';
import { resolveSourceOrder } from '../sourcePriority.ts';
import { searchAndDownloadVkCatalog } from '../sources/vkCatalog.ts';
import type { AudioResult, IngestPayload } from '../types.ts';
import { downloadYouTubeTrackByQuery } from './youtube.ts';

export { extractVkTracksFromPayload, searchAndDownloadVkCatalog } from '../sources/vkCatalog.ts';
export type { VkTrackCandidate } from '../sources/vkCatalog.ts';

type VkSource = 'direct' | 'vk' | 'soundcloud' | 'youtube';

// Check if the direct stream URL from the VK player was captured and is a real full stream
async function tryVkDirectStream(payload: IngestPayload): Promise<AudioResult | null> {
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
    } catch (err: any) {
      console.warn('[VKontakte Engine] Direct stream download failed:', err.message);
    }
  }
  return null;
}

// Search native VKontakte audio catalog via al_audio.php
async function tryVkCatalog(payload: IngestPayload): Promise<AudioResult | null> {
  const vkCatalogAudio = await searchAndDownloadVkCatalog(payload);
  if (vkCatalogAudio) {
    console.log('[VKontakte Engine] Full track successfully downloaded from native VKontakte catalog!');
    return vkCatalogAudio;
  }
  return null;
}

// SoundCloud open streaming search (never touches Yandex)
async function tryVkSoundCloud(payload: IngestPayload, queries: string[]): Promise<AudioResult | null> {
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
    } catch (scErr) {}
  }
  return null;
}

// YouTube search fallback
async function tryVkYouTube(payload: IngestPayload, queries: string[]): Promise<AudioResult | null> {
  for (const q of queries) {
    try {
      console.log('[VKontakte Engine] Fallback full track search on YouTube for:', q);
      const ytAudio = await downloadYouTubeTrackByQuery(q);
      if (ytAudio && isFullTrackAudio(ytAudio, payload.duration)) {
        return ytAudio;
      }
    } catch (ytErr: any) {
      console.warn('[VKontakte Engine] YouTube fallback failed:', ytErr.message);
    }
  }
  return null;
}

// Dedicated VKontakte Full-Track Downloader (Independent Module, NEVER touches Yandex Music)
export async function downloadVkTrack(payload: IngestPayload): Promise<AudioResult> {
  console.log('[VKontakte Engine] Processing VK track ingestion: "' + (payload.title || '') + '" by "' + (payload.artist || '') + '"...');

  const queries = buildSearchQueries(payload.title, payload.artist);
  const defaultOrder: VkSource[] = ['direct', 'vk', 'soundcloud'];
  const order = resolveSourceOrder(defaultOrder, {
    soundcloud: 'soundcloud',
    youtube: 'youtube',
    vk: 'direct',
  });

  for (const source of order) {
    let audioData: AudioResult | null = null;
    if (source === 'direct') {
      audioData = await tryVkDirectStream(payload);
    } else if (source === 'vk') {
      audioData = await tryVkCatalog(payload);
    } else if (source === 'soundcloud') {
      audioData = await tryVkSoundCloud(payload, queries);
    } else if (source === 'youtube') {
      audioData = await tryVkYouTube(payload, queries);
    }
    if (audioData) return audioData;
  }

  throw new Error('[VK] Could not get the full version of “' + (payload.title || 'VK track') + '”. The 30-second preview was skipped. Start playing the track on VK.');
}
