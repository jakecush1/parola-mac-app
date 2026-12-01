// Fetches the speech library that ships inside the app into app/vendor/.
//
// The website loads these files from a CDN each time it opens. The desktop app
// carries its own copies, so it starts without a network and always runs the
// exact versions it was tested with. Each file is pinned to a version and
// checked against a SHA-256 hash; a file that is already there and matches is
// left alone.
//
// Runs by itself after `npm install`. To run it by hand: node scripts/vendor.mjs
//
// To move to a newer Transformers.js: change the two versions below (the
// onnxruntime-web version is the one the new Transformers.js depends on), run
// this script, and replace each hash with the one it reports.

import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TRANSFORMERS = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
const ONNX_RUNTIME = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.0-dev.20260914-8d85527a0';

const FILES = [
  {
    name: 'transformers.min.js',
    url: `${TRANSFORMERS}/dist/transformers.min.js`,
    sha256: '8b5a3171f8876bab2b1820a7d65eb87628e3d30bb5ea85b9dd398e76eb34decb',
  },
  {
    name: 'transformers.LICENSE.txt',
    url: `${TRANSFORMERS}/LICENSE`,
    sha256: 'cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30',
  },
  {
    name: 'ort-wasm-simd-threaded.asyncify.mjs',
    url: `${ONNX_RUNTIME}/dist/ort-wasm-simd-threaded.asyncify.mjs`,
    sha256: '0966b6105cd936744498aa60df7a22cbd47af3374dbc64a9ab561c08a71e3611',
  },
  {
    name: 'ort-wasm-simd-threaded.asyncify.wasm',
    url: `${ONNX_RUNTIME}/dist/ort-wasm-simd-threaded.asyncify.wasm`,
    sha256: '49871f5a4409519797e127440868a6d1923339d9185907f301a5b2a1d90af082',
  },
];

const VENDOR_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app', 'vendor');
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

await mkdir(VENDOR_DIR, { recursive: true });

let failed = false;
for (const file of FILES) {
  const target = path.join(VENDOR_DIR, file.name);
  const existing = await readFile(target).catch(() => null);
  if (existing && sha256(existing) === file.sha256) continue;

  try {
    const response = await fetch(file.url);
    if (!response.ok) throw new Error(`the server answered ${response.status}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    const hash = sha256(bytes);
    if (hash !== file.sha256) throw new Error(`its SHA-256 is ${hash}, expected ${file.sha256}`);
    await writeFile(target, bytes);
    console.log(`vendor: fetched ${file.name} (${(bytes.length / 1e6).toFixed(1)} MB)`);
  } catch (error) {
    failed = true;
    console.error(`vendor: could not fetch ${file.name} from ${file.url}: ${error.message}`);
  }
}

if (failed) {
  console.error('vendor: Parola cannot start without these files. Check your connection and run: node scripts/vendor.mjs');
  process.exit(1);
}
