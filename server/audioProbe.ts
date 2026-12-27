import { execFile } from 'child_process';
import util from 'util';
import fs from 'fs';
import ffmpegPath from 'ffmpeg-static';
import ffprobe from 'ffprobe-static';

const execFileAsync = util.promisify(execFile);
const ffprobePath = ffprobe.path;

if (!ffmpegPath || !ffprobePath) {
  throw new Error('Bundled ffmpeg binaries are unavailable for this platform');
}

export interface AudioProbeResult {
  duration: number; // in seconds (rounded)
  durationExact: number;
  format: string;
  bitrate: number; // in kbps
}

/**
 * Runs ffprobe on an audio file to extract exact duration, format, and bitrate.
 */
export async function probeAudioDuration(filePath: string): Promise<AudioProbeResult | null> {
  if (!fs.existsSync(filePath)) {
    return null;
  }

  try {
    const { stdout } = await execFileAsync(ffprobePath, [
      '-v', 'error',
      '-show_entries', 'format=duration,format_name,bit_rate',
      '-of', 'json',
      filePath,
    ]);

    const parsed = JSON.parse(stdout);
    if (parsed && parsed.format) {
      const durSec = parseFloat(parsed.format.duration);
      const rawBitrate = parseInt(parsed.format.bit_rate, 10);
      const formatName = (parsed.format.format_name || '').split(',')[0].trim();

      if (!isNaN(durSec) && durSec > 0) {
        return {
          duration: Math.round(durSec),
          durationExact: durSec,
          format: formatName || 'mp3',
          bitrate: !isNaN(rawBitrate) && rawBitrate > 0 ? Math.round(rawBitrate / 1000) : 320,
        };
      }
    }
  } catch (err: any) {
    console.warn('[AudioProbe] ffprobe error on ' + filePath + ':', err?.message || err);
  }

  // Fallback: Read binary headers directly from buffer
  try {
    const buffer = fs.readFileSync(filePath);
    return parseAudioBufferHeaders(buffer);
  } catch (err: any) {
    console.warn('[AudioProbe] Binary header parse error:', err?.message || err);
  }

  return null;
}

/**
 * Pure JavaScript fallback parser for MP3, AAC (ADTS), WAV headers.
 */
function parseAudioBufferHeaders(buffer: Buffer): AudioProbeResult | null {
  if (!buffer || buffer.length < 128) return null;

  // 1. Check RIFF / WAV
  if (buffer.length >= 44 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WAVE') {
    const byteRate = buffer.readUInt32LE(28);
    const dataSize = buffer.length - 44;
    if (byteRate > 0) {
      const sec = dataSize / byteRate;
      return {
        duration: Math.round(sec),
        durationExact: sec,
        format: 'wav',
        bitrate: Math.round((byteRate * 8) / 1000),
      };
    }
  }

  // 1b. Check ADTS AAC (pure JS, no ffmpeg required).
  // Yandex Music and HLS streams frequently deliver raw AAC-ADTS containers.
  const aacDuration = parseAacAdtsDuration(buffer);
  if (aacDuration && aacDuration.durationExact > 0) {
    return aacDuration;
  }

  // 2. Check MP3 Xing / Info / MPEG frame headers
  let offset = 0;
  // Skip ID3v2 if present
  if (buffer.length > 10 && buffer.toString('ascii', 0, 3) === 'ID3') {
    const size = ((buffer[6] & 0x7f) << 21) |
                 ((buffer[7] & 0x7f) << 14) |
                 ((buffer[8] & 0x7f) << 7) |
                 (buffer[9] & 0x7f);
    offset = 10 + size;
  }

  // Search for MPEG sync word (11 bits set: 0xFF followed by 0xE0..0xFF)
  for (let i = offset; i < Math.min(buffer.length - 4, offset + 4096); i++) {
    if (buffer[i] === 0xff && (buffer[i + 1] & 0xe0) === 0xe0) {
      const ver = (buffer[i + 1] >> 3) & 3; // 3 = MPEG-1, 2 = MPEG-2, 0 = MPEG-2.5
      const layer = (buffer[i + 1] >> 1) & 3; // 1 = Layer III (MP3)
      const brIdx = (buffer[i + 2] >> 4) & 0x0f;
      const srIdx = (buffer[i + 2] >> 2) & 0x03;

      if (ver === 3 && layer === 1 && brIdx > 0 && brIdx < 15 && srIdx < 3) {
        const bitrates = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
        const sampleRates = [44100, 48000, 32000];
        const bitrateKbps = bitrates[brIdx];
        const sampleRate = sampleRates[srIdx];

        // Check for Xing / Info header indicating total frames
        const xingOffset = i + 36; // 4 + 32 (for stereo)
        if (xingOffset + 12 < buffer.length) {
          const tag = buffer.toString('ascii', xingOffset, xingOffset + 4);
          if (tag === 'Xing' || tag === 'Info') {
            const flags = buffer.readUInt32BE(xingOffset + 4);
            if (flags & 1) { // Frames flag is present
              const totalFrames = buffer.readUInt32BE(xingOffset + 8);
              if (totalFrames > 0 && sampleRate > 0) {
                const sec = (totalFrames * 1152) / sampleRate;
                return {
                  duration: Math.round(sec),
                  durationExact: sec,
                  format: 'mp3',
                  bitrate: bitrateKbps,
                };
              }
            }
          }
        }

        // Estimate duration from CBR bitrate & file size
        const audioBytes = buffer.length - offset;
        if (bitrateKbps > 0) {
          const sec = (audioBytes * 8) / (bitrateKbps * 1000);
          return {
            duration: Math.round(sec),
            durationExact: sec,
            format: 'mp3',
            bitrate: bitrateKbps,
          };
        }
      }
    }
  }

  return null;
}

