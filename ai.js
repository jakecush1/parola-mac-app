// The AI Summary add-on. A language model, run on this Mac by Ollama, condenses
// the transcript into an overview and bullet points.
//
// The Ollama runtime ships inside the app (scripts/vendor.mjs fetches it). The
// model is the add-on: like the speech models, it downloads the first time the
// person asks for a summary and is then kept in Parola's data folder. The
// network is used for that download and nothing else: the transcript never
// leaves the Mac.
//
// If an Ollama server is already running on this Mac (the Ollama app, or
// `brew services`), Parola talks to that one instead of starting its own, and
// the model goes into that Ollama's library so it is not downloaded twice.

import { app, ipcMain } from 'electron';
import { spawn } from 'node:child_process';
import { access, mkdir, rm } from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The models on offer. `minGb` is the least memory a Mac should have for one: the
// model file has to sit in memory next to its context, macOS, and Parola itself.
// `thinks` marks models with a reasoning mode (Qwen 3, Gemma 4), which is switched
// off: a summary needs no visible chain of thought. Download sizes are in MB.
export const MODELS = {
  standard: { tag: 'llama3.2:3b', name: 'Llama 3.2 3B', maker: 'Meta', mb: 2020, minGb: 8, thinks: false },
  better: { tag: 'llama3.1:8b', name: 'Llama 3.1 8B', maker: 'Meta', mb: 4920, minGb: 16, thinks: false },
  best: { tag: 'qwen2.5:14b', name: 'Qwen 2.5 14B', maker: 'Alibaba', mb: 8990, minGb: 24, thinks: false },
};
export const DEFAULT_MODEL = 'standard';

const CONTEXT = 8192; // tokens the model sees at once; longer transcripts are summarised in parts
const CHUNK_CHARS = 14000; // about 4,000 tokens: leaves room for the answer within the context
const RUNNING_HOST = 'http://127.0.0.1:11434'; // where an Ollama of the person's own would be
// The language to write in, and the section headings in it (a small model otherwise
// tends to keep the English headings from the instructions).
const LANGUAGES = {
  en: { name: 'English', headings: ['Overview', 'Key points', 'Action items'] },
  es: { name: 'Spanish', headings: ['Resumen', 'Puntos clave', 'Tareas pendientes'] },
  fr: { name: 'French', headings: ['Aperçu', 'Points clés', 'Actions à suivre'] },
  it: { name: 'Italian', headings: ['Panoramica', 'Punti chiave', 'Azioni da fare'] },
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const exists = (file) => access(file).then(() => true, () => false);

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const runtimeBinary = () => (app.isPackaged ? path.join(process.resourcesPath, 'ollama', 'ollama') : path.join(ROOT, 'vendor', 'ollama', 'ollama'));
const modelsDir = () => path.join(app.getPath('userData'), 'ai', 'models');

// `--ai-isolated` ignores an Ollama already running on this Mac and uses only the
// bundled one, with its own models (used by the end-to-end check).
const isolated = () => app.commandLine.hasSwitch('ai-isolated');

// ------------------------------------------------------------------ server

let server = null; // { base, child, kind }   kind: running | bundled
let starting = null;

async function alive(base, ms = 1500) {
  try {
    const response = await fetch(`${base}/api/version`, { signal: AbortSignal.timeout(ms) });
    return response.ok;
  } catch {
    return false;
  }
}

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.unref();
    probe.on('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

async function launch() {
  const binary = runtimeBinary();
  if (!(await exists(binary))) throw new Error('The AI runtime is missing from this copy of Parola. Please reinstall the app.');
  await mkdir(modelsDir(), { recursive: true });
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const env = {
    ...process.env,
    OLLAMA_HOST: `127.0.0.1:${port}`,
    OLLAMA_MODELS: modelsDir(),
    OLLAMA_KEEP_ALIVE: '10m', // the model stays in memory this long after a summary
    OLLAMA_MAX_LOADED_MODELS: '1',
    OLLAMA_NUM_PARALLEL: '1',
  };
  const child = spawn(binary, ['serve'], { env, stdio: ['ignore', 'ignore', 'pipe'] });
  let log = '';
  child.stderr.on('data', (chunk) => (log = (log + chunk).slice(-4000)));
  const handle = { base, child, kind: 'bundled' };
  child.on('exit', () => {
    if (server === handle) server = null;
  });

  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`The AI runtime stopped right away: ${log.trim().split('\n').pop() || 'no details'}`);
    if (await alive(base, 800)) return handle;
    await sleep(250);
  }
  child.kill();
  throw new Error('The AI runtime did not start in time.');
}

function ensureServer() {
  if (starting) return starting;
  starting = (async () => {
    if (server) {
      const up = server.child ? server.child.exitCode === null : await alive(server.base);
      if (up) return server;
      server = null;
    }
    if (!isolated() && (await alive(RUNNING_HOST))) return (server = { base: RUNNING_HOST, child: null, kind: 'running' });
    return (server = await launch());
  })().finally(() => (starting = null));
  return starting;
}

