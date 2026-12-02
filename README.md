# Parola for Mac

Free, open-source, real-time speech-to-text, as a Mac app.

![Parola showing a transcript](docs/screenshot.png)

Press the microphone and talk. Your words appear as you speak, with punctuation and paragraphs. There is no account and no fee. Speech recognition runs on your own Mac, so your audio never leaves it.

This is the desktop version of [Parola on the web](https://maestra-dupe.vercel.app). It does the same thing in its own window, and it works without an internet connection once a speech model has been downloaded. Press Summary and a local AI model turns the transcript into an overview and bullet points, also on your Mac.

Looking for the code? [Run it from source](#run-it-from-source) takes four commands.

## Download

Open Terminal (it is in Applications → Utilities, or search for it with Spotlight), paste this line and press Return:

```sh
curl -fsSL https://raw.githubusercontent.com/jakecush1/parola-mac-app/main/install.sh | bash
```

It downloads the newest Parola for your Mac's chip, puts it in your Applications folder and opens it. Run the same line again later to update. Everything it does is in [install.sh](install.sh), which is short enough to read first.

Or download the disk image and install it by hand:

**[Download Parola for Apple Silicon](https://github.com/jakecush1/parola-mac-app/releases/latest/download/Parola-arm64.dmg)** (Macs with an M1 chip or newer, about 175 MB)

[Download for Intel Macs](https://github.com/jakecush1/parola-mac-app/releases/latest/download/Parola-x64.dmg) · [All versions](https://github.com/jakecush1/parola-mac-app/releases)

Parola needs macOS 13 or newer. To see which Mac you have, open the Apple menu and choose About This Mac: a chip named "Apple M…" is Apple Silicon.

### Install by hand

1. Open the downloaded `.dmg` file and drag **Parola** onto **Applications**.
2. Open Parola from your Applications folder. The first time, macOS says it could not verify the app and does not open it. Click **Done**.
3. Open **System Settings → Privacy & Security**, scroll down to the message about Parola, and click **Open Anyway**. Confirm with your password or Touch ID.
4. Press the microphone. When macOS asks whether Parola may use it, click **Allow**.

Steps 2 and 3 are needed once. macOS shows that warning for every app whose maker has not bought a developer certificate from Apple. Parola is free and has none. The install line above does this step for you. If you prefer Terminal, this command does the same as steps 2 and 3:

```sh
xattr -dr com.apple.quarantine /Applications/Parola.app
```

## Use it

Press the microphone, or the space bar, to start and stop.

| Accuracy | Final text from | One-time download | Best for |
| --- | --- | --- | --- |
| Fast | Whisper Base | 140 MB | Older or slower Macs |
| Balanced (default) | Whisper Small | 530 MB | English on most Macs |
| Best | Whisper Large v3 Turbo | 680 MB | Highest accuracy, and Spanish, French or Italian |

- **Languages:** English, Spanish, French, Italian.
- **Models:** the first time you use an accuracy setting, its speech model downloads. After that it loads from your disk and needs no connection.
- **Preview:** Balanced and Best show a quick grey preview while you talk, then replace it with the more accurate text when you pause.
- **Export:** copy to the clipboard, or save as `.txt` or as `.srt` subtitles.
- **Summary:** press Summary for an AI-written overview and bullet points of the transcript, beside it. See below.
- **Transcript:** it is kept when you quit, until you press Clear.
- **Microphone:** if you chose "Don't Allow" by mistake, Help → Microphone Settings… opens the place to change it.

The models and the transcript are stored in `~/Library/Application Support/Parola`. Delete that folder to remove them.

### AI summary

![Parola showing a transcript and its summary side by side](docs/summary.png)

Press **Summary** and the window splits in two: the transcript on the left, and on the right a short overview, the key points as bullets, and any action items that came up. Copy it, or save it as Markdown or plain text. If you keep talking, an **Update** button redoes the summary. The summary is written in the transcript's language.

It is an add-on, like the accuracy settings: the first time you ask for a summary, Parola offers to download a language model, and after that it works offline. The model runs on your Mac through [Ollama](https://ollama.com), which ships inside the app, so your words never leave your computer and there is nothing to pay. The menu beside the summary's title picks the model; the larger ones write better notes but need more memory.

| Model | One-time download | Needs | Best for |
| --- | --- | --- | --- |
| Standard: Llama 3.2 3B (default) | 2.0 GB | 8 GB of memory | Every Mac; good notes in a few seconds |
| Better: Llama 3.1 8B | 4.9 GB | 16 GB of memory | Fuller, more precise notes |
| Best: Qwen 2.5 14B | 9.0 GB | 24 GB of memory | The most thorough notes |

Models that need more memory than your Mac has are greyed out. Like any language model, it can misread or leave something out: check anything important against the transcript. Help → Remove AI Summary Models… deletes the downloaded models to free the disk space.

If you already run Ollama on your Mac (the Ollama app, or `brew services`), Parola uses it instead of starting its own copy, and the model goes into your Ollama library so it is not downloaded twice.

## Run it from source

Anyone can clone this repository and run Parola on their own Mac. It is the same app as the download, with the same speech recognition and AI summary. You need:

- A Mac with macOS 13 or newer, Apple Silicon or Intel.
- [Node.js](https://nodejs.org) 22.12 or newer. Check with `node -v`. Install it from [nodejs.org](https://nodejs.org) or with `brew install node`.
- Git, which macOS offers to install the first time you type `git`.
- An internet connection for the first setup, and about 1 GB of free disk space, plus whatever speech and AI models you choose to download later.

```sh
git clone https://github.com/jakecush1/parola-mac-app.git
cd parola-mac-app
npm install
npm start
```

What happens:

1. `npm install` fetches Electron and the build tools. It then runs `scripts/vendor.mjs`, which fetches the two things the app carries that are not in this repository: the speech library (27 MB) and the Ollama runtime for the AI summary (190 MB). Both are checked against pinned hashes. It takes a minute or two. `npm` may report some security advisories at the end; they are in the packaging tools, which are not part of the app.
2. `npm start` opens Parola. macOS asks for the microphone the first time you press it. The speech model, and the AI model if you press Summary, download the first time you use each, as described under Use it, and are kept in `~/Library/Application Support/Parola`.

To get a later version, run `git pull` and then `npm install` again, in case the pinned versions changed.

If `npm install` stops with "vendor: could not fetch…", a download failed. Check your connection and run `node scripts/vendor.mjs`, which fetches only what is missing.

## Build the app

To make an app you can keep in your Applications folder, and the disk images other people download:

```sh
npm run dist
```

This takes about two minutes and makes, in `dist/`:

| File | What it is |
| --- | --- |
| `mac-arm64/Parola.app` | The app for Apple Silicon |
| `mac/Parola.app` | The app for Intel Macs |
| `Parola-arm64.dmg` | The disk image people download, for Apple Silicon |
| `Parola-x64.dmg` | The same for Intel Macs |

To install the one for your Mac, drag it to Applications, or from Terminal:

```sh
rm -rf /Applications/Parola.app
cp -R dist/mac-arm64/Parola.app /Applications/      # mac/Parola.app on an Intel Mac
```

An app you build yourself opens without the warning described under Install, because it was never downloaded. Replacing an older copy keeps your transcript and the downloaded models, because they are stored in `~/Library/Application Support/Parola`, not in the app. No Apple developer account is needed: the app is signed with an ad-hoc signature by the build.

## Check that it works

```sh
npm test                               # the app from source
npm test -- dist/mac-arm64/Parola.app  # a built app
npm test -- --mode balanced            # another accuracy setting
```

The check starts Parola with a simulated microphone that plays a spoken sentence, and checks that the sentence comes out as text and that the Summary button is connected to the Mac side. It then starts Parola again with the network blocked, to check that it works offline. It uses its own copy of the speech models, in `.e2e/`, so the first run downloads one. It cannot check the real microphone, because only a person can answer the permission prompt.

## Publish a new version

```sh
./release.sh 1.0.1
```

This sets the version number, commits, tags and pushes. GitHub then builds both disk images and attaches them to a new release, which takes a few minutes (watch it under the Actions tab). The download links at the top of this page always point at the newest release.

`./update.sh` commits and pushes your changes without publishing a version.

## How it is put together

| Path | What it does |
| --- | --- |
| `install.sh` | The one-line install: downloads the newest release for the Mac's chip into Applications |
| `main.js` | The Mac side: the window, the menu, the microphone permission, and serving the page |
| `ai.js` | The AI summary: starts the bundled Ollama (or talks to one already running), downloads the model, and asks it for the notes |
| `preload.cjs` | The bridge that lets the page ask `ai.js` for a summary, and nothing else |
| `app/` | The page: microphone, transcript, controls and speech recognition |
| `scripts/vendor.mjs` | Fetches the speech library into `app/vendor/` and the Ollama runtime into `vendor/ollama/`, pinned to versions and checked against hashes |
| `scripts/e2e.mjs` | The check described above |
| `scripts/make-icon.mjs`, `build/` | The app icon and how it is drawn |
| `.github/workflows/release.yml` | Builds and publishes a release when a version tag is pushed |

The app is [Electron](https://www.electronjs.org): the page runs in Chromium, the engine the website is developed in. `main.js` serves the page from the app's own files at `app://parola/`, and the page is only allowed to run code from there.

The page in `app/` is the website's code. `worker.js` and `audio-processor.js` are the same files. The differences are each marked with a comment:

- `worker.js` loads Transformers.js from `app/vendor/`. The website loads it from a CDN.
- `app.js` has no "Instant (online)" setting. It relies on a speech service that only works inside Chrome.
- `app.js` points to System Settings when the microphone is blocked. The website points to the browser's address bar.
- `app.js` has the AI summary section, `index.html` the Summary button and the summary panel, and `styles.css` the panel's styles. The section does nothing without `window.parolaAI`, which only the desktop app provides, so the website can carry these parts unchanged with the button hidden.

To bring a change over from the website, copy the two identical files as they are, and keep those differences in the other three.

The AI summary is the only part of the app that is not in the page. `ai.js` runs on the Mac side, starts the Ollama runtime from the app's Resources folder on a private port with its models in `~/Library/Application Support/Parola/ai/models`, and streams the model's answer to the page over the bridge in `preload.cjs`. Transcripts longer than the model's context are summarised in parts, then merged. The prompts and the model list are at the top of `ai.js`; to offer a different model, add a line to `MODELS`. How speech is recognised is described in [the website's README](https://github.com/jakecush1/Maestra-dupe#how-it-works).

## Privacy

Your audio and your transcript are processed on your Mac and are not sent anywhere. The only things Parola uses the network for are downloading the speech models, from the [Hugging Face Hub](https://huggingface.co/onnx-community), and, if you ask for a summary, the language model, from the [Ollama library](https://ollama.com/library).

## Limits

- Accuracy depends on your microphone and how much background noise there is. A headset helps a lot.
- Whisper is given one language at a time. It does not follow a speaker who switches language mid-sentence.
- It does not label who is speaking.
- The AI summary is written by a small language model. It can misread the transcript or leave things out, and it cannot know anything that was not said.
- It is developed and tested on Apple Silicon. The Intel build has only been started on an Apple Silicon Mac, not tried on an Intel one.
- The app does not update itself. To update, run the install line again, or download the newest version and replace the old one.

## Credits and licences

Parola's own code is released under the [MIT licence](LICENSE).

- [Whisper](https://github.com/openai/whisper) by OpenAI, MIT
- [Silero VAD](https://github.com/snakers4/silero-vad), MIT
- [Transformers.js](https://github.com/huggingface/transformers.js) by Hugging Face, Apache 2.0
- [Ollama](https://github.com/ollama/ollama), MIT
- [Llama 3.2 and 3.1](https://www.llama.com) by Meta, under the Llama community licence; [Qwen 2.5](https://github.com/QwenLM/Qwen2.5) by Alibaba, Apache 2.0
- [ONNX Runtime](https://github.com/microsoft/onnxruntime) by Microsoft, MIT
- [Electron](https://github.com/electron/electron), MIT
