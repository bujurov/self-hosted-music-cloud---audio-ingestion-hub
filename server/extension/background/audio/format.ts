export type AudioFormat = 'mp3' | 'aac' | 'ts' | 'ogg' | 'm4a' | 'wav' | 'flac';

// Locate the start of the first valid audio stream within a byte array that
// may contain a leading non-audio prefix (VK/CDN sometimes prepend junk bytes
// before the real MP3/AAC data). Returns the byte offset or -1.
export function findAudioStartOffset(u8: Uint8Array): number {
  if (!u8 || u8.byteLength < 8) return -1;
  // Valid stream signatures, checked from position 0
  const sigs = [
    { name: 'id3', test: (b: Uint8Array) => b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33 }, // ID3
    { name: 'ogg', test: (b: Uint8Array) => b[0] === 0x4f && b[1] === 0x67 && b[2] === 0x67 && b[3] === 0x53 }, // OggS
    { name: 'flac', test: (b: Uint8Array) => b[0] === 0x66 && b[1] === 0x4c && b[2] === 0x61 && b[3] === 0x43 }, // fLaC
    { name: 'riff', test: (b: Uint8Array) => b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 }, // RIFF
    { name: 'm4a', test: (b: Uint8Array) => b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70 }, // ftyp @4
    { name: 'ts', test: (b: Uint8Array) => b[0] === 0x47 }, // MPEG-TS syncword
    { name: 'aac', test: (b: Uint8Array) => b[0] === 0xff && (b[1] & 0xf0) === 0xf0 && (b[1] & 0x06) === 0x00 }, // ADTS AAC
    { name: 'mp3', test: (b: Uint8Array) => b[0] === 0xff && (b[1] & 0xe0) === 0xe0 }, // MPEG audio
  ];
  const onesig = (view: Uint8Array) => {
    for (const s of sigs) if (s.test(view)) return s.name;
    return null;
  };
  // If the file already starts with a valid signature, no trimming needed.
  if (onesig(u8)) return 0;
  // Otherwise scan for the first strict MPEG-1 Layer III / ADTS AAC frame within
  // the first 32 KB of "junk" — VK/CDN prefixes are short, while encrypted or
  // obfuscated streams (that can't be salvaged) are left alone.
  const mpegFrameLen = (b: Uint8Array, off: number) => {
    const ver = (b[off + 1] >> 3) & 3;
    const layer = (b[off + 1] >> 1) & 3;
    const brIdx = (b[off + 2] >> 4) & 0x0f;
    const srIdx = (b[off + 2] >> 2) & 0x03;
    if (ver !== 3 || layer !== 1 || brIdx === 0 || brIdx === 15 || srIdx >= 3) return 0;
    const BITRATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
    const SAMPLE_RATES = [44100, 48000, 32000];
    const bitrate = BITRATES[brIdx] * 1000;
    const sr = SAMPLE_RATES[srIdx];
    if (bitrate <= 0 || sr <= 0) return 0;
    const pad = (b[off + 2] >> 1) & 1;
    return Math.floor((1441 * bitrate) / sr) + pad; // MPEG-1 Layer III frame length
  };
  const scanEnd = Math.min(u8.byteLength - 6, 32768);
  for (let i = 1; i < scanEnd; i++) {
    if (u8[i] === 0xff && (u8[i + 1] & 0xe0) === 0xe0) {
      // ADTS AAC (strict)
      if ((u8[i + 1] & 0xf0) === 0xf0 && (u8[i + 1] & 0x06) === 0x00) {
        const len = ((u8[i + 3] & 0x03) << 11) | (u8[i + 4] << 3) | ((u8[i + 5] >> 5) & 0x07);
        if (len >= 7) return i;
      }
      // strict MPEG-1 Layer III frame
      if (mpegFrameLen(u8, i) > 0) return i;
    }
  }
  return -1;
}

// Trim a leading non-audio prefix so the returned bytes are a playable stream.
export function normalizeAudioBytes(u8: Uint8Array): Uint8Array {
  const dir = u8.slice(0).buffer;
  const copy = new Uint8Array(dir);
  const off = findAudioStartOffset(copy);
  if (off > 0) {
    // Drop the junk prefix
    return copy.slice(off);
  }
  return copy;
}

// Returns the detected audio container from bytes
export function detectAudioFormat(u8: Uint8Array): AudioFormat {
  if (!u8 || u8.byteLength < 8) return 'mp3';
  if (u8[0] === 0x49 && u8[1] === 0x44 && u8[2] === 0x33) return 'mp3'; // ID3
  if (u8[0] === 0x4f && u8[1] === 0x67 && u8[2] === 0x67 && u8[3] === 0x53) return 'ogg';
  if (u8[0] === 0x66 && u8[1] === 0x4c && u8[2] === 0x61 && u8[3] === 0x43) return 'flac';
  if (u8[0] === 0x52 && u8[1] === 0x49 && u8[2] === 0x46 && u8[3] === 0x46) return 'wav';
  if (u8[4] === 0x66 && u8[5] === 0x74 && u8[6] === 0x79 && u8[7] === 0x70) return 'm4a';
  if (u8[0] === 0x47) return 'ts';
  if (u8[0] === 0xff && (u8[1] & 0xf0) === 0xf0 && (u8[1] & 0x06) === 0x00) return 'aac';
  if (u8[0] === 0xff && (u8[1] & 0xe0) === 0xe0) return 'mp3';
  return 'mp3';
}
