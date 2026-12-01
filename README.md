# Parola for Mac

Free, open-source, real-time speech-to-text, as a Mac app.

![Parola showing a transcript](docs/screenshot.png)

Press the microphone and talk. Your words appear as you speak, with punctuation and paragraphs. There is no account and no fee. Speech recognition runs on your own Mac, so your audio never leaves it.

This is the desktop version of [Parola on the web](https://maestra-dupe.vercel.app). It does the same thing in its own window, and it works without an internet connection once a speech model has been downloaded.

## Download

**[Download Parola for Apple Silicon](https://github.com/jakecush1/parola-mac/releases/latest/download/Parola-arm64.dmg)** (Macs with an M1 chip or newer, about 125 MB)

[Download for Intel Macs](https://github.com/jakecush1/parola-mac/releases/latest/download/Parola-x64.dmg) · [All versions](https://github.com/jakecush1/parola-mac/releases)

Parola needs macOS 13 or newer. To see which Mac you have, open the Apple menu and choose About This Mac: a chip named "Apple M…" is Apple Silicon.

### Install

1. Open the downloaded `.dmg` file and drag **Parola** onto **Applications**.
2. Open Parola from your Applications folder. The first time, macOS says it could not verify the app and does not open it. Click **Done**.
3. Open **System Settings → Privacy & Security**, scroll down to the message about Parola, and click **Open Anyway**. Confirm with your password or Touch ID.
4. Press the microphone. When macOS asks whether Parola may use it, click **Allow**.

Steps 2 and 3 are needed once. macOS shows that warning for every app whose maker has not bought a developer certificate from Apple. Parola is free and has none. If you prefer Terminal, this command does the same as steps 2 and 3:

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
- **Transcript:** it is kept when you quit, until you press Clear.
- **Microphone:** if you chose "Don't Allow" by mistake, Help → Microphone Settings… opens the place to change it.

The models and the transcript are stored in `~/Library/Application Support/Parola`. Delete that folder to remove them.

## Run it from source

You need [Node.js](https://nodejs.org) 22.12 or newer.

```sh
git clone https://github.com/jakecush1/parola-mac.git
cd parola-mac
npm install
npm start
```

`npm install` also fetches the speech library the app carries (see `scripts/vendor.mjs`). It may report a few moderate advisories. They are in the packaging tools, which are not part of the app.

## Build the app

```sh
npm run dist
```

This makes, in `dist/`:

| File | What it is |
| --- | --- |
| `mac-arm64/Parola.app` | The app for Apple Silicon. Drag it to Applications, or double-click it where it is. |
| `Parola-arm64.dmg` | The disk image people download, for Apple Silicon |
| `Parola-x64.dmg` | The same for Intel Macs |

An app you build yourself opens without the warning described under Install, because it was never downloaded.

## Check that it works

```sh
npm test                               # the app from source
npm test -- dist/mac-arm64/Parola.app  # a built app
npm test -- --mode balanced            # another accuracy setting
```

The check starts Parola with a simulated microphone that plays a spoken sentence, and checks that the sentence comes out as text. It then starts Parola again with the network blocked, to check that it works offline. It uses its own copy of the speech models, in `.e2e/`, so the first run downloads one. It cannot check the real microphone, because only a person can answer the permission prompt.

## Publish a new version

```sh
./release.sh 1.0.1
```

This sets the version number, commits, tags and pushes. GitHub then builds both disk images and attaches them to a new release, which takes a few minutes (watch it under the Actions tab). The download links at the top of this page always point at the newest release.

`./update.sh` commits and pushes your changes without publishing a version.

## How it is put together

| Path | What it does |
| --- | --- |
| `main.js` | The Mac side: the window, the menu, the microphone permission, and serving the page |
| `app/` | The page: microphone, transcript, controls and speech recognition |
| `scripts/vendor.mjs` | Fetches the speech library into `app/vendor/`, pinned to a version and checked against a hash |
| `scripts/e2e.mjs` | The check described above |
| `scripts/make-icon.mjs`, `build/` | The app icon and how it is drawn |
| `.github/workflows/release.yml` | Builds and publishes a release when a version tag is pushed |

The app is [Electron](https://www.electronjs.org): the page runs in Chromium, the engine the website is developed in. `main.js` serves the page from the app's own files at `app://parola/`, and the page is only allowed to run code from there.

The page in `app/` is the website's code. `index.html`, `styles.css` and `audio-processor.js` are the same files. Three things differ, each marked with a comment:

- `worker.js` loads Transformers.js from `app/vendor/`. The website loads it from a CDN.
- `app.js` has no "Instant (online)" setting. It relies on a speech service that only works inside Chrome.
- `app.js` points to System Settings when the microphone is blocked. The website points to the browser's address bar.

To bring a change over from the website, copy the three identical files as they are, and keep those differences in the other two. How speech is recognised is described in [the website's README](https://github.com/jakecush1/Maestra-dupe#how-it-works).

## Privacy

Your audio is processed on your Mac and is not sent anywhere. The only thing Parola uses the network for is downloading the speech models, from the [Hugging Face Hub](https://huggingface.co/onnx-community).

## Limits

- Accuracy depends on your microphone and how much background noise there is. A headset helps a lot.
- Whisper is given one language at a time. It does not follow a speaker who switches language mid-sentence.
- It does not label who is speaking.
- It is developed and tested on Apple Silicon. The Intel build has only been started on an Apple Silicon Mac, not tried on an Intel one.
- The app does not update itself. To update, download the newest version and replace the old one.

## Credits and licences

Parola's own code is released under the [MIT licence](LICENSE).

- [Whisper](https://github.com/openai/whisper) by OpenAI, MIT
- [Silero VAD](https://github.com/snakers4/silero-vad), MIT
- [Transformers.js](https://github.com/huggingface/transformers.js) by Hugging Face, Apache 2.0
- [ONNX Runtime](https://github.com/microsoft/onnxruntime) by Microsoft, MIT
- [Electron](https://github.com/electron/electron), MIT
