const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');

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

ipcMain.handle('ollama:chat', async (_event, { model, messages }) => {
  const response = await fetch('http://127.0.0.1:11434/api/chat', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model, messages, stream: false }),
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
