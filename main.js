// Parola for Mac: one window around the page in app/.
//
// The page is the website's own code. It is served from the app's files at
// app://parola/, an address Chromium treats like https, so the microphone,
// workers, WebGPU and storage behave the way they do online.
//
// One thing the website cannot do is added here: hearing the sound the Mac is
// playing, so that both sides of a call can be written down (see setPermissions).

import { app, BrowserWindow, dialog, ipcMain, Menu, protocol, session, shell, systemPreferences } from 'electron';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { removeModels, setupAI } from './ai.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PAGE_DIR = path.join(ROOT, 'app');
const ORIGIN = 'app://parola';
const REPOSITORY = 'https://github.com/jakecush1/parola-mac-app';
const WEBSITE = 'https://maestra-dupe.vercel.app';
const MICROPHONE_SETTINGS = 'x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone';
const MAC_SOUND_SETTINGS = 'x-apple.systempreferences:com.apple.preference.security?Privacy_AudioCapture';

// Since macOS 14.2 an app can ask to hear what the Mac is playing and nothing more
// ("System Audio Recording Only" in System Settings). Before that, the only way was
// permission to record the whole screen, which Parola does not ask for. So "Call"
// and "Mac audio" are offered from 14.2 on.
const MAC_SOUND = (() => {
  if (process.platform !== 'darwin') return false;
  const [major, minor = 0] = process.getSystemVersion().split('.').map(Number);
  return major > 14 || (major === 14 && minor >= 2);
})();

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.wasm': 'application/wasm',
};

// Code runs only from the app's own files. The page uses the network for one
// thing: downloading the speech models (from the Hugging Face Hub and its CDN).
// The AI summary's model is downloaded by the Mac side (ai.js), not the page.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "connect-src 'self' https: blob: data:",
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

// The window has no title bar of its own: the page's header takes its place.
// This makes room for the close/minimise/zoom buttons and lets the header drag the window.
const TITLE_BAR_CSS = `
  header.top { padding-left: 88px; -webkit-app-region: drag; }
  header.top a { -webkit-app-region: no-drag; }
`;

// Must happen before the app is ready.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, codeCache: true } },
]);

const ours = (url) => typeof url === 'string' && (url === ORIGIN || url.startsWith(`${ORIGIN}/`));
const fromOurPage = (event) => ours(event.senderFrame?.url);

async function servePage(request) {
  const url = new URL(request.url);
  let name = decodeURIComponent(url.pathname);
  if (name.endsWith('/')) name += 'index.html';
  const file = path.join(PAGE_DIR, name);
  const type = TYPES[path.extname(file)];
  if (url.host !== 'parola' || !type || !file.startsWith(PAGE_DIR + path.sep)) {
    return new Response('Not found', { status: 404 });
  }
  try {
    return new Response(await readFile(file), {
      headers: { 'content-type': type, 'content-security-policy': CONTENT_SECURITY_POLICY },
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}

// macOS asks the person once; after that the answer is kept in System Settings.
async function microphoneAllowed() {
  if (process.platform !== 'darwin') return true;
  // A simulated microphone (used by the end-to-end check) needs no permission.
  if (app.commandLine.hasSwitch('use-fake-device-for-media-stream')) return true;
  const status = systemPreferences.getMediaAccessStatus('microphone');
  if (status === 'not-determined') return systemPreferences.askForMediaAccess('microphone');
  return status === 'granted';
}

// The page may listen and nothing else: to the microphone ("media") and, for calls, to the
// sound this Mac is playing. Chromium files the second under "display-capture", the same
// heading as sharing a screen, so every step below lets sound through and refuses pictures.
function setPermissions() {
  const allowed = new Set(['media', 'clipboard-sanitized-write']);
  if (MAC_SOUND) allowed.add('display-capture');

  session.defaultSession.setPermissionCheckHandler((_contents, permission, origin) => ours(origin) && allowed.has(permission));

  session.defaultSession.setPermissionRequestHandler((_contents, permission, respond, details) => {
    if (!ours(details.requestingUrl) || !allowed.has(permission)) return respond(false);
    if (permission === 'clipboard-sanitized-write') return respond(true);
    if (details.mediaTypes?.some((type) => type !== 'audio')) return respond(false); // sound only, never the camera or the screen
    if (permission === 'display-capture') return respond(true); // macOS asks the person itself, the first time
    microphoneAllowed().then(respond, () => respond(false));
  });

  // What the page gets when it asks to capture: the Mac's sound ("loopback"), and no picture.
  session.defaultSession.setDisplayMediaRequestHandler((request, respond) => {
    const soundOnly = MAC_SOUND && ours(request.frame?.url) && request.audioRequested && !request.videoRequested;
    respond(soundOnly ? { audio: 'loopback' } : null);
  });

  ipcMain.handle('mac:sound-settings', (event) => {
    if (fromOurPage(event)) shell.openExternal(MAC_SOUND_SETTINGS);
  });
}

function setMenu() {
  const develop = app.isPackaged ? [] : [{ type: 'separator' }, { role: 'reload' }, { role: 'toggleDevTools' }];
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { role: 'appMenu' },
      { role: 'editMenu' },
      {
        label: 'View',
        submenu: [{ role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }, ...develop],
      },
      { role: 'windowMenu' },
      {
        role: 'help',
        submenu: [
          { label: 'Microphone Settings…', click: () => shell.openExternal(MICROPHONE_SETTINGS) },
          ...(MAC_SOUND ? [{ label: 'Mac Audio Settings…', click: () => shell.openExternal(MAC_SOUND_SETTINGS) }] : []),
          { label: 'Remove AI Summary Models…', click: removeAIModels },
          { type: 'separator' },
          { label: 'Parola on GitHub', click: () => shell.openExternal(REPOSITORY) },
          { label: 'Parola on the Web', click: () => shell.openExternal(WEBSITE) },
        ],
      },
    ]),
  );
}

