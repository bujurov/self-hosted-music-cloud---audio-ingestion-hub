import { bufferToBase64 } from './base64.ts';
import { estimateAudioDuration } from './duration.ts';
import { findAudioStartOffset, normalizeAudioBytes } from './format.ts';
import type { AudioResult } from '../types.ts';

// Strict validation ensuring audio is a genuine full song, NEVER a 30-sec snippet
export function isFullTrackAudio(audioData: AudioResult, expectedDuration?: number): boolean {
  if (!audioData || !audioData.audioBase64) return false;

  // Measure the REAL duration from raw bytes whenever possible.
  let measured = audioData._duration || null;
  let bytes: Uint8Array | null = null;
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
