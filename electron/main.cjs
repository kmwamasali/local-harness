const { app, BrowserWindow, ipcMain, dialog, safeStorage } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');

const geminiKeyPath = () => path.join(app.getPath('userData'), 'gemini-api-key.enc');
async function readGeminiKey() {
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Windows secure storage is unavailable.');
  try { return safeStorage.decryptString(await fs.readFile(geminiKeyPath())); }
  catch (error) { if (error.code === 'ENOENT') return ''; throw error; }
}

ipcMain.handle('gemini:status', async () => ({ configured: !!(await readGeminiKey()) }));

ipcMain.handle('gemini:save-key', async (_event, key) => {
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Windows secure storage is unavailable.');
  const value = String(key ?? '').trim();
  if (!value) { await fs.rm(geminiKeyPath(), { force: true }); return { configured: false }; }
  await fs.writeFile(geminiKeyPath(), safeStorage.encryptString(value));
  return { configured: true };
});

ipcMain.handle('gemini:list-models', async () => {
  const key = await readGeminiKey();
  if (!key) throw new Error('Add a Gemini API key in General settings first.');
  const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models', { headers: { 'x-goog-api-key': key } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message ?? `Gemini returned HTTP ${response.status}`);
  return { models: (data.models ?? []).filter((model) => model.supportedGenerationMethods?.includes('generateContent')).map((model) => ({ name: model.name, displayName: model.displayName })) };
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 760,
    minHeight: 520,
    backgroundColor: '#0b100f',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  if (!app.isPackaged) win.loadURL('http://127.0.0.1:1420');
  else win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

ipcMain.handle('ollama:list', async () => {
  const response = await fetch('http://127.0.0.1:11434/api/tags');
  if (!response.ok) throw new Error(`Ollama returned HTTP ${response.status}`);
  return response.json();
});

ipcMain.handle('ollama:running', async () => {
  const response = await fetch('http://127.0.0.1:11434/api/ps');
  if (!response.ok) throw new Error(`Ollama returned HTTP ${response.status}`);
  return response.json();
});

ipcMain.handle('ollama:load', async (_event, model) => {
  const response = await fetch('http://127.0.0.1:11434/api/generate', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model, prompt: '', stream: false, keep_alive: '30m' }),
  });
  if (!response.ok) throw new Error(`Could not load ${model}: HTTP ${response.status}`);
  return response.json();
});

ipcMain.handle('ollama:unload', async (_event, model) => {
  const response = await fetch('http://127.0.0.1:11434/api/generate', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model, prompt: '', stream: false, keep_alive: 0 }),
  });
  if (!response.ok) throw new Error(`Could not unload ${model}: HTTP ${response.status}`);
  return response.json();
});

ipcMain.handle('ollama:chat', async (_event, { provider, model, messages, systemPrompt, temperature }) => {
  if (provider === 'gemini') {
    const key = await readGeminiKey();
    if (!key) throw new Error('Add a Gemini API key in General settings first.');
    const modelPath = model.replace(/^models\//, '');
    const contents = messages.map((message) => ({ role: message.role === 'assistant' ? 'model' : 'user', parts: [{ text: message.content }] }));
    const body = { contents, generationConfig: { temperature } };
    if (systemPrompt?.trim()) body.systemInstruction = { parts: [{ text: systemPrompt.trim() }] };
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelPath)}:generateContent`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message ?? `Gemini returned HTTP ${response.status}`);
    const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('') ?? '';
    return { message: { content: text } };
  }
  const chatMessages = systemPrompt?.trim()
    ? [{ role: 'system', content: systemPrompt.trim() }, ...messages]
    : messages;
  const response = await fetch('http://127.0.0.1:11434/api/chat', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model, messages: chatMessages, stream: false, keep_alive: '30m', options: { temperature } }),
  });
  if (!response.ok) throw new Error(`Ollama returned HTTP ${response.status}`);
  return response.json();
});

ipcMain.handle('training:list-scripts', async () => {
  const dir = path.join(app.getPath('userData'), 'custom-training-scripts');
  await fs.mkdir(dir, { recursive: true });
  const entries = await fs.readdir(dir, { withFileTypes: true });
  return entries.filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.py'))
    .map((entry) => ({ name: entry.name, path: path.join(dir, entry.name) }));
});

ipcMain.handle('training:add-script', async () => {
  const result = await dialog.showOpenDialog({
    title: 'Add a post-training Python script',
    properties: ['openFile'],
    filters: [{ name: 'Python scripts', extensions: ['py'] }],
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  const source = result.filePaths[0];
  const dir = path.join(app.getPath('userData'), 'custom-training-scripts');
  await fs.mkdir(dir, { recursive: true });
  const safeName = path.basename(source).replace(/[^a-zA-Z0-9._-]/g, '_');
  const destination = path.join(dir, safeName);
  await fs.copyFile(source, destination);
  return { name: safeName, path: destination };
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
