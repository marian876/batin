// Proceso principal de Electron: abre PureCode Studio como aplicación de escritorio.
// Todo se sirve desde los archivos locales empaquetados; no se usa internet.
const { app, BrowserWindow, protocol, net, shell, Menu } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const DIST_DIR = path.join(__dirname, '..', 'dist');

// Protocolo propio "app://" para servir la carpeta dist como si fuera un sitio web
// (necesario para que los workers de Monaco funcionen igual que en el navegador).
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true },
  },
]);

function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#1e1e1e',
    title: 'PureCode Studio',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // Los enlaces externos se abren en el navegador del sistema, nunca dentro de la app
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('app://')) {
      event.preventDefault();
      if (/^https?:\/\//.test(url)) shell.openExternal(url);
    }
  });

  win.loadURL('app://local/index.html');
}

// Una sola instancia de la aplicación
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows();
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  app.whenReady().then(() => {
    protocol.handle('app', (request) => {
      const { pathname } = new URL(request.url);
      const filePath = path.normalize(path.join(DIST_DIR, decodeURIComponent(pathname)));
      // Impedir salir de la carpeta dist
      if (!filePath.startsWith(DIST_DIR + path.sep)) {
        return new Response('No encontrado', { status: 404 });
      }
      return net.fetch(pathToFileURL(filePath).toString());
    });

    Menu.setApplicationMenu(
      Menu.buildFromTemplate([
        {
          label: 'Archivo',
          submenu: [{ role: 'reload', label: 'Recargar' }, { type: 'separator' }, { role: 'quit', label: 'Salir' }],
        },
        {
          label: 'Ver',
          submenu: [
            { role: 'zoomIn', label: 'Acercar' },
            { role: 'zoomOut', label: 'Alejar' },
            { role: 'resetZoom', label: 'Tamaño real' },
            { type: 'separator' },
            { role: 'togglefullscreen', label: 'Pantalla completa' },
            { role: 'toggleDevTools', label: 'Herramientas de desarrollo' },
          ],
        },
      ])
    );

    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
