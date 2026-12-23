const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('nodeDesk', {
  listModels: () => ipcRenderer.invoke('ollama:list'),
  geminiStatus: () => ipcRenderer.invoke('gemini:status'),
  saveGeminiKey: (key) => ipcRenderer.invoke('gemini:save-key', key),
  listGeminiModels: () => ipcRenderer.invoke('gemini:list-models'),
  listRunningModels: () => ipcRenderer.invoke('ollama:running'),
  loadModel: (model) => ipcRenderer.invoke('ollama:load', model),
  unloadModel: (model) => ipcRenderer.invoke('ollama:unload', model),
  chat: (provider, model, messages, systemPrompt, temperature) => ipcRenderer.invoke('ollama:chat', { provider, model, messages, systemPrompt, temperature }),
  listTrainingScripts: () => ipcRenderer.invoke('training:list-scripts'),
  addTrainingScript: () => ipcRenderer.invoke('training:add-script'),
});
