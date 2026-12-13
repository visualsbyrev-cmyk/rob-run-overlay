'use strict';
// The only bridge between the overlay page and the app: window controls, notifications,
// patch notes and updates. Nothing here can reach the game.
const { contextBridge, ipcRenderer } = require('electron');

const pickState = s => {
  const out = {};
  for (const k of ['clickThrough', 'locked', 'compact']) if (s && k in s) out[k] = !!s[k];
  return out;
};

contextBridge.exposeInMainWorld('overlay', {
  hide: () => ipcRenderer.send('overlay:hide'),
  show: () => ipcRenderer.send('overlay:show'),
  quit: () => ipcRenderer.send('overlay:quit'),
  setOpacity: v => ipcRenderer.send('overlay:opacity', Number(v)),
  setClickThrough: on => ipcRenderer.send('overlay:clickthrough', !!on),
  setLocked: on => ipcRenderer.send('overlay:locked', !!on),
  setCompact: on => ipcRenderer.send('overlay:compact', !!on),
  snap: corner => ipcRenderer.send('overlay:snap', String(corner)),
  notify: (title, body) => ipcRenderer.send('overlay:notify', String(title), String(body || '')),
  setHotkey: (name, accel) => ipcRenderer.invoke('overlay:setHotkey', String(name), String(accel)),
  resetHotkeys: () => ipcRenderer.invoke('overlay:resetHotkeys'),
  patchNotes: force => ipcRenderer.invoke('overlay:patchNotes', !!force),
  checkUpdate: () => ipcRenderer.invoke('overlay:checkUpdate'),
  installUpdate: () => ipcRenderer.send('overlay:installUpdate'),
  info: () => ipcRenderer.invoke('overlay:info'),
  setZoom: v => ipcRenderer.send('overlay:zoom', Number(v)),
  widget: (on, port) => ipcRenderer.invoke('overlay:widget', !!on, Number.isInteger(port) ? port : undefined),
  widgetStatus: () => ipcRenderer.invoke('overlay:widgetStatus'),
  widgetState: s => ipcRenderer.send('overlay:widgetState', s),
  logWatch: on => ipcRenderer.invoke('overlay:logWatch', !!on),
  logStatus: () => ipcRenderer.invoke('overlay:logStatus'),
  onLog: fn => { ipcRenderer.on('overlay:log', (_e, ev) => fn(ev && typeof ev === 'object' ? { type: String(ev.type), at: Number(ev.at) } : null)); },
  onHotkey: fn => { ipcRenderer.on('overlay:hotkey', (_e, name) => fn(String(name))); },
  onState: fn => { ipcRenderer.on('overlay:state', (_e, s) => fn(pickState(s))); },
  onUpdate: fn => { ipcRenderer.on('overlay:update', (_e, u) => fn(u && typeof u === 'object' ? { ...u } : null)); }
});
