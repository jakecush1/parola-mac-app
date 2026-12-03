// End-to-end check. Starts Parola with simulated sound devices that play a
// spoken sentence (made with the Mac's `say` command), and checks that the
// sentence comes out as text: heard by the microphone, heard in the sound the
// Mac plays, and heard by both at once, as on a call. Then starts it again with
// the network blocked, to check that it works offline once the speech model has
// been downloaded, and once more with devices that play silence, to check that
// Parola says so when no sound comes from the Mac.
//
//   node scripts/e2e.mjs                           the app from source
//   node scripts/e2e.mjs dist/mac-arm64/Parola.app a built app
//   node scripts/e2e.mjs --mode balanced           fast (default), balanced or best
//   node scripts/e2e.mjs --aloud                   also the real thing, see below
//
// The first run downloads the speech model (140 MB for "fast") into .e2e/,
// which is separate from the real app's data. A window opens while it runs.
//
// The real microphone, and the permission macOS asks for it, are not covered:
// only a person can answer that prompt.
//
// --aloud covers the real sound of the Mac. It plays the sentence out loud (or
// into your headphones), the way a call would, and checks that Parola writes it
// down. The first time, macOS asks whether the app may record the Mac's audio,
// and a person has to click Allow. From source the app is called Electron.

import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, _electron as electron } from 'playwright-core';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, '.e2e');
const PROFILE = path.join(OUT, 'profile');
const SENTENCE = 'The quick brown fox jumps over the lazy dog.';
const EXPECTED = /fox jumps over the lazy dog/i; // the recording loops, so the first words can be cut off
const MODEL_TIMEOUT = 20 * 60_000; // a first download on a slow connection
const SPEECH_TIMEOUT = 2 * 60_000;
const QUIET_TIMEOUT = 25_000; // Parola waits 15 s before it remarks on a silent Mac

const args = process.argv.slice(2);
const bundle = args.find((arg) => arg.endsWith('.app'));
const mode = args.includes('--mode') ? args[args.indexOf('--mode') + 1] : 'fast';
const aloud = args.includes('--aloud');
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
const silence = path.join(OUT, 'silence.wav');
if (!existsSync(silence)) {
  // Five seconds of nothing: 16-bit mono at 48 kHz.
  const bytes = 5 * 48000 * 2;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + bytes, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // plain PCM
  header.writeUInt16LE(1, 22); // one channel
  header.writeUInt32LE(48000, 24);
  header.writeUInt32LE(48000 * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(bytes, 40);
  writeFileSync(silence, Buffer.concat([header, Buffer.alloc(bytes)]));
}

// Starts the app with simulated devices that play `recording`, both as the microphone and as the Mac's sound.
function launch(recording, extra = []) {
  const switches = [
    '--use-fake-device-for-media-stream',
    `--use-file-for-fake-audio-capture=${recording}`,
    '--no-sandbox', // inside Chromium's sandbox the audio process cannot read the recording
    `--user-data-dir=${PROFILE}`,
    ...extra,
  ];
  return electron.launch(
    bundle
      ? { executablePath: path.join(path.resolve(bundle), 'Contents', 'MacOS', 'Parola'), args: switches }
      : { args: [ROOT, ...switches], cwd: ROOT },
  );
}

const idle = (page) => page.waitForFunction(() => !document.body.classList.contains('is-active'), null, { timeout: 60_000 }).then(() => true, () => false);
const hasSentence = (page, timeout) =>
  page
    .waitForFunction(
      (expected) => {
        const finals = [...document.querySelectorAll('#transcript p > span:not(.time):not(.interim)')];
        return finals.some((span) => new RegExp(expected, 'i').test(span.textContent));
      },
      EXPECTED.source,
      { timeout },
    )
    .then(() => true, () => false);

// Chooses what to listen to and presses the microphone. Starts from an empty transcript,
// so that text left by an earlier run cannot pass for something heard now.
async function startListening(page, source) {
  if (await page.isEnabled('#clear')) await page.click('#clear');
  if (await page.isVisible('#source')) await page.selectOption('#source', source);
  await page.selectOption('#engine', mode);
  await page.click('#mic');

  // Wait for the model, reporting download progress now and then.
  const started = Date.now();
  let lastStatus = '';
  while (Date.now() - started < MODEL_TIMEOUT) {
    const state = await page.evaluate(() => ({
      listening: document.body.classList.contains('is-listening'),
      idle: !document.body.classList.contains('is-active'),
      status: document.getElementById('statusText').textContent,
      toast: document.getElementById('toast').hidden ? '' : document.getElementById('toast').textContent,
    }));
    if (state.listening) return 'listening';
    if (state.idle) return `gave up: ${state.status} ${state.toast}`;
    const shown = state.status.replace(/\d+%/, (percent) => `${Math.floor(parseInt(percent, 10) / 10) * 10}%`);
    if (shown !== lastStatus) console.log(`       ${(lastStatus = shown)}`);
    await page.waitForTimeout(1000);
  }
  return 'timeout';
}

// One round: listen to `source`, expect the sentence, stop.
async function hear(page, source, what) {
  const outcome = await startListening(page, source);
  check(outcome === 'listening', `${what}: the speech model loads and listening starts`, outcome);
  if (outcome !== 'listening') return;

  const heard = await hasSentence(page, SPEECH_TIMEOUT);
  const transcript = await page.$eval('#transcript', (element) => element.innerText.trim());
  check(heard, `${what}: the spoken sentence appears as final text`, `transcript: ${JSON.stringify(transcript)}`);
  console.log(`       heard: ${JSON.stringify(transcript.slice(0, 160))}`);

  await page.click('#mic');
  check(await idle(page), `${what}: stopping finishes the transcript and returns to idle`);
}

// The call mixer on its own, in an audio graph that is computed, not played. A 220 Hz tone
// stands in for the microphone, from `voiceFrom` seconds on; a 1 kHz tone for the Mac's sound,
// during each of `sound`'s stretches. Returns how strong a tone is in each stretch of `measure`.
function mixerReadings({ voiceFrom, sound, measure }) {
  const RATE = 16000;
  const SECONDS = 2.5;
  return (async () => {
    const context = new OfflineAudioContext(1, RATE * SECONDS, RATE);
    await context.audioWorklet.addModule('call-mixer.js');
    const mixer = new AudioWorkletNode(context, 'call-mixer', { numberOfInputs: 2, numberOfOutputs: 1, outputChannelCount: [1] });

    const voice = new OscillatorNode(context, { frequency: 220 });
    voice.connect(new GainNode(context, { gain: 0.5 })).connect(mixer, 0, 0);
    voice.start(voiceFrom);

    const buffer = context.createBuffer(2, RATE * SECONDS, RATE);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      for (const [from, to] of sound) {
        for (let i = Math.round(from * RATE); i < Math.round(to * RATE); i++) data[i] = 0.25 * Math.sin((2 * Math.PI * 1000 * i) / RATE);
      }
    }
    const playback = new AudioBufferSourceNode(context, { buffer });
    playback.connect(mixer, 0, 1);
    playback.start();

    mixer.connect(context.destination);
    const out = (await context.startRendering()).getChannelData(0);

    const readings = {};
    for (const [name, [frequency, from, to]] of Object.entries(measure)) {
      const first = Math.round(from * RATE);
      const last = Math.round(to * RATE);
      let re = 0;
      let im = 0;
      for (let i = first; i < last; i++) {
        re += out[i] * Math.cos((2 * Math.PI * frequency * i) / RATE);
        im += out[i] * Math.sin((2 * Math.PI * frequency * i) / RATE);
      }
      readings[name] = (2 * Math.hypot(re, im)) / (last - first);
    }
    return readings;
  })();
}

