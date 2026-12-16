import { env, pipeline } from './assets/transformers.min.js';

const assets = new URL('./assets/', self.location.href).href;
env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = assets;
env.backends.onnx.wasm.wasmPaths = assets;
env.backends.onnx.wasm.numThreads = 1;

// Load during recording. Only the local worker receives the audio buffer.
const ready = pipeline('automatic-speech-recognition', 'english', {
  device: 'wasm',
  dtype: 'q8',
  local_files_only: true,
}).catch(() => self.postMessage({ error: 'model' }));

self.onmessage = async ({ data }) => {
  try {
    const transcribe = await ready;
    if (!transcribe) return;
    const result = await transcribe(data, { max_new_tokens: 128 });
    self.postMessage({ text: result.text.trim() });
  } catch {
    self.postMessage({ error: 'transcribe' });
  }
};
