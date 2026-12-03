# Parola for Mac

Free, open-source, real-time speech-to-text, as a Mac app.

![Parola showing a transcript](docs/screenshot.png)

Press the microphone and talk. Your words appear as you speak, with punctuation and paragraphs. There is no account and no fee. Speech recognition runs on your own Mac, so your audio never leaves it.

This is the desktop version of [Parola on the web](https://maestra-dupe.vercel.app). It does the same thing in its own window, and it works without an internet connection once a speech model has been downloaded. Press Summary and a local AI model turns the transcript into an overview and bullet points, also on your Mac.

It can also write down a call. Choose **Call** and Parola hears your microphone and the sound your Mac is playing, so what you say and what the others say both appear, in Zoom, Teams, Meet or any other app. Nothing joins the call.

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

Parola needs macOS 13 or newer, and macOS 14.2 or newer to listen to calls. To see which Mac you have, open the Apple menu and choose About This Mac: a chip named "Apple M…" is Apple Silicon.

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

- **Listen to:** your microphone, a call (your microphone and the sound your Mac plays), or the sound your Mac plays on its own. See below.
- **Languages:** English, Spanish, French, Italian.
- **Models:** the first time you use an accuracy setting, its speech model downloads. After that it loads from your disk and needs no connection.
- **Preview:** Balanced and Best show a quick grey preview while you talk, then replace it with the more accurate text when you pause.
- **Export:** copy to the clipboard, or save as `.txt` or as `.srt` subtitles.
- **Summary:** press Summary for an AI-written overview and bullet points of the transcript, beside it. See below.
- **Transcript:** it is kept when you quit, until you press Clear.
- **Microphone:** if you chose "Don't Allow" by mistake, Help → Microphone Settings… opens the place to change it.

The models and the transcript are stored in `~/Library/Application Support/Parola`. Delete that folder to remove them.

### Calls and Mac audio

The **Listen to** menu chooses what Parola hears.

| Listen to | Parola hears | For |
| --- | --- | --- |
| Microphone (default) | Your microphone | Dictating, or people in the room with you |
| Call | Your microphone and the sound your Mac is playing | A call in Zoom, Teams, Meet, FaceTime or any other app: what you say and what the others say |
| Mac audio | The sound your Mac is playing, not your microphone | A video, a podcast, a webinar |

For a call, start or join it in its own app as usual, choose **Call** in Parola and press the microphone. Parola does not join the call, and the others see nothing extra. macOS gives Parola a copy of the sound it is playing, whichever app that comes from. The first time, macOS asks whether Parola may record this Mac's audio. Click **Allow**. That lets Parola hear the sound and nothing else; it never sees the screen.

- **One transcript:** both sides appear together, in the order they were said. It does not mark who said what.
- **Headphones are best.** Through the Mac's speakers, the microphone hears the other people too, a moment late. Parola then turns the microphone down while they speak, so words you say at the same moment as someone else can be lost. With headphones it notices that the microphone does not hear the Mac and leaves the microphone alone.
- **Everything the Mac plays is heard,** also a notification sound, or music in another app.
- **If the others' words do not appear,** the permission is probably off. Help → Mac Audio Settings… opens System Settings → Privacy & Security → Screen & System Audio Recording, where Parola goes under System Audio Recording Only. Parola also says so itself when no sound has come from the Mac after fifteen seconds.
- **macOS 14.2 or newer.** Older versions can only do this with permission to record the whole screen, which Parola does not ask for. There the menu is not shown and Parola hears the microphone.
- **Tell the people on the call** that you are transcribing it. In many places the law requires that they agree.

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

The check starts Parola with simulated sound devices that play a spoken sentence, and checks that the sentence comes out as text when Parola listens to the microphone, to the Mac's sound, and to both as on a call. It also checks that the Summary button is connected to the Mac side, that the page is refused the screen and the camera, and that the microphone is turned down on a call only when it may be hearing the Mac. It then starts Parola again with the network blocked, to check that it works offline, and once more with devices that play silence, to check that Parola says so when no sound comes from the Mac. It uses its own copy of the speech models, in `.e2e/`, so the first run downloads one. It cannot check the real microphone, because only a person can answer the permission prompt.

The real sound of the Mac has a check of its own, which you can hear:

```sh
npm test -- --aloud
```

After the checks above, it starts Parola as an app of its own, plays the sentence out loud (or into your headphones) with another program, the way a call app plays the other people, and checks that Parola writes it down. The first time, macOS asks whether the app may record this Mac's audio, and you have to click Allow and run it again. From source the app is called Electron; a built app is called Parola.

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
| `main.js` | The Mac side: the window, the menu, the microphone permission, handing the page the Mac's sound for calls, and serving the page |
| `ai.js` | The AI summary: starts the bundled Ollama (or talks to one already running), downloads the model, and asks it for the notes |
| `preload.cjs` | The bridge that lets the page ask `ai.js` for a summary and learn whether this Mac can hand over its sound, and nothing else |
| `app/` | The page: microphone, transcript, controls and speech recognition |
| `app/call-mixer.js` | Joins the microphone and the Mac's sound into one signal for a call |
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
- `app.js` has the Mac sound section and lets `openMic` open more than the microphone, `index.html` has the Listen to menu, `styles.css` its few rules, and `call-mixer.js` is a file the website does not have. They do nothing without `window.parolaMac`, which only the desktop app provides, so the website can carry these parts unchanged too, with the menu hidden.

To bring a change over from the website, copy the two identical files as they are, and keep those differences in the other three.

Listening to a call needs no helper program and no virtual sound device. The page asks Chromium to capture, the way a website asks to share a screen, and `main.js` answers with the Mac's sound alone and no picture. Chromium gets that sound from macOS (a Core Audio tap, new in macOS 14.2), which is what asks the person for permission. In the page the sound arrives as a stream like the microphone's. `call-mixer.js` adds the two together and turns the microphone down while the Mac plays, unless it can tell that the microphone does not hear the Mac, and the result goes through the same speech recognition as before.

The AI summary is the only part of the app that is not in the page. `ai.js` runs on the Mac side, starts the Ollama runtime from the app's Resources folder on a private port with its models in `~/Library/Application Support/Parola/ai/models`, and streams the model's answer to the page over the bridge in `preload.cjs`. Transcripts longer than the model's context are summarised in parts, then merged. The prompts and the model list are at the top of `ai.js`; to offer a different model, add a line to `MODELS`. How speech is recognised is described in [the website's README](https://github.com/jakecush1/Maestra-dupe#how-it-works).

## Privacy

Your audio and your transcript are processed on your Mac and are not sent anywhere. That includes the sound of a call. The only things Parola uses the network for are downloading the speech models, from the [Hugging Face Hub](https://huggingface.co/onnx-community), and, if you ask for a summary, the language model, from the [Ollama library](https://ollama.com/library).

## Limits

- Accuracy depends on your microphone and how much background noise there is. A headset helps a lot.
- Whisper is given one language at a time. It does not follow a speaker who switches language mid-sentence.
- It does not label who is speaking, on a call either: your words and the others' are one transcript.
- Listening to calls is tried with simulated sound and with real sound played by another program on one Mac. A real call through the Mac's speakers has not been tried; how well the microphone is kept from repeating the others there rests on the simulation.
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