async function pass({ offline }) {
  const name = offline ? 'offline' : 'online';
  console.log(`\n${label}, ${mode}, ${name}`);

  const app = await launch(speech, offline ? ['--host-resolver-rules=MAP * ~NOTFOUND'] : []);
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

    // Hearing the Mac's sound needs macOS 14.2; on an older one the menu is not there.
    const macSound = await page.evaluate(() => Boolean(window.parolaMac?.sound));
    if (!macSound) console.log('       this macOS cannot hand over the Mac’s sound: Call and Mac audio are not checked');

    await hear(page, 'mic', 'microphone');

    if (!offline) {
      if (macSound) {
        check(await page.isVisible('#source'), 'the "Listen to" menu is offered');
        await hear(page, 'mac', 'Mac audio');
        await hear(page, 'call', 'call (microphone and Mac audio)');
        await page.selectOption('#source', 'mic');

        // A microphone that is never silent while the Mac plays may be hearing the Mac
        // (speakers): it is turned down for as long as the Mac plays, then comes back.
        const near = (value, target) => Math.abs(value - target) < 0.02;
        const speakers = await page.evaluate(mixerReadings, {
          voiceFrom: 0,
          sound: [[0.5, 1]],
          measure: { voiceAlone: [220, 0.1, 0.45], voiceUnderSound: [220, 0.6, 0.95], voiceAfterwards: [220, 1.7, 2.4], sound: [1000, 0.6, 0.95] },
        });
        check(
          near(speakers.voiceAlone, 0.5) && near(speakers.voiceUnderSound, 0.05) && near(speakers.voiceAfterwards, 0.5) && near(speakers.sound, 0.25),
          'on a call, a microphone that may be hearing the Mac is turned down while the Mac plays, and comes back after',
          JSON.stringify(speakers),
        );

        // A microphone that stayed silent while the Mac played cannot be hearing it
        // (headphones): from then on it is left alone, even while the Mac plays.
        const headphones = await page.evaluate(mixerReadings, {
          voiceFrom: 1.5,
          sound: [[0.2, 1.2], [1.7, 2.3]],
          measure: { voiceUnderSound: [220, 1.8, 2.2], sound: [1000, 1.8, 2.2] },
        });
        check(
          near(headphones.voiceUnderSound, 0.5) && near(headphones.sound, 0.25),
          'a microphone that plainly does not hear the Mac is left alone',
          JSON.stringify(headphones),
        );
      }

      // The page may listen, and that is all.
      check(
        await page.evaluate(() => navigator.mediaDevices.getDisplayMedia({ video: true, audio: true }).then(() => false, () => true)),
        'a request to capture the screen is refused',
      );
      check(
        await page.evaluate(() => navigator.mediaDevices.getUserMedia({ video: true }).then(() => false, () => true)),
        'a request for the camera is refused',
      );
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

// A Mac that Parola is not allowed to hear gives silence. Parola cannot tell that apart from
// a Mac that is playing nothing, so after a while it says that nothing has come, with a
// button to the setting. Here the simulated devices play silence.
async function quietPass() {
  console.log(`\n${label}, ${mode}, a Mac that stays silent`);
  const app = await launch(silence);
  try {
    const page = await app.firstWindow();
    await page.waitForSelector('#mic');
    if (!(await page.evaluate(() => Boolean(window.parolaMac?.sound)))) {
      console.log('       this macOS cannot hand over the Mac’s sound: not checked');
      return;
    }
    // Note what the app would open, without opening System Settings for real.
    await app.evaluate(({ shell }) => {
      globalThis.opened = [];
      shell.openExternal = async (url) => void globalThis.opened.push(url);
    });

    const outcome = await startListening(page, 'mac');
    check(outcome === 'listening', 'listening starts', outcome);
    if (outcome !== 'listening') return;

    const hint = await page
      .waitForFunction(() => !document.getElementById('toast').hidden && /No sound from this Mac/.test(document.getElementById('toast').textContent), null, { timeout: QUIET_TIMEOUT })
      .then(() => true, () => false);
    check(hint, 'after a while, Parola says that no sound has come from the Mac');
    if (hint) {
      await page.click('#toast button');
      await page.waitForTimeout(300);
      const opened = await app.evaluate(() => globalThis.opened);
      check(opened.length === 1 && /Privacy_AudioCapture$/.test(opened[0]), 'its button leads to the System Audio Recording setting', opened.join(', '));
    }

    await page.click('#mic');
    check(await idle(page), 'stopping returns to idle');
    await page.selectOption('#source', 'mic');
    await page.waitForTimeout(500); // let the choice be saved
  } finally {
    await app.close();
  }
}

const freePort = () =>
  new Promise((resolve, reject) => {
    const server = createServer().unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });

// The real thing: no simulated devices. Parola listens to what this Mac really plays while
// `afplay`, a different program, plays the sentence, the way a call app plays the other
// people. The app is started with `open`, so that macOS counts it as an app of its own and
// its permission is its own, not that of the terminal this check runs in.
async function aloudPass() {
  console.log(`\n${label}, ${mode}, aloud: the sound this Mac really plays`);
  const owner = bundle ? 'Parola' : 'Electron';
  const port = await freePort();
  const target = bundle ? path.resolve(bundle) : path.join(ROOT, 'node_modules', 'electron', 'dist', 'Electron.app');
  execFileSync('open', ['-n', '-g', target, '--args', ...(bundle ? [] : [ROOT]), `--remote-debugging-port=${port}`, `--user-data-dir=${PROFILE}`]);

  let browser = null;
  for (let attempt = 0; attempt < 60 && !browser; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`).catch(() => null);
  }
  const page = browser?.contexts()[0]?.pages().find((candidate) => candidate.url().startsWith('app://parola'));
  check(Boolean(page), 'the app starts as an app of its own');
  if (!page) return browser?.close();

  try {
    await page.waitForSelector('#mic');
    if (!(await page.evaluate(() => Boolean(window.parolaMac?.sound)))) {
      console.log('       this macOS cannot hand over the Mac’s sound: not checked');
      return;
    }
    const outcome = await startListening(page, 'mac');
    check(outcome === 'listening', 'listening to the Mac starts', outcome);
    if (outcome !== 'listening') return;

    // Play the sentence, up to three times, until it has been written down.
    let playing = true;
    const play = (times) =>
      new Promise((resolve) => {
        if (!times || !playing) return resolve();
        execFile('afplay', ['-v', '0.4', speech], () => resolve(play(times - 1)));
      });
    const played = play(3);
    const heard = await hasSentence(page, 45_000);
    playing = false;
    await played;
    const transcript = await page.$eval('#transcript', (element) => element.innerText.trim());
    check(
      heard,
      'a sentence played by another program appears as final text',
      `transcript: ${JSON.stringify(transcript)}\n       If macOS has not been told to let it listen: System Settings → Privacy & Security → Screen & System Audio Recording → System Audio Recording Only, turn on ${owner}, and run this again.`,
    );

    await page.click('#mic');
    check(await idle(page), 'stopping returns to idle');
    if (await page.isEnabled('#clear')) await page.click('#clear');
    await page.selectOption('#source', 'mic');
    await page.waitForTimeout(500); // let the choice be saved
  } finally {
    await page.evaluate(() => window.close()).catch(() => {}); // closing the window quits the app
    await browser.close().catch(() => {});
  }
}

await pass({ offline: false });
await pass({ offline: true });
await quietPass();
if (aloud) await aloudPass();

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
