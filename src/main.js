const path = require('path');
const {
  app,
  BrowserWindow,
  WebContentsView,
  ipcMain,
  session,
  shell,
  Menu
} = require('electron');
const { Store } = require('./store');
const { CATEGORY_PRESETS, CATEGORY_COLORS, AUTH_HOSTS } = require('./providers');

const TOP_BAR_HEIGHT = 42;
const STAGE_INSET = 8;
const VIEW_CORNER_RADIUS = 10;

let mainWindow = null;
let store = null;
let modalOpen = false;

/** @type {Map<string, { view: WebContentsView, url: string, title: string, loading: boolean, canGoBack: boolean, canGoForward: boolean, zoomFactor: number }>} */
const accountViews = new Map();

function getCleanUserAgent() {
  const chromeVersion = process.versions.chrome || '134.0.0.0';
  return `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeVersion} Safari/537.36`;
}

function isAuthOrAppUrl(rawUrl, account) {
  if (!rawUrl || rawUrl === 'about:blank') return true;
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();

    if (host === 'github.com') {
      return /^\/(login|session|sessions|oauth)/i.test(parsed.pathname);
    }

    if (AUTH_HOSTS.some((h) => host === h || host.endsWith('.' + h))) {
      return true;
    }

    const cat = store ? store.getCategory(account.provider) : null;
    if (cat && Array.isArray(cat.allowedHosts) && cat.allowedHosts.some((h) => host === h || host.endsWith('.' + h))) {
      return true;
    }

    if (account.url) {
      const acctHost = new URL(account.url).hostname.toLowerCase();
      if (host === acctHost || host.endsWith('.' + acctHost)) {
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

function buildPublicState() {
  const data = store.getState();
  const activeEntry = data.activeAccountId ? accountViews.get(data.activeAccountId) : null;
  const loadedIds = Array.from(accountViews.keys());
  const viewMeta = {};

  for (const [id, entry] of accountViews.entries()) {
    viewMeta[id] = {
      url: entry.url,
      title: entry.title,
      loading: entry.loading,
      canGoBack: entry.canGoBack,
      canGoForward: entry.canGoForward,
      zoomFactor: entry.zoomFactor
    };
  }

  return {
    categories: data.categories,
    accounts: data.accounts,
    activeAccountId: data.activeAccountId,
    sidebarCollapsed: data.sidebarCollapsed,
    sidebarWidth: data.sidebarWidth,
    filterProvider: data.filterProvider,
    presets: CATEGORY_PRESETS,
    colors: CATEGORY_COLORS,
    loadedIds,
    viewMeta,
    activeMeta: activeEntry
      ? {
          url: activeEntry.url,
          title: activeEntry.title,
          loading: activeEntry.loading,
          canGoBack: activeEntry.canGoBack,
          canGoForward: activeEntry.canGoForward,
          zoomFactor: activeEntry.zoomFactor
        }
      : null
  };
}

function broadcastState() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('hub:stateUpdate', buildPublicState());
}

function layoutViews() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const data = store.getState();
  const [contentW, contentH] = mainWindow.getContentSize();
  const leftOffset = data.sidebarCollapsed ? STAGE_INSET : data.sidebarWidth;

  const bounds = {
    x: Math.max(0, Math.round(leftOffset)),
    y: TOP_BAR_HEIGHT,
    width: Math.max(120, Math.round(contentW - leftOffset - STAGE_INSET)),
    height: Math.max(120, Math.round(contentH - TOP_BAR_HEIGHT - STAGE_INSET))
  };

  for (const [id, entry] of accountViews.entries()) {
    const shouldShow = !modalOpen && id === data.activeAccountId;
    if (shouldShow) {
      entry.view.setBounds(bounds);
      if (typeof entry.view.setBorderRadius === 'function') {
        entry.view.setBorderRadius(VIEW_CORNER_RADIUS);
      }
      entry.view.setVisible(true);
    } else {
      entry.view.setVisible(false);
    }
  }
}

function attachShortcuts(webContents, isMainRenderer = false) {
  webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;

    const ctrl = input.control || input.meta;
    const key = (input.key || '').toLowerCase();

    if (ctrl && !input.alt && (key === 'k' || (key === 'p' && input.shift))) {
      event.preventDefault();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.focus();
        mainWindow.webContents.send('hub:shortcut', { type: 'toggle-quick-switcher' });
      }
      return;
    }

    if (ctrl && !input.shift && !input.alt && key === 'b') {
      event.preventDefault();
      const data = store.getState();
      store.setUIState({ sidebarCollapsed: !data.sidebarCollapsed });
      layoutViews();
      broadcastState();
      return;
    }

    if (ctrl && !input.alt && key === 'tab') {
      event.preventDefault();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('hub:shortcut', {
          type: input.shift ? 'prev-account' : 'next-account'
        });
      }
      return;
    }

    if (ctrl && !input.shift && !input.alt && /^[1-9]$/.test(key)) {
      event.preventDefault();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('hub:shortcut', {
          type: 'select-index',
          index: Number(key) - 1
        });
      }
      return;
    }

    if (!isMainRenderer) {
      if ((ctrl && !input.shift && key === 'r') || key === 'f5') {
        event.preventDefault();
        webContents.reload();
        return;
      }
      if (input.alt && key === 'arrowleft' && webContents.navigationHistory.canGoBack()) {
        event.preventDefault();
        webContents.navigationHistory.goBack();
        return;
      }
      if (input.alt && key === 'arrowright' && webContents.navigationHistory.canGoForward()) {
        event.preventDefault();
        webContents.navigationHistory.goForward();
        return;
      }
    }
  });
}

