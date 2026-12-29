const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('modoJogoDesktop', {
  isDesktop: true,
  scanProcesses: () => ipcRenderer.invoke('scan-processes'),
  pickFolder: () => ipcRenderer.invoke('pick-folder'),
});