let window = null;

// Deletes the downloaded summary models to free the disk space. The feature stays
// available: asking for a summary again offers the download again.
async function removeAIModels() {
  const { response } = await dialog.showMessageBox(window, {
    type: 'question',
    message: 'Remove the AI summary models?',
    detail: 'This deletes the language models downloaded for AI summaries and frees their disk space. Asking for a summary again will offer the download again.',
    buttons: ['Remove', 'Cancel'],
    cancelId: 1,
  });
  if (response !== 0) return;
  const result = await removeModels();
  if (result.kind === 'running') {
    await dialog.showMessageBox(window, {
      type: 'info',
      message: 'The models are in your own Ollama',
      detail: `Parola is using the Ollama already running on this Mac, so the summary models are in its library, next to any models you had before. Parola leaves that library alone. To remove them, run in Terminal:\n\n${result.tags.map((tag) => `ollama rm ${tag}`).join('\n')}`,
    });
    return;
  }
  window?.webContents.send('ai:reset');
}

function createWindow() {
  window = new BrowserWindow({
    width: 1080,
    height: 780,
    minWidth: 400,
    minHeight: 560,
    title: 'Parola',
    backgroundColor: '#ffffff',
    show: false,
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 20, y: 24 },
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      preload: path.join(ROOT, 'preload.cjs'),
      additionalArguments: MAC_SOUND ? ['--parola-mac-sound'] : [], // tells the page, through preload.cjs, to offer "Call" and "Mac audio"
    },
  });
  const contents = window.webContents;

  // Keep the header clear of the window buttons, except in full screen, where there are none.
  let titleBarCss = null;
  async function fitTitleBar() {
    const key = titleBarCss;
    titleBarCss = null;
    if (key) await contents.removeInsertedCSS(key).catch(() => {});
    if (!window?.isFullScreen()) titleBarCss = await contents.insertCSS(TITLE_BAR_CSS);
  }
  contents.on('dom-ready', fitTitleBar);
  window.on('enter-full-screen', fitTitleBar);
  window.on('leave-full-screen', fitTitleBar);

  // The window shows the app and nothing else; any other link opens in the browser.
  const outside = (url) => {
    if (url.startsWith('https://')) shell.openExternal(url);
  };
  contents.on('will-navigate', (event, url) => {
    if (ours(url)) return;
    event.preventDefault();
    outside(url);
  });
  contents.setWindowOpenHandler(({ url }) => {
    outside(url);
    return { action: 'deny' };
  });

  contents.on('context-menu', (_event, params) => {
    const items = [];
    if (params.selectionText.trim()) items.push({ role: 'copy' });
    if (params.editFlags.canSelectAll) items.push({ role: 'selectAll' });
    if (items.length) Menu.buildFromTemplate(items).popup({ window });
  });

  window.on('page-title-updated', (event) => event.preventDefault()); // stay "Parola" in the Window menu
  window.once('ready-to-show', () => window.show());
  window.on('closed', () => (window = null));
  window.loadURL(`${ORIGIN}/`);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });

  // One window: closing it quits, which also frees the speech models' memory.
  app.on('window-all-closed', () => app.quit());

  app.whenReady().then(() => {
    protocol.handle('app', servePage);
    setPermissions();
    setupAI(fromOurPage);
    setMenu();
    createWindow();
  });
}
