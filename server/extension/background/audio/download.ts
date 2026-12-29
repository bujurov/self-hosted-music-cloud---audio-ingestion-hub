import { bufferToBase64 } from './base64.ts';
import { detectAudioFormat, normalizeAudioBytes } from './format.ts';
import type { AudioResult } from '../types.ts';

// Download direct stream from <audio> tags or web links (supports both MP3 & HLS .m3u8)
export async function downloadDirectStream(streamUrl: string): Promise<AudioResult> {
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
    const segUrls: string[] = [];
    const segDurations: number[] = [];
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

    async function fetchSegmentWithRetry(sUrl: string, attempt = 1): Promise<ArrayBuffer | null> {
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

    let initBuffer: ArrayBuffer | null = null;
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
    const segBuffers: Array<ArrayBuffer | null> = new Array(segUrls.length);
    const concurrency = 4;
    let nextIdx = 0;

    async function worker(): Promise<void> {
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
        if (head[hi] === 0x66 && head[hi + 1] === 0x74 && head[hi + 2] === 0x79 && head[hi + 3] === 0x70) {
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
  const directFormat = detectAudioFormat(cleaned);

  return {
    audioBase64: bufferToBase64(cleaned.buffer.slice(cleaned.byteOffset, cleaned.byteOffset + cleaned.byteLength)),
    format: directFormat,
    bitrate: 320,
    size: cleaned.byteLength,
    isFullTrack: cleaned.byteLength > 1200000
  };
}