function attachContextMenu(wc) {
  wc.on('context-menu', (_event, params) => {
    const template = [];

    if (params.linkURL) {
      template.push(
        {
          label: 'Open Link in Default Browser',
          click: () => shell.openExternal(params.linkURL)
        },
        {
          label: 'Copy Link Address',
          click: () => {
            const { clipboard } = require('electron');
            clipboard.writeText(params.linkURL);
          }
        },
        { type: 'separator' }
      );
    }

    if (params.isEditable) {
      template.push(
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'pasteAndMatchStyle' },
        { role: 'selectAll' }
      );
    } else if (params.selectionText) {
      template.push({ role: 'copy' }, { role: 'selectAll' });
    }

    template.push(
      { type: 'separator' },
      {
        label: 'Back',
        enabled: wc.navigationHistory.canGoBack(),
        click: () => wc.navigationHistory.goBack()
      },
      {
        label: 'Forward',
        enabled: wc.navigationHistory.canGoForward(),
        click: () => wc.navigationHistory.goForward()
      },
      {
        label: 'Reload',
        click: () => wc.reload()
      },
      { type: 'separator' },
      {
        label: 'Inspect Element',
        click: () => wc.inspectElement(params.x, params.y)
      }
    );

    const menu = Menu.buildFromTemplate(template);
    menu.popup({ window: mainWindow });
  });
}

function configureSession(partitionName) {
  const ses = session.fromPartition(partitionName);
  const cleanUA = getCleanUserAgent();
  ses.setUserAgent(cleanUA);

  ses.setPermissionRequestHandler((_wc, permission, callback) => {
    const allowed = new Set([
      'clipboard-read',
      'clipboard-sanitized-write',
      'media',
      'notifications',
      'fullscreen',
      'display-capture'
    ]);
    callback(allowed.has(permission));
  });

  return ses;
}

function ensureAccountView(account) {
  if (accountViews.has(account.id)) {
    return accountViews.get(account.id);
  }

  const ses = configureSession(account.partition);
  const view = new WebContentsView({
    webPreferences: {
      session: ses,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true
    }
  });

  if (typeof view.setBorderRadius === 'function') {
    view.setBorderRadius(VIEW_CORNER_RADIUS);
  }

  const wc = view.webContents;
  const cleanUA = getCleanUserAgent();
  wc.setUserAgent(cleanUA);

  const entry = {
    view,
    url: account.url,
    title: account.name,
    loading: true,
    canGoBack: false,
    canGoForward: false,
    zoomFactor: 1
  };

  accountViews.set(account.id, entry);
  mainWindow.contentView.addChildView(view);

  const syncNavState = () => {
    if (wc.isDestroyed()) return;
    entry.url = wc.getURL() || entry.url;
    entry.title = wc.getTitle() || account.name;
    entry.canGoBack = wc.navigationHistory.canGoBack();
    entry.canGoForward = wc.navigationHistory.canGoForward();
    entry.zoomFactor = wc.getZoomFactor();
    broadcastState();
  };

  wc.on('did-start-loading', () => {
    entry.loading = true;
    broadcastState();
  });

  wc.on('did-stop-loading', () => {
    entry.loading = false;
    syncNavState();
  });

  wc.on('did-navigate', syncNavState);
  wc.on('did-navigate-in-page', syncNavState);
  wc.on('page-title-updated', (_e, title) => {
    entry.title = title || account.name;
    broadcastState();
  });

  wc.setWindowOpenHandler((details) => {
    if (isAuthOrAppUrl(details.url, account)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 540,
          height: 700,
          autoHideMenuBar: true,
          backgroundColor: '#111113',
          webPreferences: {
            session: ses,
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true
          }
        }
      };
    }

    if (/^https?:\/\//i.test(details.url)) {
      shell.openExternal(details.url);
    }
    return { action: 'deny' };
  });

  wc.on('did-create-window', (childWin) => {
    childWin.webContents.setUserAgent(cleanUA);
  });

  attachShortcuts(wc, false);
  attachContextMenu(wc);

  wc.loadURL(account.url).catch((err) => {
    console.error(`Failed loading ${account.url}:`, err.message);
  });

  return entry;
}