/**
 * ADTS AAC duration parser (pure JS, no ffmpeg dependency).
 * ADTS AAC isn't natively seekable, so we estimate duration by scanning
 * frame headers: sum up the length of every ADTS frame (with an optional
 * ID3/LATM header skip) and compare against the file size.
 */
function parseAacAdtsDuration(buffer: Buffer): AudioProbeResult | null {
  // ADTS syncword is 12 bits set: 0xFF then a byte whose top nibble is 0xF
  // AND whose layer bits (bits 2..1) are '00'. This reliably distinguishes
  // ADTS AAC from a raw MPEG (MP3) frame header, which also starts with 0xFF.
  if (buffer.length < 7 || buffer[0] !== 0xff || (buffer[1] & 0xf0) !== 0xf0 || (buffer[1] & 0x06) !== 0x00) {
    return null;
  }

  const SAMPLE_RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];

  const sfIndex = (buffer[2] >> 2) & 0x0f;
  if (sfIndex > 12) return null; // invalid sample rate index

  // frame length = ((buffer[3] & 0x03) << 11) | (buffer[4] << 3) | ((buffer[5] >> 5) & 0x07)
  const firstFrameLength = ((buffer[3] & 0x03) << 11) | (buffer[4] << 3) | ((buffer[5] >> 5) & 0x07);
  const sampleRate = SAMPLE_RATES[sfIndex];
  if (firstFrameLength < 7 || sampleRate <= 0) return null;

  // Some ADTS streams carry a raw ID3 tag first; skip it.
  let dataStart = 0;
  if (buffer.length > 10 && buffer.toString('ascii', 0, 3) === 'ID3') {
    const tagSize = ((buffer[6] & 0x7f) << 21) | ((buffer[7] & 0x7f) << 14) | ((buffer[8] & 0x7f) << 7) | (buffer[9] & 0x7f);
    dataStart = 10 + tagSize;
  }

  // Number of AAC samples per frame: samplesPerFrame = 1024 (or 960 if the
  // sample rate is 8kHz/11.025kHz per AAC-HE, but 1024 is the safe default).
  const samplesPerFrame = 1024;

  // Iterate through the ADTS frames counting the exact total sample count.
  // This gives a very precise duration independent of padding/bitrate.
  let pos = dataStart;
  let totalSamples = 0;
  let frames = 0;
  let maxScan = buffer.length;
  // Safety: only scan the first several thousand frames to bound CPU cost,
  // then extrapolate using the average frame size.
  const SCAN_LIMIT = 30000;
  let audioDataBytes = Math.max(0, buffer.length - dataStart);

  while (pos + 7 <= maxScan && frames < SCAN_LIMIT) {
    if (buffer[pos] !== 0xff || (buffer[pos + 1] & 0x06) !== 0x00 || (buffer[pos + 1] & 0xf0) !== 0xf0) {
      // Following frames may start after a variable-bitrate gap; scan forward
      // for the next syncword within a bounded window.
      let found = false;
      const lookahead = Math.min(pos + 2048, maxScan - 7);
      for (let s = pos + 1; s <= lookahead; s++) {
        if (buffer[s] === 0xff && (buffer[s + 1] & 0xf0) === 0xf0 && (buffer[s + 1] & 0x06) === 0x00) {
          pos = s;
          found = true;
          break;
        }
      }
      if (!found) break;
      continue;
    }

    const len = ((buffer[pos + 3] & 0x03) << 11) | (buffer[pos + 4] << 3) | ((buffer[pos + 5] >> 5) & 0x07);
    if (len < 7) break;
    totalSamples += samplesPerFrame;
    frames++;
    pos += len;
  }

  if (frames === 0) return null;

  // Full-duration precision: if we scanned less than 90% of the file (>35k
  // frames), extrapolate using the average frame size to avoid infinite scan.
  let exactSec = totalSamples / sampleRate;
  if (frames >= SCAN_LIMIT) {
    const avgFrameSize = audioDataBytes / frames;
    const extrapolatedFrames = Math.floor(audioDataBytes / Math.max(1, avgFrameSize));
    exactSec = (extrapolatedFrames * samplesPerFrame) / sampleRate;
  }

  const bitrateKbps = frames > 0 ? Math.round(((audioDataBytes * 8) / exactSec) / 1000) : 128;

  return {
    duration: Math.round(exactSec),
    durationExact: exactSec,
    format: 'aac',
    bitrate: bitrateKbps > 0 ? bitrateKbps : 128,
  };
}

