'use strict';
// The only bridge between the overlay page and the app: window controls, notifications,
// patch notes, updates and the opt-in log reader and item scanner. Nothing here can reach the game.
const { contextBridge, ipcRenderer } = require('electron');

const pickState = s => {
  const out = {};
  for (const k of ['clickThrough', 'locked', 'compact', 'dash', 'startup', 'startupAvailable', 'gameWatch']) if (s && k in s) out[k] = !!s[k];
  if (s && 'game' in s) out.game = s.game == null ? null : !!s.game;
  if (s && 'displays' in s) out.displays = Number(s.displays) || 1;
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
  setTheme: v => ipcRenderer.send('overlay:theme', String(v)),
  widget: (on, port) => ipcRenderer.invoke('overlay:widget', !!on, Number.isInteger(port) ? port : undefined),
  widgetStatus: () => ipcRenderer.invoke('overlay:widgetStatus'),
  widgetState: s => ipcRenderer.send('overlay:widgetState', s),
  blur: () => ipcRenderer.send('overlay:blur'),
  pinOpen: (key, title) => ipcRenderer.send('overlay:pinOpen', String(key), String(title || '')),
  pinClose: key => ipcRenderer.send('overlay:pinClose', String(key)),
  pinData: (key, card) => ipcRenderer.send('overlay:pinData', String(key), card),
  pinList: () => ipcRenderer.invoke('overlay:pinList'),
  onPins: fn => { ipcRenderer.on('overlay:pins', (_e, keys) => fn(Array.isArray(keys) ? keys.map(String) : [])); },
  setDash: on => ipcRenderer.send('overlay:dash', !!on),
  setStartup: on => ipcRenderer.invoke('overlay:setStartup', !!on),
  setGameWatch: on => ipcRenderer.invoke('overlay:setGameWatch', !!on),
  dashNext: () => ipcRenderer.send('overlay:dashNext'),
  logWatch: on => ipcRenderer.invoke('overlay:logWatch', !!on),
  logStatus: () => ipcRenderer.invoke('overlay:logStatus'),
  onLog: fn => { ipcRenderer.on('overlay:log', (_e, ev) => fn(ev && typeof ev === 'object' ? { type: String(ev.type), at: Number(ev.at) } : null)); },
  scanSet: patch => ipcRenderer.invoke('overlay:scanSet', {
    ...(patch && 'on' in patch ? { on: !!patch.on } : {}), ...(patch && 'hover' in patch ? { hover: !!patch.hover } : {})
  }),
  scanStatus: () => ipcRenderer.invoke('overlay:scanStatus'),
  scanOpenLast: () => ipcRenderer.send('overlay:scanOpenLast'),
  onScan: fn => { ipcRenderer.on('overlay:scan', (_e, s) => fn(s && typeof s === 'object' ? JSON.parse(JSON.stringify(s)) : null)); },
  onKeys: fn => { ipcRenderer.on('overlay:keys', (_e, k) => fn(k && typeof k === 'object' ? { keys: { ...k.keys }, registered: { ...k.registered } } : null)); },
  onHotkey: fn => { ipcRenderer.on('overlay:hotkey', (_e, name) => fn(String(name))); },
  onState: fn => { ipcRenderer.on('overlay:state', (_e, s) => fn(pickState(s))); },
  onUpdate: fn => { ipcRenderer.on('overlay:update', (_e, u) => fn(u && typeof u === 'object' ? { ...u } : null)); }
});
