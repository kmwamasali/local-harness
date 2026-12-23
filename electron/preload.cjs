const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('nodeDesk', {
  listModels: () => ipcRenderer.invoke('ollama:list'),
  listRunningModels: () => ipcRenderer.invoke('ollama:running'),
  loadModel: (model) => ipcRenderer.invoke('ollama:load', model),
  unloadModel: (model) => ipcRenderer.invoke('ollama:unload', model),
  chat: (model, messages, systemPrompt, temperature) => ipcRenderer.invoke('ollama:chat', { model, messages, systemPrompt, temperature }),
  listTrainingScripts: () => ipcRenderer.invoke('training:list-scripts'),
  addTrainingScript: () => ipcRenderer.invoke('training:add-script'),
});
