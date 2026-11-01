// main.ts — إقلاع تطبيق سطح المكتب (Electron) — PHASE 12
import { app, BrowserWindow, Menu, dialog } from 'electron';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { ZenithBackend } from './ipc';
import { t, type Locale } from '@shared/i18n/index';

app.setName('ZenithAIMangaStudio');

let backend: ZenithBackend | null = null;

function buildMenu(locale: Locale): Menu {
  return Menu.buildFromTemplate([
    {
      label: t('app.name', locale),
      submenu: [
        { label: t('common.save', locale), accelerator: 'CmdOrCtrl+S', click: () => broadcast('menu:save') },
        { label: t('common.export', locale), accelerator: 'CmdOrCtrl+E', click: () => broadcast('menu:export') },
        { type: 'separator' },
        { role: 'quit', label: t('common.close', locale) },
      ],
    },
    {
      label: t('common.undo', locale),
      submenu: [
        { label: t('common.undo', locale), accelerator: 'CmdOrCtrl+Z', click: () => broadcast('menu:undo') },
        { label: t('common.redo', locale), accelerator: 'CmdOrCtrl+Y', click: () => broadcast('menu:redo') },
      ],
    },
    {
      label: t('editor.zoomIn', locale),
      submenu: [
        { label: t('editor.zoomIn', locale), accelerator: 'CmdOrCtrl+=', click: () => broadcast('menu:zoom-in') },
        { label: t('editor.zoomOut', locale), accelerator: 'CmdOrCtrl+-', click: () => broadcast('menu:zoom-out') },
        { label: t('editor.fit', locale), accelerator: 'CmdOrCtrl+0', click: () => broadcast('menu:fit') },
      ],
    },
  ]);
}

let mainWindow: BrowserWindow | null = null;
function broadcast(channel: string): void {
  mainWindow?.webContents.send(channel);
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    title: t('app.name', 'ar'),
    autoHideMenuBar: false,
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  mainWindow.loadFile(join(__dirname, 'index.html'));
  // P20/PL3-065 (تحصين Electron — هجوم Drop-to-Navigate مُثبت):
  // إسقاط ملف HTML محلي كان يُنقل إليه النافذة فيعمل مع جسر zenith كاملاً بلا أي اختراق.
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://')) e.preventDefault();
  });
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
  if (backend) backend.attachWindow(mainWindow);
}

// نسخة واحدة فقط من التطبيق
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    try {
      backend = new ZenithBackend(app.getPath('userData'));
      backend.registerAll();
      const settings = backend.settings.get();
      Menu.setApplicationMenu(buildMenu(settings.locale));
      createWindow();
    } catch (e) {
      dialog.showErrorBox('ZENITH — خطأ بدء التشغيل', String(e));
      app.quit();
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}

process.on('uncaughtException', (err) => {
  console.error('[zenith] uncaught:', err);
  dialog.showErrorBox('ZENITH — خطأ غير متوقع', String(err?.stack ?? err));
});

export { readFileSync };
