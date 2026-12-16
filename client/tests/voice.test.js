import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { microphoneError } from '../src/services/dictation.js';

const worklet = readFileSync(new URL('../public/voice/capture.js', import.meta.url), 'utf8');

function setupCapture() {
  let Capture;
  const recordings = [];
  runInNewContext(worklet, {
    sampleRate: 16000,
    registerProcessor(name, processor) {
      assert.equal(name, 'voice-capture');
      Capture = processor;
    },
    AudioWorkletProcessor: class {
      port = { postMessage: samples => recordings.push(samples) };
    },
  });

  const mic = new Capture();
  function feed(level, seconds) {
    const frame = new Float32Array(128).fill(level);
    for (let i = 0; i < seconds * 16000; i += frame.length) {
      if (!mic.process([[frame]])) break;
    }
  }
  return { recordings, feed, stop: () => mic.port.onmessage() };
}

test('silence and a brief click produce no audio for transcription', () => {
  const mic = setupCapture();
  mic.feed(0.1, 0.02);
  mic.feed(0.001, 8);
  assert.equal(mic.recordings.length, 1);
  assert.equal(mic.recordings[0].length, 0);
});

test('dictation tolerates a short pause and finishes once after a longer pause', () => {
  const mic = setupCapture();
  mic.feed(0.05, 0.6);
  mic.feed(0, 1);
  assert.equal(mic.recordings.length, 0);
  mic.feed(0.1, 0.5);
  mic.feed(0, 2);
  mic.stop();
  assert.equal(mic.recordings.length, 1);
  assert.ok(mic.recordings[0].length > 3 * 16000);
});

test('manual stop keeps the last words and an open mic has a 28 second limit', () => {
  const mic = setupCapture();
  mic.feed(0.2, 1);
  mic.stop();
  assert.equal(mic.recordings[0].length, 16000);
  const long = setupCapture();
  long.feed(0.05, 35);
  assert.equal(long.recordings[0].length, 28 * 16000);
});

test('voice errors distinguish speech, access, device, model and service failures', () => {
  assert.match(microphoneError('no-speech'), /No speech detected/);
  assert.match(microphoneError('NotAllowedError'), /denied/);
  assert.match(microphoneError('NotSupportedError'), /Chrome or Edge/);
  assert.match(microphoneError('NotFoundError'), /No microphone/);
  assert.match(microphoneError('NotReadableError'), /busy/);
  assert.match(microphoneError('model'), /model/);
  assert.match(microphoneError('network'), /speech service/);
});
