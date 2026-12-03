/* The little the page needs from the desktop app: files handed to Folio by the system, and which app it's in. */
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('folioDesktop', {
  onOpenFile: cb => ipcRenderer.on('open-file', (_e, f) => cb({ name: f.name, data: new Uint8Array(f.data) })),
  info: () => ipcRenderer.invoke('folio-desktop-info'),
});
