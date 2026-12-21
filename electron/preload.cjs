const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('nodeDesk', {
  listModels: () => ipcRenderer.invoke('ollama:list'),
  chat: (model, messages) => ipcRenderer.invoke('ollama:chat', { model, messages }),
  listTrainingScripts: () => ipcRenderer.invoke('training:list-scripts'),
  addTrainingScript: () => ipcRenderer.invoke('training:add-script'),
});
