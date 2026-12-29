import { downloadDirectStream } from './audio/download.ts';
import { estimateAudioDuration } from './audio/duration.ts';
import { isFullTrackAudio } from './audio/validation.ts';
import { serverConfig } from './config.ts';
import { downloadSpotifyTrack } from './providers/spotify.ts';
import { downloadVkTrack } from './providers/vk.ts';
import { downloadYandexTrack } from './providers/yandex.ts';
import { downloadYoutubeMusicTrack } from './providers/youtube.ts';
import type { AudioResult, IngestPayload } from './types.ts';

// Main Ingestion Worker
export async function handleIngest(payload: IngestPayload) {
  let audioData: AudioResult | null = null;
  let lastError: string | null = null;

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
    } catch (err: any) {
      console.error('[AuraCloud Engine] Yandex download failed:', err);
      lastError = err.message;
    }
  }
  // 3. YouTube Music Track Ingestion Engine
  else if (payload.source === 'extension_youtube_music' || payload.youtubeMusicVideoId || (payload.sourceUrl && payload.sourceUrl.includes('music.youtube.com'))) {
    try {
      audioData = await downloadYoutubeMusicTrack(payload);
    } catch (err: any) {
      console.error('[AuraCloud Engine] YouTube Music download failed:', err);
      if (!lastError) lastError = err.message;
    }
  }
  // 4. Spotify Track Ingestion Engine (Independent Module, NEVER touches Yandex Music)
  else if (payload.source === 'extension_spotify' || payload.spotifyTrackId || (payload.sourceUrl && payload.sourceUrl.includes('spotify.com'))) {
    try {
      audioData = await downloadSpotifyTrack(payload);
    } catch (err: any) {
      console.error('[AuraCloud Engine] Spotify download failed:', err);
      if (!lastError) lastError = err.message;
    }
  }
  // 5. VKontakte Track Ingestion Engine (Independent Module, NEVER touches Yandex Music)
  else if (payload.source === 'extension_vk' || (payload.sourceUrl && (payload.sourceUrl.includes('vk.com') || payload.sourceUrl.includes('vk.ru')))) {
    try {
      audioData = await downloadVkTrack(payload);
    } catch (err: any) {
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
      } catch (err: any) {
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

  const url = (serverConfig.serverUrl || '').replace(/\/$/, '') + '/api/v1/extension/ingest';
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
    } catch (e) {}
    throw new Error(msg);
  }

  return await res.json();
}