/**
 * Checks if a file is an MPEG-TS container or raw TS stream.
 */
export function isMpegTsFile(filePath: string): boolean {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(188 * 3);
    const bytesRead = fs.readSync(fd, buf, 0, buf.length, 0);
    fs.closeSync(fd);

    if (bytesRead >= 188 && buf[0] === 0x47) {
      if (bytesRead >= 376 && buf[188] === 0x47) return true;
      if (bytesRead >= 564 && buf[376] === 0x47) return true;
      return true;
    }
  } catch (e) {}
  return false;
}

/**
 * Converts MPEG-TS or raw TS segments into a pristine, streamable 320 kbps MP3
 * using ffmpeg with libmp3lame. Handles PTS/DTS sync and removes packet drops.
 */
export async function convertTsToCleanMp3(inputPath: string, outputPath: string): Promise<boolean> {
  try {
    console.log('[AudioProbe] Remuxing/transcoding TS stream with ffmpeg ->', outputPath);
    await execFileAsync(ffmpegPath, [
      '-y',
      '-i', inputPath,
      '-vn',
      '-c:a', 'libmp3lame',
      '-b:a', '320k',
      '-ar', '44100',
      outputPath,
    ]);

    if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 10000) {
      console.log('[AudioProbe] TS remux completed successfully (' + fs.statSync(outputPath).size + ' bytes)');
      return true;
    }
  } catch (err: any) {
    console.error('[AudioProbe] TS remux failed:', err?.message || err);
  }
  return false;
}

/**
 * Detects the audio container format from the first bytes of a Buffer.
 * Returns 'mp3' | 'aac' | 'ts' | 'ogg' | 'm4a' | 'wav' | 'flac'.
 */
