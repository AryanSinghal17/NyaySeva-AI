import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const library = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/';
const model = 'https://huggingface.co/onnx-community/whisper-tiny.en/resolve/794207fec2761281fe63a23a94b7e9f53a4efbc1/';
const assets = new URL('../public/voice/assets/', import.meta.url);

// Keep these large browser-only files out of Git. Pin every file, including executable code.
const files = {
  'transformers.min.js': 'aa5002b70e789798da263f5f99c62bd3e8fcd0c119258a493c40c180648365fa',
  'ort-wasm-simd-threaded.jsep.mjs': '08fb86ec433c78bfb032c5d84a68b8e8e5a8d81268fa39e24314179a5767a5b9',
  'ort-wasm-simd-threaded.jsep.wasm': 'c46655e8a94afc45338d4cb2b840475f88e5012d524509916e505079c00bfa39',
  'english/config.json': '251ea843b5901a99efa58c0b99b8052c6019aa3e7d2baf46693a1128ff606233',
  'english/generation_config.json': '7b2e8451ed5f118e75fdd991409d72119d21d2fef1eba9723f68fb9c57fe5dc9',
  'english/preprocessor_config.json': 'a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d',
  'english/tokenizer_config.json': '93879c3dccdd4b976f709acd85b44778873f30c275e67026f30ca1e4c975230c',
  'english/tokenizer.json': '5eb60cec1e77aeeb6869a2bb5a8e01a84c3fe5d072d75369343021fe6f5310d0',
  'english/onnx/decoder_model_merged_quantized.onnx': 'c0592d0749413c960569e1c7fb806b060d5d18f3ebad4a95cbf9a77dc6e9be52',
  'english/onnx/encoder_model_quantized.onnx': 'e93ec822f16a8fd264e7de972ad17d615ea7334b75a52d54c50c2e18dd503a25',
};

const hash = bytes => createHash('sha256').update(bytes).digest('hex');

async function prepare(path, expected) {
  const file = new URL(path, assets);
  const saved = await readFile(file).catch(error => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (saved && hash(saved) === expected) return;
  const source = path.startsWith('english/') ? model + path.slice('english/'.length) : library + path;
  console.log('Downloading voice asset', path);
  const response = await fetch(source, { signal: AbortSignal.timeout(120000) });
  if (!response.ok) throw new Error(path + ' download failed with HTTP ' + response.status);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (hash(bytes) !== expected) throw new Error('Invalid checksum for ' + path);
  await writeFile(file, bytes);
}

await mkdir(new URL('english/onnx/', assets), { recursive: true });
for (const [path, expected] of Object.entries(files)) await prepare(path, expected);
