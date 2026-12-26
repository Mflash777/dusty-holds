// The online copy can be installed as a desktop app from the Claude app. In the app's own window this
// sets its icon and size. Anywhere else it shows a button to install the app, or open it.
const ICON = globalThis.DUSTY_ICON; // src/icon.png, put in by build.mjs
// Always the same: options that differ from the window's own rebuild it and reload the page.
const WINDOW = { width: 1360, height: 860, minWidth: 900, minHeight: 600, backgroundColor: '#1c2b47' };

export async function setUpDesktop(claude, button) {
  const desktop = await claude?.use?.('desktop').catch(() => null);
  if (desktop?.window) {
    desktop.app.dock.setIcon(ICON).catch(console.warn);
    await desktop.window.setOptions(WINDOW).catch(console.warn);
    return 'app';
  }
  const offer = (state) => {
    if (state === 'opened' || state === 'cancelled') return;
    const open = state === 'installed' && desktop.install.open;
    button.hidden = !(open || state === 'available');
    button.textContent = open ? 'Open the desktop app' : 'Install the desktop app';
    button.onclick = () => desktop.install[open ? 'open' : 'request']().then(offer, console.warn);
  };
  if (desktop?.install) offer(await desktop.install.state().catch(() => 'unavailable'));
  return 'page';
}
