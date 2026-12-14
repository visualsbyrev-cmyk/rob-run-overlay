'use strict';
// Bridge for the scan card: it receives the text read around the mouse and says what it found and how big it is.
const { contextBridge, ipcRenderer } = require('electron');

const cleanLine = l => ({
  t: String(l && l.t || '').slice(0, 160),
  x: Number(l && l.x) || 0, y: Number(l && l.y) || 0, w: Number(l && l.w) || 0, h: Number(l && l.h) || 0
});

contextBridge.exposeInMainWorld('scan', {
  onLines: fn => {
    ipcRenderer.on('scan:lines', (_e, p) => {
      const o = p && typeof p === 'object' ? p : {};
      fn({ lines: Array.isArray(o.lines) ? o.lines.slice(0, 200).map(cleanLine) : [], manual: !!o.manual, error: String(o.error || '').slice(0, 200) });
    });
  },
  result: r => ipcRenderer.send('scan:result', {
    found: !!(r && r.found), name: String(r && r.name || '').slice(0, 120), score: Number(r && r.score) || 0,
    w: Number(r && r.w) || 0, h: Number(r && r.h) || 0
  })
});