export function detectAudioContainer(buffer: Buffer): string {
  if (!buffer || buffer.length < 8) return 'mp3';
  if (buffer[0] === 0x49 && buffer[1] === 0x44 && buffer[2] === 0x33) return 'mp3'; // ID3
  if (buffer[0] === 0x4f && buffer[1] === 0x67 && buffer[2] === 0x67 && buffer[3] === 0x53) return 'ogg';
  if (buffer[0] === 0x66 && buffer[1] === 0x4c && buffer[2] === 0x61 && buffer[3] === 0x43) return 'flac';
  if (buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46) return 'wav';
  if (buffer[4] === 0x66 && buffer[5] === 0x74 && buffer[6] === 0x79 && buffer[7] === 0x70) return 'm4a';
  if (buffer[0] === 0x47) return 'ts';
  if (buffer[0] === 0xff && (buffer[1] & 0xf0) === 0xf0 && (buffer[1] & 0x06) === 0x00) return 'aac';
  if (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0) return 'mp3';
  return 'mp3';
}

/**
 * Returns the byte offset of the first valid audio stream within `buffer`, or -1
 * if the buffer starts with junk and a valid MP3/AAC syncword isn't found within
 * the first ~16 KB. Used to repair VK/CDN files that carry a non-audio prefix.
 */
function findAudioStreamOffset(buffer: Buffer): number {
  if (!buffer || buffer.length < 8) return -1;
  const hasKnownSig = (b: Buffer) =>
    (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) || // ID3
    (b[0] === 0x4f && b[1] === 0x67 && b[2] === 0x67 && b[3] === 0x53) || // OggS
    (b[0] === 0x66 && b[1] === 0x4c && b[2] === 0x61 && b[3] === 0x43) || // fLaC
    (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46) || // RIFF
    (b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) || // ftyp
    b[0] === 0x47 || // TS
    (b[0] === 0xff && (b[1] & 0xf0) === 0xf0 && (b[1] & 0x06) === 0x00) || // ADTS AAC
    (b[0] === 0xff && (b[1] & 0xe0) === 0xe0); // MPEG audio
  if (hasKnownSig(buffer)) return 0;

  const mpegFrameLen = (b: Buffer, off: number): number => {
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

  // Only trim a prefix that is reasonably small (<= 32 KB); VK/CDN junk is short.
  // Encrypted/obfuscated streams (huge offsets, no valid frame) are left alone.
  const scanEnd = Math.min(buffer.length - 6, 32768);
  for (let i = 1; i < scanEnd; i++) {
    if (buffer[i] === 0xff && (buffer[i + 1] & 0xe0) === 0xe0) {
      // ADTS AAC (strict: layer bits '00')
      if ((buffer[i + 1] & 0xf0) === 0xf0 && (buffer[i + 1] & 0x06) === 0x00) {
        const len = ((buffer[i + 3] & 0x03) << 11) | (buffer[i + 4] << 3) | ((buffer[i + 5] >> 5) & 0x07);
        if (len >= 7) return i;
      }
      // strict MPEG-1 Layer III frame
      const flen = mpegFrameLen(buffer, i);
      if (flen > 0) return i;
    }
  }
  return -1;
}

/**
 * Repairs an ingested audio file that has a leading non-audio prefix (VK/CDN
 * junk before the real MP3/AAC stream) by trimming it. If the file is a plain
 * valid container, it is left untouched. Returns the detected container format,
 * or null if the file couldn't be recognized as playable audio at all.
 */
export function normalizeIngestedAudio(filePath: string): string | null {
  if (!fs.existsSync(filePath)) return null;
  let data: Buffer;
  try {
    data = fs.readFileSync(filePath);
  } catch (e) {
    return null;
  }
  if (data.length < 128) return null;

  const off = findAudioStreamOffset(data);
  if (off < 0) {
    // Not recognizable audio — nothing sensible to trim.
    return null;
  }
  let usable = off === 0 ? data : data.subarray(off);
  if (off > 0 && data.length - off > 50000) {
    try {
      fs.writeFileSync(filePath, usable);
    } catch (e) {
      // ignore write errors; return what we can detect
    }
  }
  return detectAudioContainer(usable.length > 8 ? usable : data);
}