function destroyAccountView(accountId) {
  const entry = accountViews.get(accountId);
  if (!entry) return;
  try {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.contentView.removeChildView(entry.view);
    }
    if (!entry.view.webContents.isDestroyed()) {
      entry.view.webContents.close({ waitForBeforeUnload: false });
    }
  } catch (err) {
    console.error('Error destroying view:', err);
  }
  accountViews.delete(accountId);
}

function selectAccount(accountId) {
  const data = store.getState();
  const account = data.accounts.find((a) => a.id === accountId);
  if (!account) {
    store.setUIState({ activeAccountId: null });
    layoutViews();
    broadcastState();
    return buildPublicState();
  }

  store.setUIState({ activeAccountId: account.id });
  ensureAccountView(account);
  layoutViews();
  broadcastState();
  return buildPublicState();
}

function createMainWindow() {
  const data = store.getState();
  const bounds = data.windowBounds || { width: 1400, height: 900 };

  mainWindow = new BrowserWindow({
    width: Math.max(960, bounds.width || 1400),
    height: Math.max(640, bounds.height || 900),
    minWidth: 820,
    minHeight: 560,
    center: true,
    title: 'mimind',
    icon: path.join(__dirname, '..', 'assets', 'icon.ico'),
    show: true,
    backgroundColor: '#111113',
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#111113',
      symbolColor: '#8e8e98',
      height: TOP_BAR_HEIGHT
    },
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  Menu.setApplicationMenu(null);

  mainWindow.once('ready-to-show', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.show();
    mainWindow.focus();
    layoutViews();
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  attachShortcuts(mainWindow.webContents, true);

  mainWindow.on('resize', () => {
    layoutViews();
    const [width, height] = mainWindow.getSize();
    store.setUIState({ windowBounds: { width, height } });
  });

  mainWindow.on('maximize', () => setTimeout(layoutViews, 50));
  mainWindow.on('unmaximize', () => setTimeout(layoutViews, 50));

  mainWindow.webContents.on('did-finish-load', () => {
    const currentState = store.getState();
    if (currentState.activeAccountId) {
      const active = currentState.accounts.find((a) => a.id === currentState.activeAccountId);
      if (active) {
        ensureAccountView(active);
      }
    }
    layoutViews();
    broadcastState();
  });

  mainWindow.on('closed', () => {
    accountViews.clear();
    mainWindow = null;
  });
}

function registerIpc() {
  ipcMain.handle('hub:getState', () => buildPublicState());

  ipcMain.handle('account:select', (_e, id) => selectAccount(id));

  ipcMain.handle('account:add', (_e, payload) => {
    const account = store.addAccount(payload);
    return selectAccount(account.id);
  });

  ipcMain.handle('account:bulkAdd', (_e, payload) => {
    const created = store.bulkAddAccounts(payload);
    if (!store.getState().activeAccountId && created.length > 0) {
      return selectAccount(created[0].id);
    }
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('account:update', (_e, id, updates) => {
    const prev = store.getState().accounts.find((a) => a.id === id);
    const updated = store.updateAccount(id, updates);
    if (updated && prev && prev.url !== updated.url && accountViews.has(id)) {
      accountViews.get(id).view.webContents.loadURL(updated.url).catch(() => {});
    }
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('account:delete', async (_e, id) => {
    const target = store.getState().accounts.find((a) => a.id === id);
    destroyAccountView(id);
    store.deleteAccount(id);

    if (target) {
      try {
        const ses = session.fromPartition(target.partition);
        await ses.clearStorageData();
      } catch (err) {
        console.error('Failed clearing deleted account storage:', err);
      }
    }

    const nextActiveId = store.getState().activeAccountId;
    if (nextActiveId) {
      const nextAccount = store.getState().accounts.find((a) => a.id === nextActiveId);
      if (nextAccount) ensureAccountView(nextAccount);
    }
    layoutViews();
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('account:reorder', (_e, orderedIds) => {
    store.reorderAccounts(orderedIds);
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('account:unload', (_e, id) => {
    const isActive = store.getState().activeAccountId === id;
    destroyAccountView(id);
    if (isActive) {
      store.setUIState({ activeAccountId: null });
    }
    layoutViews();
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('account:unloadInactive', () => {
    const activeId = store.getState().activeAccountId;
    for (const id of Array.from(accountViews.keys())) {
      if (id !== activeId) {
        destroyAccountView(id);
      }
    }
    layoutViews();
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('account:clearSession', async (_e, id) => {
    const account = store.getState().accounts.find((a) => a.id === id);
    if (!account) return buildPublicState();

    const ses = session.fromPartition(account.partition);
    await ses.clearStorageData();
    await ses.clearCache();

    const entry = accountViews.get(id);
    if (entry && !entry.view.webContents.isDestroyed()) {
      entry.view.webContents.loadURL(account.url).catch(() => {});
    }
    broadcastState();
    return buildPublicState();
  });

  // Categories
  ipcMain.handle('category:add', (_e, payload) => {
    const category = store.addCategory(payload);
    if (payload && payload.createInitialAccount !== false) {
      const acct = store.addAccount({ provider: category.id });
      return selectAccount(acct.id);
    }
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('category:update', (_e, id, updates) => {
    store.updateCategory(id, updates);
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('category:delete', async (_e, id) => {
    const { removedAccounts } = store.deleteCategory(id);
    for (const acct of removedAccounts) {
      destroyAccountView(acct.id);
      try {
        const ses = session.fromPartition(acct.partition);
        await ses.clearStorageData();
      } catch {}
    }

    const nextActiveId = store.getState().activeAccountId;
    if (nextActiveId) {
      const nextAccount = store.getState().accounts.find((a) => a.id === nextActiveId);
      if (nextAccount) ensureAccountView(nextAccount);
    }
    layoutViews();
    broadcastState();
    return buildPublicState();
  });

  // Navigation
  ipcMain.handle('nav:back', () => {
    const entry = accountViews.get(store.getState().activeAccountId);
    if (entry && entry.view.webContents.navigationHistory.canGoBack()) {
      entry.view.webContents.navigationHistory.goBack();
    }
  });

  ipcMain.handle('nav:forward', () => {
    const entry = accountViews.get(store.getState().activeAccountId);
    if (entry && entry.view.webContents.navigationHistory.canGoForward()) {
      entry.view.webContents.navigationHistory.goForward();
    }
  });

  ipcMain.handle('nav:reload', () => {
    const entry = accountViews.get(store.getState().activeAccountId);
    if (entry) {
      entry.view.webContents.reload();
    }
  });

  ipcMain.handle('nav:home', () => {
    const activeId = store.getState().activeAccountId;
    const account = store.getState().accounts.find((a) => a.id === activeId);
    const entry = accountViews.get(activeId);
    if (account && entry) {
      entry.view.webContents.loadURL(account.url).catch(() => {});
    }
  });

  ipcMain.handle('nav:openExternal', () => {
    const entry = accountViews.get(store.getState().activeAccountId);
    if (entry && entry.url) {
      shell.openExternal(entry.url);
    }
  });

  ipcMain.handle('nav:zoom', (_e, payload) => {
    const entry = accountViews.get(store.getState().activeAccountId);
    if (!entry) return;
    const wc = entry.view.webContents;
    let next;
    if (typeof payload === 'object' && payload !== null && typeof payload.factor === 'number') {
      next = Math.min(2, Math.max(0.5, Number(payload.factor.toFixed(2))));
    } else if (payload === 0) {
      next = 1;
    } else {
      next = Math.min(2, Math.max(0.5, Number((wc.getZoomFactor() + Number(payload)).toFixed(2))));
    }
    wc.setZoomFactor(next);
    entry.zoomFactor = next;
    broadcastState();
  });

  ipcMain.handle('ui:setSidebarState', (_e, payload) => {
    const next = {};
    if (typeof payload.sidebarCollapsed === 'boolean') {
      next.sidebarCollapsed = payload.sidebarCollapsed;
    }
    if (typeof payload.sidebarWidth === 'number') {
      next.sidebarWidth = Math.min(400, Math.max(210, payload.sidebarWidth));
    }
    store.setUIState(next);
    layoutViews();
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('ui:setFilterProvider', (_e, provider) => {
    store.setUIState({ filterProvider: provider || 'all' });
    broadcastState();
    return buildPublicState();
  });

  ipcMain.handle('ui:setModalOpen', (_e, isOpen) => {
    modalOpen = Boolean(isOpen);
    layoutViews();
    return { modalOpen };
  });
}

app.setAppUserModelId('com.mimind.app');

app.whenReady().then(() => {
  app.userAgentFallback = getCleanUserAgent();
  store = new Store();
  registerIpc();
  createMainWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
