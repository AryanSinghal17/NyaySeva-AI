/* global AudioWorkletProcessor, registerProcessor, sampleRate */

// The audio context supplies mono 16 kHz samples. The output stays silent.
class VoiceCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.samples = new Float32Array(sampleRate * 28);
    this.length = 0;
    this.voiced = 0;
    this.lastSound = 0;
    this.port.onmessage = () => this.finish();
  }

  finish() {
    if (!this.samples) return;
    // Whisper can invent words from silence. Require at least 120 ms of sound.
    const audio = this.voiced >= sampleRate * 0.12
      ? this.samples.slice(0, this.length)
      : new Float32Array();
    this.samples = null;
    this.port.postMessage(audio, [audio.buffer]);
  }

  process(inputs) {
    if (!this.samples) return false;
    const frame = inputs[0]?.[0];
    if (!frame) return true;
    const count = Math.min(frame.length, this.samples.length - this.length);
    this.samples.set(frame.subarray(0, count), this.length);
    this.length += count;

    let energy = 0;
    for (const value of frame) energy += value * value;
    if (energy / frame.length > 0.004 ** 2) {
      this.voiced += count;
      this.lastSound = this.length;
    }

    const heardSpeech = this.voiced >= sampleRate * 0.12;
    const paused = heardSpeech && this.length - this.lastSound >= sampleRate * 1.8;
    const silent = !heardSpeech && this.length >= sampleRate * 8;
    if (paused || silent || this.length >= this.samples.length) this.finish();
    return !!this.samples;
  }
}

registerProcessor('voice-capture', VoiceCapture);