async function hasModel(base, model) {
  const response = await fetch(`${base}/api/show`, { method: 'POST', body: JSON.stringify({ model: model.tag }) });
  return response.ok;
}

async function* ndjson(body) {
  const decoder = new TextDecoder();
  let rest = '';
  for await (const chunk of body) {
    rest += decoder.decode(chunk, { stream: true });
    const lines = rest.split('\n');
    rest = lines.pop();
    for (const line of lines) if (line.trim()) yield JSON.parse(line);
  }
  if (rest.trim()) yield JSON.parse(rest);
}

async function pullModel(base, model, onProgress, signal) {
  const response = await fetch(`${base}/api/pull`, { method: 'POST', body: JSON.stringify({ model: model.tag, stream: true }), signal });
  if (!response.ok) throw new Error(`Ollama answered ${response.status} when asked for the model.`);
  const layers = new Map(); // digest -> { completed, total }
  for await (const line of ndjson(response.body)) {
    if (line.error) throw new Error(line.error);
    if (line.digest && line.total) {
      layers.set(line.digest, { completed: line.completed || 0, total: line.total });
      let completed = 0;
      for (const layer of layers.values()) completed += layer.completed;
      // Layers are announced one after another, so the sum of their sizes is not known until the
      // end; the expected size of the whole model is the steadier yardstick.
      onProgress(Math.min(completed / (model.mb * 1e6), 1));
    }
  }
}

// ------------------------------------------------------------------ summary

const SHAPE = ({ name, headings: [overview, points, actions] }) => `Write in ${name}. Use exactly this Markdown structure, with these headings:

## ${overview}
One short paragraph (two to four sentences): what the recording is about, and its main message or outcome.

## ${points}
- One bullet per distinct idea, fact, decision, or talking point, in the order they came up. Cover everything relevant; do not pad. One or two sentences per bullet.

## ${actions}
- Tasks, decisions, deadlines, or follow-ups that were mentioned. Leave this whole section out if there are none.

Rules: report only what the transcript says; never add outside knowledge, and never invent names, numbers, or dates. Keep the speaker's meaning, and quietly correct obvious transcription slips. Do not comment on the transcript or on these instructions. Output only the notes.`;

const SUMMARY_PROMPT = (language) => `You turn transcripts of speech (meetings, lectures, dictation, conversations) into clear notes. ${SHAPE(language)}`;

const MERGE_PROMPT = (language) =>
  `You are given bullet notes taken from the consecutive parts of one long transcript of speech. Merge them into one set of notes, removing repetition. ${SHAPE(language)}`;

const NOTES_PROMPT = (language, part, parts) =>
  `This is part ${part} of ${parts} of a long transcript of speech. In ${language.name}, list every distinct point, fact, decision, name, number, and task in it as concise Markdown bullets, in order. Do not summarise further, and do not add an introduction or a conclusion. Report only what the transcript says.`;

