'use strict';
// Bridge for a pinned card window: it can only receive its card and close itself.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pin', {
  onCard: fn => { ipcRenderer.on('pin:card', (_e, c) => fn(c && typeof c === 'object' ? c : null)); },
  close: () => ipcRenderer.send('pin:close')
});
