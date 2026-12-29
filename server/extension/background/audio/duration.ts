// Compute real audio duration (seconds) straight from raw bytes without any
// ffmpeg dependency. Supports MP3 (Xing/Info header, CBR/VBR estimate) and
// ADTS AAC. Returns null when the format is not recognizable/estimable.
export function estimateAudioDuration(bytes: ArrayBufferLike | Uint8Array, formatHint?: string): number | null {
  if (!bytes || bytes.byteLength < 256) return null;
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const fmt = String(formatHint || '').toLowerCase();

  // --- MP4 / M4A ---
  if (fmt === 'm4a' || (u8.length > 12 && u8[4] === 0x66 && u8[5] === 0x74 && u8[6] === 0x79 && u8[7] === 0x70)) {
    const scanLimit = Math.min(u8.length, 2 * 1024 * 1024);
    for (let i = 0; i + 32 <= scanLimit; i++) {
      if (u8[i] === 0x6d && u8[i + 1] === 0x76 && u8[i + 2] === 0x68 && u8[i + 3] === 0x64) {
        const p = i + 4;
        const version = u8[p];
        let timescale = 0;
        let duration = 0;
        if (version === 1) {
          timescale = ((u8[p + 20] << 24) >>> 0) + (u8[p + 21] << 16) + (u8[p + 22] << 8) + u8[p + 23];
          const high = ((u8[p + 24] << 24) >>> 0) + (u8[p + 25] << 16) + (u8[p + 26] << 8) + u8[p + 27];
          const low = ((u8[p + 28] << 24) >>> 0) + (u8[p + 29] << 16) + (u8[p + 30] << 8) + u8[p + 31];
          duration = high * 4294967296 + low;
        } else {
          timescale = ((u8[p + 12] << 24) >>> 0) + (u8[p + 13] << 16) + (u8[p + 14] << 8) + u8[p + 15];
          duration = ((u8[p + 16] << 24) >>> 0) + (u8[p + 17] << 16) + (u8[p + 18] << 8) + u8[p + 19];
        }
        if (timescale > 0 && duration > 0) {
          const sec = duration / timescale;
          if (sec > 0.1 && sec < 24 * 3600) return sec;
        }
      }
    }
    // M4A/MP4 containers must not fall through to MP3/ADTS heuristics.
    return null;
  }

  // --- ADTS AAC ---
  if (fmt === 'aac' || (u8[0] === 0xff && (u8[1] & 0xf0) === 0xf0 && (u8[1] & 0x06) === 0x00)) {
    const SAMPLE_RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
    const sfIndex = (u8[2] >> 2) & 0x0f;
    if (sfIndex > 12) return null;
    const sampleRate = SAMPLE_RATES[sfIndex];
    if (!sampleRate) return null;
    let dataStart = 0;
    if (u8.length > 10 && u8[0] === 0x49 && u8[1] === 0x44 && u8[2] === 0x33) {
      const tagSize = ((u8[6] & 0x7f) << 21) | ((u8[7] & 0x7f) << 14) | ((u8[8] & 0x7f) << 7) | (u8[9] & 0x7f);
      dataStart = 10 + tagSize;
    }
    let pos = dataStart;
    let samples = 0;
    let frames = 0;
    const SPF = 1024;
    while (pos + 7 <= u8.length && frames < 30000) {
      if (u8[pos] === 0xff && (u8[pos + 1] & 0xf0) === 0xf0 && (u8[pos + 1] & 0x06) === 0x00) {
        const len = ((u8[pos + 3] & 0x03) << 11) | (u8[pos + 4] << 3) | ((u8[pos + 5] >> 5) & 0x07);
        if (len < 7) break;
        samples += SPF;
        frames++;
        pos += len;
      } else {
        let found = false;
        const limit = Math.min(pos + 2048, u8.length - 7);
        for (let s = pos + 1; s <= limit; s++) {
          if (u8[s] === 0xff && (u8[s + 1] & 0xf0) === 0xf0 && (u8[s + 1] & 0x06) === 0x00) { pos = s; found = true; break; }
        }
        if (!found) break;
      }
    }
    if (frames === 0) return null;
    let exact = samples / sampleRate;
    if (frames >= 30000) {
      const audioBytes = Math.max(1, u8.length - dataStart);
      const avg = audioBytes / frames;
      exact = (Math.floor(audioBytes / avg) * SPF) / sampleRate;
    }
    return exact;
  }

  // --- MPEG audio (MP3) ---
  // Skip ID3v2 header
  let offset = 0;
  if (u8.length > 10 && u8[0] === 0x49 && u8[1] === 0x44 && u8[2] === 0x33) {
    const tagSize = ((u8[6] & 0x7f) << 21) | ((u8[7] & 0x7f) << 14) | ((u8[8] & 0x7f) << 7) | (u8[9] & 0x7f);
    offset = 10 + tagSize;
  }

  // Locate first MPEG sync word
  let firstFrame = -1;
  const searchEnd = Math.min(u8.length - 4, offset + 65536);
  for (let i = offset; i < searchEnd; i++) {
    if (u8[i] === 0xff && (u8[i + 1] & 0xe0) === 0xe0) {
      const ver = (u8[i + 1] >> 3) & 3;
      const layer = (u8[i + 1] >> 1) & 3;
      const brIdx = (u8[i + 2] >> 4) & 0x0f;
      const srIdx = (u8[i + 2] >> 2) & 0x03;
      if (ver === 3 && layer === 1 && brIdx > 0 && brIdx < 15 && srIdx < 3) {
        firstFrame = i;
        break;
      }
    }
  }
  if (firstFrame < 0) return null;

  const BITRATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
  const SAMPLE_RATES = [44100, 48000, 32000];
  const brIdx = (u8[firstFrame + 2] >> 4) & 0x0f;
  const srIdx = (u8[firstFrame + 2] >> 2) & 0x03;
  const bitrateKbps = BITRATES[brIdx];
  const sampleRate = SAMPLE_RATES[srIdx];
  if (!bitrateKbps || !sampleRate) return null;

  // Check for Xing / Info header giving the true number of frames
  const stereo = ((u8[firstFrame + 3] >> 6) & 0x03) !== 3 ? true : false;
  const sideInfoLen = stereo ? 32 : 17;
  const xingOffset = firstFrame + 4 + sideInfoLen;
  if (xingOffset + 12 <= u8.length) {
    const tag = String.fromCharCode(u8[xingOffset], u8[xingOffset + 1], u8[xingOffset + 2], u8[xingOffset + 3]);
    if (tag === 'Xing' || tag === 'Info') {
      const flags = ((u8[xingOffset + 4] << 24) >>> 0) + ((u8[xingOffset + 5] << 16) >>> 0) + ((u8[xingOffset + 6] << 8) >>> 0) + u8[xingOffset + 7];
      if (flags & 1) {
        const totalFrames = ((u8[xingOffset + 8] << 24) >>> 0) + ((u8[xingOffset + 9] << 16) >>> 0) + ((u8[xingOffset + 10] << 8) >>> 0) + u8[xingOffset + 11];
        if (totalFrames > 0) {
          return (totalFrames * 1152) / sampleRate;
        }
      }
    }
  }

  // CBR estimate by file size / bitrate when no Xing frame count exists
  const audioStart = firstFrame;
  const rawBytes = u8.length - audioStart;
  const cbrBytes = rawBytes > 128 ? rawBytes - 128 : rawBytes;
  return (cbrBytes * 8) / (bitrateKbps * 1000);
}
