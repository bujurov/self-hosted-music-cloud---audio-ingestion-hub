import fs from 'fs';
import path from 'path';

export function createWavBuffer(
  durationSeconds: number = 10,
  melodyType: 'ambient' | 'synthwave' | 'lofi' | 'piano' = 'synthwave'
): Buffer {
  const sampleRate = 44100;
  const numChannels = 2;
  const bytesPerSample = 2; // 16-bit
  const numSamples = Math.floor(sampleRate * durationSeconds);
  const dataSize = numSamples * numChannels * bytesPerSample;
  const headerSize = 44;
  const totalSize = headerSize + dataSize;
  const buffer = Buffer.alloc(totalSize);

  // RIFF header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(totalSize - 8, 4);
  buffer.write('WAVE', 8);

  // fmt subchunk
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // subchunk1 size
  buffer.writeUInt16LE(1, 20); // audio format = PCM
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * numChannels * bytesPerSample, 28); // byteRate
  buffer.writeUInt16LE(numChannels * bytesPerSample, 32); // blockAlign
  buffer.writeUInt16LE(16, 34); // bitsPerSample

  // data subchunk
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  // Synthesize musical tones
  const chordFrequencies: Record<string, number[][]> = {
    ambient: [
      [220, 277.18, 329.63, 440], // A minor / major 7
      [196, 246.94, 293.66, 392], // G major
      [174.61, 220, 261.63, 349.23], // F major
      [164.81, 207.65, 246.94, 329.63], // E minor
    ],
    synthwave: [
      [130.81, 196, 261.63, 392], // C3, G3, C4, G4
      [116.54, 174.61, 233.08, 349.23], // Bb
      [103.83, 155.56, 207.65, 311.13], // Ab
      [98.0, 146.83, 196.0, 293.66], // G
    ],
    lofi: [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 349.23], // G7
    ],
    piano: [
      [293.66, 369.99, 440.0, 554.37], // Dmaj7
      [246.94, 293.66, 369.99, 440.0], // Bm7
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
      [220.0, 277.18, 329.63, 440.0], // A7
    ],
  };

  const progression = chordFrequencies[melodyType] || chordFrequencies.ambient;
  const chordDuration = durationSeconds / progression.length;

  let offset = headerSize;
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const chordIndex = Math.min(
      progression.length - 1,
      Math.floor(t / chordDuration)
    );
    const chord = progression[chordIndex];
    const beatTime = t % 0.5;
    const beatEnvelope = Math.exp(-beatTime * 4);

    let sampleL = 0;
    let sampleR = 0;

    // Bass note
    const bassFreq = chord[0] * 0.5;
    const bass = Math.sin(2 * Math.PI * bassFreq * t) * 0.35;

    // Chord pad / synth
    let pad = 0;
    for (let c = 0; c < chord.length; c++) {
      const f = chord[c];
      pad += Math.sin(2 * Math.PI * f * t) * 0.12;
      // Slight detune for analog warmth
      pad += Math.sin(2 * Math.PI * (f * 1.002) * t) * 0.08;
    }

    // Arpeggiator note
    const arpIndex = Math.floor((t * 4) % chord.length);
    const arpF = chord[arpIndex] * 2;
    const arp = Math.sin(2 * Math.PI * arpF * t) * 0.15 * beatEnvelope;

    sampleL = bass + pad * 0.8 + arp * 0.7;
    sampleR = bass + pad * 0.8 + arp * 0.3;

    // Soft limiter
    sampleL = Math.tanh(sampleL * 0.75);
    sampleR = Math.tanh(sampleR * 0.75);

    // Convert to 16-bit integer (-32768 to 32767)
    const intL = Math.max(-32768, Math.min(32767, Math.floor(sampleL * 30000)));
    const intR = Math.max(-32768, Math.min(32767, Math.floor(sampleR * 30000)));

    buffer.writeInt16LE(intL, offset);
    buffer.writeInt16LE(intR, offset + 2);
    offset += 4;
  }

  return buffer;
}
