// Fetches the two things that ship inside the app but are not in this repository:
//
//   app/vendor/   the speech library (Transformers.js and its WebAssembly runtime).
//                 The website loads these files from a CDN each time it opens. The
//                 desktop app carries its own copies, so it starts without a network
//                 and always runs the exact versions it was tested with.
//   vendor/ollama/  the Ollama runtime for the AI Summary add-on, from Ollama's own
//                 release. The build copies it into the app's Resources folder. The
//                 models it runs are not included: they download when first asked for.
//
// Everything is pinned to a version and checked against a SHA-256 hash; what is
// already there and matches is left alone.
//
// Runs by itself after `npm install`. To run it by hand: node scripts/vendor.mjs
//
// To move to a newer Transformers.js: change the two versions below (the
// onnxruntime-web version is the one the new Transformers.js depends on), run
// this script, and replace each hash with the one it reports. For a newer
// Ollama, change OLLAMA's version, run the script, and replace its hash the same way.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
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

// Ollama's macOS release: one universal binary (Apple Silicon and Intel) with its libraries.
// Two parts of the archive are left out, 450 MB of its 640 MB: the MLX engine, which only
// MLX-format models use (Parola's are GGUF), and the quantiser.
const OLLAMA = {
  version: '0.40.19',
  sha256: 'c335802128e9ac33fc0599fa9da661c3d44fbe0dc0176bb6a2f4134386205942',
  skip: ['mlx_metal_*', 'llama-quantize'],
};
OLLAMA.url = `https://github.com/ollama/ollama/releases/download/v${OLLAMA.version}/ollama-darwin.tgz`;

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const VENDOR_DIR = path.join(ROOT, 'app', 'vendor');
const OLLAMA_DIR = path.join(ROOT, 'vendor', 'ollama');
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

// Downloads a file, trying three times, since a dropped connection halfway through a large
// file is the usual way this script fails. Checks the result against the expected hash.
async function download(url, expected) {
  let error;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`the server answered ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      const hash = sha256(bytes);
      if (hash !== expected) throw new Error(`its SHA-256 is ${hash}, expected ${expected}`);
      return bytes;
    } catch (caught) {
      error = caught;
      if (attempt < 3) console.error(`vendor: ${url}: ${caught.message}; trying again`);
    }
  }
  throw error;
}

await mkdir(VENDOR_DIR, { recursive: true });

let failed = false;
for (const file of FILES) {
  const target = path.join(VENDOR_DIR, file.name);
  const existing = await readFile(target).catch(() => null);
  if (existing && sha256(existing) === file.sha256) continue;

  try {
    const bytes = await download(file.url, file.sha256);
    await writeFile(target, bytes);
    console.log(`vendor: fetched ${file.name} (${(bytes.length / 1e6).toFixed(1)} MB)`);
  } catch (error) {
    failed = true;
    console.error(`vendor: could not fetch ${file.name} from ${file.url}: ${error.message}`);
  }
}

// The Ollama runtime. A VERSION file marks a finished, matching copy.
const versionFile = path.join(OLLAMA_DIR, 'VERSION');
if ((await readFile(versionFile, 'utf8').catch(() => '')).trim() !== OLLAMA.version) {
  const archive = path.join(ROOT, 'vendor', 'ollama-darwin.tgz');
  try {
    await rm(OLLAMA_DIR, { recursive: true, force: true });
    await mkdir(OLLAMA_DIR, { recursive: true });
    console.log(`vendor: fetching Ollama ${OLLAMA.version} (about 190 MB)…`);
    const bytes = await download(OLLAMA.url, OLLAMA.sha256);
    await writeFile(archive, bytes);
    execFileSync('/usr/bin/tar', ['-xzf', archive, '-C', OLLAMA_DIR, ...OLLAMA.skip.flatMap((pattern) => ['--exclude', pattern])]);
    await writeFile(versionFile, `${OLLAMA.version}\n`);
    console.log(`vendor: fetched Ollama ${OLLAMA.version}`);
  } catch (error) {
    failed = true;
    console.error(`vendor: could not fetch Ollama from ${OLLAMA.url}: ${error.message}`);
  } finally {
    await rm(archive, { force: true });
  }
}

if (failed) {
  console.error('vendor: Parola cannot start without these files. Check your connection and run: node scripts/vendor.mjs');
  process.exit(1);
}
