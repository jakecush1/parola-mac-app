// The bridge between the page and the Mac side. The page sees two objects and nothing else:
// window.parolaAI, for the AI Summary add-on, and window.parolaMac, for hearing the sound
// this Mac is playing (calls). Everything else stays out of reach.
// (A plain script, not a module: sandboxed preload scripts cannot use `import`.)

const { contextBridge, ipcRenderer } = require('electron');

const listen = (channel, callback) => {
  const handler = (_event, data) => callback(data);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.off(channel, handler);
};

contextBridge.exposeInMainWorld('parolaAI', {
  status: () => ipcRenderer.invoke('ai:status'),
  install: (model) => ipcRenderer.invoke('ai:install', model),
  summarize: (text, language, model) => ipcRenderer.invoke('ai:summarize', { text, language, model }),
  cancel: () => ipcRenderer.invoke('ai:cancel'),
  onProgress: (callback) => listen('ai:progress', callback),
  onSummary: (callback) => listen('ai:summary', callback),
  onReset: (callback) => listen('ai:reset', callback),
});

// The sound itself reaches the page the way a microphone does, as a media stream that
// main.js grants. This only says whether this Mac can do it, and opens the place in
// System Settings where it is allowed.
contextBridge.exposeInMainWorld('parolaMac', {
  sound: process.argv.includes('--parola-mac-sound'),
  openSettings: () => ipcRenderer.invoke('mac:sound-settings'),
});
