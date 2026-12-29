import { downloadDirectStream } from '../audio/download.ts';
import { isFullTrackAudio } from '../audio/validation.ts';
import { buildSearchQueries } from '../search/queries.ts';
import { searchSoundCloudAudio } from '../search/soundcloud.ts';
import { resolveSourceOrder } from '../sourcePriority.ts';
import { searchAndDownloadVkCatalog } from '../sources/vkCatalog.ts';
import type { AudioResult, IngestPayload } from '../types.ts';
import { downloadYouTubeTrackByQuery } from './youtube.ts';

type SpotifySource = 'spotify' | 'soundcloud' | 'youtube' | 'vk' | 'direct';

// Dedicated Spotify Downloader APIs by Spotify ID (Full 320 kbps MP3)
async function trySpotifyServices(payload: IngestPayload): Promise<AudioResult | null> {
  const spotifyTrackId = payload.spotifyTrackId;
  if (!spotifyTrackId) return null;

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
    } catch (spErr: any) {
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
  } catch (fabErr: any) {
    console.warn('[Spotify Engine] FabDL API error:', fabErr.message);
  }

  return null;
}

// High-Quality Full Track Search via SoundCloud (Free open progressive streams)
async function trySpotifySoundCloud(payload: IngestPayload, queries: string[]): Promise<AudioResult | null> {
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
    } catch (scErr: any) {
      console.warn('[Spotify Engine] SoundCloud download failed:', scErr.message);
    }
  }
  return null;
}

// Search YouTube for a full audio stream of this track
async function trySpotifyYouTube(payload: IngestPayload, queries: string[]): Promise<AudioResult | null> {
  for (const q of queries) {
    console.log('[Spotify Engine] Searching YouTube fallback for:', q);
    try {
      const ytAudio = await downloadYouTubeTrackByQuery(q);
      if (ytAudio && isFullTrackAudio(ytAudio, payload.duration)) {
        return ytAudio;
      }
    } catch (ytErr: any) {
      console.warn('[Spotify Engine] YouTube fallback failed:', ytErr.message);
    }
  }
  return null;
}

// Direct stream fallback (only when the URL is definitely NOT a 30s preview)
async function trySpotifyDirect(payload: IngestPayload): Promise<AudioResult | null> {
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
  return null;
}

// Dedicated Spotify Full-Track Downloader (Independent Module, NEVER touches Yandex Music)
export async function downloadSpotifyTrack(payload: IngestPayload): Promise<AudioResult> {
  console.log('[Spotify Engine] Processing Spotify track ingestion:', {
    title: payload.title,
    artist: payload.artist,
    spotifyTrackId: payload.spotifyTrackId,
    duration: payload.duration
  });

  const queries = buildSearchQueries(payload.title, payload.artist);
  const defaultOrder: SpotifySource[] = ['spotify', 'soundcloud', 'youtube', 'direct'];
  const order = resolveSourceOrder(defaultOrder, {
    soundcloud: 'soundcloud',
    youtube: 'youtube',
    vk: 'vk',
  });

  for (const source of order) {
    let audioData: AudioResult | null = null;
    if (source === 'spotify') {
      audioData = await trySpotifyServices(payload);
    } else if (source === 'soundcloud') {
      audioData = await trySpotifySoundCloud(payload, queries);
    } else if (source === 'youtube') {
      audioData = await trySpotifyYouTube(payload, queries);
    } else if (source === 'vk') {
      audioData = await searchAndDownloadVkCatalog(payload);
    } else if (source === 'direct') {
      audioData = await trySpotifyDirect(payload);
    }
    if (audioData) return audioData;
  }

  throw new Error('Could not get the full version of “' + (payload.title || 'Spotify track') + '”. The 30-second preview was skipped. Check that the track is available.');
}
