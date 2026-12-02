// The bridge between the page and the Mac side, for the AI Summary add-on.
// The page sees one object, window.parolaAI; everything else stays out of reach.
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
