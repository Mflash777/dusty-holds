// Opens the game in its own window. All game code is in ../src; this only holds the window.
const { app, BrowserWindow, Menu, shell, session } = require('electron');
const { join } = require('node:path');

const smoke = process.argv.includes('--smoke'); // open, check that it starts, quit
if (smoke) app.setPath('userData', join(app.getPath('temp'), 'dusty-holds-smoke')); // never touch real saves

// Two copies running at once would overwrite each other's saves.
if (!smoke && !app.requestSingleInstanceLock()) app.quit();
else {
  let win;
  app.on('second-instance', () => { if (win?.isMinimized()) win.restore(); win?.focus(); });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    session.defaultSession.setPermissionRequestHandler((_, what, done) => done(['pointerLock', 'fullscreen'].includes(what)));
    win = new BrowserWindow({ width: 1280, height: 800, minWidth: 800, minHeight: 500, show: false, backgroundColor: '#000000', title: 'Dusty Holds' });
    const web = win.webContents;
    web.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
    web.on('will-navigate', (e) => e.preventDefault());
    web.on('before-input-event', (e, key) => {
      if (key.type === 'keyDown' && key.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    });
    const problems = [];
    web.on('console-message', (e) => { if (e.level === 'error') problems.push(e.message); });
    web.on('render-process-gone', (_, d) => problems.push(`page died: ${d.reason}`));
    win.once('ready-to-show', () => win.show());
    win.loadFile(join(__dirname, 'game.html'));
    if (smoke) web.once('did-finish-load', () => setTimeout(async () => {
      const seen = await web.executeJavaScript(`({ title: document.title, text: document.body.innerText.slice(0, 300), canvas: !!document.querySelector('canvas'), saves: (() => { try { localStorage.setItem('smoke', '1'); return localStorage.getItem('smoke') === '1'; } catch { return false; } })() })`);
      const shot = process.argv.find((a) => a.startsWith('--shot='));
      if (shot) require('node:fs').writeFileSync(shot.slice(7), (await web.capturePage()).toPNG());
      console.log(JSON.stringify({ ...seen, problems }));
      app.exit(seen.canvas && seen.saves && !problems.length ? 0 : 1);
    }, 6000));
  });
}