// Cut a long transcript at paragraph breaks into pieces the model can read whole.
function split(text) {
  if (text.length <= CHUNK_CHARS) return [text];
  const pieces = [];
  let current = '';
  const push = (part, separator) => {
    if (current && current.length + part.length + separator.length > CHUNK_CHARS) {
      pieces.push(current);
      current = '';
    }
    current += (current ? separator : '') + part;
  };
  for (const paragraph of text.split(/\n{2,}/)) {
    if (paragraph.length <= CHUNK_CHARS) push(paragraph, '\n\n');
    else for (const sentence of paragraph.match(/[^.!?]+[.!?]+["')\]]?\s*|[^.!?]+$/g) ?? [paragraph]) push(sentence.trim(), ' ');
  }
  if (current) pieces.push(current);
  return pieces;
}

async function chat(base, model, system, user, onText, signal) {
  const body = {
    model: model.tag,
    stream: true,
    keep_alive: '10m',
    options: { temperature: 0.2, num_ctx: CONTEXT, num_predict: 1500, repeat_penalty: 1.05 },
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
  };
  if (model.thinks) body.think = false;
  const response = await fetch(`${base}/api/chat`, { method: 'POST', body: JSON.stringify(body), signal });
  if (!response.ok) throw new Error(`Ollama answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
  let text = '';
  for await (const line of ndjson(response.body)) {
    if (line.error) throw new Error(line.error);
    const piece = line.message?.content ?? '';
    if (piece) {
      text += piece;
      onText?.(text);
    }
    if (line.done) break;
  }
  return text;
}

// Small models sometimes answer "none" under Action items instead of leaving the section out.
const ACTION_HEADINGS = Object.values(LANGUAGES)
  .map((language) => language.headings[2])
  .join('|');
const EMPTY_ACTIONS = new RegExp(
  `\\n##\\s*(?:${ACTION_HEADINGS})\\s*\\n(?:\\s*[-*•]\\s*\\(?(?:none|n/a|no action items|nothing|aucun[e]?s?|ninguno|ninguna|nessun[oa]?)[^\\n]*\\)?\\s*)+$`,
  'i',
);
function tidy(text) {
  return text
    .replace(/<think>[\s\S]*?<\/think>\s*/g, '')
    .replace(EMPTY_ACTIONS, '')
    .trim();
}

async function summarize({ text, language, model }, onEvent, signal) {
  const found = await ensureServer();
  if (!(await hasModel(found.base, model))) throw new Error('not-installed');
  const lang = LANGUAGES[language] ?? LANGUAGES.en;
  const parts = split(text.trim());
  let source = text.trim();
  let system = SUMMARY_PROMPT(lang);
  if (parts.length > 1) {
    const notes = [];
    for (const [index, part] of parts.entries()) {
      onEvent({ status: `Reading part ${index + 1} of ${parts.length}…` });
      notes.push(await chat(found.base, model, NOTES_PROMPT(lang, index + 1, parts.length), part, null, signal));
    }
    source = notes.join('\n\n');
    system = MERGE_PROMPT(lang);
  }
  onEvent({ status: 'Writing the summary…' });
  const result = await chat(found.base, model, system, `Transcript:\n\n${source}`, (partial) => onEvent({ text: tidy(partial) }), signal);
  return tidy(result);
}

// ------------------------------------------------------------------ wiring

let busy = null; // { kind: 'install' | 'summary', controller }

function describe(error) {
  if (error?.name === 'AbortError' || /abort/i.test(error?.message ?? '')) return 'cancelled';
  if (/fetch failed|ENOTFOUND|ECONNRESET|dial tcp|no such host|i\/o timeout|connection refused/i.test(error?.message ?? '')) {
    return 'The download failed. Check your connection and try again.';
  }
  return error?.message || 'Something went wrong.';
}

const pick = (key) => MODELS[key in MODELS ? key : DEFAULT_MODEL];

async function status() {
  const found = await ensureServer();
  const models = {};
  for (const [key, model] of Object.entries(MODELS)) {
    models[key] = { ...model, present: await hasModel(found.base, model) };
  }
  return { models, machineGb: Math.round(os.totalmem() / 2 ** 30), source: found.kind, busy: busy?.kind ?? null };
}

// Deletes the models Parola downloaded. When Parola is using an Ollama of the person's
// own, the models are in that Ollama's library, which may hold models they had before;
// nothing is deleted there, and the caller says how to do it instead.
export async function removeModels() {
  busy?.controller.abort();
  const found = await ensureServer().catch(() => null);
  if (found?.kind === 'running') return { kind: 'running', tags: Object.values(MODELS).map((model) => model.tag) };
  stopServer();
  await rm(path.dirname(modelsDir()), { recursive: true, force: true });
  return { kind: 'bundled' };
}

export function stopServer() {
  server?.child?.kill();
  server = null;
}

// `trusted(event)` says whether a message comes from Parola's own page.
export function setupAI(trusted) {
  const guard = (handler) => (event, ...args) => {
    if (!trusted(event)) throw new Error('untrusted sender');
    return handler(event, ...args);
  };

  ipcMain.handle(
    'ai:status',
    guard(() =>
      status().catch((error) => {
        console.error('AI status failed:', error);
        return { error: describe(error) };
      }),
    ),
  );

  ipcMain.handle(
    'ai:install',
    guard(async (event, key) => {
      if (busy) return { error: 'busy' };
      busy = { kind: 'install', controller: new AbortController() };
      try {
        const model = pick(key);
        const found = await ensureServer();
        if (!(await hasModel(found.base, model))) {
          await pullModel(found.base, model, (fraction) => event.sender.send('ai:progress', { fraction }), busy.controller.signal);
        }
        return await status();
      } catch (error) {
        if (error?.name !== 'AbortError') console.error('AI install failed:', error);
        return { error: describe(error) };
      } finally {
        busy = null;
      }
    }),
  );

  ipcMain.handle(
    'ai:summarize',
    guard(async (event, request) => {
      if (busy?.kind === 'install') return { error: 'busy' };
      busy?.controller.abort(); // a new request replaces a summary still being written
      const mine = { kind: 'summary', controller: new AbortController() };
      busy = mine;
      try {
        const text = await summarize(
          { text: String(request?.text ?? ''), language: String(request?.language ?? 'en'), model: pick(request?.model) },
          (update) => event.sender.send('ai:summary', update),
          mine.controller.signal,
        );
        return { text };
      } catch (error) {
        if (error?.message !== 'not-installed' && error?.name !== 'AbortError') console.error('AI summary failed:', error);
        return { error: describe(error) };
      } finally {
        if (busy === mine) busy = null;
      }
    }),
  );

  ipcMain.handle(
    'ai:cancel',
    guard(() => {
      busy?.controller.abort();
    }),
  );

  app.on('will-quit', stopServer);
}
