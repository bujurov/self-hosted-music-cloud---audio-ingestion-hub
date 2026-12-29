import { downloadDirectStream } from '../audio/download.ts';
import { isFullTrackAudio } from '../audio/validation.ts';
import { buildSearchQueries } from '../search/queries.ts';
import type { AudioResult, IngestPayload } from '../types.ts';

export interface VkTrackCandidate {
  id: string;
  ownerId: string;
  url: string;
  title: string;
  artist: string;
  duration: number;
  coverUrl: string;
}

// Helper: Recursively extract VK audio tracks [id, ownerId, streamUrl, title, artist, duration, ...] from VK JSON payloads
export function extractVkTracksFromPayload(obj: any): VkTrackCandidate[] {
  const results: VkTrackCandidate[] = [];
  function walk(curr: any) {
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
export async function searchAndDownloadVkCatalog(payload: IngestPayload): Promise<AudioResult | null> {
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
        let json: any = null;
        try {
          json = JSON.parse(text);
        } catch (e) {}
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
            } catch (candErr: any) {
              console.warn('[VKontakte Engine] Candidate download failed:', candErr.message);
            }
          }
        }
      } catch (err: any) {
        console.warn('[VKontakte Engine] Search error on ' + host + ':', err.message);
      }
    }
  }
  return null;
}
