// End-to-end check. Starts Parola with a simulated microphone that plays a
// spoken sentence (made with the Mac's `say` command), and checks that the
// sentence comes out as text. Then starts it again with the network blocked,
// to check that it works offline once the speech model has been downloaded.
//
//   node scripts/e2e.mjs                           the app from source
//   node scripts/e2e.mjs dist/mac-arm64/Parola.app a built app
//   node scripts/e2e.mjs --mode balanced           fast (default), balanced or best
//
// The first run downloads the speech model (140 MB for "fast") into .e2e/,
// which is separate from the real app's data. A window opens while it runs.
//
// The real microphone, and the permission macOS asks for it, are not covered:
// only a person can answer that prompt.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { _electron as electron } from 'playwright-core';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, '.e2e');
const SENTENCE = 'The quick brown fox jumps over the lazy dog.';
const EXPECTED = /fox jumps over the lazy dog/i; // the recording loops, so the first words can be cut off
const MODEL_TIMEOUT = 20 * 60_000; // a first download on a slow connection
const SPEECH_TIMEOUT = 2 * 60_000;

const args = process.argv.slice(2);
const bundle = args.find((arg) => arg.endsWith('.app'));
const mode = args.includes('--mode') ? args[args.indexOf('--mode') + 1] : 'fast';
const label = bundle ? path.relative(ROOT, path.resolve(bundle)) : 'source';

let failures = 0;
function check(passed, name, detail = '') {
  if (!passed) failures++;
  console.log(`  ${passed ? 'ok  ' : 'FAIL'} ${name}${!passed && detail ? `\n       ${detail}` : ''}`);
}

mkdirSync(OUT, { recursive: true });
const speech = path.join(OUT, 'speech.wav');
if (!existsSync(speech)) {
  // The sentence, then four seconds of silence, so each time the recording loops it is a separate utterance.
  execFileSync('say', ['-o', speech, '--file-format=WAVE', '--data-format=LEI16@48000', `${SENTENCE} [[slnc 4000]]`]);
}

async function pass({ offline }) {
  const name = offline ? 'offline' : 'online';
  console.log(`\n${label}, ${mode}, ${name}`);

  const switches = [
    '--use-fake-device-for-media-stream',
    `--use-file-for-fake-audio-capture=${speech}`,
    '--no-sandbox', // inside Chromium's sandbox the audio process cannot read the recording
    `--user-data-dir=${path.join(OUT, 'profile')}`,
    ...(offline ? ['--host-resolver-rules=MAP * ~NOTFOUND'] : []),
  ];
  const app = await electron.launch(
    bundle
      ? { executablePath: path.join(path.resolve(bundle), 'Contents', 'MacOS', 'Parola'), args: switches }
      : { args: [ROOT, ...switches], cwd: ROOT },
  );

  try {
    // Note every address the app contacts.
    await app.evaluate(({ session }) => {
      globalThis.contacted = new Set();
      session.defaultSession.webRequest.onBeforeRequest((details, respond) => {
        if (!details.url.startsWith('app:') && !details.url.startsWith('devtools:')) globalThis.contacted.add(new URL(details.url).host);
        respond({});
      });
    });

    const page = await app.firstWindow();
    const problems = [];
    page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
    page.on('pageerror', (error) => problems.push(String(error)));
    await page.waitForSelector('#mic');

    check(await page.evaluate(() => location.origin === 'app://parola' && window.isSecureContext), 'the page is served from the app as a secure page');
    check(await page.evaluate(async () => Boolean(await navigator.gpu?.requestAdapter())), 'the graphics card is available (WebGPU)');
    const modes = await page.$$eval('#engine option', (options) => options.map((option) => option.value));
    check(modes.join() === 'fast,balanced,best', 'Fast, Balanced and Best are offered; Instant is not', modes.join());
    check(await page.isVisible('#ai'), 'the AI Summary button is offered (the Mac side is connected to the page)');

    await page.selectOption('#engine', mode);
    await page.click('#mic');

    // Wait for the model, reporting download progress now and then.
    const started = Date.now();
    let lastStatus = '';
    let outcome = 'timeout';
    while (Date.now() - started < MODEL_TIMEOUT) {
      const state = await page.evaluate(() => ({
        listening: document.body.classList.contains('is-listening'),
        idle: !document.body.classList.contains('is-active'),
        status: document.getElementById('statusText').textContent,
        toast: document.getElementById('toast').hidden ? '' : document.getElementById('toast').textContent,
      }));
      if (state.listening || state.idle) {
        outcome = state.listening ? 'listening' : `gave up: ${state.status} ${state.toast}`;
        break;
      }
      const shown = state.status.replace(/\d+%/, (percent) => `${Math.floor(parseInt(percent, 10) / 10) * 10}%`);
      if (shown !== lastStatus) console.log(`       ${(lastStatus = shown)}`);
      await page.waitForTimeout(1000);
    }
    check(outcome === 'listening', 'the speech model loads and the microphone opens', outcome);

    if (outcome === 'listening') {
      const heard = await page
        .waitForFunction(
          (expected) => {
            const finals = [...document.querySelectorAll('#transcript p > span:not(.time):not(.interim)')];
            return finals.some((span) => new RegExp(expected, 'i').test(span.textContent));
          },
          EXPECTED.source,
          { timeout: SPEECH_TIMEOUT },
        )
        .then(() => true, () => false);
      const transcript = await page.$eval('#transcript', (element) => element.innerText.trim());
      check(heard, 'the spoken sentence appears as final text', `transcript: ${JSON.stringify(transcript)}`);
      console.log(`       heard: ${JSON.stringify(transcript.slice(0, 160))}`);

      await page.click('#mic');
      const stopped = await page
        .waitForFunction(() => !document.body.classList.contains('is-active'), null, { timeout: 60_000 })
        .then(() => true, () => false);
      check(stopped, 'stopping finishes the transcript and returns to idle');
    }

    await page.screenshot({ path: path.join(OUT, `${bundle ? 'app' : 'source'}-${mode}-${name}.png`) });

    const contacted = await app.evaluate(() => [...globalThis.contacted]);
    if (offline) {
      check(problems.length === 0, 'no errors in the console', problems.join(' | '));
    } else {
      const strangers = contacted.filter((host) => !/(^|\.)(huggingface\.co|hf\.co)$/.test(host));
      check(strangers.length === 0, 'the only servers contacted are the Hugging Face model hosts', strangers.join(', '));
      check(problems.length === 0, 'no errors in the console', problems.join(' | '));
      console.log(`       contacted: ${contacted.join(', ') || 'nothing'}`);
    }
  } finally {
    await app.close();
  }
}

await pass({ offline: false });
await pass({ offline: true });

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
